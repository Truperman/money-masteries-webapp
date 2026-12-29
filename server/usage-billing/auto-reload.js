'use strict';
/**
 * Prepaid usage credit with automatic card reloads.
 *
 * Members prepay usage credit. When their balance drops below a threshold, the card they saved at the
 * $17/month All-Access checkout is charged off-session for a fixed reload amount.
 *
 * Safety properties:
 * - At most one reload is in flight per member (Firestore transaction lock with stale-lock expiry).
 * - Each reload attempt has a deterministic Stripe idempotency key, persisted before Stripe is called.
 *   A retry after a lost response or crash reuses the same key, so Stripe cannot charge twice.
 *   The sequence only moves forward after a definitive outcome (success, or a card failure that Stripe
 *   has already recorded against that key).
 * - Card failures back off (15 min, 1 hr, 6 hr) and then pause until the card is updated. Every failure
 *   creates an in-app notification and an email queue record.
 * - A small grace buffer lets active agents finish their current task while a reload is pending or failed.
 *
 * This module never reads or returns AI pricing multipliers. Amounts reaching it are already final cents.
 *
 * Data:
 *   usageConfig/autoReloadDefaults                   owner-editable defaults
 *   usageAccounts/{uid}                              creditBalanceCents, autoReload, reloadSeq, reloadLock, reloadFailure
 *   usageAccounts/{uid}/history/{id}                 usage debits and settings audit events
 *   usageAccounts/{uid}/reloadHistory/{reloadId}     one record per reload attempt
 *   usageAccounts/{uid}/notifications/{id}           in-app notifications
 *   autoReload.cardSessionId / cardSavedSince        last applied card-update Checkout session (idempotency, stale guard)
 *   mailQueue/{id}                                   outgoing email requests
 */
const crypto = require('node:crypto');

const PLATFORM = 'money_masteries';
const OWNER_UID = 'Md5xBlA3DTV2RSAaftUEVzCNteI3';
const OWNER_EMAIL = 'reachdavid.work@gmail.com';
const CONSENT_VERSION = 'mm-allaccess-monthly-autoreload-2026-12-28';
const DEFAULTS = Object.freeze({
  defaultThresholdCents: 500,
  defaultReloadAmountCents: 2000,
  defaultGraceBufferCents: 200,
  allowedThresholdsCents: Object.freeze([500, 1000, 2500]),
  allowedReloadAmountsCents: Object.freeze([1000, 2000, 5000, 10000]),
});
const BOUNDS = Object.freeze({
  threshold: [100, 100000],
  reload: [500, 100000],
  grace: [0, 5000],
});
const CONFIG_PATH = 'usageConfig/autoReloadDefaults';
const LOCK_STALE_MS = 5 * 60 * 1000;
const BACKOFF_MS = Object.freeze([15 * 60 * 1000, 60 * 60 * 1000, 6 * 60 * 60 * 1000]);
const DESCRIPTION = 'Money Masteries Usage Credit Auto-Reload';
const CARD_UPDATE_PURPOSE = 'auto_reload_card_update';

const hash = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const fail = (code, message) => { const e = new Error(message); e.code = code; throw e; };
function memberId(v) {
  if (typeof v !== 'string' || !v || v.length > 128 || !/^[-a-zA-Z0-9_]+$/.test(v)) fail('invalid-argument', 'Invalid member.');
  return v;
}
function requestKey(v) {
  if (typeof v !== 'string' || !v || v.length > 180 || !/^[-a-zA-Z0-9_:.]+$/.test(v)) fail('invalid-argument', 'Invalid request identity.');
  return v;
}
const isInt = (v, [min, max]) => Number.isSafeInteger(v) && v >= min && v <= max;
const intList = (list, bounds) => Array.isArray(list) && list.length > 0 && list.length <= 10 && list.every((v) => isInt(v, bounds));
const short = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);

/* Owner config with every field validated. A bad stored value falls back to the code default. */
function normalizeConfig(raw = {}) {
  const allowedThresholdsCents = intList(raw.allowedThresholdsCents, BOUNDS.threshold) ? [...raw.allowedThresholdsCents] : [...DEFAULTS.allowedThresholdsCents];
  const allowedReloadAmountsCents = intList(raw.allowedReloadAmountsCents, BOUNDS.reload) ? [...raw.allowedReloadAmountsCents] : [...DEFAULTS.allowedReloadAmountsCents];
  return {
    defaultThresholdCents: isInt(raw.defaultThresholdCents, BOUNDS.threshold) ? raw.defaultThresholdCents : DEFAULTS.defaultThresholdCents,
    defaultReloadAmountCents: isInt(raw.defaultReloadAmountCents, BOUNDS.reload) ? raw.defaultReloadAmountCents : DEFAULTS.defaultReloadAmountCents,
    defaultGraceBufferCents: isInt(raw.defaultGraceBufferCents, BOUNDS.grace) ? raw.defaultGraceBufferCents : DEFAULTS.defaultGraceBufferCents,
    allowedThresholdsCents,
    allowedReloadAmountsCents,
  };
}
async function readDefaults(db) {
  const snap = await db.doc(CONFIG_PATH).get();
  return normalizeConfig(snap.exists ? snap.data() : {});
}

function hasCard(a) { return !!(a?.autoReload?.stripeCustomerId && a.autoReload.paymentMethodId); }
function lockActive(a, at) { return !!(a?.reloadLock?.inFlight && at - (a.reloadLock.startedAt || 0) < LOCK_STALE_MS); }
/* Grace is available while a reload is pending or has failed, so agents can finish the current task. */
function graceActive(a, at) { return !!(a?.autoReload?.enabled && hasCard(a) && (a.reloadFailure || lockActive(a, at))); }
const exempt = (uid, a) => a?.uid === uid && a.platform === PLATFORM && a.billingExempt === true;

function memberStatus(a) {
  if (!hasCard(a)) return 'setup_needed';
  if (a.reloadFailure) return 'action_needed';
  if (!a.autoReload?.enabled) return 'paused';
  return 'active';
}

/* Stripe errors that mean the card itself was refused. Stripe records these against the idempotency key. */
function isCardFailure(error) {
  return error?.type === 'StripeCardError' || error?.type === 'card_error' || error?.rawType === 'card_error'
    || ['card_declined', 'authentication_required', 'expired_card', 'incorrect_cvc', 'insufficient_funds', 'payment_intent_authentication_failure'].includes(error?.code);
}

/* The key was already used with other parameters. Move to a new key; payment_intent.succeeded reconciles any earlier charge. */
const isIdempotencyConflict = (error) => error?.type === 'StripeIdempotencyError' || error?.type === 'idempotency_error';

function createAutoReload({ db, stripe, now = Date.now, getUser, appUrl = 'https://www.moneymasteries.com' }) {
  const account = (uid) => db.doc('usageAccounts/' + memberId(uid));
  const billingUrl = appUrl + '/?billing=usage';

  async function initializeAutoReloadFromCheckout({ uid, stripeCustomerId, paymentMethodId, thresholdCents, reloadAmountCents, consentVersion, checkoutSessionId, cardBrand, cardLast4 }) {
    memberId(uid);
    if (typeof stripeCustomerId !== 'string' || !/^cus_[A-Za-z0-9]+$/.test(stripeCustomerId)) fail('invalid-argument', 'A saved Stripe customer is required.');
    if (typeof paymentMethodId !== 'string' || !/^pm_[A-Za-z0-9]+$/.test(paymentMethodId)) fail('invalid-argument', 'A saved payment method is required.');
    if (typeof consentVersion !== 'string' || !consentVersion) fail('failed-precondition', 'Auto-reload consent is required.');
    const config = await readDefaults(db);
    const threshold = config.allowedThresholdsCents.includes(thresholdCents) ? thresholdCents : config.defaultThresholdCents;
    const reload = config.allowedReloadAmountsCents.includes(reloadAmountCents) ? reloadAmountCents : config.defaultReloadAmountCents;
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(account(uid)), old = snap.exists ? snap.data() : null;
      // The webhook and the browser may both confirm the same checkout. Only the first one configures.
      if (checkoutSessionId && old?.autoReload?.checkoutSessionId === checkoutSessionId) return { duplicate: true, autoReload: old.autoReload };
      const autoReload = {
        enabled: true,
        thresholdCents: threshold,
        reloadAmountCents: reload,
        graceBufferCents: config.defaultGraceBufferCents,
        stripeCustomerId,
        paymentMethodId,
        cardBrand: cardBrand ? short(cardBrand, 20) : null,
        cardLast4: /^[0-9]{4}$/.test(String(cardLast4 || '')) ? String(cardLast4) : null,
        consentVersion,
        consentedAt: now(),
        checkoutSessionId: checkoutSessionId || null,
        updatedAt: now(),
      };
      tx.set(account(uid), {
        uid,
        platform: PLATFORM,
        creditBalanceCents: Number.isSafeInteger(old?.creditBalanceCents) ? old.creditBalanceCents : 0,
        reloadSeq: Number.isSafeInteger(old?.reloadSeq) ? old.reloadSeq : 0,
        autoReload,
        reloadFailure: null,
        updatedAt: now(),
      }, { merge: true });
      tx.set(account(uid).collection('history').doc('autoreload_init_' + hash(checkoutSessionId || String(now())).slice(0, 32)), {
        type: 'auto_reload_enabled', thresholdCents: threshold, reloadAmountCents: reload, consentVersion, at: now(),
      });
      return { duplicate: false, autoReload };
    });
  }

  async function debitUsageCredit(uid, { amountCents, requestId, description } = {}) {
    memberId(uid);
    requestKey(requestId);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0 || amountCents > 1000000) fail('invalid-argument', 'Invalid usage amount.');
    const entry = account(uid).collection('history').doc('debit_' + hash(requestId).slice(0, 40));
    const result = await db.runTransaction(async (tx) => {
      const [snap, seen] = await Promise.all([tx.get(account(uid)), tx.get(entry)]);
      const a = snap.exists ? snap.data() : null;
      if (seen.exists) return { duplicate: true, creditBalanceCents: a?.creditBalanceCents ?? 0, a };
      if (!a || a.uid !== uid || a.platform !== PLATFORM) fail('failed-precondition', 'Set up Billing & Usage before using paid services.');
      const charge = exempt(uid, a) ? 0 : amountCents;
      const balance = Number.isSafeInteger(a.creditBalanceCents) ? a.creditBalanceCents : 0;
      const grace = graceActive(a, now()) ? (a.autoReload.graceBufferCents ?? DEFAULTS.defaultGraceBufferCents) : 0;
      if (balance - charge < -grace) fail('resource-exhausted', a.reloadFailure ? 'Your usage credit is used up and the last card reload failed. Update your card in Billing & Usage to keep agents running.' : 'Your usage credit is too low for this task. Add credit or turn on auto-reload in Billing & Usage.');
      const next = balance - charge;
      tx.set(entry, { type: 'usage_debit', amountCents: charge, requestId, description: short(description), balanceAfterCents: next, usedGrace: next < 0, at: now() });
      tx.set(account(uid), { creditBalanceCents: next, updatedAt: now() }, { merge: true });
      return { duplicate: false, creditBalanceCents: next, a: { ...a, creditBalanceCents: next } };
    });
    const a = result.a;
    let reload = null;
    if (a?.autoReload?.enabled && !exempt(uid, a) && result.creditBalanceCents < (a.autoReload.thresholdCents ?? DEFAULTS.defaultThresholdCents)) {
      try { reload = await maybeAutoReload(uid); } catch (error) { reload = { triggered: false, reason: 'error', code: error.code || 'unavailable' }; }
    }
    return { duplicate: result.duplicate, creditBalanceCents: result.creditBalanceCents, reload };
  }

  async function maybeAutoReload(uid) {
    memberId(uid);
    const claim = await db.runTransaction(async (tx) => {
      const snap = await tx.get(account(uid)), a = snap.exists ? snap.data() : null, at = now();
      if (!a || a.uid !== uid || a.platform !== PLATFORM) return { skip: 'no_account' };
      if (exempt(uid, a)) return { skip: 'billing_exempt' };
      if (!a.autoReload?.enabled) return { skip: 'disabled' };
      if (!hasCard(a)) return { skip: 'no_card' };
      const balance = a.creditBalanceCents ?? 0, threshold = a.autoReload.thresholdCents ?? DEFAULTS.defaultThresholdCents;
      if (balance >= threshold && !a.reloadLock?.inFlight) return { skip: 'above_threshold' };
      if (lockActive(a, at)) return { skip: 'in_flight' };
      const stale = a.reloadLock?.inFlight ? a.reloadLock : null;
      if (!stale) {
        if (a.reloadFailure?.paused) return { skip: 'paused' };
        if (a.reloadFailure?.nextRetryAt && a.reloadFailure.nextRetryAt > at) return { skip: 'backoff', nextRetryAt: a.reloadFailure.nextRetryAt };
      }
      // A stale lock means an earlier attempt may have reached Stripe. Reuse its sequence and amount so the
      // identical idempotency key returns that attempt's result instead of charging again.
      // After an unknown error the same key is retried too, so the same amount and card must be sent with it.
      const seq = stale ? stale.seq : (Number.isSafeInteger(a.reloadSeq) ? a.reloadSeq : 0);
      const retry = stale || (a.reloadFailure?.retry?.seq === seq ? a.reloadFailure.retry : null);
      const amount = retry ? retry.amountCents : a.autoReload.reloadAmountCents;
      const paymentMethodId = retry ? retry.paymentMethodId : a.autoReload.paymentMethodId;
      const reloadId = 'reload_' + seq;
      const idempotencyKey = 'mm_autoreload_' + uid + '_' + seq;
      const lock = { inFlight: true, reloadId, seq, amountCents: amount, paymentMethodId, idempotencyKey, startedAt: at };
      tx.set(account(uid), { reloadLock: lock, updatedAt: at }, { merge: true });
      tx.set(account(uid).collection('reloadHistory').doc(reloadId), {
        reloadId, seq, status: 'pending', amountCents: amount, currency: 'usd', idempotencyKey, trigger: stale ? 'stale_lock_retry' : 'low_balance',
        balanceBeforeCents: balance, startedAt: stale ? stale.startedAt : at, attemptedAt: at, failureRecordedAt: null,
      }, { merge: true });
      return { lock, customer: a.autoReload.stripeCustomerId };
    });
    if (claim.skip) return { triggered: false, reason: claim.skip, ...(claim.nextRetryAt ? { nextRetryAt: claim.nextRetryAt } : {}) };
    const { lock, customer } = claim;
    let pi;
    try {
      pi = await stripe.paymentIntents.create({
        amount: lock.amountCents,
        currency: 'usd',
        customer,
        payment_method: lock.paymentMethodId,
        off_session: true,
        confirm: true,
        description: DESCRIPTION,
        metadata: { platform: PLATFORM, purpose: 'usage_auto_reload', memberUid: uid, reloadId: lock.reloadId },
      }, { idempotencyKey: lock.idempotencyKey });
    } catch (error) {
      return applyFailure(uid, lock.reloadId, {
        definitive: isCardFailure(error) || isIdempotencyConflict(error),
        code: short(error?.decline_code || error?.code || error?.type || 'unavailable', 60),
        message: short(error?.message || 'The card could not be charged.'),
        paymentIntentId: error?.payment_intent?.id || error?.raw?.payment_intent?.id || null,
      });
    }
    if (pi?.status === 'succeeded') return applySuccess(uid, lock.reloadId, pi);
    if (pi?.status === 'processing') {
      await account(uid).collection('reloadHistory').doc(lock.reloadId).set({ status: 'processing', paymentIntentId: pi.id, updatedAt: now() }, { merge: true });
      return { triggered: true, status: 'processing', reloadId: lock.reloadId };
    }
    return applyFailure(uid, lock.reloadId, {
      definitive: true,
      code: pi?.status === 'requires_action' ? 'authentication_required' : short(pi?.last_payment_error?.decline_code || pi?.last_payment_error?.code || pi?.status || 'payment_failed', 60),
      message: short(pi?.last_payment_error?.message || 'The card needs attention before it can be charged.'),
      paymentIntentId: pi?.id || null,
    });
  }

  async function applySuccess(uid, reloadId, pi) {
    const audit = account(uid).collection('reloadHistory').doc(reloadId);
    return db.runTransaction(async (tx) => {
      const [snap, row] = await Promise.all([tx.get(account(uid)), tx.get(audit)]);
      if (!snap.exists || !row.exists) fail('failed-precondition', 'Reload record not found.');
      const r = row.data(), a = snap.data();
      if (r.status === 'succeeded') return { triggered: true, status: 'succeeded', duplicate: true, reloadId, creditBalanceCents: a.creditBalanceCents ?? 0 };
      if (pi.amount_received != null && pi.amount_received !== r.amountCents) fail('failed-precondition', 'Reload amount mismatch needs review.');
      const balance = (a.creditBalanceCents ?? 0) + r.amountCents;
      const update = { creditBalanceCents: balance, reloadFailure: null, lastReloadAt: now(), updatedAt: now() };
      if (a.reloadLock?.reloadId === reloadId) update.reloadLock = null;
      if ((a.reloadSeq ?? 0) <= r.seq) update.reloadSeq = r.seq + 1;
      tx.set(account(uid), update, { merge: true });
      tx.set(audit, { status: 'succeeded', paymentIntentId: pi.id, completedAt: now(), balanceAfterCents: balance }, { merge: true });
      return { triggered: true, status: 'succeeded', reloadId, amountCents: r.amountCents, creditBalanceCents: balance };
    });
  }

  async function applyFailure(uid, reloadId, { definitive, code, message, paymentIntentId }) {
    const audit = account(uid).collection('reloadHistory').doc(reloadId);
    const email = await safeEmail(uid);
    return db.runTransaction(async (tx) => {
      const [snap, row] = await Promise.all([tx.get(account(uid)), tx.get(audit)]);
      if (!snap.exists || !row.exists) fail('failed-precondition', 'Reload record not found.');
      const r = row.data(), a = snap.data(), at = now();
      if (r.status === 'succeeded') return { triggered: true, status: 'succeeded', duplicate: true, reloadId };
      if (r.status === 'failed' && r.failureRecordedAt) return { triggered: true, status: 'failed', duplicate: true, reloadId };
      const attempts = (a.reloadFailure?.attempts || 0) + 1;
      // Attempts 1-3 retry after 15 min, 1 hr and 6 hr. A fourth failure pauses retries until the card is updated.
      const paused = attempts > BACKOFF_MS.length;
      const reloadFailure = {
        attempts, code, message, reloadId, lastFailedAt: at, paused,
        nextRetryAt: paused ? null : at + BACKOFF_MS[attempts - 1],
        cardUpdateRequired: definitive || paused,
        retry: definitive ? null : { seq: r.seq, amountCents: r.amountCents, paymentMethodId: a.reloadLock?.reloadId === reloadId ? a.reloadLock.paymentMethodId : a.autoReload?.paymentMethodId },
      };
      const update = { reloadFailure, updatedAt: at };
      if (a.reloadLock?.reloadId === reloadId) update.reloadLock = null;
      // A card decline is final for this key: Stripe replays it for the same key, so the next try needs a new key.
      // Unknown errors keep the sequence so the retry reuses the key and learns the real result.
      if (definitive && (a.reloadSeq ?? 0) <= r.seq) update.reloadSeq = r.seq + 1;
      tx.set(account(uid), update, { merge: true });
      tx.set(audit, { status: 'failed', errorCode: code, errorMessage: message, paymentIntentId: paymentIntentId || null, definitive, failureRecordedAt: at }, { merge: true });
      const noteId = 'reload_failed_' + reloadId + '_' + attempts;
      const amount = (r.amountCents / 100).toFixed(2);
      const title = paused ? 'Auto-reload is paused: update your card' : 'Your usage credit auto-reload failed';
      const text = (paused
        ? `We tried to reload $${amount} of usage credit ${attempts} times and your card was not charged. Auto-reload is paused until you update your card.`
        : `We could not reload $${amount} of usage credit (${code}). ${definitive ? 'Please update your card.' : 'We will try again automatically.'} We will retry ${new Date(reloadFailure.nextRetryAt).toISOString().slice(0, 16).replace('T', ' ')} UTC.`)
        + ' Your active agents can finish their current task using a small grace buffer. Update your card anytime in Billing & Usage.';
      tx.set(account(uid).collection('notifications').doc(noteId), {
        type: 'auto_reload_failed', severity: paused || definitive ? 'action_needed' : 'warning', title, message: text,
        actionLabel: 'Update card', actionUrl: billingUrl, reloadId, attempts, read: false, resolved: false, createdAt: at,
      });
      tx.set(db.doc('mailQueue/' + hash(uid + ':' + noteId).slice(0, 40)), {
        platform: PLATFORM, uid, to: email, template: 'auto_reload_failed', status: 'queued', createdAt: at,
        message: { subject: title + ' — Money Masteries', text: text + '\n\n' + billingUrl },
        data: { reloadId, attempts, amountCents: r.amountCents, code, paused, nextRetryAt: reloadFailure.nextRetryAt, billingUrl },
      });
      return { triggered: true, status: 'failed', reloadId, code, attempts, paused, nextRetryAt: reloadFailure.nextRetryAt };
    });
  }

  async function safeEmail(uid) {
    if (!getUser) return null;
    try { return (await getUser(uid))?.email || null; } catch { return null; }
  }

  /* Webhook reconciliation for payment_intent.succeeded / payment_intent.payment_failed. Idempotent. */
  async function handleStripeEvent(event) {
    const pi = event?.data?.object;
    if (!pi || pi.metadata?.platform !== PLATFORM || pi.metadata?.purpose !== 'usage_auto_reload') return { handled: false };
    const uid = memberId(pi.metadata.memberUid), reloadId = String(pi.metadata.reloadId || '');
    if (!/^reload_[0-9]+$/.test(reloadId)) return { handled: false };
    const a = (await account(uid).get()).data();
    if (!a || a.autoReload?.stripeCustomerId !== (typeof pi.customer === 'string' ? pi.customer : pi.customer?.id)) fail('permission-denied', 'Reload customer mismatch.');
    if (event.type === 'payment_intent.succeeded') return { handled: true, ...(await applySuccess(uid, reloadId, pi)) };
    if (event.type === 'payment_intent.payment_failed') {
      const e = pi.last_payment_error || {};
      return { handled: true, ...(await applyFailure(uid, reloadId, { definitive: true, code: short(e.decline_code || e.code || 'payment_failed', 60), message: short(e.message || 'The card could not be charged.'), paymentIntentId: pi.id })) };
    }
    return { handled: false };
  }

  async function updateAutoReloadSettings(uid, { enabled, thresholdCents, reloadAmountCents } = {}) {
    memberId(uid);
    const config = await readDefaults(db);
    if (enabled !== undefined && typeof enabled !== 'boolean') fail('invalid-argument', 'Choose whether auto-reload is on or off.');
    if (thresholdCents !== undefined && !config.allowedThresholdsCents.includes(thresholdCents)) fail('invalid-argument', 'Choose one of the listed low-balance amounts.');
    if (reloadAmountCents !== undefined && !config.allowedReloadAmountsCents.includes(reloadAmountCents)) fail('invalid-argument', 'Choose one of the listed reload amounts.');
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(account(uid)), a = snap.exists ? snap.data() : null;
      if (!a || a.uid !== uid) fail('failed-precondition', 'Set up Billing & Usage first.');
      if (enabled === true && !hasCard(a)) fail('failed-precondition', 'Save a card before turning on auto-reload.');
      const before = a.autoReload || {};
      const autoReload = {
        ...before,
        enabled: enabled ?? !!before.enabled,
        thresholdCents: thresholdCents ?? before.thresholdCents ?? config.defaultThresholdCents,
        reloadAmountCents: reloadAmountCents ?? before.reloadAmountCents ?? config.defaultReloadAmountCents,
        graceBufferCents: before.graceBufferCents ?? config.defaultGraceBufferCents,
        updatedAt: now(),
      };
      tx.set(account(uid), { autoReload, updatedAt: now() }, { merge: true });
      tx.set(account(uid).collection('history').doc('settings_' + now() + '_' + hash(JSON.stringify(autoReload)).slice(0, 12)), {
        type: 'auto_reload_settings_updated',
        before: { enabled: !!before.enabled, thresholdCents: before.thresholdCents ?? null, reloadAmountCents: before.reloadAmountCents ?? null },
        after: { enabled: autoReload.enabled, thresholdCents: autoReload.thresholdCents, reloadAmountCents: autoReload.reloadAmountCents },
        at: now(),
      });
      return { enabled: autoReload.enabled, thresholdCents: autoReload.thresholdCents, reloadAmountCents: autoReload.reloadAmountCents };
    });
  }

  async function updateOwnerAutoReloadDefaults(adminUid, changes = {}) {
    const u = getUser && typeof adminUid === 'string' ? await getUser(adminUid).catch(() => null) : null;
    if (!u || u.disabled || u.uid !== OWNER_UID || adminUid !== OWNER_UID || u.emailVerified !== true || u.email !== OWNER_EMAIL) fail('permission-denied', 'Only the owner can change auto-reload defaults.');
    const current = await readDefaults(db);
    // { read: true } only returns the saved defaults so the owner panel can show them.
    if (changes.read === true) return current;
    const next = { ...current };
    const check = (key, bounds, label) => {
      if (changes[key] === undefined) return;
      if (!isInt(changes[key], bounds)) fail('invalid-argument', `${label} must be a whole number of cents from ${bounds[0]} to ${bounds[1]}.`);
      next[key] = changes[key];
    };
    check('defaultThresholdCents', BOUNDS.threshold, 'Default threshold');
    check('defaultReloadAmountCents', BOUNDS.reload, 'Default reload amount');
    check('defaultGraceBufferCents', BOUNDS.grace, 'Default grace buffer');
    for (const [key, bounds] of [['allowedThresholdsCents', BOUNDS.threshold], ['allowedReloadAmountsCents', BOUNDS.reload]]) {
      if (changes[key] === undefined) continue;
      if (!intList(changes[key], bounds)) fail('invalid-argument', 'Allowed amounts must be 1 to 10 whole-cent values within safe bounds.');
      next[key] = [...new Set(changes[key])].sort((x, y) => x - y);
    }
    if (!next.allowedThresholdsCents.includes(next.defaultThresholdCents)) fail('invalid-argument', 'The default threshold must be one of the allowed thresholds.');
    if (!next.allowedReloadAmountsCents.includes(next.defaultReloadAmountCents)) fail('invalid-argument', 'The default reload amount must be one of the allowed reload amounts.');
    const saved = { ...next, updatedAt: now(), updatedBy: adminUid };
    await db.doc(CONFIG_PATH).set(saved);
    return next;
  }

  async function getBillingOverview(uid) {
    memberId(uid);
    const [snap, config] = await Promise.all([account(uid).get(), readDefaults(db)]);
    const a = snap.exists ? snap.data() : {};
    const allowedOptions = { thresholdsCents: config.allowedThresholdsCents, reloadAmountsCents: config.allowedReloadAmountsCents };
    const docs = async (name, n) => (await account(uid).collection(name).orderBy(name === 'notifications' ? 'createdAt' : name === 'reloadHistory' ? 'startedAt' : 'at', 'desc').limit(n).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
    const [notes, history, reloads] = snap.exists ? await Promise.all([docs('notifications', 50), docs('history', 25), docs('reloadHistory', 10)]) : [[], [], []];
    const balance = Number.isSafeInteger(a.creditBalanceCents) ? a.creditBalanceCents : 0;
    const graceBufferCents = a.autoReload?.graceBufferCents ?? config.defaultGraceBufferCents;
    const f = a.reloadFailure;
    // Every field is listed by hand so nothing private (Stripe ids, keys, pricing internals) can leak.
    return {
      platform: PLATFORM,
      creditBalanceCents: balance,
      graceBufferCents,
      effectiveAvailableCents: balance + (graceActive(a, now()) ? graceBufferCents : 0),
      status: memberStatus(a),
      autoReload: {
        enabled: !!a.autoReload?.enabled,
        thresholdCents: a.autoReload?.thresholdCents ?? config.defaultThresholdCents,
        reloadAmountCents: a.autoReload?.reloadAmountCents ?? config.defaultReloadAmountCents,
        hasSavedCard: hasCard(a),
        cardBrand: a.autoReload?.cardBrand || null,
        cardLast4: a.autoReload?.cardLast4 || null,
        reloadInFlight: lockActive(a, now()),
      },
      reloadFailure: f ? {
        attempts: f.attempts, code: f.code || null, message: f.message || null, paused: !!f.paused, nextRetryAt: f.nextRetryAt || null,
        lastFailedAt: f.lastFailedAt || null, cardUpdatePrompt: 'Update your card in Billing & Usage so auto-reload can keep your agents running.',
      } : null,
      notifications: notes.filter((n) => !n.read && !n.resolved).map((n) => ({ id: n.id, type: n.type, severity: n.severity, title: n.title, message: n.message, actionLabel: n.actionLabel || null, actionUrl: n.actionUrl || null, createdAt: n.createdAt })),
      history: {
        reloads: reloads.map((r) => ({ id: r.id, status: r.status, amountCents: r.amountCents, errorCode: r.errorCode || null, startedAt: r.startedAt, completedAt: r.completedAt || null })),
        usage: history.filter((h) => h.type === 'usage_debit').map((h) => ({ id: h.id, amountCents: h.amountCents, description: h.description || '', balanceAfterCents: h.balanceAfterCents, at: h.at })),
      },
      allowedOptions,
    };
  }

  /* Swap the card auto-reload charges. Keeps enabled/threshold/amount (including a manual pause), clears the failure,
     backoff and retry state, and resolves open failure notifications. `source` makes a Checkout setup session idempotent. */
  async function applyCard(uid, { paymentMethodId, cardBrand, cardLast4, source = null }) {
    memberId(uid);
    if (typeof paymentMethodId !== 'string' || !/^pm_[A-Za-z0-9]+$/.test(paymentMethodId)) fail('invalid-argument', 'Choose a saved card.');
    const a = (await account(uid).get()).data();
    if (!a || a.uid !== uid || !a.autoReload?.stripeCustomerId) fail('failed-precondition', 'Join All-Access before saving a card for auto-reload.');
    if (source && a.autoReload.cardSessionId === source.sessionId) return { duplicate: true, cardBrand: a.autoReload.cardBrand || null, cardLast4: a.autoReload.cardLast4 || null };
    let brand = cardBrand ? short(cardBrand, 20) : null, last4 = /^[0-9]{4}$/.test(String(cardLast4 || '')) ? String(cardLast4) : null;
    if (stripe?.paymentMethods?.retrieve) {
      const pm = await stripe.paymentMethods.retrieve(paymentMethodId);
      const owner = typeof pm.customer === 'string' ? pm.customer : pm.customer?.id;
      if (owner !== a.autoReload.stripeCustomerId) fail('permission-denied', 'This card is not saved to your Money Masteries account.');
      brand = pm.card?.brand || brand;
      last4 = pm.card?.last4 || last4;
    }
    const open = await account(uid).collection('notifications').where('type', '==', 'auto_reload_failed').where('resolved', '==', false).get();
    const at = now(), sinceSeconds = source ? source.created : Math.floor(at / 1000);
    const out = await db.runTransaction(async (tx) => {
      const snap = await tx.get(account(uid)), cur = snap.exists ? snap.data() : null;
      if (!cur?.autoReload?.stripeCustomerId || cur.autoReload.stripeCustomerId !== a.autoReload.stripeCustomerId) fail('failed-precondition', 'Your auto-reload account changed. Please try again.');
      // The browser return and the webhook confirm the same session; only the first applies it.
      if (source && cur.autoReload.cardSessionId === source.sessionId) return { duplicate: true, cardBrand: cur.autoReload.cardBrand || null, cardLast4: cur.autoReload.cardLast4 || null };
      // An older setup session finishing after a newer card was saved must not roll the card back.
      if (source && Number.isFinite(cur.autoReload.cardSavedSince) && source.created < cur.autoReload.cardSavedSince) return { stale: true, cardBrand: cur.autoReload.cardBrand || null, cardLast4: cur.autoReload.cardLast4 || null };
      tx.set(account(uid), {
        autoReload: {
          ...cur.autoReload, paymentMethodId, cardBrand: brand, cardLast4: last4, cardUpdatedAt: at, updatedAt: at,
          cardSavedSince: sinceSeconds, cardSessionId: source ? source.sessionId : null,
        },
        reloadFailure: null,
        // A new card cannot reuse a key sent with the old card. A decline already moved the sequence on; an unknown
        // error left it in place for a same-card retry, so move it on here. Any earlier charge on that key is settled by payment_intent.succeeded.
        ...(cur.reloadFailure?.retry && cur.reloadSeq === cur.reloadFailure.retry.seq ? { reloadSeq: cur.reloadSeq + 1 } : {}),
        updatedAt: at,
      }, { merge: true });
      for (const d of open.docs) if (d.data().type === 'auto_reload_failed' && !d.data().resolved) tx.set(d.ref, { resolved: true, read: true, resolvedAt: at }, { merge: true });
      tx.set(account(uid).collection('history').doc('card_' + at + '_' + hash(source ? source.sessionId : paymentMethodId).slice(0, 12)), { type: 'card_updated', via: source ? 'checkout_setup' : 'saved_card', cardBrand: brand, cardLast4: last4, at });
      return { duplicate: false, cardBrand: brand, cardLast4: last4 };
    });
    if (out.duplicate || out.stale) return out;
    // Existing behaviour: with a working card, a balance already below the threshold is reloaded right away
    // (only when auto-reload is on; a manual pause is respected by maybeAutoReload).
    let reload = null;
    try { reload = await maybeAutoReload(uid); } catch (error) { reload = { triggered: false, reason: 'error', code: error.code || 'unavailable' }; }
    return { ...out, reload };
  }

  async function updateSavedCard(uid, { paymentMethodId, cardBrand, cardLast4 } = {}) {
    const out = await applyCard(uid, { paymentMethodId, cardBrand, cardLast4 });
    return { hasSavedCard: true, cardBrand: out.cardBrand, cardLast4: out.cardLast4, reload: out.reload || null };
  }

  /* Stripe Checkout in setup mode collects a new card on the auto-reload customer without charging it.
     successUrl/cancelUrl must already be validated against the allowed origins by the caller. */
  async function createCardUpdateSession(uid, { successUrl, cancelUrl } = {}) {
    memberId(uid);
    if (!stripe?.checkout?.sessions?.create) fail('failed-precondition', 'Card updates are awaiting billing configuration.');
    for (const u of [successUrl, cancelUrl]) if (typeof u !== 'string' || !/^https:\/\//.test(u)) fail('invalid-argument', 'Card update return address is not valid.');
    const a = (await account(uid).get()).data();
    if (!a || a.uid !== uid || a.platform !== PLATFORM || !a.autoReload?.stripeCustomerId) fail('failed-precondition', 'Join All-Access before saving a card for auto-reload.');
    const tags = { platform: PLATFORM, purpose: CARD_UPDATE_PURPOSE, memberUid: uid };
    const session = await stripe.checkout.sessions.create({
      mode: 'setup',
      customer: a.autoReload.stripeCustomerId,
      client_reference_id: uid,
      payment_method_types: ['card'],
      metadata: tags,
      setup_intent_data: { description: DESCRIPTION + ' card', metadata: tags },
      success_url: successUrl,
      cancel_url: cancelUrl,
    });
    return { url: session.url };
  }

  /* Verifies a finished setup session (browser return or checkout.session.completed) and swaps the card once. */
  async function confirmCardUpdateSession(uid, sessionId) {
    memberId(uid);
    if (typeof sessionId !== 'string' || !/^cs_[A-Za-z0-9_]{1,250}$/.test(sessionId)) fail('invalid-argument', 'Card update session is not valid.');
    if (!stripe?.checkout?.sessions?.retrieve) fail('failed-precondition', 'Card updates are awaiting billing configuration.');
    const s = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['setup_intent'] });
    const customer = typeof s?.customer === 'string' ? s.customer : s?.customer?.id;
    if (!s || s.mode !== 'setup' || s.metadata?.platform !== PLATFORM || s.metadata?.purpose !== CARD_UPDATE_PURPOSE) fail('failed-precondition', 'This is not a Money Masteries card update.');
    if (s.client_reference_id !== uid || s.metadata?.memberUid !== uid) fail('permission-denied', 'This card update belongs to a different account.');
    const a = (await account(uid).get()).data();
    if (!a || a.uid !== uid || !a.autoReload?.stripeCustomerId || customer !== a.autoReload.stripeCustomerId) fail('permission-denied', 'This card update belongs to a different account.');
    const si = s.setup_intent && typeof s.setup_intent === 'object' ? s.setup_intent : (s.setup_intent ? await stripe.setupIntents.retrieve(s.setup_intent) : null);
    if (s.status !== 'complete' || si?.status !== 'succeeded') fail('failed-precondition', 'The card update was not completed.');
    const siCustomer = typeof si.customer === 'string' ? si.customer : si.customer?.id;
    if (siCustomer && siCustomer !== customer) fail('permission-denied', 'This card update belongs to a different account.');
    const paymentMethodId = typeof si.payment_method === 'string' ? si.payment_method : si.payment_method?.id;
    const out = await applyCard(uid, { paymentMethodId, source: { sessionId: s.id, created: Number(s.created) || 0 } });
    // paymentMethodId/customerId are for the server (renewal card sync); member responses pick fields by hand.
    return { updated: !out.duplicate && !out.stale, duplicate: !!out.duplicate, stale: !!out.stale, cardBrand: out.cardBrand, cardLast4: out.cardLast4, reload: out.reload || null, paymentMethodId, customerId: customer };
  }

  /* checkout.session.completed for a card update. Other sessions are left to their own handlers. */
  async function handleCardUpdateEvent(event) {
    const x = event?.data?.object;
    if (event?.type !== 'checkout.session.completed' || x?.mode !== 'setup' || x.metadata?.platform !== PLATFORM || x.metadata?.purpose !== CARD_UPDATE_PURPOSE) return { handled: false };
    return { handled: true, ...(await confirmCardUpdateSession(x.client_reference_id || x.metadata.memberUid, x.id)) };
  }

  return {
    initializeAutoReloadFromCheckout, debitUsageCredit, maybeAutoReload, updateAutoReloadSettings, updateOwnerAutoReloadDefaults,
    getBillingOverview, updateSavedCard, createCardUpdateSession, confirmCardUpdateSession, handleCardUpdateEvent, handleStripeEvent, readDefaults: () => readDefaults(db), account,
  };
}

module.exports = {
  createAutoReload, readDefaults, normalizeConfig, DEFAULTS, BOUNDS, BACKOFF_MS, LOCK_STALE_MS, CONSENT_VERSION, CARD_UPDATE_PURPOSE, CONFIG_PATH, OWNER_UID, OWNER_EMAIL, PLATFORM,
};

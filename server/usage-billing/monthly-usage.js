'use strict';
/**
 * All-Access post-paid usage with a monthly usage minimum.
 *
 * New All-Access members pay $17/month (the Stripe subscription) plus their actual metered AI/automation usage.
 * Each membership period they are charged max(actual usage, minimum) for usage. A shortfall is a separate line,
 * "Usage minimum adjustment". Billing-exempt (owner/admin) accounts pay no usage and no minimum.
 *
 * Collection:
 * - Renewal: on `invoice.created` (billing_reason=subscription_cycle, status=draft) the closed period's usage and
 *   minimum adjustment are added as invoice items to the membership renewal invoice. Stripe charges the saved card
 *   with the $17 renewal and retries it with the subscription retry schedule (Smart Retries).
 * - Fallback: if the renewal invoice is no longer a draft (the webhook was late, or Stripe finalized it between two
 *   items), the remaining lines go on a separate usage invoice (charge_automatically, saved card, auto_advance).
 *   The sweeper also settles any period whose renewal was missed entirely.
 * - Final: when the subscription ends (`customer.subscription.deleted`) the last period is settled on a separate
 *   final invoice. The minimum applies to the final period, including a partial period ended early.
 *
 * Never double charge:
 * - Each period has one settlement record (usageAccounts/{uid}/usagePeriods/{periodKey}). Its amounts are frozen in a
 *   transaction before Stripe is called, and each line (usage, adjustment) moves pending -> attached exactly once,
 *   onto exactly one invoice.
 * - Every Stripe write uses a deterministic idempotency key derived from uid, period and invoice.
 * - Before a line falls back to a separate invoice, the renewal invoice's lines are checked for it.
 * - Webhook replays find the settled record and do nothing. A settlement in progress is locked; a stale lock is resumed
 *   with the same frozen amounts and keys.
 * - Usage recorded after a period was frozen rolls into the next period (see targetPeriodInTx).
 *
 * The minimum in effect for a period is fixed when that period opens (checkout for the first period, renewal for
 * later ones) and stored on the period record. Changing usageConfig/usageMinimum only affects periods that open
 * afterwards. If a period record somehow has no fixed minimum at settlement, the minimum in effect at settlement is
 * used and recorded (minimumSource: 'settlement').
 *
 * Data:
 *   usageConfig/usageMinimum                         { minimumCents, updatedAt, updatedBy }  owner-editable
 *   usageAccounts/{uid}.monthlyUsage                 model, consent, Stripe customer/subscription/card, current period
 *   usageAccounts/{uid}.usageHold                    unpaid usage invoice: paid agents are paused while active
 *   usageAccounts/{uid}/usagePeriods/{p_<start>}     accrual + settlement record per membership period
 *   usageAccounts/{uid}/events/{id}                  usage events (service.js record), with periodKey
 *   usageAccounts/{uid}/notifications/{id}           in-app notifications
 *   usageAccounts/{uid}/history/{id}                 audit events
 *   usageMonthlyCustomers/{customerId}               customer -> uid binding for webhooks
 *   usageInvoiceIndex/{invoiceId}                    invoice -> { uid, periodKey, kind } for invoice.paid / failed
 *   mailQueue/{id}                                   outgoing email requests
 */
const crypto = require('node:crypto');

const PLATFORM = 'money_masteries';
const MODEL = 'monthly_minimum_v1';
const OWNER_UID = 'Md5xBlA3DTV2RSAaftUEVzCNteI3';
const OWNER_EMAIL = 'reachdavid.work@gmail.com';
const USAGE_CONSENT_VERSION = 'mm-allaccess-usage-minimum-2026-12-28';
const DEFAULT_MINIMUM_CENTS = 3000;
const MINIMUM_BOUNDS = Object.freeze([0, 100000]);
const CONFIG_PATH = 'usageConfig/usageMinimum';
const CARD_PURPOSE = 'usage_card_update';
const INVOICE_PURPOSE = 'monthly_usage';
const NANO_CENT = 10000000;
const LOCK_STALE_MS = 10 * 60 * 1000;
// The sweeper waits this long after a period ends for the renewal invoice before billing the period separately.
const SETTLE_GRACE_MS = 6 * 60 * 60 * 1000;
// Our own retries for separate usage invoices (Stripe's automatic collection may retry too). Then the card must be updated.
const RETRY_MS = Object.freeze([24 * 3600000, 72 * 3600000, 120 * 3600000]);
const FINAL_STATES = Object.freeze(['invoiced', 'paid', 'payment_failed', 'exempt', 'no_charge']);
const LANGS = ['en', 'es', 'pt'];
const LABELS = Object.freeze({
  en: { usage: 'AI & automation usage', adjustment: 'Usage minimum adjustment', invoice: 'Money Masteries monthly usage', final: 'Money Masteries final usage' },
  es: { usage: 'Uso de IA y automatización', adjustment: 'Ajuste por mínimo de uso', invoice: 'Uso mensual de Money Masteries', final: 'Uso final de Money Masteries' },
  pt: { usage: 'Uso de IA e automação', adjustment: 'Ajuste pelo mínimo de uso', invoice: 'Uso mensal da Money Masteries', final: 'Uso final da Money Masteries' },
});

const hash = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const fail = (code, message) => { const e = new Error(message); e.code = code; throw e; };
const idOf = (v) => (typeof v === 'string' ? v : v?.id || null);
const short = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const langOf = (v) => (LANGS.includes(v) ? v : 'en');
function memberId(v) {
  if (typeof v !== 'string' || !v || v.length > 128 || !/^[-a-zA-Z0-9_]+$/.test(v)) fail('invalid-argument', 'Invalid member.');
  return v;
}
const periodKey = (startSec) => 'p_' + startSec;
const validMinimum = (v) => Number.isSafeInteger(v) && v >= MINIMUM_BOUNDS[0] && v <= MINIMUM_BOUNDS[1];

/* The usage charge for one period: max(actual usage, minimum). Exempt accounts pay nothing. */
function minimumCharge({ usageCents, minimumCents, exempt = false }) {
  if (exempt) return { usageCents: 0, minimumCents: 0, adjustmentCents: 0, totalCents: 0, exempt: true };
  const usage = Math.max(0, Math.floor(Number(usageCents) || 0)), minimum = Math.max(0, Math.floor(Number(minimumCents) || 0));
  const adjustment = Math.max(0, minimum - usage);
  return { usageCents: usage, minimumCents: minimum, adjustmentCents: adjustment, totalCents: usage + adjustment, exempt: false };
}

const isMonthlyMember = (a) => !!(a && a.platform === PLATFORM && a.monthlyUsage?.model === MODEL && a.monthlyUsage.consentVersion);
const isExemptAccount = (uid, a) => !!a && a.uid === uid && a.platform === PLATFORM && (a.billingExempt === true || uid === OWNER_UID);
const holdActive = (a) => !!a?.usageHold?.active;

/* Stripe errors that mean the card itself was refused. */
function isCardFailure(error) {
  return error?.type === 'StripeCardError' || error?.type === 'card_error' || error?.rawType === 'card_error'
    || ['card_declined', 'authentication_required', 'expired_card', 'incorrect_cvc', 'insufficient_funds', 'invoice_payment_intent_requires_action'].includes(error?.code);
}

async function readMinimum(db) {
  const snap = await db.doc(CONFIG_PATH).get();
  const v = snap.exists ? snap.data()?.minimumCents : undefined;
  return validMinimum(v) ? v : DEFAULT_MINIMUM_CENTS;
}

/**
 * Inside a service.js record() transaction: which period a usage event belongs to. Only reads (all reads must precede
 * writes). The event goes to the period containing `atMs`; once a period is frozen (anything but 'open'), later events
 * roll into the next period. Returns { ref, key, start, data }.
 */
async function targetPeriodInTx(tx, accountRef, a, atMs) {
  const mu = a.monthlyUsage || {}, at = Math.floor(atMs / 1000);
  let cur = mu.currentPeriod;
  if (!cur || !Number.isSafeInteger(cur.start)) cur = { start: Math.floor(atMs / 1000), end: null };
  let start = cur.end && at >= cur.end ? cur.end : cur.start;
  // A member whose membership ended: late receipts go after the final period, settled later as late usage.
  if (mu.status === 'ended' && mu.finalPeriod?.end) start = Math.max(start, mu.finalPeriod.end);
  for (let i = 0; i < 6; i++) {
    const ref = accountRef.collection('usagePeriods').doc(periodKey(start));
    const snap = await tx.get(ref), data = snap.exists ? snap.data() : null;
    if (!data || data.state === 'open' || !data.state) return { ref, key: periodKey(start), start, data };
    if (!Number.isSafeInteger(data.end) || data.end <= start) break;
    start = data.end;
  }
  fail('failed-precondition', 'The usage period could not be identified. Billing needs review.');
}

function createMonthlyUsage({ db, stripe, now = Date.now, getUser, appUrl = 'https://www.moneymasteries.com' }) {
  const account = (uid) => db.doc('usageAccounts/' + memberId(uid));
  const periodRef = (uid, key) => account(uid).collection('usagePeriods').doc(key);
  const billingUrl = appUrl + '/?billing=usage';
  const key = (...parts) => 'mm_mu_' + parts.join('_');

  async function safeEmail(uid) {
    if (!getUser) return null;
    try { return (await getUser(uid))?.email || null; } catch { return null; }
  }

  async function isMember(uid) { return isMonthlyMember((await account(uid).get()).data()); }

  /* ── Enrollment ─────────────────────────────────────────────────────── */

  /* After a paid All-Access checkout with usage consent. Idempotent per checkout session (browser return + webhook). */
  async function enrollFromCheckout({ uid, stripeCustomerId, subscriptionId, paymentMethodId, cardBrand, cardLast4, consentVersion, checkoutSessionId, periodStart, periodEnd, lang }) {
    memberId(uid);
    if (typeof stripeCustomerId !== 'string' || !/^cus_[A-Za-z0-9]+$/.test(stripeCustomerId)) fail('invalid-argument', 'A saved Stripe customer is required.');
    if (typeof subscriptionId !== 'string' || !/^sub_[A-Za-z0-9]+$/.test(subscriptionId)) fail('invalid-argument', 'The membership subscription is required.');
    if (paymentMethodId != null && (typeof paymentMethodId !== 'string' || !/^pm_[A-Za-z0-9]+$/.test(paymentMethodId))) fail('invalid-argument', 'The saved card is not valid.');
    if (typeof consentVersion !== 'string' || !consentVersion) fail('failed-precondition', 'Usage billing consent is required.');
    if (!Number.isSafeInteger(periodStart) || !Number.isSafeInteger(periodEnd) || periodEnd <= periodStart) fail('failed-precondition', 'The membership period could not be read.');
    const minimumCents = await readMinimum(db);
    const pKey = periodKey(periodStart);
    return db.runTransaction(async (tx) => {
      const [snap, pSnap] = await Promise.all([tx.get(account(uid)), tx.get(periodRef(uid, pKey))]);
      const old = snap.exists ? snap.data() : null, at = now();
      if (old?.monthlyUsage?.checkoutSessionId && old.monthlyUsage.checkoutSessionId === checkoutSessionId) return { duplicate: true };
      // A second, later checkout (rejoin after an ended membership) starts a new period; an active one is kept.
      if (isMonthlyMember(old) && old.monthlyUsage.status === 'active' && old.monthlyUsage.subscriptionId === subscriptionId) return { duplicate: true };
      const monthlyUsage = {
        model: MODEL, status: 'active', consentVersion, consentedAt: at, checkoutSessionId: checkoutSessionId || null, lang: langOf(lang),
        stripeCustomerId, subscriptionId, paymentMethodId: paymentMethodId || null,
        cardBrand: cardBrand ? short(cardBrand, 20) : null, cardLast4: /^[0-9]{4}$/.test(String(cardLast4 || '')) ? String(cardLast4) : null,
        currentPeriod: { key: pKey, start: periodStart, end: periodEnd }, previousPeriod: null, finalPeriod: null, endedAt: null, updatedAt: at,
      };
      tx.set(account(uid), {
        uid, platform: PLATFORM, monthlyUsage, usageHold: null,
        // Remember any metered usage the old meter had not been sent yet, for manual reconciliation. It is not metered again.
        ...(old && (old.accruedNanoUsd || 0) > (old.submittedCents || 0) * NANO_CENT ? { legacyUnsubmittedNanoUsd: (old.accruedNanoUsd || 0) - (old.submittedCents || 0) * NANO_CENT } : {}),
        updatedAt: at,
      }, { merge: true });
      const p = pSnap.exists ? pSnap.data() : {};
      tx.set(periodRef(uid, pKey), {
        key: pKey, start: periodStart, end: periodEnd, state: p.state || 'open', accruedNanoUsd: p.accruedNanoUsd || 0, eventCount: p.eventCount || 0,
        minimumCents: validMinimum(p.minimumCents) ? p.minimumCents : minimumCents, minimumFixedAt: p.minimumFixedAt || at, minimumSource: p.minimumSource || 'period_start',
        updatedAt: at,
      }, { merge: true });
      tx.set(db.doc('usageMonthlyCustomers/' + stripeCustomerId), { uid, platform: PLATFORM, subscriptionId, updatedAt: at }, { merge: true });
      tx.set(account(uid).collection('history').doc('usage_enrolled_' + hash(checkoutSessionId || subscriptionId).slice(0, 32)), {
        type: 'usage_billing_enrolled', model: MODEL, consentVersion, minimumCents, at,
      });
      return { duplicate: false, monthlyUsage };
    });
  }

  /* A new membership period started (renewal). Fixes the minimum for that period. Idempotent and only moves forward. */
  async function openPeriod(uid, { start, end }) {
    if (!Number.isSafeInteger(start)) return { opened: false };
    const minimumCents = await readMinimum(db);
    const pKey = periodKey(start);
    return db.runTransaction(async (tx) => {
      const [snap, pSnap] = await Promise.all([tx.get(account(uid)), tx.get(periodRef(uid, pKey))]);
      const a = snap.exists ? snap.data() : null, at = now();
      if (!isMonthlyMember(a)) return { opened: false };
      const mu = a.monthlyUsage, cur = mu.currentPeriod || {};
      const p = pSnap.exists ? pSnap.data() : {};
      const periodRow = {
        key: pKey, start, ...(Number.isSafeInteger(end) ? { end } : {}), state: p.state || 'open', accruedNanoUsd: p.accruedNanoUsd || 0, eventCount: p.eventCount || 0,
        minimumCents: validMinimum(p.minimumCents) ? p.minimumCents : minimumCents, minimumFixedAt: p.minimumFixedAt || at, minimumSource: p.minimumSource || 'period_start', updatedAt: at,
      };
      if (cur.start === start) {
        if (Number.isSafeInteger(end) && cur.end !== end) tx.set(account(uid), { monthlyUsage: { ...mu, currentPeriod: { ...cur, end }, updatedAt: at } }, { merge: true });
        tx.set(periodRef(uid, pKey), periodRow, { merge: true });
        return { opened: false, current: true };
      }
      if (Number.isSafeInteger(cur.start) && start < cur.start) return { opened: false, stale: true };
      tx.set(account(uid), { monthlyUsage: { ...mu, previousPeriod: cur.start ? { key: cur.key || periodKey(cur.start), start: cur.start, end: cur.end ?? start } : null, currentPeriod: { key: pKey, start, end: Number.isSafeInteger(end) ? end : null }, updatedAt: at } }, { merge: true });
      tx.set(periodRef(uid, pKey), periodRow, { merge: true });
      return { opened: true, key: pKey, minimumCents: periodRow.minimumCents };
    });
  }

  /* ── Settlement ─────────────────────────────────────────────────────── */

  /* Freeze a period's amounts once. Returns the frozen record, or { done } when it was already settled. */
  async function claimPeriod(uid, pKey, { start, end, kind, plan, renewalInvoiceId = null, applyMinimum = true }) {
    const configMinimum = await readMinimum(db);
    return db.runTransaction(async (tx) => {
      const [snap, pSnap] = await Promise.all([tx.get(account(uid)), tx.get(periodRef(uid, pKey))]);
      const a = snap.exists ? snap.data() : null, at = now();
      if (!isMonthlyMember(a)) return { done: true, reason: 'not_monthly' };
      const p = pSnap.exists ? pSnap.data() : null;
      if (p && FINAL_STATES.includes(p.state)) return { done: true, duplicate: true, period: p };
      if (p?.state === 'settling') {
        if (p.lock && at - (p.lock.startedAt || 0) < LOCK_STALE_MS) fail('aborted', 'This usage period is being settled. Retry shortly.');
        tx.set(periodRef(uid, pKey), { lock: { startedAt: at } }, { merge: true });
        return { resumed: true, period: { ...p, lock: { startedAt: at } }, account: a };
      }
      const pEnd = Number.isSafeInteger(end) ? end : p?.end;
      const nextKey = Number.isSafeInteger(pEnd) ? periodKey(pEnd) : null;
      const nSnap = nextKey && nextKey !== pKey ? await tx.get(periodRef(uid, nextKey)) : null;
      const accrued = p?.accruedNanoUsd || 0, usageCents = Math.floor(accrued / NANO_CENT), carry = accrued - usageCents * NANO_CENT;
      const fixed = validMinimum(p?.minimumCents);
      const minimumCents = applyMinimum ? (fixed ? p.minimumCents : configMinimum) : 0;
      const exempt = isExemptAccount(uid, a);
      const settlement = { ...minimumCharge({ usageCents, minimumCents, exempt }), accruedNanoUsd: accrued, carryNanoUsd: exempt ? 0 : carry, minimumApplied: !!applyMinimum, frozenAt: at };
      const lines = {};
      if (settlement.usageCents > 0) lines.usage = { state: 'pending', amountCents: settlement.usageCents };
      if (settlement.adjustmentCents > 0) lines.adjustment = { state: 'pending', amountCents: settlement.adjustmentCents };
      const state = exempt ? 'exempt' : settlement.totalCents === 0 ? 'no_charge' : 'settling';
      const row = {
        key: pKey, start: Number.isSafeInteger(start) ? start : p?.start ?? null, end: pEnd ?? null, kind, plan, renewalInvoiceId,
        accruedNanoUsd: accrued, eventCount: p?.eventCount || 0, minimumCents: fixed ? p.minimumCents : minimumCents,
        minimumFixedAt: p?.minimumFixedAt || at, minimumSource: fixed ? (p.minimumSource || 'period_start') : 'settlement',
        settlement, lines, invoices: {}, state, lock: state === 'settling' ? { startedAt: at } : null, updatedAt: at,
        ...(state !== 'settling' ? { settledAt: at } : {}),
      };
      tx.set(periodRef(uid, pKey), row, { merge: true });
      // Sub-cent remainders carry into the next period so nothing is lost or rounded up.
      if (settlement.carryNanoUsd > 0 && nextKey && nextKey !== pKey) {
        const n = nSnap?.exists ? nSnap.data() : null;
        if (!n || !n.state || n.state === 'open') tx.set(periodRef(uid, nextKey), { key: nextKey, start: pEnd, state: 'open', accruedNanoUsd: (n?.accruedNanoUsd || 0) + settlement.carryNanoUsd, eventCount: n?.eventCount || 0, updatedAt: at }, { merge: true });
      }
      tx.set(account(uid).collection('history').doc('period_' + pKey + '_' + kind), { type: 'usage_period_frozen', periodKey: pKey, kind, ...settlement, at });
      if (state !== 'settling') return { done: true, period: row };
      return { claimed: true, period: row, account: a };
    });
  }

  async function markLine(uid, pKey, line, patch) {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(periodRef(uid, pKey)), p = snap.data();
      tx.set(periodRef(uid, pKey), { lines: { ...p.lines, [line]: { ...p.lines[line], ...patch } }, updatedAt: now() }, { merge: true });
    });
  }

  function lineDescription(lang, line, p, kind) {
    const L = LABELS[langOf(lang)];
    const fmt = (s) => (Number.isSafeInteger(s) ? new Date(s * 1000).toISOString().slice(0, 10) : '');
    const range = p.start && p.end ? ` (${fmt(p.start)} – ${fmt(p.end)})` : '';
    return (line === 'usage' ? L.usage : L.adjustment) + range;
  }

  function itemParams(uid, mu, p, line, invoiceId, kind) {
    return {
      customer: mu.stripeCustomerId, invoice: invoiceId, amount: p.lines[line].amountCents, currency: 'usd',
      description: lineDescription(mu.lang, line, p, kind),
      ...(Number.isSafeInteger(p.start) && Number.isSafeInteger(p.end) && p.end > p.start ? { period: { start: p.start, end: p.end } } : {}),
      metadata: { platform: PLATFORM, purpose: INVOICE_PURPOSE, memberUid: uid, periodKey: p.key, line, kind },
    };
  }

  const isNotDraftError = (e) => ['invoice_not_editable', 'invoice_already_finalized', 'invoice_not_draft'].includes(e?.code)
    || ((e?.type === 'StripeInvalidRequestError' || e?.type === 'invalid_request_error') && /draft|finali[sz]ed|not editable|cannot be modified/i.test(String(e?.message || '')));

  /* Lines of ours already on an invoice (found by metadata or by the item id we saved). */
  async function linesOnInvoice(invoiceId, p) {
    const found = {};
    try {
      const list = stripe.invoices.listLineItems ? await stripe.invoices.listLineItems(invoiceId, { limit: 100 }) : null;
      for (const l of list?.data || []) {
        const m = l.metadata || {}, item = idOf(l.invoice_item) || idOf(l.parent?.invoice_item_details?.invoice_item);
        for (const name of ['usage', 'adjustment']) {
          if ((m.periodKey === p.key && m.line === name && m.platform === PLATFORM) || (item && p.lines?.[name]?.itemId === item)) found[name] = item || true;
        }
      }
    } catch { /* a failed lookup must not allow a duplicate: callers treat it as unknown */ throw Object.assign(new Error('The renewal invoice could not be checked. Retry shortly.'), { code: 'unavailable' }); }
    return found;
  }

  async function indexInvoice(uid, invoiceId, pKey, kind) {
    await db.doc('usageInvoiceIndex/' + invoiceId).set({ uid, platform: PLATFORM, periodKey: pKey, kind, at: now() }, { merge: true });
  }

  /* Attach pending lines to the renewal invoice while it is a draft. Returns the names still pending. */
  async function attachToRenewal(uid, mu, p, invoiceId) {
    let invoice;
    try { invoice = await stripe.invoices.retrieve(invoiceId); } catch { invoice = null; }
    if (!invoice) fail('unavailable', 'The renewal invoice could not be read. Retry shortly.');
    if (idOf(invoice.customer) !== mu.stripeCustomerId) fail('permission-denied', 'Renewal invoice customer mismatch.');
    const pending = () => ['usage', 'adjustment'].filter((n) => p.lines[n] && p.lines[n].state === 'pending');
    if (invoice.status === 'draft') {
      for (const name of pending()) {
        try {
          const item = await stripe.invoiceItems.create(itemParams(uid, mu, p, name, invoiceId, p.kind), { idempotencyKey: key(uid, p.key, name, 'on', invoiceId) });
          await indexInvoice(uid, invoiceId, p.key, 'renewal');
          p.lines[name] = { ...p.lines[name], state: 'attached', invoiceId, itemId: item.id, via: 'renewal_invoice' };
          await markLine(uid, p.key, name, p.lines[name]);
        } catch (e) {
          if (!isNotDraftError(e)) throw e;
          break; // finalized between two items: the rest go on a separate invoice
        }
      }
    }
    // Draft window missed for some lines: make sure none of them actually reached the renewal invoice before falling back.
    if (pending().length) {
      const found = await linesOnInvoice(invoiceId, p);
      for (const name of pending()) if (found[name]) {
        p.lines[name] = { ...p.lines[name], state: 'attached', invoiceId, itemId: typeof found[name] === 'string' ? found[name] : p.lines[name].itemId || null, via: 'renewal_invoice' };
        await markLine(uid, p.key, name, p.lines[name]);
        await indexInvoice(uid, invoiceId, p.key, 'renewal');
      }
    }
    return { invoice, pending: pending() };
  }

  /* Separate usage invoice on the saved card for the lines still pending. */
  async function attachSeparate(uid, mu, p) {
    const pending = ['usage', 'adjustment'].filter((n) => p.lines[n] && p.lines[n].state === 'pending');
    let invoiceId = p.separateInvoiceId || null, invoice = null;
    if (!pending.length && !invoiceId) return { invoice: null };
    const L = LABELS[langOf(mu.lang)];
    if (!invoiceId) {
      invoice = await stripe.invoices.create({
        customer: mu.stripeCustomerId, collection_method: 'charge_automatically', auto_advance: false, currency: 'usd',
        pending_invoice_items_behavior: 'exclude', ...(mu.paymentMethodId ? { default_payment_method: mu.paymentMethodId } : {}),
        description: p.kind === 'final' ? L.final : L.invoice,
        metadata: { platform: PLATFORM, purpose: INVOICE_PURPOSE, memberUid: uid, periodKey: p.key, kind: p.kind },
      }, { idempotencyKey: key(uid, p.key, 'separate_invoice') });
      invoiceId = invoice.id;
      // Saved before any item so a retry reuses this invoice instead of creating another.
      await db.runTransaction(async (tx) => { await tx.get(periodRef(uid, p.key)); tx.set(periodRef(uid, p.key), { separateInvoiceId: invoiceId, updatedAt: now() }, { merge: true }); });
      p.separateInvoiceId = invoiceId;
      await indexInvoice(uid, invoiceId, p.key, 'separate');
    } else {
      invoice = await stripe.invoices.retrieve(invoiceId);
    }
    if (pending.length && invoice.status !== 'draft') {
      // Our separate invoice was finalized without these lines (should not happen). Never guess: check, then stop for review.
      const found = await linesOnInvoice(invoiceId, p);
      for (const name of pending) if (found[name]) { p.lines[name] = { ...p.lines[name], state: 'attached', invoiceId, via: 'separate_invoice' }; await markLine(uid, p.key, name, p.lines[name]); }
      if (['usage', 'adjustment'].some((n) => p.lines[n]?.state === 'pending')) fail('failed-precondition', 'A usage invoice was finalized without all of its lines. Billing needs review.');
    }
    for (const name of pending) {
      if (p.lines[name].state !== 'pending') continue;
      const item = await stripe.invoiceItems.create(itemParams(uid, mu, p, name, invoiceId, p.kind), { idempotencyKey: key(uid, p.key, name, 'on', invoiceId) });
      p.lines[name] = { ...p.lines[name], state: 'attached', invoiceId, itemId: item.id, via: 'separate_invoice' };
      await markLine(uid, p.key, name, p.lines[name]);
    }
    if (invoice.status === 'draft') invoice = await stripe.invoices.finalizeInvoice(invoiceId, { auto_advance: true }, { idempotencyKey: key(uid, p.key, 'finalize', invoiceId) });
    return { invoice };
  }

  /* Settle one period: freeze, attach to the renewal invoice (draft) or a separate invoice, then mark invoiced. */
  async function settlePeriod(uid, pKey, { kind = 'renewal', start, end, renewalInvoice = null, applyMinimum = true } = {}) {
    memberId(uid);
    const renewalId = renewalInvoice ? idOf(renewalInvoice) : null;
    const plan = renewalId && (typeof renewalInvoice !== 'object' || renewalInvoice.status === 'draft') ? 'renewal_invoice' : 'separate_invoice';
    const claim = await claimPeriod(uid, pKey, { start, end, kind, plan, renewalInvoiceId: plan === 'renewal_invoice' ? renewalId : null, applyMinimum });
    if (claim.done) return { settled: true, duplicate: !!claim.duplicate, state: claim.period?.state || null, reason: claim.reason || null };
    const p = { ...claim.period, lines: { ...claim.period.lines } };
    const mu = (claim.account || (await account(uid).get()).data()).monthlyUsage;
    const invoices = {};
    if (p.plan === 'renewal_invoice' && p.renewalInvoiceId) {
      const r = await attachToRenewal(uid, mu, p, p.renewalInvoiceId);
      if (['usage', 'adjustment'].some((n) => p.lines[n]?.invoiceId === p.renewalInvoiceId)) invoices[p.renewalInvoiceId] = r.invoice.status === 'paid' ? 'paid' : 'open';
    } else if (p.renewalInvoiceId) {
      // Resumed after a fallback was decided: still record lines that reached the renewal invoice.
      if (['usage', 'adjustment'].some((n) => p.lines[n]?.invoiceId === p.renewalInvoiceId)) invoices[p.renewalInvoiceId] = 'open';
    }
    let separate = null;
    if (['usage', 'adjustment'].some((n) => p.lines[n]?.state === 'pending') || p.separateInvoiceId) {
      separate = (await attachSeparate(uid, mu, p)).invoice;
      if (separate) invoices[separate.id] = separate.status === 'paid' ? 'paid' : 'open';
    }
    const collection = Object.keys(invoices).length > 1 ? 'mixed' : separate ? 'separate_invoice' : 'renewal_invoice';
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(periodRef(uid, pKey)), cur = snap.data();
      if (FINAL_STATES.includes(cur.state)) return;
      const merged = { ...invoices, ...(cur.invoices || {}) };
      const allPaid = Object.values(merged).length && Object.values(merged).every((v) => v === 'paid');
      tx.set(periodRef(uid, pKey), { state: allPaid ? 'paid' : 'invoiced', invoices: merged, collection, lock: null, settledAt: now(), ...(allPaid ? { paidAt: now() } : {}), updatedAt: now() }, { merge: true });
    });
    // Every invoice holding our lines is indexed for invoice.paid / payment_failed (again after a crash; the write is idempotent).
    for (const invoiceId of Object.keys(invoices)) await indexInvoice(uid, invoiceId, pKey, separate && invoiceId === separate.id ? 'separate' : 'renewal');
    // Separate invoices are charged right away; renewal invoices are charged by Stripe with the $17 renewal.
    // A non-card error here is left to Stripe's automatic collection (auto_advance) and the webhooks.
    if (separate && separate.status === 'open') { try { await payInvoice(uid, separate.id, { attempt: 0 }); } catch { /* reported by invoice.* webhooks */ } }
    return { settled: true, state: (await periodRef(uid, pKey).get()).data().state, collection, invoiceIds: Object.keys(invoices) };
  }

  /* ── Payment outcome ────────────────────────────────────────────────── */

  async function payInvoice(uid, invoiceId, { attempt = 0, paymentMethodId = null } = {}) {
    try {
      const inv = await stripe.invoices.pay(invoiceId, paymentMethodId ? { payment_method: paymentMethodId } : {}, { idempotencyKey: key(uid, 'pay', invoiceId, attempt) });
      if (inv?.status === 'paid') return markInvoice(uid, invoiceId, 'paid');
      return { status: inv?.status || 'open' };
    } catch (error) {
      // Already paid (a parallel retry or Stripe's own attempt): read the truth.
      let inv = null;
      try { inv = await stripe.invoices.retrieve(invoiceId); } catch { inv = null; }
      if (inv?.status === 'paid') return markInvoice(uid, invoiceId, 'paid');
      if (isCardFailure(error)) return markInvoice(uid, invoiceId, 'failed', { code: short(error?.decline_code || error?.code || 'payment_failed', 60), message: short(error?.message || 'The card could not be charged.'), attemptKey: 'pay_' + attempt });
      throw error;
    }
  }

  /* invoice.paid / invoice.payment_failed / our own pay attempts. Idempotent per invoice and attempt. */
  async function markInvoice(uid, invoiceId, outcome, { code = null, message = null, attemptKey = null } = {}) {
    const idx = (await db.doc('usageInvoiceIndex/' + invoiceId).get()).data();
    if (!idx || idx.uid !== uid) return { handled: false };
    const pKey = idx.periodKey, email = outcome === 'failed' ? await safeEmail(uid) : null;
    const open = outcome === 'paid' ? await account(uid).collection('notifications').where('type', '==', 'usage_payment_failed').where('resolved', '==', false).get() : null;
    return db.runTransaction(async (tx) => {
      const noteId = outcome === 'failed' ? 'usage_failed_' + invoiceId + '_' + hash(attemptKey || 'x').slice(0, 10) : null;
      const mailRef = noteId ? db.doc('mailQueue/' + hash(uid + ':' + noteId).slice(0, 40)) : null;
      const [snap, pSnap, mailSnap] = await Promise.all([tx.get(account(uid)), tx.get(periodRef(uid, pKey)), mailRef ? tx.get(mailRef) : Promise.resolve(null)]);
      const a = snap.data(), p = pSnap.data(), at = now();
      if (!a || !p) return { handled: false };
      const invoices = { ...(p.invoices || {}) };
      if (invoices[invoiceId] === 'paid') return { handled: true, duplicate: true, status: 'paid' };
      invoices[invoiceId] = outcome === 'paid' ? 'paid' : 'failed';
      const allPaid = Object.values(invoices).every((v) => v === 'paid');
      tx.set(periodRef(uid, pKey), { invoices, state: allPaid ? 'paid' : outcome === 'failed' ? 'payment_failed' : p.state === 'settling' ? 'settling' : 'invoiced', ...(allPaid ? { paidAt: at } : {}), ...(outcome === 'failed' ? { failedAt: at, failureCode: code } : {}), updatedAt: at }, { merge: true });
      const amountCents = (p.settlement?.totalCents) || 0;
      if (outcome === 'paid') {
        // Unpause when no other usage invoice is unpaid.
        const hold = a.usageHold;
        if (hold?.active && (hold.invoiceId === invoiceId || hold.periodKey === pKey) && allPaid) {
          tx.set(account(uid), { usageHold: null, updatedAt: at }, { merge: true });
          for (const d of open?.docs || []) if (d.data().type === 'usage_payment_failed' && !d.data().resolved) tx.set(d.ref, { resolved: true, read: true, resolvedAt: at }, { merge: true });
          tx.set(account(uid).collection('history').doc('usage_paid_' + invoiceId), { type: 'usage_payment_recovered', periodKey: pKey, invoiceId, at });
        }
        return { handled: true, status: 'paid', periodKey: pKey };
      }
      const prev = a.usageHold?.active && a.usageHold.invoiceId === invoiceId ? a.usageHold : null;
      // Our own pay call and Stripe's invoice.payment_failed report the same failed attempt: notify once.
      if (prev && (prev.lastAttemptKey === attemptKey || at - (prev.lastFailedAt || 0) < 10 * 60 * 1000)) return { handled: true, duplicate: true, status: 'failed', attempts: prev.attempts };
      const attempts = (prev?.attempts || 0) + 1;
      // Renewal invoices are retried by Stripe (subscription retry schedule). Separate invoices also get our retries.
      const ours = idx.kind === 'separate';
      const exhausted = ours && attempts > RETRY_MS.length;
      const hold = {
        active: true, periodKey: pKey, invoiceId, kind: idx.kind, since: prev?.since || at, attempts, lastAttemptKey: attemptKey,
        code: code || null, message: message || null, amountCents, lastFailedAt: at,
        nextRetryAt: ours && !exhausted ? at + RETRY_MS[Math.min(attempts, RETRY_MS.length) - 1] : null,
        retryBy: ours ? 'money_masteries' : 'stripe', cardUpdateRequired: exhausted || isCardCode(code),
      };
      tx.set(account(uid), { usageHold: hold, updatedAt: at }, { merge: true });
      const amount = (amountCents / 100).toFixed(2);
      const title = 'Your monthly usage payment didn’t go through';
      const text = `We couldn’t charge $${amount} for your Money Masteries usage${code ? ` (${code})` : ''}. Your paid AI agents are paused until it is paid. `
        + (hold.nextRetryAt ? `We will try again automatically on ${new Date(hold.nextRetryAt).toISOString().slice(0, 16).replace('T', ' ')} UTC. ` : hold.retryBy === 'stripe' ? 'Stripe will retry the charge automatically. ' : '')
        + 'Update your card in Billing & Usage to pay it now.';
      tx.set(account(uid).collection('notifications').doc(noteId), {
        type: 'usage_payment_failed', severity: 'action_needed', title, message: text, actionLabel: 'Update card', actionUrl: billingUrl,
        periodKey: pKey, invoiceId, attempts, read: false, resolved: false, createdAt: at,
      });
      if (!mailSnap?.exists) tx.set(mailRef, {
        platform: PLATFORM, uid, to: email, template: 'usage_payment_failed', status: 'queued', createdAt: at,
        message: { subject: title + ' — Money Masteries', text: text + '\n\n' + billingUrl },
        data: { periodKey: pKey, attempts, amountCents, code, nextRetryAt: hold.nextRetryAt, billingUrl },
      });
      return { handled: true, status: 'failed', attempts, nextRetryAt: hold.nextRetryAt };
    });
  }
  const isCardCode = (code) => ['card_declined', 'expired_card', 'incorrect_cvc', 'insufficient_funds', 'authentication_required', 'do_not_honor', 'lost_card', 'stolen_card'].includes(code);

  /* Scheduled retry (separate invoices) or an immediate retry after a card update (any held invoice). */
  async function retryHeldPayment(uid, { reason = 'schedule' } = {}) {
    const a = (await account(uid).get()).data();
    const hold = a?.usageHold;
    if (!isMonthlyMember(a) || !hold?.active) return { retried: false, reason: 'no_hold' };
    if (reason === 'schedule' && (hold.kind !== 'separate' || !hold.nextRetryAt || hold.nextRetryAt > now())) return { retried: false, reason: 'not_due' };
    let inv = null;
    try { inv = await stripe.invoices.retrieve(hold.invoiceId); } catch { inv = null; }
    if (inv?.status === 'paid') return { retried: false, ...(await markInvoice(uid, hold.invoiceId, 'paid')) };
    if (inv && !['open'].includes(inv.status)) return { retried: false, reason: 'invoice_' + inv.status };
    // One key per scheduled attempt, and one per new card: a replay returns the earlier result instead of charging again.
    const attempt = reason === 'card_update' ? 'card_' + a.monthlyUsage.paymentMethodId : 'sched_' + (hold.attempts || 0);
    return { retried: true, ...(await payInvoice(uid, hold.invoiceId, { attempt, paymentMethodId: reason === 'card_update' ? a.monthlyUsage.paymentMethodId : null })) };
  }

  /* ── Stripe events ──────────────────────────────────────────────────── */

  async function uidForCustomer(customerId) {
    if (!customerId) return null;
    const b = (await db.doc('usageMonthlyCustomers/' + customerId).get()).data();
    if (!b || b.platform !== PLATFORM) return null;
    const a = (await account(b.uid).get()).data();
    if (!isMonthlyMember(a) || a.monthlyUsage.stripeCustomerId !== customerId) return null;
    return { uid: b.uid, a };
  }
  const subscriptionOf = (x) => idOf(x?.subscription || x?.parent?.subscription_details?.subscription);

  /* The new period on a subscription_cycle invoice: the licensed membership line's period, else the invoice period end. */
  function renewalPeriod(invoice) {
    const lines = invoice?.lines?.data || [];
    const line = lines.find((l) => l.period && l.period.start >= (invoice.period_end || 0) && l.period.end > l.period.start) || lines.find((l) => l.period && l.period.end > l.period.start);
    const start = line?.period?.start ?? invoice?.period_end ?? null;
    return { start, end: line?.period?.end ?? null };
  }

  async function onRenewalInvoice(invoice) {
    const who = await uidForCustomer(idOf(invoice.customer));
    if (!who) return { handled: false };
    const { uid, a } = who, mu = a.monthlyUsage;
    if (subscriptionOf(invoice) !== mu.subscriptionId) return { handled: false };
    const next = renewalPeriod(invoice);
    if (!Number.isSafeInteger(next.start)) return { handled: true, ignored: 'no_period' };
    const cur = mu.currentPeriod || {}, prev = mu.previousPeriod || {};
    let closed = null;
    if (cur.start != null && cur.end === next.start) closed = cur;
    else if (cur.start === next.start && prev.start != null) closed = prev;
    else if (cur.start != null && cur.start < next.start) closed = { start: cur.start, end: next.start, key: cur.key };
    else if (Number.isSafeInteger(invoice.period_start) && invoice.period_start < next.start) closed = { start: invoice.period_start, end: next.start };
    // New usage goes to the new period from here on.
    await openPeriod(uid, next);
    if (!closed) return { handled: true, ignored: 'no_closed_period' };
    const out = await settlePeriod(uid, closed.key || periodKey(closed.start), { kind: 'renewal', start: closed.start, end: next.start, renewalInvoice: invoice });
    return { handled: true, uid, ...out };
  }

  /* The membership ended: settle the last period on a separate final invoice, and any earlier period left open. */
  async function onSubscriptionEnded(sub) {
    const who = await uidForCustomer(idOf(sub.customer));
    if (!who) return { handled: false };
    const { uid, a } = who, mu = a.monthlyUsage;
    if (idOf(sub) !== mu.subscriptionId) return { handled: false };
    const cur = mu.currentPeriod || {};
    const endedAt = Number.isSafeInteger(sub.ended_at) ? sub.ended_at : Number.isSafeInteger(sub.canceled_at) ? sub.canceled_at : Math.floor(now() / 1000);
    const scheduledEnd = Number.isSafeInteger(cur.end) ? cur.end : endedAt;
    // The final period, whether it ran to its scheduled end or was ended early, is charged max(actual usage, minimum).
    const fullPeriod = true;
    const end = Math.min(endedAt, scheduledEnd);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(account(uid)), cur2 = snap.data(), at = now();
      if (cur2.monthlyUsage.status === 'ended' && cur2.monthlyUsage.subscriptionId === mu.subscriptionId) return;
      tx.set(account(uid), { monthlyUsage: { ...cur2.monthlyUsage, status: 'ended', endedAt: at, finalPeriod: { key: cur.key || periodKey(cur.start), start: cur.start, end, fullPeriod }, updatedAt: at } }, { merge: true });
    });
    const results = [];
    const prev = mu.previousPeriod;
    if (prev?.start != null) results.push(await settlePeriod(uid, prev.key || periodKey(prev.start), { kind: 'renewal', start: prev.start, end: prev.end }));
    if (cur.start != null) results.push(await settlePeriod(uid, cur.key || periodKey(cur.start), { kind: 'final', start: cur.start, end, applyMinimum: fullPeriod }));
    return { handled: true, uid, fullPeriod, results };
  }

  async function onInvoiceOutcome(event) {
    const x = event.data.object, invoiceId = x.id;
    const idx = (await db.doc('usageInvoiceIndex/' + invoiceId).get()).data();
    if (!idx || idx.platform !== PLATFORM) return { handled: false };
    const a = (await account(idx.uid).get()).data();
    if (!isMonthlyMember(a) || a.monthlyUsage.stripeCustomerId !== idOf(x.customer)) fail('permission-denied', 'Usage invoice customer mismatch.');
    if (event.type === 'invoice.paid') return markInvoice(idx.uid, invoiceId, 'paid');
    const err = x.last_finalization_error || x.last_payment_error || {};
    return markInvoice(idx.uid, invoiceId, 'failed', { code: short(err.decline_code || err.code || (event.type === 'invoice.payment_action_required' ? 'authentication_required' : 'payment_failed'), 60), message: short(err.message || 'The card could not be charged.'), attemptKey: 'stripe_' + (x.attempt_count ?? 0) + '_' + event.type });
  }

  /* mmBillingWebhook: invoice.created / paid / payment_failed / payment_action_required, customer.subscription.updated / deleted. */
  async function handleStripeEvent(event) {
    const x = event?.data?.object;
    if (!x) return { handled: false };
    if (event.type === 'invoice.created') {
      if (x.billing_reason !== 'subscription_cycle') return { handled: false };
      return onRenewalInvoice(x);
    }
    if (['invoice.paid', 'invoice.payment_failed', 'invoice.payment_action_required'].includes(event.type)) return onInvoiceOutcome(event);
    if (event.type === 'customer.subscription.deleted') return onSubscriptionEnded(x);
    if (event.type === 'customer.subscription.updated') {
      const who = await uidForCustomer(idOf(x.customer));
      if (!who || idOf(x) !== who.a.monthlyUsage.subscriptionId) return { handled: false };
      const item = x.items?.data?.[0] || {};
      const start = x.current_period_start ?? item.current_period_start, end = x.current_period_end ?? item.current_period_end;
      const cur = who.a.monthlyUsage.currentPeriod || {};
      if (Number.isSafeInteger(start) && (cur.start == null || start >= cur.start)) return { handled: true, ...(await openPeriod(who.uid, { start, end })) };
      return { handled: true };
    }
    return { handled: false };
  }

  /* ── Sweeper (scheduled) ────────────────────────────────────────────── */

  /* Settles periods whose renewal was missed, resumes stale settlements, retries due payments, bills late usage. */
  async function sweepAccount(uid) {
    const out = [];
    let a = (await account(uid).get()).data();
    if (!isMonthlyMember(a)) return out;
    let mu = a.monthlyUsage;
    const at = now();
    if (mu.status === 'active' && Number.isSafeInteger(mu.currentPeriod?.end) && mu.currentPeriod.end * 1000 + SETTLE_GRACE_MS < at) {
      // The renewal invoice never reached us. Read the live subscription and move on with a separate invoice.
      const sub = await stripe.subscriptions.retrieve(mu.subscriptionId).catch(() => null);
      if (sub && ['canceled', 'incomplete_expired'].includes(sub.status)) { out.push(await onSubscriptionEnded({ ...sub, customer: mu.stripeCustomerId })); return out; }
      const item = sub?.items?.data?.[0] || {};
      const start = sub?.current_period_start ?? item.current_period_start, end = sub?.current_period_end ?? item.current_period_end;
      if (Number.isSafeInteger(start) && start >= mu.currentPeriod.end) await openPeriod(uid, { start, end });
      a = (await account(uid).get()).data(); mu = a.monthlyUsage;
    }
    const prev = mu.previousPeriod;
    if (prev?.start != null) {
      const p = (await periodRef(uid, prev.key || periodKey(prev.start)).get()).data();
      const due = Number.isSafeInteger(prev.end) && prev.end * 1000 + SETTLE_GRACE_MS < at;
      if (p && ((p.state === 'open' && due) || (p.state === 'settling' && at - (p.lock?.startedAt || 0) >= LOCK_STALE_MS))) {
        // A stale renewal settlement whose invoice is still a draft keeps its plan; anything else falls back to a separate invoice.
        out.push(await settlePeriod(uid, p.key, { kind: p.kind || 'renewal', start: prev.start, end: prev.end, renewalInvoice: p.renewalInvoiceId ? await stripe.invoices.retrieve(p.renewalInvoiceId).catch(() => p.renewalInvoiceId) : null }));
      }
    }
    if (mu.status === 'ended' && mu.finalPeriod?.end) {
      const fin = (await periodRef(uid, mu.finalPeriod.key).get()).data();
      if (fin && (fin.state === 'open' || (fin.state === 'settling' && at - (fin.lock?.startedAt || 0) >= LOCK_STALE_MS))) out.push(await settlePeriod(uid, fin.key, { kind: 'final', start: fin.start, end: mu.finalPeriod.end, applyMinimum: !!mu.finalPeriod.fullPeriod }));
      // Late usage after the membership ended: actual usage only, at least an hour after it arrived.
      const late = (await periodRef(uid, periodKey(mu.finalPeriod.end)).get()).data();
      if (late && late.state === 'open' && (late.accruedNanoUsd || 0) >= NANO_CENT && at - (late.updatedAt || 0) > 3600000) out.push(await settlePeriod(uid, late.key, { kind: 'final', start: mu.finalPeriod.end, end: Math.floor(at / 1000), applyMinimum: false }));
    }
    if (a.usageHold?.active) out.push(await retryHeldPayment(uid, { reason: 'schedule' }));
    return out;
  }

  /* ── Card ───────────────────────────────────────────────────────────── */

  async function createCardUpdateSession(uid, { successUrl, cancelUrl } = {}) {
    memberId(uid);
    if (!stripe?.checkout?.sessions?.create) fail('failed-precondition', 'Card updates are awaiting billing configuration.');
    for (const u of [successUrl, cancelUrl]) if (typeof u !== 'string' || !/^https:\/\//.test(u)) fail('invalid-argument', 'Card update return address is not valid.');
    const a = (await account(uid).get()).data();
    if (!isMonthlyMember(a) || a.uid !== uid) fail('failed-precondition', 'Join All-Access before saving a card for usage billing.');
    const tags = { platform: PLATFORM, purpose: CARD_PURPOSE, memberUid: uid };
    const session = await stripe.checkout.sessions.create({
      mode: 'setup', customer: a.monthlyUsage.stripeCustomerId, client_reference_id: uid, payment_method_types: ['card'], metadata: tags,
      setup_intent_data: { description: 'Money Masteries membership and usage card', metadata: tags }, success_url: successUrl, cancel_url: cancelUrl,
    });
    return { url: session.url };
  }

  async function confirmCardUpdateSession(uid, sessionId) {
    memberId(uid);
    if (typeof sessionId !== 'string' || !/^cs_[A-Za-z0-9_]{1,250}$/.test(sessionId)) fail('invalid-argument', 'Card update session is not valid.');
    const s = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['setup_intent'] });
    const customer = idOf(s?.customer);
    if (!s || s.mode !== 'setup' || s.metadata?.platform !== PLATFORM || s.metadata?.purpose !== CARD_PURPOSE) fail('failed-precondition', 'This is not a Money Masteries card update.');
    if (s.client_reference_id !== uid || s.metadata?.memberUid !== uid) fail('permission-denied', 'This card update belongs to a different account.');
    const a = (await account(uid).get()).data();
    if (!isMonthlyMember(a) || customer !== a.monthlyUsage.stripeCustomerId) fail('permission-denied', 'This card update belongs to a different account.');
    const si = s.setup_intent && typeof s.setup_intent === 'object' ? s.setup_intent : (s.setup_intent ? await stripe.setupIntents.retrieve(s.setup_intent) : null);
    if (s.status !== 'complete' || si?.status !== 'succeeded') fail('failed-precondition', 'The card update was not completed.');
    if (idOf(si.customer) && idOf(si.customer) !== customer) fail('permission-denied', 'This card update belongs to a different account.');
    const paymentMethodId = idOf(si.payment_method);
    const out = await applyCard(uid, { paymentMethodId, source: { sessionId: s.id, created: Number(s.created) || 0 } });
    return { updated: !out.duplicate && !out.stale, duplicate: !!out.duplicate, stale: !!out.stale, cardBrand: out.cardBrand, cardLast4: out.cardLast4, retry: out.retry || null, paymentMethodId, customerId: customer };
  }

  /* Saves the card for usage charges, makes it the customer + subscription default, and retries a held usage invoice. */
  async function applyCard(uid, { paymentMethodId, source = null }) {
    if (typeof paymentMethodId !== 'string' || !/^pm_[A-Za-z0-9]+$/.test(paymentMethodId)) fail('invalid-argument', 'Choose a saved card.');
    const a = (await account(uid).get()).data(), mu = a.monthlyUsage;
    if (source && mu.cardSessionId === source.sessionId) return { duplicate: true, cardBrand: mu.cardBrand || null, cardLast4: mu.cardLast4 || null };
    const pm = await stripe.paymentMethods.retrieve(paymentMethodId);
    if (idOf(pm.customer) !== mu.stripeCustomerId) fail('permission-denied', 'This card is not saved to your Money Masteries account.');
    const brand = pm.card?.brand ? short(pm.card.brand, 20) : null, last4 = /^[0-9]{4}$/.test(String(pm.card?.last4 || '')) ? pm.card.last4 : null;
    const at = now();
    const out = await db.runTransaction(async (tx) => {
      const snap = await tx.get(account(uid)), cur = snap.data()?.monthlyUsage;
      if (!cur || cur.stripeCustomerId !== mu.stripeCustomerId) fail('failed-precondition', 'Your billing account changed. Please try again.');
      if (source && cur.cardSessionId === source.sessionId) return { duplicate: true, cardBrand: cur.cardBrand || null, cardLast4: cur.cardLast4 || null };
      if (source && Number.isFinite(cur.cardSavedSince) && source.created < cur.cardSavedSince) return { stale: true, cardBrand: cur.cardBrand || null, cardLast4: cur.cardLast4 || null };
      tx.set(account(uid), { monthlyUsage: { ...cur, paymentMethodId, cardBrand: brand, cardLast4: last4, cardUpdatedAt: at, cardSavedSince: source ? source.created : Math.floor(at / 1000), cardSessionId: source ? source.sessionId : null, updatedAt: at }, updatedAt: at }, { merge: true });
      tx.set(account(uid).collection('history').doc('card_' + at + '_' + hash(source ? source.sessionId : paymentMethodId).slice(0, 12)), { type: 'card_updated', via: source ? 'checkout_setup' : 'saved_card', cardBrand: brand, cardLast4: last4, at });
      return { duplicate: false, cardBrand: brand, cardLast4: last4 };
    });
    if (out.duplicate || out.stale) return out;
    // The same card pays the membership renewal and the usage invoices.
    try { await stripe.customers.update(mu.stripeCustomerId, { invoice_settings: { default_payment_method: paymentMethodId } }); } catch { /* best effort; usage invoices name the card directly */ }
    try {
      const sub = await stripe.subscriptions.retrieve(mu.subscriptionId);
      if (sub && idOf(sub.customer) === mu.stripeCustomerId && !['canceled', 'incomplete_expired'].includes(sub.status) && idOf(sub.default_payment_method) !== paymentMethodId) await stripe.subscriptions.update(sub.id, { default_payment_method: paymentMethodId });
    } catch { /* best effort */ }
    let retry = null;
    try { retry = await retryHeldPayment(uid, { reason: 'card_update' }); } catch (e) { retry = { retried: false, reason: 'error', code: e.code || 'unavailable' }; }
    return { ...out, retry };
  }

  async function handleCardUpdateEvent(event) {
    const x = event?.data?.object;
    if (event?.type !== 'checkout.session.completed' || x?.mode !== 'setup' || x.metadata?.platform !== PLATFORM || x.metadata?.purpose !== CARD_PURPOSE) return { handled: false };
    return { handled: true, ...(await confirmCardUpdateSession(x.client_reference_id || x.metadata.memberUid, x.id)) };
  }

  /* ── Owner control and member overview ──────────────────────────────── */

  async function updateOwnerUsageMinimum(adminUid, changes = {}) {
    const u = getUser && typeof adminUid === 'string' ? await getUser(adminUid).catch(() => null) : null;
    if (!u || u.disabled || u.uid !== OWNER_UID || adminUid !== OWNER_UID || u.emailVerified !== true || u.email !== OWNER_EMAIL) fail('permission-denied', 'Only the owner can change the usage minimum.');
    const current = await readMinimum(db);
    if (changes.read === true) return { minimumCents: current, defaultMinimumCents: DEFAULT_MINIMUM_CENTS };
    if (!validMinimum(changes.minimumCents)) fail('invalid-argument', `The usage minimum must be a whole number of cents from ${MINIMUM_BOUNDS[0]} to ${MINIMUM_BOUNDS[1]}.`);
    await db.doc(CONFIG_PATH).set({ minimumCents: changes.minimumCents, updatedAt: now(), updatedBy: adminUid });
    await db.doc('usageConfig/usageMinimum/history/' + now()).set({ before: current, after: changes.minimumCents, by: adminUid, at: now() });
    return { minimumCents: changes.minimumCents, previousMinimumCents: current, appliesTo: 'periods_starting_after_change' };
  }

  /* Member-safe Billing & Usage data. Every field is picked by hand: no Stripe ids, keys or pricing multipliers. */
  async function getOverview(uid) {
    memberId(uid);
    const [snap, configMinimum] = await Promise.all([account(uid).get(), readMinimum(db)]);
    const a = snap.exists ? snap.data() : null;
    const exempt = isExemptAccount(uid, a);
    const member = isMonthlyMember(a);
    const mu = member ? a.monthlyUsage : null;
    const docs = async (name, field, n) => (snap.exists ? (await account(uid).collection(name).orderBy(field, 'desc').limit(n).get()).docs.map((d) => ({ id: d.id, ...d.data() })) : []);
    const [periods, notes, events] = await Promise.all([docs('usagePeriods', 'start', 13), docs('notifications', 'createdAt', 50), docs('events', 'at', 25)]);
    const curKey = mu?.currentPeriod?.key || (mu?.currentPeriod?.start != null ? periodKey(mu.currentPeriod.start) : null);
    const cur = periods.find((p) => p.id === curKey) || null;
    const minimumCents = exempt ? 0 : (cur && validMinimum(cur.minimumCents) ? cur.minimumCents : configMinimum);
    const usageCents = exempt ? 0 : Math.floor((cur?.accruedNanoUsd || 0) / NANO_CENT);
    const hold = a?.usageHold?.active ? a.usageHold : null;
    const status = exempt ? 'exempt' : !member ? 'setup_needed' : hold ? 'action_needed' : mu.status === 'ended' ? 'ended' : 'active';
    return {
      platform: PLATFORM, model: 'monthly_minimum', status, billingExempt: exempt,
      minimumCents, defaultMinimumCents: configMinimum,
      currentPeriod: {
        start: mu?.currentPeriod?.start ? mu.currentPeriod.start * 1000 : null, end: mu?.currentPeriod?.end ? mu.currentPeriod.end * 1000 : null,
        usageCents, minimumCents, estimatedTotalCents: exempt ? 0 : Math.max(usageCents, minimumCents), adjustmentCents: exempt ? 0 : Math.max(0, minimumCents - usageCents),
      },
      card: { hasSavedCard: !!mu?.paymentMethodId, cardBrand: mu?.cardBrand || null, cardLast4: mu?.cardLast4 || null },
      hold: hold ? { amountCents: hold.amountCents || 0, code: hold.code || null, attempts: hold.attempts || 0, nextRetryAt: hold.nextRetryAt || null, retryBy: hold.retryBy || null, since: hold.since || null, cardUpdateRequired: !!hold.cardUpdateRequired } : null,
      notifications: notes.filter((n) => !n.read && !n.resolved).map((n) => ({ id: n.id, type: n.type, severity: n.severity, title: n.title, message: n.message, actionLabel: n.actionLabel || null, actionUrl: n.actionUrl || null, createdAt: n.createdAt })),
      history: {
        periods: periods.filter((p) => p.settlement).map((p) => ({
          id: p.id, start: p.start ? p.start * 1000 : null, end: p.end ? p.end * 1000 : null, kind: p.kind || 'renewal', state: p.state,
          usageCents: p.settlement.usageCents, minimumCents: p.settlement.minimumCents, adjustmentCents: p.settlement.adjustmentCents, totalCents: p.settlement.totalCents,
          paidAt: p.paidAt || null, settledAt: p.settledAt || null,
        })),
        usage: events.filter((e) => e.collectionMethod === 'monthly_minimum').map((e) => ({ id: e.id, amountCents: Math.round((e.chargeNanoUsd || 0) / NANO_CENT), description: short(e.service, 60), at: e.at })),
      },
    };
  }

  return {
    enrollFromCheckout, openPeriod, settlePeriod, claimPeriod, markInvoice, payInvoice, retryHeldPayment, handleStripeEvent, sweepAccount,
    createCardUpdateSession, confirmCardUpdateSession, handleCardUpdateEvent, applyCard, updateOwnerUsageMinimum, getOverview,
    readMinimum: () => readMinimum(db), isMember, account,
  };
}

module.exports = {
  createMonthlyUsage, minimumCharge, targetPeriodInTx, isMonthlyMember, isExemptAccount, holdActive, readMinimum, periodKey,
  PLATFORM, MODEL, OWNER_UID, OWNER_EMAIL, USAGE_CONSENT_VERSION, DEFAULT_MINIMUM_CENTS, MINIMUM_BOUNDS, CONFIG_PATH, CARD_PURPOSE, INVOICE_PURPOSE,
  LABELS, RETRY_MS, SETTLE_GRACE_MS, LOCK_STALE_MS, FINAL_STATES, NANO_CENT,
};

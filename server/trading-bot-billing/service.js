'use strict';
const { OWNER } = require('../membership-policy/membership-access');

const TRADING_BOT_USAGE_ONLY_DAYS = 30;
const BILLING_PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const MIN_CUSTOM_CHARGE_CENTS = 100;
const MAX_CUSTOM_CHARGE_CENTS = 10000000;
const KIND = 'trading_bot_monthly_custom';
const OWNER_EMAIL = 'reachdavid.work@gmail.com';
const DAY = 86400000;
// A charge still marked "processing" after this long was interrupted, and may be picked up again.
const CLAIM_MS = 10 * 60000;

class BillingError extends Error {
  constructor(code, message) { super(message); this.name = 'BillingError'; this.code = code; }
}
const fail = (code, message) => { throw new BillingError(code, message); };

/* Accepts a Date, ISO string, milliseconds or Firestore Timestamp. */
function millis(value) {
  if (value === null || value === undefined || value === '') return null;
  const ms = typeof value.toMillis === 'function' ? value.toMillis() : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}
function billingMonthOf(now, timeZone = 'UTC') {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit' }).formatToParts(new Date(now)).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}`;
}

/* `billedBy` is a signed-in account ({ uid, email, emailVerified }) or the bare owner uid from trusted server code. */
function assertOwner(billedBy) {
  const actor = typeof billedBy === 'string' ? { uid: billedBy } : billedBy;
  const ok = actor?.uid === OWNER && !actor.adminActorUid && actor.emailVerified !== false
    && (actor.email === undefined || String(actor.email).toLowerCase() === OWNER_EMAIL);
  if (!ok) fail('OWNER_ONLY', 'Only the owner can use Trading Bot billing.');
  return actor.uid;
}

function getMemberBillingEligibility(member, now = new Date(), timeZone = 'UTC') {
  const at = millis(now), startedAt = millis(member?.startedAt);
  const eligibleAt = startedAt === null ? null : startedAt + TRADING_BOT_USAGE_ONLY_DAYS * DAY;
  const billingMonth = billingMonthOf(at, timeZone);
  const alreadyBilledThisMonth = !!member?.billedMonths?.[billingMonth];
  const hasConsent = millis(member?.consentAt) !== null;
  const hasPaymentMethod = !!(member?.stripeCustomerId && member?.defaultPaymentMethodId);
  const reason = eligibleAt === null ? 'NOT_STARTED'
    : at < eligibleAt ? 'USAGE_ONLY_PERIOD'
      : alreadyBilledThisMonth ? 'ALREADY_BILLED_THIS_MONTH'
        : !hasConsent ? 'MISSING_BILLING_CONSENT'
          : !hasPaymentMethod ? 'MISSING_PAYMENT_METHOD' : 'ELIGIBLE';
  return {
    eligible: reason === 'ELIGIBLE', reason,
    daysRemaining: eligibleAt === null ? TRADING_BOT_USAGE_ONLY_DAYS : Math.max(0, Math.ceil((eligibleAt - at) / DAY)),
    eligibleAt, billingMonth, alreadyBilledThisMonth, hasConsent, hasPaymentMethod,
  };
}
const REFUSALS = {
  NOT_STARTED: 'This member has not started the Trading Bot.',
  USAGE_ONLY_PERIOD: 'The first 30 days after activation are billed for usage only.',
  ALREADY_BILLED_THIS_MONTH: 'This member was already billed for this month.',
  MISSING_BILLING_CONSENT: 'This member has not agreed to off-session billing.',
  MISSING_PAYMENT_METHOD: 'This member has no saved card.',
};

/* db: Firestore. stripe: Stripe client. auth: Firebase Auth, used by the handlers only.
   Everything is passed in, so tests never reach a network. */
function createService({ db, stripe, auth, now: clock = () => new Date(), timeZone = 'UTC' }) {
  const members = db.collection('tradingBotMembers'), charges = db.collection('tradingBotCharges');
  const memberId = (uid) => (typeof uid === 'string' && /^[\w-]{1,128}$/.test(uid) ? uid : fail('INVALID_MEMBER', 'Choose a member.'));

  /* Trusted server code only: the caller must have verified the consent and the Stripe ids.
     A repeat call can fill in consent or a new card. It never moves the start date or clears billed months. */
  async function recordTradingBotStart({ uid, email, displayName, startedAt, consentAt, stripeCustomerId, defaultPaymentMethodId, agreedTermsNote } = {}) {
    const ref = members.doc(memberId(uid));
    const started = startedAt === undefined ? millis(clock()) : millis(startedAt);
    if (started === null) fail('INVALID_START', 'The activation date is not valid.');
    if (consentAt && millis(consentAt) === null) fail('INVALID_CONSENT', 'The consent date is not valid.');
    const given = Object.fromEntries(Object.entries({
      email, displayName, consentAt: millis(consentAt), stripeCustomerId, defaultPaymentMethodId, agreedTermsNote,
    }).filter(([, value]) => value !== undefined && value !== null && value !== ''));
    return db.runTransaction(async (tx) => {
      const old = (await tx.get(ref)).data() || {};
      const next = { uid, email: '', displayName: '', consentAt: null, stripeCustomerId: null, defaultPaymentMethodId: null, agreedTermsNote: '', billedMonths: {},
        ...old, ...given, startedAt: old.startedAt ?? started, updatedAt: millis(clock()) };
      tx.set(ref, next);
      return next;
    });
  }

  /* Removes whatever an unpaid attempt left in Stripe, so it can never be collected later.
     Returns the invoice if it turns out to have been paid after all, otherwise null. */
  async function undo({ itemId, invoiceId }) {
    const orGone = (call) => call.catch((error) => { if (error.code !== 'resource_missing') throw error; return null; });
    const invoice = invoiceId ? await orGone(stripe.invoices.retrieve(invoiceId)) : null;
    if (invoice?.status === 'paid') return invoice;
    if (invoice && invoice.status !== 'draft') {
      if (invoice.status !== 'void') await stripe.invoices.voidInvoice(invoiceId);
      return null;
    }
    if (itemId) await orGone(stripe.invoiceItems.del(itemId));
    if (invoice) await orGone(stripe.invoices.del(invoiceId));
    return null;
  }

  async function billMonthlyCustomCharge({ uid, amountCents, billingMonth, memo, billedBy, now = clock() } = {}) {
    const owner = assertOwner(billedBy);
    const at = millis(now), current = billingMonthOf(at, timeZone), month = billingMonth ?? current;
    const memberRef = members.doc(memberId(uid));
    if (!BILLING_PERIOD_REGEX.test(month)) fail('INVALID_BILLING_MONTH', 'The billing month must look like 2027-01.');
    if (!Number.isSafeInteger(amountCents) || amountCents < MIN_CUSTOM_CHARGE_CENTS || amountCents > MAX_CUSTOM_CHARGE_CENTS) fail('INVALID_AMOUNT', 'Enter an amount from $1.00 to $100,000.00.');
    const description = typeof memo === 'string' ? memo.trim() : '';
    if (!description || description.length > 500) fail('INVALID_MEMO', 'Describe the agreed monthly charge in 1 to 500 characters.');
    const chargeRef = charges.doc(`${uid}_${month}`);

    /* Step 1: check every rule and take the month in one transaction, before Stripe is called. */
    const { member, attempt, leftover } = await db.runTransaction(async (tx) => {
      const found = (await tx.get(memberRef)).data(), old = (await tx.get(chargeRef)).data();
      if (!found) fail('MEMBER_NOT_FOUND', 'This member has no Trading Bot record.');
      const state = getMemberBillingEligibility(found, at, timeZone);
      if (['NOT_STARTED', 'USAGE_ONLY_PERIOD'].includes(state.reason)) fail(state.reason, REFUSALS[state.reason]);
      if (found.billedMonths?.[month] || old?.status === 'paid') fail('ALREADY_BILLED_THIS_MONTH', REFUSALS.ALREADY_BILLED_THIS_MONTH);
      // Billing another month today would put two charges in this one.
      if (month !== current) fail('INVALID_BILLING_MONTH', `Only the current month (${current}) can be billed.`);
      if (!state.eligible) fail(state.reason, REFUSALS[state.reason]);
      if (old?.status === 'processing' && millis(clock()) - old.claimedAt < CLAIM_MS) fail('BILLING_IN_PROGRESS', 'This charge is already being processed.');
      const unfinished = old && old.status !== 'failed';
      const next = old ? old.attempt + (unfinished && !old.stripeInvoiceId ? 0 : 1) : 1;
      tx.set(chargeRef, { uid, email: found.email || '', billingMonth: month, amountCents, memo: description, billedBy: owner, status: 'processing', attempt: next, claimedAt: millis(clock()),
        stripeInvoiceId: unfinished ? old.stripeInvoiceId || null : null, stripeInvoiceItemId: unfinished ? old.stripeInvoiceItemId || null : null });
      return { member: found, attempt: next, leftover: unfinished && old.stripeInvoiceId ? old : null };
    });

    const finish = async (audit) => {
      await db.runTransaction(async (tx) => {
        const fresh = (await tx.get(memberRef)).data();
        tx.set(chargeRef, { ...audit, attempt });
        tx.set(memberRef, { ...fresh, billedMonths: { ...fresh.billedMonths, [month]: audit }, updatedAt: millis(clock()) });
      });
      return audit;
    };
    const audit = (invoiceId, paid = {}) => ({ uid, email: member.email || '', billingMonth: month, amountCents, memo: description, stripeInvoiceId: invoiceId, billedBy: owner, billedAt: at, status: 'paid', ...paid });

    /* Step 2: an earlier attempt was cut off after its invoice existed. Settle that one first. */
    if (leftover) {
      let paid;
      try { paid = await undo({ itemId: leftover.stripeInvoiceItemId, invoiceId: leftover.stripeInvoiceId }); } catch {
        await chargeRef.set({ status: 'review' }, { merge: true });
        fail('BILLING_NEEDS_REVIEW', `Check invoice ${leftover.stripeInvoiceId} in Stripe, then try again.`);
      }
      if (paid) {
        // Record what was really charged, not what was typed this time.
        await finish(audit(paid.id, { amountCents: paid.subtotal ?? leftover.amountCents, memo: paid.description || leftover.memo }));
        fail('ALREADY_BILLED_THIS_MONTH', REFUSALS.ALREADY_BILLED_THIS_MONTH);
      }
      await chargeRef.set({ stripeInvoiceId: null, stripeInvoiceItemId: null }, { merge: true });
    }

    /* Step 3: charge the saved card. A repeated attempt reuses its keys, so Stripe returns the first result. */
    const customer = member.stripeCustomerId, defaultPaymentMethodId = member.defaultPaymentMethodId;
    const metadata = { uid, billingMonth: month, kind: KIND };
    const key = `mm-tbot-${uid}-${month}${attempt > 1 ? `-try${attempt}` : ''}`;
    let itemId = null, invoiceId = null;
    try {
      itemId = (await stripe.invoiceItems.create({ customer, amount: amountCents, currency: 'usd', description, metadata }, { idempotencyKey: key + '-item' })).id;
      const invoice = await stripe.invoices.create({
        customer, collection_method: 'charge_automatically', default_payment_method: defaultPaymentMethodId, description, metadata,
        // Stripe leaves pending items off a new invoice unless asked, which would "pay" an empty one.
        pending_invoice_items_behavior: 'include',
        // Only this function collects the invoice. Stripe must not retry it later by itself.
        auto_advance: false,
      }, { idempotencyKey: key + '-invoice' });
      invoiceId = invoice.id;
      await chargeRef.set({ stripeInvoiceId: invoiceId, stripeInvoiceItemId: itemId }, { merge: true });
      if (invoice.subtotal !== undefined && invoice.subtotal !== amountCents) fail('INVOICE_MISMATCH', 'The invoice did not match this charge, so nothing was charged. Check the customer’s pending items in Stripe.');
      const paid = await stripe.invoices.pay(invoiceId, { payment_method: defaultPaymentMethodId }, { idempotencyKey: key });
      if (paid.status !== 'paid') fail('PAYMENT_FAILED', 'The payment did not go through.');
    } catch (error) {
      let settled = false, paid = null;
      try {
        // A clear refusal of the very first call created nothing. After a lost response we cannot know.
        if (itemId || /^Stripe(Card|InvalidRequest|Authentication|Permission|RateLimit)Error$/.test(error.type)) { paid = await undo({ itemId, invoiceId }); settled = true; }
      } catch { /* not settled: the next attempt looks again */ }
      if (paid) return finish(audit(invoiceId));
      await chargeRef.set({ status: settled ? 'failed' : 'review', errorCode: String(error.code || 'unknown') }, { merge: true });
      if (!settled) fail('BILLING_NEEDS_REVIEW', 'Stripe did not confirm this charge. Check the customer in Stripe before trying again.');
      if (error instanceof BillingError) throw error;
      fail('PAYMENT_FAILED', error.type === 'StripeCardError' ? `The card was declined: ${error.message}` : 'Stripe could not take this payment. Nothing was charged.');
    }
    return finish(audit(invoiceId));
  }

  async function listTradingBotBillingMembers({ billedBy, now = clock() } = {}) {
    assertOwner(billedBy);
    const rows = (await members.get()).docs.map((doc) => {
      const m = doc.data(), state = getMemberBillingEligibility(m, now, timeZone);
      const history = Object.values(m.billedMonths || {}).sort((a, b) => b.billingMonth.localeCompare(a.billingMonth));
      return { uid: m.uid, email: m.email, displayName: m.displayName, startedAt: millis(m.startedAt), agreedTermsNote: m.agreedTermsNote || '', ...state,
        billedThisMonthCents: m.billedMonths?.[state.billingMonth]?.amountCents ?? null, history };
    });
    return { billingMonth: billingMonthOf(now, timeZone), members: rows.sort((a, b) => a.startedAt - b.startedAt) };
  }

  /* Turns a verified Firebase request into the owner account. Request data never decides who is asking. */
  async function ownerFrom(request) {
    if (!request.auth?.uid) fail('UNAUTHENTICATED', 'Sign in again.');
    const user = await auth.getUser(request.auth.uid);
    if (user.disabled || (request.auth.token?.auth_time || 0) < Date.parse(user.tokensValidAfterTime || '1970-01-01') / 1000) fail('UNAUTHENTICATED', 'Sign in again.');
    const actor = { uid: user.uid, email: user.email || '', emailVerified: user.emailVerified === true, adminActorUid: request.auth.token?.adminActorUid };
    assertOwner(actor);
    return actor;
  }
  async function verifyBearer(header) {
    try {
      const token = await auth.verifyIdToken(String(header || '').replace(/^Bearer /, ''), true);
      return { uid: token.uid, token };
    } catch { return fail('UNAUTHENTICATED', 'Sign in again.'); }
  }

  return { recordTradingBotStart, getMemberBillingEligibility: (member, now = clock()) => getMemberBillingEligibility(member, now, timeZone), billMonthlyCustomCharge, listTradingBotBillingMembers, ownerFrom, verifyBearer };
}

module.exports = { TRADING_BOT_USAGE_ONLY_DAYS, BILLING_PERIOD_REGEX, MIN_CUSTOM_CHARGE_CENTS, MAX_CUSTOM_CHARGE_CENTS, OWNER, BillingError, billingMonthOf, getMemberBillingEligibility, createService };

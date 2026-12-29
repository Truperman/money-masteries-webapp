/* The $17 offer clock and the owner's monthly Trading Bot charge.
   Firestore, Auth and Stripe are in-memory stand-ins: nothing here reaches a network. */
const test = require('node:test');
const assert = require('node:assert/strict');
const offer = require('../assets/revamp/offer-timer.js');
const billing = require('../server/trading-bot-billing');

const DAY = 86400000;
const START = Date.parse('2027-01-05T15:00:00Z');
const OWNER_USER = { uid: billing.OWNER, email: 'reachdavid.work@gmail.com', emailVerified: true };
const at = (days) => new Date(START + days * DAY);

function firestore() {
  const rows = new Map();
  let queue = Promise.resolve();
  const put = (path, value, options) => rows.set(path, structuredClone(options?.merge ? { ...rows.get(path), ...value } : value));
  const snap = (path) => ({ exists: rows.has(path), data: () => structuredClone(rows.get(path)) });
  const doc = (path) => ({ path, get: async () => snap(path), set: async (value, options) => put(path, value, options) });
  const db = {
    collection: (name) => ({ doc: (id) => doc(`${name}/${id}`), get: async () => ({ docs: [...rows.keys()].filter((k) => k.startsWith(name + '/')).map(snap) }) }),
    runTransaction: (run) => {
      const work = queue.then(async () => {
        const writes = [];
        const result = await run({
          get: async (ref) => { assert.equal(writes.length, 0, 'Firestore reads come before writes'); return snap(ref.path); },
          set: (ref, value, options) => writes.push([ref.path, value, options]),
        });
        writes.forEach((write) => put(...write));
        return result;
      });
      queue = work.catch(() => {});
      return work;
    },
  };
  return { db, rows };
}

function stripeMock() {
  const calls = [], invoices = new Map(), next = {};
  const step = async (name, args, run) => {
    calls.push([name, ...args]);
    const plan = next[name];
    delete next[name];
    if (plan?.before) throw plan.before;
    const result = run();
    if (plan?.after) throw plan.after;
    return structuredClone(result);
  };
  let pending = 0, count = 0;
  const set = (id, values) => { Object.assign(invoices.get(id), values); return invoices.get(id); };
  return {
    calls, invoices, next,
    names: () => calls.map(([name]) => name),
    addPending: (cents) => { pending += cents; },
    client: {
      invoiceItems: {
        create: (...args) => step('invoiceItems.create', args, () => { pending += args[0].amount; return { id: 'ii_' + ++count }; }),
        del: (...args) => step('invoiceItems.del', args, () => ({ deleted: true })),
      },
      invoices: {
        create: (...args) => step('invoices.create', args, () => {
          const id = 'in_' + ++count;
          invoices.set(id, { id, status: 'draft', subtotal: args[0].pending_invoice_items_behavior === 'include' ? pending : 0, description: args[0].description });
          pending = 0;
          return invoices.get(id);
        }),
        pay: (...args) => step('invoices.pay', args, () => set(args[0], { status: 'paid' })),
        retrieve: (...args) => step('invoices.retrieve', args, () => invoices.get(args[0])),
        voidInvoice: (...args) => step('invoices.voidInvoice', args, () => set(args[0], { status: 'void' })),
        del: (...args) => step('invoices.del', args, () => { invoices.delete(args[0]); return { deleted: true }; }),
      },
    },
  };
}

async function fixture(overrides = {}) {
  const store = firestore(), stripe = stripeMock();
  const f = { ...store, stripe, now: at(30) };
  const users = new Map([[billing.OWNER, OWNER_USER], ['member1', { uid: 'member1', email: 'member1@example.test', emailVerified: true }]]);
  const auth = {
    getUser: async (uid) => users.get(uid),
    verifyIdToken: async (token) => { if (!users.has(token)) throw Error('bad token'); return { uid: token, auth_time: START / 1000 }; },
  };
  f.service = billing.createService({ db: store.db, stripe: stripe.client, auth, now: () => f.now });
  f.start = (more) => f.service.recordTradingBotStart({
    uid: 'member1', email: 'member1@example.test', displayName: 'Sample Member', startedAt: at(0), consentAt: at(0),
    stripeCustomerId: 'cus_1', defaultPaymentMethodId: 'pm_1', agreedTermsNote: '$250 a month', ...more,
  });
  f.bill = (more) => f.service.billMonthlyCustomCharge({ uid: 'member1', amountCents: 25000, memo: 'Trading Bot, agreed monthly charge', billedBy: OWNER_USER, now: f.now, ...more });
  await f.start(overrides);
  return f;
}

/* ── Offer ──────────────────────────────────────────────────────────────── */
test('All-Access is $17/month + usage, with no end date and no other plans for new members', () => {
  assert.equal(offer.ALL_ACCESS_PRICE_USD, 17);
  assert.equal(offer.BILLING_MODEL, 'subscription');
  assert.equal(offer.INTERVAL, 'month');
  for (const when of [new Date('2026-12-19T12:00:00-07:00'), new Date('2027-03-01T00:00:00-07:00'), new Date('2030-01-01T00:00:00Z')]) assert.equal(offer.isAllAccessOfferActive(when), true);
  const state = offer.getMembershipOfferState();
  assert.deepEqual(state.newMemberPlans, [{ id: 'allaccess', priceUsd: 17, interval: 'month', cancelAnytime: true, niches: ['realestate', 'ecommerce', 'trading'] }]);
  assert.deepEqual(state.usage, { model: 'postpaid', billedMonthly: true, monthlyMinimumUsd: 30, adjustmentLabel: { en: 'Usage minimum adjustment', es: 'Ajuste por mínimo de uso', pt: 'Ajuste pelo mínimo de uso' } });
  assert.equal(state.usage.prepaid, undefined);
  assert.equal(state.usage.autoReload, undefined);
  assert.equal(offer.AUTO_RELOAD, undefined);
  assert.deepEqual(state.tradingBot, { usageOnlyDays: 30, customMonthlyFromDay: 30 });
  for (const gone of ['ALL_ACCESS_OFFER_END_ISO', 'POST_TIMER_PLANS', 'getCountdownParts', 'timerText', 'UNITS']) assert.equal(offer[gone], undefined, gone);
});

test('the offer line is the same words in English and Spanish everywhere', () => {
  assert.equal(offer.offerLine('en'), '$17/month + usage — full access to everything. Cancel anytime.');
  assert.equal(offer.offerLine('es'), '$17 al mes + uso — acceso completo a todo. Cancela cuando quieras.');
  assert.equal(offer.offerLine('pt'), '$17/mês + uso — acesso completo a tudo. Cancele quando quiser.');
  assert.equal(offer.offerLine('xx'), offer.offerLine('en'));
  assert.equal(offer.badgeText('es-MX'), '$17 al mes + uso');
  assert.equal(offer.usageFinePrint('en'), 'Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime.');
  assert.equal(offer.usageFinePrint('es'), 'El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes. Cancela cuando quieras.');
  assert.equal(offer.usageFinePrint('pt'), 'O uso é cobrado mensalmente pelo uso real, com um mínimo de uso de $30 por mês. Cancele quando quiser.');
  for (const text of Object.values(offer.USAGE_FINE_PRINT)) assert.doesNotMatch(text, /auto-?reload|prepaid|recarga|prepagad|pré-pago/i);
});

/* ── Billing rules ──────────────────────────────────────────────────────── */
test('days 0 to 29 are usage only, and day 30 can be billed', async () => {
  const f = await fixture();
  for (const now of [at(0), at(29), new Date(at(30) - 1)]) await assert.rejects(f.bill({ now }), { code: 'USAGE_ONLY_PERIOD' });
  assert.deepEqual(f.stripe.calls, []);
  assert.equal((await f.bill({ now: at(30) })).status, 'paid');
});

test('eligibility reports the days left, the month and the reason', () => {
  const member = { startedAt: START, consentAt: START, stripeCustomerId: 'cus_1', defaultPaymentMethodId: 'pm_1' };
  const check = (m, days) => billing.getMemberBillingEligibility(m, at(days));
  assert.deepEqual(check(member, 29), { eligible: false, reason: 'USAGE_ONLY_PERIOD', daysRemaining: 1, eligibleAt: START + 30 * DAY, billingMonth: '2027-02', alreadyBilledThisMonth: false, hasConsent: true, hasPaymentMethod: true });
  assert.equal(check(member, 0).daysRemaining, 30);
  assert.equal(check(member, 30).eligible, true);
  assert.equal(check({ ...member, startedAt: new Date(START).toISOString() }, 30).eligible, true);
  assert.equal(check({ ...member, startedAt: { toMillis: () => START } }, 30).eligible, true);
  assert.equal(check({ ...member, consentAt: null }, 30).reason, 'MISSING_BILLING_CONSENT');
  assert.equal(check({ ...member, defaultPaymentMethodId: null }, 30).reason, 'MISSING_PAYMENT_METHOD');
  assert.equal(check({ ...member, billedMonths: { '2027-02': {} } }, 30).reason, 'ALREADY_BILLED_THIS_MONTH');
  assert.equal(check({}, 30).reason, 'NOT_STARTED');
  // 02:00 UTC on March 1 is still February in Utah.
  assert.equal(billing.getMemberBillingEligibility(member, '2027-03-01T02:00:00Z').billingMonth, '2027-03');
  assert.equal(billing.getMemberBillingEligibility(member, '2027-03-01T02:00:00Z', 'America/Denver').billingMonth, '2027-02');
});

test('one charge per member per month, and the next month is open again', async () => {
  const f = await fixture();
  await f.bill();
  await assert.rejects(f.bill(), { code: 'ALREADY_BILLED_THIS_MONTH' });
  await assert.rejects(f.bill({ amountCents: 900, memo: 'Another charge' }), { code: 'ALREADY_BILLED_THIS_MONTH' });
  // Naming another month does not get a second charge into this one.
  for (const billingMonth of ['2027-01', '2027-03']) await assert.rejects(f.bill({ billingMonth }), { code: 'INVALID_BILLING_MONTH' });
  assert.equal(f.stripe.names().filter((n) => n === 'invoices.pay').length, 1);
  f.now = new Date('2027-03-01T00:00:00Z');
  assert.equal((await f.bill({ billingMonth: '2027-03' })).billingMonth, '2027-03');
});

test('two clicks at the same moment charge once', async () => {
  const f = await fixture();
  const results = await Promise.allSettled([f.bill(), f.bill()]);
  assert.deepEqual(results.map((r) => r.status).sort(), ['fulfilled', 'rejected']);
  assert.equal(results.find((r) => r.reason).reason.code, 'BILLING_IN_PROGRESS');
  assert.equal(f.stripe.names().filter((n) => n === 'invoices.pay').length, 1);
});

test('only the owner can bill or list', async () => {
  const f = await fixture();
  const others = [undefined, null, 'member1', { uid: 'member1', email: OWNER_USER.email, emailVerified: true, role: 'owner' },
    { ...OWNER_USER, emailVerified: false }, { ...OWNER_USER, email: 'other@example.test' }, { ...OWNER_USER, adminActorUid: billing.OWNER }];
  for (const billedBy of others) {
    await assert.rejects(f.bill({ billedBy }), { code: 'OWNER_ONLY' });
    await assert.rejects(f.service.listTradingBotBillingMembers({ billedBy }), { code: 'OWNER_ONLY' });
  }
  assert.deepEqual(f.stripe.calls, []);
});

test('consent, a saved card, a valid amount and a memo are all required', async () => {
  for (const [missing, code] of [[{ consentAt: null }, 'MISSING_BILLING_CONSENT'], [{ stripeCustomerId: null }, 'MISSING_PAYMENT_METHOD'], [{ defaultPaymentMethodId: null }, 'MISSING_PAYMENT_METHOD']]) {
    const f = await fixture(missing);
    await assert.rejects(f.bill(), { code });
    assert.deepEqual(f.stripe.calls, []);
  }
  const f = await fixture();
  for (const amountCents of [undefined, 0, -100, 99, 100.5, '25000', NaN, 10000001]) await assert.rejects(f.bill({ amountCents }), { code: 'INVALID_AMOUNT' });
  for (const memo of [undefined, '', '   ', 5, 'x'.repeat(501)]) await assert.rejects(f.bill({ memo }), { code: 'INVALID_MEMO' });
  for (const billingMonth of ['2027-13', '2027-00', '2027-2', 'February', '2027-02\n']) await assert.rejects(f.bill({ billingMonth }), { code: 'INVALID_BILLING_MONTH' });
  await assert.rejects(f.bill({ uid: 'nobody' }), { code: 'MEMBER_NOT_FOUND' });
  await assert.rejects(f.bill({ uid: 'a/b' }), { code: 'INVALID_MEMBER' });
  assert.deepEqual(f.stripe.calls, []);
  assert.equal((await f.bill({ amountCents: 100 })).amountCents, 100);
});

test('Stripe gets one item, one invoice and one payment, and the audit record is kept', async () => {
  const f = await fixture();
  const audit = await f.bill({ billingMonth: '2027-02', memo: '  Agreed monthly charge ' });
  const metadata = { uid: 'member1', billingMonth: '2027-02', kind: 'trading_bot_monthly_custom' };
  assert.deepEqual(f.stripe.calls, [
    ['invoiceItems.create', { customer: 'cus_1', amount: 25000, currency: 'usd', description: 'Agreed monthly charge', metadata }, { idempotencyKey: 'mm-tbot-member1-2027-02-item' }],
    ['invoices.create', { customer: 'cus_1', collection_method: 'charge_automatically', default_payment_method: 'pm_1', description: 'Agreed monthly charge', metadata, pending_invoice_items_behavior: 'include', auto_advance: false }, { idempotencyKey: 'mm-tbot-member1-2027-02-invoice' }],
    ['invoices.pay', 'in_2', { payment_method: 'pm_1' }, { idempotencyKey: 'mm-tbot-member1-2027-02' }],
  ]);
  assert.deepEqual(audit, { uid: 'member1', email: 'member1@example.test', billingMonth: '2027-02', amountCents: 25000, memo: 'Agreed monthly charge', stripeInvoiceId: 'in_2', billedBy: billing.OWNER, billedAt: f.now.getTime(), status: 'paid' });
  assert.deepEqual(f.rows.get('tradingBotMembers/member1').billedMonths, { '2027-02': audit });
  assert.deepEqual(f.rows.get('tradingBotCharges/member1_2027-02'), { ...audit, attempt: 1 });
});

/* ── When Stripe says no, or says nothing ───────────────────────────────── */
test('a declined card is voided before the month can be tried again', async () => {
  const f = await fixture();
  f.stripe.next['invoices.pay'] = { before: Object.assign(Error('Your card was declined.'), { type: 'StripeCardError', code: 'card_declined' }) };
  f.stripe.client.invoices.pay = ((pay) => (id, ...rest) => { f.stripe.invoices.get(id).status = 'open'; return pay(id, ...rest); })(f.stripe.client.invoices.pay);
  await assert.rejects(f.bill(), { code: 'PAYMENT_FAILED' });
  assert.equal(f.stripe.invoices.get('in_2').status, 'void');
  assert.deepEqual(f.rows.get('tradingBotMembers/member1').billedMonths, {});
  assert.equal((await f.bill({ amountCents: 20000 })).amountCents, 20000);
  assert.equal(f.stripe.calls.at(-1)[3].idempotencyKey, 'mm-tbot-member1-2027-02-try2');
});

test('a payment that went through before the connection dropped is recorded, not repeated', async () => {
  const f = await fixture();
  f.stripe.next['invoices.pay'] = { after: Object.assign(Error('timeout'), { type: 'StripeConnectionError' }) };
  assert.equal((await f.bill()).status, 'paid');
  await assert.rejects(f.bill(), { code: 'ALREADY_BILLED_THIS_MONTH' });
});

test('when Stripe stays unreachable, the next try checks the first invoice before charging', async () => {
  const f = await fixture();
  const down = Object.assign(Error('timeout'), { type: 'StripeConnectionError' });
  f.stripe.next['invoices.pay'] = { after: down };
  f.stripe.next['invoices.retrieve'] = { before: down };
  await assert.rejects(f.bill(), { code: 'BILLING_NEEDS_REVIEW' });
  assert.equal(f.rows.get('tradingBotCharges/member1_2027-02').status, 'review');
  await assert.rejects(f.bill({ amountCents: 99900 }), { code: 'ALREADY_BILLED_THIS_MONTH' });
  assert.equal(f.rows.get('tradingBotMembers/member1').billedMonths['2027-02'].amountCents, 25000);
  assert.equal(f.stripe.names().filter((n) => n === 'invoices.pay').length, 1);
});

test('a lost first response repeats the same keys, so Stripe cannot create a second item', async () => {
  const f = await fixture();
  f.stripe.next['invoiceItems.create'] = { before: Object.assign(Error('timeout'), { type: 'StripeConnectionError' }) };
  await assert.rejects(f.bill(), { code: 'BILLING_NEEDS_REVIEW' });
  await f.bill();
  const keys = f.stripe.calls.filter(([n]) => n === 'invoiceItems.create').map((c) => c[2].idempotencyKey);
  assert.deepEqual(keys, ['mm-tbot-member1-2027-02-item', 'mm-tbot-member1-2027-02-item']);
});

test('an invoice that picked up other pending items is removed, not paid', async () => {
  const f = await fixture();
  f.stripe.addPending(700);
  await assert.rejects(f.bill(), { code: 'INVOICE_MISMATCH' });
  assert.equal(f.stripe.invoices.size, 0);
  assert.ok(!f.stripe.names().includes('invoices.pay'));
});

/* ── Records and handlers ───────────────────────────────────────────────── */
test('recording a start again adds a card but keeps the start date and billed months', async () => {
  const f = await fixture({ defaultPaymentMethodId: null });
  await f.start({ startedAt: at(-90), defaultPaymentMethodId: 'pm_2' });
  await f.bill();
  const member = await f.start({ startedAt: at(40), consentAt: undefined, defaultPaymentMethodId: undefined });
  assert.equal(member.startedAt, START);
  assert.equal(member.consentAt, START);
  assert.equal(member.defaultPaymentMethodId, 'pm_2');
  assert.deepEqual(Object.keys(member.billedMonths), ['2027-02']);
  await assert.rejects(f.start({ startedAt: 'not a date' }), { code: 'INVALID_START' });
});

test('the owner list shows status, the month lock and history, without Stripe ids', async () => {
  const f = await fixture();
  await f.start({ uid: 'member2', email: 'member2@example.test', startedAt: at(18), consentAt: null });
  await f.bill();
  const { billingMonth, members } = await f.service.listTradingBotBillingMembers({ billedBy: OWNER_USER, now: f.now });
  assert.equal(billingMonth, '2027-02');
  assert.deepEqual(members.map((m) => [m.uid, m.reason, m.daysRemaining, m.billedThisMonthCents, m.history.length]),
    [['member1', 'ALREADY_BILLED_THIS_MONTH', 0, 25000, 1], ['member2', 'USAGE_ONLY_PERIOD', 18, null, 0]]);
  assert.doesNotMatch(JSON.stringify(members), /cus_|pm_/);
});

test('handlers work as Firebase callables', async () => {
  const f = await fixture();
  const handlers = billing.createTradingBotBillingHandlers(f.service);
  assert.deepEqual(Object.keys(handlers), ['recordStart', 'listMembers', 'billMonthlyCharge']);
  const owner = { uid: billing.OWNER, token: { auth_time: START / 1000 } };
  const data = { uid: 'member1', amountCents: 25000, memo: 'Agreed monthly charge' };
  await assert.rejects(handlers.billMonthlyCharge({ data }), { code: 'unauthenticated' });
  // A request cannot name its own owner or its own clock.
  await assert.rejects(handlers.billMonthlyCharge({ auth: { uid: 'member1', token: { auth_time: START / 1000 } }, data: { ...data, billedBy: OWNER_USER } }), { code: 'permission-denied', details: { code: 'OWNER_ONLY' } });
  await assert.rejects(handlers.billMonthlyCharge({ auth: { ...owner, token: { ...owner.token, adminActorUid: billing.OWNER } }, data }), { code: 'permission-denied' });
  f.now = at(29);
  await assert.rejects(handlers.billMonthlyCharge({ auth: owner, data: { ...data, now: at(60) } }), { code: 'failed-precondition', details: { code: 'USAGE_ONLY_PERIOD' } });
  f.now = at(30);
  assert.equal((await handlers.billMonthlyCharge({ auth: owner, data })).status, 'paid');
  assert.equal((await handlers.listMembers({ auth: owner, data: null })).members.length, 1);
  const started = await handlers.recordStart({ auth: owner, data: { uid: 'member3', email: 'member3@example.test' } });
  assert.equal(started.reason, 'USAGE_ONLY_PERIOD');
  assert.equal(started.startedAt, f.now.getTime());
});

test('handlers work as Express routes', async () => {
  const f = await fixture();
  const handlers = billing.createTradingBotBillingHandlers(f.service);
  const send = async (name, token, body, method = 'POST') => {
    const out = {};
    const res = { status(code) { out.status = code; return res; }, json(value) { out.body = value; return res; } };
    await handlers[name]({ method, headers: token ? { authorization: 'Bearer ' + token } : {}, body }, res);
    return out;
  };
  const data = { uid: 'member1', amountCents: 25000, memo: 'Agreed monthly charge' };
  assert.equal((await send('listMembers', billing.OWNER, {}, 'GET')).status, 405);
  assert.equal((await send('billMonthlyCharge', null, data)).status, 401);
  assert.equal((await send('billMonthlyCharge', 'member1', data)).status, 403);
  assert.equal((await send('billMonthlyCharge', billing.OWNER, { ...data, amountCents: 5 })).body.error.code, 'INVALID_AMOUNT');
  assert.equal((await send('billMonthlyCharge', billing.OWNER, data)).status, 200);
  const again = await send('billMonthlyCharge', billing.OWNER, data);
  assert.deepEqual([again.status, again.body.error.code], [409, 'ALREADY_BILLED_THIS_MONTH']);
});

test('unexpected errors do not leak details', async () => {
  const handlers = billing.createTradingBotBillingHandlers({ ownerFrom: async () => { throw Error('secret database detail'); } });
  await assert.rejects(handlers.listMembers({}), (error) => error.code === 'internal' && !/secret/.test(error.message));
});

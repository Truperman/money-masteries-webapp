'use strict';
/* Post-paid All-Access usage with a $30 monthly minimum (monthly-usage.js + service.js record/assert/flush).
   Stripe is a local fake that keeps invoices, honours idempotency keys and refuses items on non-draft invoices. */
const test = require('node:test'), assert = require('node:assert/strict');
const MU = require('../monthly-usage');
const { createMonthlyUsage, minimumCharge, OWNER_UID, OWNER_EMAIL, USAGE_CONSENT_VERSION, RETRY_MS, SETTLE_GRACE_MS, LOCK_STALE_MS } = MU;
const { createService, NANO_CENT, TERMS } = require('../service');

function memoryDb(){const rows=new Map();let queue=Promise.resolve();const ref=path=>({path,get:async()=>snap(path),set:async(v,o)=>rows.set(path,o?.merge?{...rows.get(path),...v}:v),collection:name=>collection(path+'/'+name)}),snap=p=>({exists:rows.has(p),data:()=>rows.get(p)}),collection=p=>{const q={doc:name=>ref(p+'/'+name),orderBy:()=>q,limit:()=>q,where:()=>q,get:async()=>({docs:[...rows].filter(([k])=>k.startsWith(p+'/')&&k.split('/').length===p.split('/').length+1).map(([k,v])=>({id:k.split('/').at(-1),data:()=>v,ref:ref(k)}))})};return q};const db={doc:ref,collection,runTransaction:fn=>{const work=queue.then(async()=>{let writes=[],written=false;const tx={get:async r=>{assert(!written,'Reads after writes are invalid');return snap(r.path)},create:(r,v)=>{assert(!rows.has(r.path),'create on existing '+r.path);written=true;writes.push([r.path,v])},set:(r,v,o)=>{written=true;writes.push([r.path,o?.merge?{...rows.get(r.path),...v}:v])}};const result=await fn(tx);for(const [k,v]of writes)rows.set(k,o2(v));return result});queue=work.catch(()=>{});return work;}};const o2=v=>v;return {db,rows};}

const DAY = 86400, START = 1800000000, END = START + 30 * DAY, NEXT_END = END + 31 * DAY;

/* Fake Stripe billing: invoices, invoice items, pay, subscriptions, idempotency keys. */
function fakeStripe() {
  const invoices = new Map(), items = new Map(), byKey = new Map(), calls = [];
  let card = 'ok', failNextItem = null, finalizeAfterItems = null, loseNext = false, n = 0;
  const cardError = () => Object.assign(new Error('Your card was declined.'), { type: 'StripeCardError', code: 'card_declined', decline_code: 'insufficient_funds' });
  function idem(name, params, opts, run) {
    calls.push({ name, params, key: opts?.idempotencyKey });
    const k = opts?.idempotencyKey;
    assert.ok(k, name + ' needs an idempotency key');
    if (byKey.has(k)) { const r = byKey.get(k); assert.deepEqual(r.params, params, 'idempotency key reused with other params: ' + k); if (r.error) throw r.error; return r.result; }
    let result, error;
    try { result = run(); } catch (e) { error = e; }
    if (!(error && error.transient)) byKey.set(k, { params, result, error });
    if (error) throw error;
    return result;
  }
  const total = (inv) => inv.lines.reduce((s, l) => s + l.amount, 0);
  const stripe = {
    invoices,
    items,
    calls,
    setCard: (v) => { card = v; },
    failNextItem: (v) => { failNextItem = v; },
    loseNextItemResponse: () => { loseNext = true; },
    finalizeAfter: (count) => { finalizeAfterItems = count; },
    charged: () => [...invoices.values()].filter((i) => i.status === 'paid').reduce((s, i) => s + total(i), 0),
    addRenewal(over = {}) {
      const inv = { id: 'in_renew_' + (++n), object: 'invoice', customer: 'cus_a', status: 'draft', billing_reason: 'subscription_cycle', subscription: 'sub_a', period_start: START, period_end: END,
        lines: [{ id: 'il_sub', amount: 1700, period: { start: END, end: NEXT_END }, metadata: {} }], ...over };
      invoices.set(inv.id, inv);
      return inv;
    },
    payInvoice(id) { const inv = invoices.get(id); inv.status = 'paid'; return inv; },
    invoiceItems: {
      create: async (params, opts) => idem('invoiceItems.create', params, opts, () => {
        if (failNextItem) { const e = failNextItem; failNextItem = null; throw e; }
        const inv = invoices.get(params.invoice);
        assert.ok(inv, 'items must name an invoice');
        if (inv.status !== 'draft') throw Object.assign(new Error('You can only add invoice items to draft invoices.'), { type: 'StripeInvalidRequestError', code: 'invoice_not_editable' });
        const item = { id: 'ii_' + (items.size + 1), ...params };
        items.set(item.id, item);
        inv.lines.push({ id: 'il_' + item.id, amount: params.amount, description: params.description, metadata: params.metadata, invoice_item: item.id });
        if (finalizeAfterItems != null && --finalizeAfterItems === 0) { inv.status = 'open'; finalizeAfterItems = null; }
        if (loseNext) { loseNext = false; byKey.set(opts.idempotencyKey, { params, result: item }); throw Object.assign(new Error('socket hang up'), { type: 'StripeConnectionError', transient: true }); }
        return item;
      }),
    },
  };
  stripe.invoices = {
    _map: invoices,
    retrieve: async (id) => { const inv = invoices.get(id); if (!inv) throw Object.assign(new Error('No such invoice'), { type: 'StripeInvalidRequestError' }); return { ...inv, lines: { data: inv.lines } }; },
    create: async (params, opts) => idem('invoices.create', params, opts, () => { const inv = { id: 'in_usage_' + (++n), object: 'invoice', status: 'draft', lines: [], ...params, customer: params.customer }; invoices.set(inv.id, inv); return { ...inv }; }),
    finalizeInvoice: async (id, params, opts) => idem('invoices.finalizeInvoice', { id, ...params }, opts, () => { const inv = invoices.get(id); inv.status = 'open'; return { ...inv }; }),
    pay: async (id, params, opts) => idem('invoices.pay', { id, ...params }, opts, () => {
      const inv = invoices.get(id);
      if (inv.status === 'paid') throw Object.assign(new Error('Invoice is already paid'), { type: 'StripeInvalidRequestError', code: 'invoice_already_paid' });
      if (card === 'decline' && !params.payment_method) throw cardError();
      if (card === 'decline' && params.payment_method === 'pm_bad') throw cardError();
      if (card === 'network') throw Object.assign(new Error('socket hang up'), { type: 'StripeConnectionError', transient: true });
      inv.status = 'paid';
      return { ...inv };
    }),
    listLineItems: async (id) => ({ data: invoices.get(id).lines }),
  };
  stripe.subscriptions = { retrieve: async (id) => stripe.sub || { id, customer: 'cus_a', status: 'active', current_period_start: END, current_period_end: NEXT_END }, update: async (id, p) => { calls.push({ name: 'subscriptions.update', params: p }); return { id, ...p }; } };
  stripe.customers = { update: async (id, p) => { calls.push({ name: 'customers.update', params: p }); return { id }; } };
  stripe.paymentMethods = { retrieve: async (id) => ({ id, customer: id === 'pm_foreign' ? 'cus_other' : 'cus_a', card: { brand: 'visa', last4: id === 'pm_new' ? '1111' : '4242' } }) };
  stripe.checkout = { sessions: {
    create: async (p) => { calls.push({ name: 'checkout.sessions.create', params: p }); return { id: 'cs_test_card', url: 'https://checkout.stripe.com/c/pay/cs_test_card' }; },
    retrieve: async (id) => stripe.sessions?.[id],
  } };
  return stripe;
}

async function fixture({ users, minimum, exempt = false, uid = 'a' } = {}) {
  const { db, rows } = memoryDb(), stripe = fakeStripe();
  let t = START * 1000 + 3600000;
  const people = users || { a: { uid: 'a', email: 'a@test.com', emailVerified: true }, [OWNER_UID]: { uid: OWNER_UID, email: OWNER_EMAIL, emailVerified: true }, imposter: { uid: 'imposter', email: OWNER_EMAIL, emailVerified: true } };
  const engine = createMonthlyUsage({ db, stripe, now: () => t, getUser: async (id) => { if (!people[id]) throw Object.assign(new Error('no user'), { code: 'auth/user-not-found' }); return people[id]; } });
  const service = createService({ db, stripe, identity: async (r) => ({ uid: r.auth.uid }), now: () => t, priceId: 'price_mm', meterId: 'mtr_mm', meterName: 'mm_cents' });
  if (minimum != null) rows.set('usageConfig/usageMinimum', { minimumCents: minimum });
  if (exempt) rows.set('usageAccounts/' + uid, { uid, platform: 'money_masteries', billingExempt: true });
  await engine.enrollFromCheckout({ uid, stripeCustomerId: 'cus_a', subscriptionId: 'sub_a', paymentMethodId: 'pm_card', cardBrand: 'visa', cardLast4: '4242', consentVersion: USAGE_CONSENT_VERSION, checkoutSessionId: 'cs_join', periodStart: START, periodEnd: END, lang: 'en' });
  const event = (receiptId, cents) => ({ receiptId, provider: 'anthropic', service: 'ai', costNanoUsd: Math.round(cents * NANO_CENT / 5), chargeNanoUsd: Math.round(cents * NANO_CENT), rateVersion: 'rate-v1' });
  return {
    db, rows, stripe, engine, service, event, uid,
    now: () => t, advance: (ms) => { t += ms; }, at: (sec) => { t = sec * 1000; },
    acct: () => rows.get('usageAccounts/' + uid),
    period: (start) => rows.get('usageAccounts/' + uid + '/usagePeriods/p_' + start),
    sub: (name) => [...rows].filter(([k]) => k.startsWith('usageAccounts/' + uid + '/' + name + '/')).map(([k, v]) => ({ id: k.split('/').at(-1), ...v })),
    mail: () => [...rows].filter(([k]) => k.startsWith('mailQueue/')).map(([, v]) => v),
    renew: async (over) => { const inv = stripe.addRenewal(over); t = END * 1000 + 1000; return { inv, out: await engine.handleStripeEvent({ type: 'invoice.created', data: { object: { ...inv, lines: { data: inv.lines } } } }) }; },
  };
}
const ourLines = (inv) => inv.lines.filter((l) => l.metadata?.purpose === 'monthly_usage');

test('minimum math: $12 -> $12 + $18 adjustment, $50 -> $50, $0 -> $30, exempt -> $0', () => {
  assert.deepEqual(minimumCharge({ usageCents: 1200, minimumCents: 3000 }), { usageCents: 1200, minimumCents: 3000, adjustmentCents: 1800, totalCents: 3000, exempt: false });
  assert.deepEqual(minimumCharge({ usageCents: 5000, minimumCents: 3000 }), { usageCents: 5000, minimumCents: 3000, adjustmentCents: 0, totalCents: 5000, exempt: false });
  assert.deepEqual(minimumCharge({ usageCents: 0, minimumCents: 3000 }), { usageCents: 0, minimumCents: 3000, adjustmentCents: 3000, totalCents: 3000, exempt: false });
  assert.deepEqual(minimumCharge({ usageCents: 5000, minimumCents: 3000, exempt: true }), { usageCents: 0, minimumCents: 0, adjustmentCents: 0, totalCents: 0, exempt: true });
  assert.equal(MU.DEFAULT_MINIMUM_CENTS, 3000);
});

test('enrollment saves consent, card and the first period with the minimum fixed at period start', async () => {
  const f = await fixture();
  const mu = f.acct().monthlyUsage;
  assert.deepEqual({ model: mu.model, status: mu.status, v: mu.consentVersion, pm: mu.paymentMethodId, cus: mu.stripeCustomerId, sub: mu.subscriptionId, cur: mu.currentPeriod },
    { model: 'monthly_minimum_v1', status: 'active', v: USAGE_CONSENT_VERSION, pm: 'pm_card', cus: 'cus_a', sub: 'sub_a', cur: { key: 'p_' + START, start: START, end: END } });
  assert.equal(f.period(START).minimumCents, 3000);
  assert.equal(f.acct().autoReload, undefined, 'no prepaid auto-reload');
  assert.equal(f.acct().creditBalanceCents, undefined, 'no credit balance');
  assert.equal((await f.engine.enrollFromCheckout({ uid: 'a', stripeCustomerId: 'cus_a', subscriptionId: 'sub_a', paymentMethodId: 'pm_card', consentVersion: USAGE_CONSENT_VERSION, checkoutSessionId: 'cs_join', periodStart: START, periodEnd: END })).duplicate, true);
  assert.equal(f.rows.get('usageMonthlyCustomers/cus_a').uid, 'a');
  await assert.rejects(f.engine.enrollFromCheckout({ uid: 'b', stripeCustomerId: 'cus_b', subscriptionId: 'sub_b', checkoutSessionId: 'cs_b', periodStart: START, periodEnd: END }), { code: 'failed-precondition' }, 'consent is required');
});

test('usage is attributed to its membership period and is never sent to the meter', async () => {
  const f = await fixture();
  await f.service.assert('a');
  const out = await f.service.record('a', f.event('r1', 700));
  assert.deepEqual({ m: out.monthly, k: out.periodKey }, { m: true, k: 'p_' + START });
  await f.service.record('a', f.event('r2', 500.5));
  assert.equal((await f.service.record('a', f.event('r2', 500.5))).duplicate, true, 'a replayed receipt is not counted twice');
  assert.equal(f.period(START).accruedNanoUsd, 1200.5 * NANO_CENT);
  assert.equal(f.acct().accruedNanoUsd || 0, 0, 'nothing accrues for the metered subscription');
  assert.deepEqual(await f.service.flush('a'), { sent: 0, skipped: 'monthly_minimum' });
  const ev = f.sub('events')[0];
  assert.equal(ev.collectionMethod, 'monthly_minimum');assert.equal(ev.periodKey, 'p_' + START);
  // Usage after the period end but before the renewal webhook belongs to the next period.
  f.at(END + 60);
  assert.equal((await f.service.record('a', f.event('r3', 100))).periodKey, 'p_' + END);
});

test('existing metered members are unchanged: usage accrues and flushes to the meter', async () => {
  const { db, rows } = memoryDb(), events = [];
  const stripe = { customers: { retrieve: async (c) => ({ id: c, metadata: { platform: 'money_masteries', memberUid: 'm', purpose: 'usage_v2' } }) }, billing: { meterEvents: { create: async (e) => { events.push(e); return e; } } } };
  const t = 1800000000000, service = createService({ db, stripe, identity: async () => ({}), now: () => t, priceId: 'price_mm', meterId: 'mtr_mm', meterName: 'mm_cents' });
  rows.set('usageAccounts/m', { uid: 'm', platform: 'money_masteries', status: 'active', customerId: 'cus_m', subscriptionId: 'sub_m', termsVersion: TERMS, limitCents: 1000, accruedNanoUsd: 0, submittedCents: 0, paidCents: 0, heldNanoUsd: 0, verifiedAt: t });
  const out = await service.record('m', { receiptId: 'x', provider: 'anthropic', service: 'ai', costNanoUsd: 1, chargeNanoUsd: 250 * NANO_CENT, rateVersion: 'v' });
  assert.equal(out.monthly, undefined);
  assert.equal(rows.get('usageAccounts/m').accruedNanoUsd, 250 * NANO_CENT);
  assert.deepEqual(await service.flush('m'), { sent: 250 });
  assert.equal(events.length, 1);
  assert.equal(service.monthlyMember(rows.get('usageAccounts/m')), false);
});

test('renewal: $12 of usage goes on the draft renewal invoice with an $18 "Usage minimum adjustment" line', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  const { inv, out } = await f.renew();
  assert.equal(out.handled, true);assert.equal(out.collection, 'renewal_invoice');
  const lines = ourLines(f.stripe.invoices._map.get(inv.id));
  assert.deepEqual(lines.map((l) => [l.metadata.line, l.amount]), [['usage', 1200], ['adjustment', 1800]]);
  assert.match(lines[0].description, /^AI & automation usage \(/);
  assert.match(lines[1].description, /^Usage minimum adjustment/);
  const p = f.period(START);
  assert.equal(p.state, 'invoiced');assert.deepEqual(p.settlement && [p.settlement.usageCents, p.settlement.adjustmentCents, p.settlement.totalCents], [1200, 1800, 3000]);
  assert.equal(f.acct().monthlyUsage.currentPeriod.start, END, 'the next period is open');
  assert.equal(f.period(END).minimumCents, 3000);
  // Every Stripe write carried a deterministic key.
  assert.ok(f.stripe.calls.filter((c) => c.name.startsWith('invoice')).every((c) => /^mm_mu_a_p_\d+_/.test(c.key)));
  // Stripe collects the renewal; invoice.paid marks the period paid.
  f.stripe.payInvoice(inv.id);
  await f.engine.handleStripeEvent({ type: 'invoice.paid', data: { object: { id: inv.id, customer: 'cus_a' } } });
  assert.equal(f.period(START).state, 'paid');
});

test('renewal: $50 of usage is charged as $50 with no adjustment line; $0 is charged the $30 minimum', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('big', 5000));
  const { inv } = await f.renew();
  assert.deepEqual(ourLines(f.stripe.invoices._map.get(inv.id)).map((l) => [l.metadata.line, l.amount]), [['usage', 5000]]);
  const g = await fixture();
  const r = await g.renew();
  assert.deepEqual(ourLines(g.stripe.invoices._map.get(r.inv.id)).map((l) => [l.metadata.line, l.amount, l.description.split(' (')[0]]), [['adjustment', 3000, 'Usage minimum adjustment']]);
});

test('Spanish and Portuguese members see localized invoice lines', async () => {
  const f = await fixture();
  f.rows.set('usageAccounts/a', { ...f.acct(), monthlyUsage: { ...f.acct().monthlyUsage, lang: 'es' } });
  const { inv } = await f.renew();
  assert.match(ourLines(f.stripe.invoices._map.get(inv.id))[0].description, /^Ajuste por mínimo de uso/);
  assert.equal(MU.LABELS.pt.adjustment, 'Ajuste pelo mínimo de uso');
});

test('webhook replays and concurrent deliveries never double charge', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  const { inv } = await f.renew();
  const replay = { type: 'invoice.created', data: { object: { ...f.stripe.invoices._map.get(inv.id), lines: { data: f.stripe.invoices._map.get(inv.id).lines } } } };
  for (let i = 0; i < 3; i++) assert.equal((await f.engine.handleStripeEvent(replay)).duplicate, true);
  // Even after the draft is finalized, a replay must not move lines to a separate invoice.
  f.stripe.invoices._map.get(inv.id).status = 'open';
  await f.engine.handleStripeEvent(replay);
  assert.equal(f.stripe.items.size, 2);
  assert.equal([...f.stripe.invoices._map.values()].filter((i) => i.metadata?.purpose === 'monthly_usage').length, 0, 'no separate usage invoice');
  // Two deliveries at the same time: one settles, the other is told to retry, and nothing is added twice.
  const g = await fixture();
  await g.service.record('a', g.event('r1', 1200));
  const inv2 = g.stripe.addRenewal(); g.at(END + 10);
  const e = { type: 'invoice.created', data: { object: { ...inv2, lines: { data: inv2.lines } } } };
  const results = await Promise.allSettled([g.engine.handleStripeEvent(e), g.engine.handleStripeEvent(e)]);
  assert.ok(results.some((r) => r.status === 'fulfilled'));
  for (const r of results) if (r.status === 'rejected') assert.equal(r.reason.code, 'aborted');
  await g.engine.handleStripeEvent(e);
  assert.equal(ourLines(g.stripe.invoices._map.get(inv2.id)).length, 2);
  assert.equal(g.stripe.items.size, 2);
});

test('a missed draft window falls back to one separate invoice charged to the saved card, and is marked so it is not billed twice', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  const { inv, out } = await f.renew({ status: 'open' });
  assert.equal(out.collection, 'separate_invoice');
  assert.equal(ourLines(f.stripe.invoices._map.get(inv.id)).length, 0);
  const usage = [...f.stripe.invoices._map.values()].filter((i) => i.metadata?.purpose === 'monthly_usage');
  assert.equal(usage.length, 1);
  assert.deepEqual({ cm: usage[0].collection_method, pm: usage[0].default_payment_method, ex: usage[0].pending_invoice_items_behavior, st: usage[0].status }, { cm: 'charge_automatically', pm: 'pm_card', ex: 'exclude', st: 'paid' });
  assert.deepEqual(ourLines(usage[0]).map((l) => l.amount), [1200, 1800]);
  assert.equal(f.period(START).state, 'paid');assert.equal(f.period(START).collection, 'separate_invoice');
  await f.engine.handleStripeEvent({ type: 'invoice.created', data: { object: { ...inv, lines: { data: inv.lines } } } });
  await f.engine.sweepAccount('a');
  assert.equal([...f.stripe.invoices._map.values()].filter((i) => i.metadata?.purpose === 'monthly_usage').length, 1);
  assert.equal(f.stripe.charged(), 3000);
});

test('finalized between the two items: the usage stays on the renewal invoice and only the adjustment goes separate', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  f.stripe.finalizeAfter(1);
  const { inv, out } = await f.renew();
  assert.equal(out.collection, 'mixed');
  assert.deepEqual(ourLines(f.stripe.invoices._map.get(inv.id)).map((l) => l.metadata.line), ['usage']);
  const usage = [...f.stripe.invoices._map.values()].filter((i) => i.metadata?.purpose === 'monthly_usage');
  assert.deepEqual(ourLines(usage[0]).map((l) => [l.metadata.line, l.amount]), [['adjustment', 1800]]);
  assert.equal(f.period(START).state, 'invoiced', 'waiting for the renewal invoice to be paid');
  f.stripe.payInvoice(inv.id);
  await f.engine.handleStripeEvent({ type: 'invoice.paid', data: { object: { id: inv.id, customer: 'cus_a' } } });
  assert.equal(f.period(START).state, 'paid');
});

test('a crash after Stripe accepted an item resumes with the same keys and the same frozen amounts', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  f.stripe.failNextItem(Object.assign(new Error('socket hang up'), { type: 'StripeConnectionError', transient: true }));
  await assert.rejects(f.renew(), (e) => e.type === 'StripeConnectionError');
  assert.equal(f.period(START).state, 'settling');
  // Usage arriving now rolls into the next period instead of changing the frozen one.
  await f.service.record('a', f.event('late', 900));
  assert.equal(f.period(START).settlement.usageCents, 1200);
  assert.equal(f.period(END).accruedNanoUsd, 900 * NANO_CENT);
  const inv = [...f.stripe.invoices._map.values()].find((i) => i.billing_reason === 'subscription_cycle');
  const e = { type: 'invoice.created', data: { object: { ...inv, lines: { data: inv.lines } } } };
  await assert.rejects(f.engine.handleStripeEvent(e), { code: 'aborted' }, 'a fresh lock makes Stripe retry later');
  f.advance(LOCK_STALE_MS + 1000);
  await f.engine.handleStripeEvent(e);
  assert.deepEqual(ourLines(f.stripe.invoices._map.get(inv.id)).map((l) => l.amount), [1200, 1800]);
  assert.equal(f.period(START).state, 'invoiced');
});

test('an item Stripe accepted whose response was lost is found on the finalized renewal invoice, not charged again', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  f.stripe.loseNextItemResponse();
  await assert.rejects(f.renew(), (e) => e.type === 'StripeConnectionError');
  const inv = [...f.stripe.invoices._map.values()].find((i) => i.billing_reason === 'subscription_cycle');
  inv.status = 'open'; // Stripe finalized the renewal before we came back
  f.advance(LOCK_STALE_MS + 1000);
  await f.engine.sweepAccount('a');
  f.at(END + SETTLE_GRACE_MS / 1000 + 120);
  await f.engine.sweepAccount('a');
  assert.deepEqual(ourLines(inv).map((l) => [l.metadata.line, l.amount]), [['usage', 1200]]);
  const usage = [...f.stripe.invoices._map.values()].filter((i) => i.metadata?.purpose === 'monthly_usage');
  assert.equal(usage.length, 1);assert.deepEqual(ourLines(usage[0]).map((l) => [l.metadata.line, l.amount]), [['adjustment', 1800]], 'only the adjustment goes separate');
  assert.equal(f.stripe.items.size, 2);
});

test('late receipts after settlement roll into the next period and sub-cent remainders carry over', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200.4));
  await f.renew();
  assert.equal(f.period(START).settlement.usageCents, 1200);
  assert.equal(f.period(END).accruedNanoUsd, 0.4 * NANO_CENT, 'the fraction is carried');
  // A receipt timestamped in the closed period but recorded after it was settled.
  f.at(START + 10 * DAY);
  const out = await f.service.record('a', f.event('late', 300));
  assert.equal(out.periodKey, 'p_' + END);
  assert.equal(f.period(START).settlement.usageCents, 1200, 'the closed period is not changed');
  assert.equal(f.period(END).accruedNanoUsd, 300.4 * NANO_CENT);
});

test('the minimum is fixed when a period starts: an owner change applies to the next period only', async () => {
  const f = await fixture();
  f.rows.set('usageConfig/usageMinimum', { minimumCents: 5000 });
  const { inv } = await f.renew();
  assert.deepEqual(ourLines(f.stripe.invoices._map.get(inv.id)).map((l) => l.amount), [3000], 'closed period keeps its $30');
  assert.equal(f.period(END).minimumCents, 5000, 'the new period got the new minimum');
  assert.equal((await f.engine.getOverview('a')).minimumCents, 5000);
});

test('final partial period on cancellation: cancel at period end and an immediate cancel both charge the minimum', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  f.at(END + 5);
  const out = await f.engine.handleStripeEvent({ type: 'customer.subscription.deleted', data: { object: { id: 'sub_a', customer: 'cus_a', status: 'canceled', ended_at: END, canceled_at: START + 5 * DAY } } });
  assert.equal(out.fullPeriod, true);
  const fin = [...f.stripe.invoices._map.values()].filter((i) => i.metadata?.purpose === 'monthly_usage');
  assert.equal(fin.length, 1);assert.equal(fin[0].metadata.kind, 'final');assert.equal(fin[0].status, 'paid');
  assert.deepEqual(ourLines(fin[0]).map((l) => [l.metadata.line, l.amount]), [['usage', 1200], ['adjustment', 1800]]);
  assert.equal(f.acct().monthlyUsage.status, 'ended');
  // Replays of the deletion do nothing.
  await f.engine.handleStripeEvent({ type: 'customer.subscription.deleted', data: { object: { id: 'sub_a', customer: 'cus_a', status: 'canceled', ended_at: END } } });
  assert.equal([...f.stripe.invoices._map.values()].filter((i) => i.metadata?.purpose === 'monthly_usage').length, 1);
  // Paid agents stop once the membership ended.
  await assert.rejects(f.service.assert('a'), { code: 'failed-precondition' });

  const g = await fixture();
  await g.service.record('a', g.event('r1', 1200));
  g.at(START + 10 * DAY);
  const early = await g.engine.handleStripeEvent({ type: 'customer.subscription.deleted', data: { object: { id: 'sub_a', customer: 'cus_a', status: 'canceled', ended_at: START + 10 * DAY } } });
  assert.equal(early.fullPeriod, true);
  const inv = [...g.stripe.invoices._map.values()].filter((i) => i.metadata?.purpose === 'monthly_usage');
  assert.deepEqual(ourLines(inv[0]).map((l) => [l.metadata.line, l.amount]), [['usage', 1200], ['adjustment', 1800]]);
  // A late receipt after the end is billed later as actual usage, without a minimum.
  await g.service.record('a', g.event('after', 250));
  g.advance(2 * 3600000);
  await g.engine.sweepAccount('a');
  const late = [...g.stripe.invoices._map.values()].filter((i) => i.metadata?.purpose === 'monthly_usage');
  assert.equal(late.length, 2);assert.deepEqual(ourLines(late[1]).map((l) => l.amount), [250]);
});

test('a failed usage payment pauses paid agents, notifies in-app and by email, and paying unpauses', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  f.stripe.setCard('decline');
  await f.renew({ status: 'open' });
  const hold = f.acct().usageHold;
  assert.equal(hold.active, true);assert.equal(hold.kind, 'separate');assert.equal(hold.amountCents, 3000);assert.equal(hold.nextRetryAt, f.now() + RETRY_MS[0]);
  assert.equal(f.period(START).state, 'payment_failed');
  await assert.rejects(f.service.assert('a'), (e) => e.code === 'resource-exhausted' && /Update your card/.test(e.message));
  assert.throws(() => f.service.usageGate(f.acct(), 'a', 1, 'limit'), { code: 'resource-exhausted' });
  const notes = f.sub('notifications');
  assert.equal(notes.length, 1);assert.equal(notes[0].type, 'usage_payment_failed');assert.equal(notes[0].actionLabel, 'Update card');
  assert.equal(f.mail().length, 1);assert.equal(f.mail()[0].template, 'usage_payment_failed');assert.equal(f.mail()[0].to, 'a@test.com');
  // Stripe's own invoice.payment_failed for the same attempt does not notify twice.
  const usageInv = [...f.stripe.invoices._map.values()].find((i) => i.metadata?.purpose === 'monthly_usage');
  await f.engine.handleStripeEvent({ type: 'invoice.payment_failed', data: { object: { id: usageInv.id, customer: 'cus_a', attempt_count: 1 } } });
  assert.equal(f.mail().length, 1);assert.equal(f.acct().usageHold.attempts, 1);
  // Not due yet: the sweeper waits. When due it retries with a new key; still declined, backs off.
  await f.engine.sweepAccount('a');
  assert.equal(f.stripe.calls.filter((c) => c.name === 'invoices.pay').length, 1);
  f.advance(RETRY_MS[0] + 1000);
  await f.engine.sweepAccount('a');
  const pays = f.stripe.calls.filter((c) => c.name === 'invoices.pay');
  assert.equal(pays.length, 2);assert.notEqual(pays[0].key, pays[1].key);
  assert.equal(f.acct().usageHold.attempts, 2);assert.equal(f.mail().length, 2);
  // Stripe collects it (Smart Retries or the member paid the hosted invoice): invoice.paid unpauses.
  f.stripe.payInvoice(usageInv.id);
  await f.engine.handleStripeEvent({ type: 'invoice.paid', data: { object: { id: usageInv.id, customer: 'cus_a' } } });
  assert.equal(f.acct().usageHold, null);
  assert.equal(f.period(START).state, 'paid');
  await f.service.assert('a');
  assert.ok(f.sub('notifications').every((n) => n.resolved));
});

test('updating the card retries the unpaid usage invoice with the new card and unpauses on success', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  f.stripe.setCard('decline');
  await f.renew({ status: 'open' });
  assert.equal(f.acct().usageHold.active, true);
  const card = await f.engine.createCardUpdateSession('a', { successUrl: 'https://www.moneymasteries.com/?card_update={CHECKOUT_SESSION_ID}', cancelUrl: 'https://www.moneymasteries.com/?card_update=cancelled' });
  assert.equal(card.url, 'https://checkout.stripe.com/c/pay/cs_test_card');
  const created = f.stripe.calls.find((c) => c.name === 'checkout.sessions.create').params;
  assert.deepEqual({ mode: created.mode, customer: created.customer, purpose: created.metadata.purpose }, { mode: 'setup', customer: 'cus_a', purpose: 'usage_card_update' });
  f.stripe.sessions = { cs_test_new: { id: 'cs_test_new', mode: 'setup', status: 'complete', created: START + 99, customer: 'cus_a', client_reference_id: 'a', metadata: { platform: 'money_masteries', purpose: 'usage_card_update', memberUid: 'a' }, setup_intent: { status: 'succeeded', customer: 'cus_a', payment_method: 'pm_new' } } };
  const out = await f.engine.confirmCardUpdateSession('a', 'cs_test_new');
  assert.equal(out.updated, true);assert.equal(out.retry.retried, true);
  assert.equal(f.acct().monthlyUsage.paymentMethodId, 'pm_new');assert.equal(f.acct().monthlyUsage.cardLast4, '1111');
  assert.equal(f.acct().usageHold, null, 'paid with the new card, agents resume');
  assert.ok(f.stripe.calls.some((c) => c.name === 'customers.update' && c.params.invoice_settings.default_payment_method === 'pm_new'));
  assert.ok(f.stripe.calls.some((c) => c.name === 'subscriptions.update' && c.params.default_payment_method === 'pm_new'));
  await f.service.assert('a');
  // Browser return + webhook: applied once.
  assert.equal((await f.engine.handleCardUpdateEvent({ type: 'checkout.session.completed', data: { object: { id: 'cs_test_new', mode: 'setup', client_reference_id: 'a', metadata: { platform: 'money_masteries', purpose: 'usage_card_update', memberUid: 'a' } } } })).duplicate, true);
  // A card from another customer is refused.
  f.stripe.sessions.cs_test_bad = { ...f.stripe.sessions.cs_test_new, id: 'cs_test_bad', created: START + 200, setup_intent: { status: 'succeeded', customer: 'cus_a', payment_method: 'pm_foreign' } };
  await assert.rejects(f.engine.confirmCardUpdateSession('a', 'cs_test_bad'), { code: 'permission-denied' });
});

test('a failed renewal invoice with usage lines pauses agents and is left to Stripe Smart Retries', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  const { inv } = await f.renew();
  f.stripe.invoices._map.get(inv.id).status = 'open';
  await f.engine.handleStripeEvent({ type: 'invoice.payment_failed', data: { object: { id: inv.id, customer: 'cus_a', attempt_count: 1, last_payment_error: { code: 'card_declined' } } } });
  const hold = f.acct().usageHold;
  assert.deepEqual({ a: hold.active, k: hold.kind, by: hold.retryBy, next: hold.nextRetryAt }, { a: true, k: 'renewal', by: 'stripe', next: null });
  await assert.rejects(f.service.assert('a'), { code: 'resource-exhausted' });
  f.advance(RETRY_MS[2] * 2);
  await f.engine.sweepAccount('a');
  assert.equal(f.stripe.calls.filter((c) => c.name === 'invoices.pay').length, 0, 'we do not pay subscription invoices on a schedule');
  f.stripe.payInvoice(inv.id);
  await f.engine.handleStripeEvent({ type: 'invoice.paid', data: { object: { id: inv.id, customer: 'cus_a' } } });
  assert.equal(f.acct().usageHold, null);
});

test('the sweeper bills a period whose renewal invoice never arrived, once, after the grace window', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  f.at(END + 60);
  await f.engine.sweepAccount('a');
  assert.equal(f.stripe.invoices._map.size, 0, 'waits for the renewal webhook first');
  f.at(END + SETTLE_GRACE_MS / 1000 + 60);
  await f.engine.sweepAccount('a');
  await f.engine.sweepAccount('a');
  const usage = [...f.stripe.invoices._map.values()].filter((i) => i.metadata?.purpose === 'monthly_usage');
  assert.equal(usage.length, 1);assert.deepEqual(ourLines(usage[0]).map((l) => l.amount), [1200, 1800]);
  assert.equal(f.acct().monthlyUsage.currentPeriod.start, END);
  // A late invoice.created for that renewal now finds the period settled.
  const inv = f.stripe.addRenewal();
  await f.engine.handleStripeEvent({ type: 'invoice.created', data: { object: { ...inv, lines: { data: inv.lines } } } });
  assert.equal(ourLines(f.stripe.invoices._map.get(inv.id)).length, 0);
});

test('billing-exempt (owner/admin) accounts pay no usage and no minimum', async () => {
  const f = await fixture({ exempt: true });
  await f.service.record('a', f.event('r1', 1200));
  assert.equal(f.period(START).accruedNanoUsd, 0);
  const { inv } = await f.renew();
  assert.equal(ourLines(f.stripe.invoices._map.get(inv.id)).length, 0);
  assert.equal(f.period(START).state, 'exempt');
  const o = await f.engine.getOverview('a');
  assert.deepEqual([o.status, o.minimumCents, o.currentPeriod.estimatedTotalCents], ['exempt', 0, 0]);
  // The owner uid is exempt even without the flag.
  const g = await fixture({ uid: OWNER_UID });
  await g.service.record(OWNER_UID, g.event('r1', 1200));
  const r = await g.renew();
  assert.equal(ourLines(g.stripe.invoices._map.get(r.inv.id)).length, 0);
});

test('only the owner can read or change the usage minimum, within bounds', async () => {
  const f = await fixture();
  assert.deepEqual(await f.engine.updateOwnerUsageMinimum(OWNER_UID, { read: true }), { minimumCents: 3000, defaultMinimumCents: 3000 });
  for (const who of ['a', 'imposter', 'nobody', undefined]) await assert.rejects(f.engine.updateOwnerUsageMinimum(who, { minimumCents: 100 }), { code: 'permission-denied' });
  for (const bad of [-1, 1.5, '3000', 100001, null]) await assert.rejects(f.engine.updateOwnerUsageMinimum(OWNER_UID, { minimumCents: bad }), { code: 'invalid-argument' });
  const out = await f.engine.updateOwnerUsageMinimum(OWNER_UID, { minimumCents: 4000 });
  assert.deepEqual(out, { minimumCents: 4000, previousMinimumCents: 3000, appliesTo: 'periods_starting_after_change' });
  assert.equal(f.rows.get('usageConfig/usageMinimum').updatedBy, OWNER_UID);
  assert.equal(f.period(START).minimumCents, 3000, 'the open period keeps the minimum it started with');
  f.rows.set('usageConfig/usageMinimum', { minimumCents: 'lots' });
  assert.equal(await f.engine.readMinimum(), 3000, 'a bad stored value falls back to $30');
});

test('the Billing & Usage overview is member-safe and shows usage so far, the minimum and the estimate', async () => {
  const f = await fixture();
  await f.service.record('a', f.event('r1', 1200));
  const o = await f.engine.getOverview('a');
  assert.deepEqual({ s: o.status, m: o.minimumCents, u: o.currentPeriod.usageCents, e: o.currentPeriod.estimatedTotalCents, adj: o.currentPeriod.adjustmentCents, card: o.card },
    { s: 'active', m: 3000, u: 1200, e: 3000, adj: 1800, card: { hasSavedCard: true, cardBrand: 'visa', cardLast4: '4242' } });
  await f.renew();
  const h = (await f.engine.getOverview('a')).history.periods;
  assert.equal(h.length, 1);assert.deepEqual([h[0].usageCents, h[0].adjustmentCents, h[0].totalCents, h[0].state], [1200, 1800, 3000, 'invoiced']);
  const json = JSON.stringify(await f.engine.getOverview('a'));
  for (const secret of ['cus_', 'sub_', 'pm_', 'in_', 'multiplier', 'costNanoUsd', 'creditBalance', 'autoReload']) assert.ok(!json.includes(secret), secret);
  const none = await f.engine.getOverview('newbie');
  assert.deepEqual([none.status, none.minimumCents, none.currentPeriod.estimatedTotalCents], ['setup_needed', 3000, 3000]);
});

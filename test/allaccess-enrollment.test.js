/* The $17/month + usage offer, the 5-step guided enrollment, the step-aware AI agent and voice guide,
   and the Billing & Usage panel (post-paid usage with a $30 monthly usage minimum). Pure rules run in Node; the screens run in Chrome
   when it is installed (set CHROME_PATH if it is elsewhere). Nothing reaches a server. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, serve } = require('./static.cjs');
const offer = require('../assets/revamp/offer-timer.js');
const enroll = require('../assets/revamp/guided-enrollment.js');
const billing = require('../assets/revamp/usage-billing-panel.js');
const bubble = require('../assets/revamp/grok-voice-bubble.js');
const voice = require('../server/grok-voice');

const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const walk = (dir) => (fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
  const name = path.posix.join(dir, entry.name);
  return entry.isDirectory() ? walk(name) : [name];
}) : []);
const EN = '$17/month + usage — full access to everything. Cancel anytime.';
const ES = '$17 al mes + uso — acceso completo a todo. Cancela cuando quieras.';
const OLD = /February 28|Feb(\.|ruary)? 28|28 de febrero|2027-02-28|limited time|tiempo limitado|countdown|data-offer-timer|71[- ]day|\$(50|97|100) ?\/ ?(mo|month|mes)|\$(50|97|100) a month|\$(50|97|100) al mes/i;
/* All-Access is monthly now: nothing may claim it is paid once or has nothing to cancel. */
const ONE_TIME = /\$17 one[- ]time|one[- ]time \$17|\$17 un solo pago|un solo pago de \$17|pago único de \$17|\$17 pagamento único|pagamento único de \$17|\$17 (is|are) (paid|charged) once|\$17 se (pagan|cobran) una sola vez|One-Time|nothing to cancel|nada que cancelar|nada para cancelar|no monthly (membership )?fee|no hay cuota mensual|sin cuota mensual|nothing to renew|nada que renovar/i;
/* The prepaid credit / auto-reload model is gone for new members. */
const PREPAID = /auto-?reload|prepaid|recarga autom|crédito prepagado|credit balance|saldo de crédito|grace buffer|margen de gracia|below \$5|baje de \$5/i;
const visible = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');

/* ── Old offer is gone ───────────────────────────────────────────────── */
test('no countdown, Feb 28 deadline, LIMITED TIME or $50/$100 monthly tiers on pricing, home, agents or trading-master', () => {
  const home = read('index.html').match(/<!-- revamp:home-top -->[\s\S]*?<!-- \/revamp:home-bottom -->/)[0];
  const sources = {
    home, pricing: read('pages/pricing.html'), rei: read('pages/rei.html'), commerce: read('pages/commerce.html'), legal: read('pages/legal.html'),
    'site/lib.mjs': read('site/lib.mjs'), 'site/strings.mjs': read('site/strings.mjs'), 'site/pages/public.mjs': read('site/pages/public.mjs'),
    'site/pages/home.mjs': read('site/pages/home.mjs'), 'site/pages/agents.mjs': read('site/pages/agents.mjs'), 'site/pages/funnels.mjs': read('site/pages/funnels.mjs'),
    'offer-timer.js': read('assets/revamp/offer-timer.js'), 'i18n.js': read('assets/revamp/i18n.js'), 'all-access.js': read('assets/all-access.js'),
    'member-access.js': read('assets/member-access.js'), 'membership-options.js': read('assets/membership-options.js'), 'pricing-page.css': read('assets/revamp/pricing-page.css'),
  };
  for (const name of walk('trading-master/src').filter((n) => /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n))) sources[name] = read(name);
  for (const [name, text] of Object.entries(sources)) { assert.doesNotMatch(text, OLD, name); assert.doesNotMatch(text, ONE_TIME, name); }
  const screen = read('index.html').match(/<div class="screen" id="screen-plans"[\s\S]*?<!-- COMMISSIONS -->/)[0];
  assert.doesNotMatch(screen, OLD, '#screen-plans');
  assert.doesNotMatch(screen, /comp-tier (pro|elite)|mm-limited/, '#screen-plans keeps only All-Access');
});

test('the voice prompts and typed answers say $17/month + usage and never invent deadlines or one-time pricing', () => {
  for (const lang of ['en', 'es']) {
    for (const text of [bubble.INSTRUCTIONS[lang], voice.buildAgentInstructions(lang)]) {
      assert.doesNotMatch(text, OLD, lang);
      assert.doesNotMatch(text, ONE_TIME, lang);
      assert.match(text, lang === 'es' ? /cancelan la membresía de \$17 al mes cuando quieran en Facturación y Uso/ : /cancel the \$17\/month membership anytime in Billing & Usage/, lang);
      assert.ok(text.includes(lang === 'es' ? ES : EN), lang);
    }
  }
  for (const [q, lang] of [['What is the price?', 'en'], ['¿Cuánto cuesta?', 'es'], ['Is it monthly?', 'en'], ['¿Es una suscripción mensual?', 'es']]) {
    const reply = bubble.localReply(q, lang);
    assert.doesNotMatch(reply, OLD, q);
    assert.doesNotMatch(reply, ONE_TIME, q);
    assert.match(reply, lang === 'es' ? /\$17 al mes/ : /\$17\/month/, q);
  }
});

test('"$17/month + usage" and "$17 al mes + uso" appear in English and Spanish', () => {
  assert.equal(offer.offerLine('en'), EN);
  assert.equal(offer.offerLine('es'), ES);
  const pricing = read('pages/pricing.html');
  assert.ok(pricing.includes(EN));
  assert.ok(pricing.includes('$17/month + usage. Full access to everything.'));
  assert.ok(pricing.includes('Cancel anytime'));
  const rows = read('assets/revamp/i18n.js');
  assert.ok(rows.includes(JSON.stringify(EN) + ',' + JSON.stringify(ES)), 'i18n row EN → ES');
  assert.ok(rows.includes('"$17/month + usage. Full access to everything.","$17 al mes + uso. Acceso completo a todo.","$17/mês + uso. Acesso completo a tudo."'));
  assert.equal(enroll.COPY.en.offer, EN);
  assert.equal(enroll.COPY.es.offer, ES);
  assert.match(read('index.html'), /\$17 al mes \+ uso — acceso completo a todo/, 'Spanish entry in the app');
});

/* ── Guided enrollment rules ─────────────────────────────────────────── */
test('the guided enrollment has five steps, deep links and EN/ES step context', () => {
  assert.equal(enroll.TOTAL, 5);
  assert.deepEqual(enroll.STEP_IDS, ['account', 'unlock', 'card', 'mastery', 'done']);
  for (const [search, step] of [['?enrollStep=1', 1], ['?enrollStep=5&lang=es', 5], ['?enrollStep=0', null], ['?enrollStep=6', null], ['?enrollStep=2.5', null], ['', null]]) assert.equal(enroll.readStepParam(search), step, search);
  for (let n = 1; n <= 5; n++) {
    const en = enroll.stepContext(n, 'en'), es = enroll.stepContext(n, 'es');
    assert.equal(en.stepNumber, n);
    assert.equal(en.totalSteps, 5);
    assert.ok(en.stepTitle && en.nextAction && en.hintEn && en.hintEs);
    assert.equal(es.stepTitle, en.stepTitleEs);
    assert.equal(es.nextAction, en.nextActionEs);
    assert.notEqual(en.stepTitle, es.stepTitle, `step ${n} title is translated`);
    assert.equal(enroll.COPY.en.progress(n), `Step ${n} of 5`);
    assert.equal(enroll.COPY.es.progress(n), `Paso ${n} de 5`);
  }
  assert.equal(enroll.stepContext(2, 'en').stepTitle, 'Unlock Full Access — $17/month');
  assert.equal(enroll.stepContext(2, 'es').stepTitle, 'Desbloquea acceso completo — $17 al mes');
  // The required consent names the $30 monthly usage minimum plainly; the primary button leads with $17/month.
  assert.equal(enroll.USAGE_MINIMUM_CENTS, 3000);
  assert.equal(enroll.CONSENT_VERSION, require('../server/usage-billing/monthly-usage').USAGE_CONSENT_VERSION, 'client and server agree on the consent version');
  assert.equal(enroll.COPY.en.steps.card.consent(3000), 'I understand usage is billed monthly at actual use, with a $30 monthly usage minimum.');
  assert.equal(enroll.COPY.es.steps.card.consent(3000), 'Entiendo que el uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes.');
  assert.equal(enroll.COPY.en.steps.card.go, 'Start for $17/month');
  assert.equal(enroll.COPY.es.steps.card.go, 'Empezar por $17 al mes');
  assert.equal(enroll.COPY.en.steps.card.title, 'Save Card & Confirm Usage Billing');
  assert.equal(enroll.COPY.es.steps.card.title, 'Guarda tu tarjeta y confirma el cobro de uso');
  assert.equal(enroll.COPY.en.steps.card.fine(3000), 'Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime.');
  assert.equal(enroll.COPY.es.steps.card.fine(3000), 'El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes. Cancela cuando quieras.');
  for (const lang of ['en', 'es']) { const all = JSON.stringify(enroll.COPY[lang], (k, v) => (typeof v === 'function' ? v(3000) : v)); assert.doesNotMatch(all, ONE_TIME, lang); assert.doesNotMatch(all, PREPAID, lang); }
  assert.doesNotMatch(read('assets/revamp/guided-enrollment.js'), /THRESHOLDS|RELOADS|reloadAmountCents|thresholdCents|ge-chip/, 'no auto-reload pickers');
  assert.equal(enroll.COPY.en.steps.unlock.go, 'Continue to Card Setup');
  assert.deepEqual(enroll.MASTERIES.map((m) => [m.id, m.href]), [['rei', '/agents/rei'], ['commerce', '/agents/commerce'], ['trading', '/trading-master/setup']]);
  for (const [key, value] of Object.entries(enroll.COPY.en.steps)) assert.deepEqual(Object.keys(enroll.COPY.es.steps[key]).sort(), Object.keys(value).sort(), key);
});

/* ── Step-aware voice guide rules ────────────────────────────────────── */
test('the voice guide sends the step in the member’s language, and the server speaks to it', async () => {
  const ctx = enroll.stepContext(3, 'en');
  assert.deepEqual(bubble.stepPayload(ctx, 'en'), { stepNumber: 3, totalSteps: 5, stepTitle: ctx.stepTitleEn, nextAction: ctx.nextActionEn, language: 'en' });
  assert.deepEqual(bubble.stepPayload(ctx, 'es'), { stepNumber: 3, totalSteps: 5, stepTitle: ctx.stepTitleEs, nextAction: ctx.nextActionEs, language: 'es' });
  assert.equal(bubble.stepPayload(null, 'en'), undefined);
  assert.equal(bubble.stepHint(ctx, 'es'), ctx.hintEs);
  for (const lang of ['en', 'es']) {
    const step = bubble.stepPayload(ctx, lang);
    assert.deepEqual(bubble.buildSessionUpdate({ gender: 'female', lang, step }), voice.buildSessionUpdate({ gender: 'female', lang, step }));
    assert.match(bubble.buildSessionUpdate({ lang, step }).session.instructions, lang === 'es' ? /Paso 3 de 5: "Guarda tu tarjeta y confirma el cobro de uso"/ : /Step 3 of 5: "Save Card & Confirm Usage Billing"/);
    assert.match(bubble.buildSessionUpdate({ lang, step }).session.instructions, lang === 'es' ? /mínimo de uso de \$30 al mes/ : /\$30 monthly usage minimum/);
  }
  // The session handler passes the step through to the instructions it returns.
  let sent;
  const handler = voice.createExpressHandler({ env: { XAI_API_KEY: 'test-key' }, fetchImpl: async (url, init) => { sent = init; return { ok: true, json: async () => ({ client_secret: { value: 'secret', expires_at: 1 } }) }; } });
  const res = { headers: {}, code: 0, body: null, set(k, v) { this.headers[k] = v; return this; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ method: 'POST', body: { voice: 'eve', gender: 'female', lang: 'es', step: bubble.stepPayload(ctx, 'es') } }, res);
  assert.equal(res.code, 200);
  assert.ok(sent);
  assert.equal(res.body.lang, 'es');
  assert.equal(res.body.step.stepNumber, 3);
  assert.match(res.body.sessionConfig.instructions, /Paso 3 de 5/);
});

test('the idle helper waits 15 seconds by default, and MM_IDLE_HELP_MS changes it', () => {
  assert.equal(bubble.DEFAULT_IDLE_MS, 15000);
  assert.equal(bubble.idleDelay(undefined), 15000);
  assert.equal(bubble.idleDelay('250'), 250);
  assert.equal(bubble.idleDelay(-1), 15000);
  assert.equal(bubble.COPY.en.idleHelp(2), "Need a hand with Step 2? Tap to talk or chat — I'll walk you through it.");
  assert.equal(bubble.COPY.es.idleHelp(2), '¿Necesitas ayuda con el Paso 2? Toca para hablar o chatear — te guío paso a paso.');
  assert.deepEqual(bubble.COPY.en.quickReplies, ['Why do I save my card?', 'How is usage billed?', 'Can I cancel anytime?']);
  assert.deepEqual(bubble.COPY.es.quickReplies, ['¿Por qué guardo mi tarjeta?', '¿Cómo se cobra el uso?', '¿Puedo cancelar cuando quiera?']);
  assert.equal(bubble.COPY.es.quickReplies.length, 3);
});

/* ── Billing panel rules ─────────────────────────────────────────────── */
test('the Billing & Usage panel shows usage so far, the $30 minimum and the estimate, and merges monthly charges with usage', () => {
  for (const lang of ['en', 'es']) {
    for (const status of billing.STATUSES) assert.ok(billing.badgeText(status, lang), `${lang} ${status}`);
    assert.deepEqual(Object.keys(billing.COPY.es).sort(), Object.keys(billing.COPY.en).sort());
    assert.doesNotMatch(JSON.stringify(billing.COPY[lang], (k, v) => (typeof v === 'function' ? v('$1.00', '$2.00') : v)), PREPAID, lang);
  }
  assert.doesNotMatch(read('assets/revamp/usage-billing-panel.js'), PREPAID, 'no prepaid balance or auto-reload controls');
  assert.equal(billing.badgeText('action_needed', 'en'), 'Action Needed — Update Card');
  assert.equal(billing.badgeText('ended', 'es'), 'Membresía terminada');
  assert.equal(billing.badgeText('weird', 'en'), 'Setup Needed');
  assert.equal(billing.COPY.en.types.adjustment, 'Usage minimum adjustment');
  assert.equal(billing.COPY.es.types.adjustment, 'Ajuste por mínimo de uso');
  assert.match(billing.COPY.en.estimateNote('$30.00'), /actual usage or the \$30\.00 monthly usage minimum, whichever is higher/);
  assert.match(billing.COPY.en.alert('$30.00'), /paid AI agents are paused until it is paid/);
  assert.equal(billing.money(2000, 'en'), '$20.00');
  // Estimate = max(usage so far, minimum); complimentary accounts pay nothing.
  assert.deepEqual(billing.estimate({ currentPeriod: { usageCents: 1200, minimumCents: 3000 } }), { usageCents: 1200, minimumCents: 3000, totalCents: 3000, adjustmentCents: 1800 });
  assert.deepEqual(billing.estimate({ currentPeriod: { usageCents: 5000, minimumCents: 3000 } }), { usageCents: 5000, minimumCents: 3000, totalCents: 5000, adjustmentCents: 0 });
  assert.deepEqual(billing.estimate({ status: 'exempt', currentPeriod: { usageCents: 5000, minimumCents: 3000 } }).totalCents, 0);
  const sample = billing.sampleOverview('action_needed', 1e12);
  assert.equal(sample.status, 'action_needed');assert.equal(sample.hold.amountCents, 3000);
  const rows = billing.historyRows(sample);
  assert.deepEqual(rows.map((r) => r.type), ['usage', 'usage', 'charge', 'adjustment', 'charge']);
  assert.ok(rows.every((r, i) => i === 0 || rows[i - 1].at >= r.at), 'newest first');
  assert.deepEqual(rows.filter((r) => r.type !== 'usage').map((r) => [r.amountCents, r.status]), [[1200, 'payment_failed'], [1800, 'payment_failed'], [4125, 'paid']]);
  assert.equal(billing.historyRows({ history: { periods: [{ kind: 'final', usageCents: 500, adjustmentCents: 0, state: 'paid', end: 5 }] } })[0].type, 'final');
});

/* ── Update Card: the membership + usage card, not the legacy metered portal ───── */
/* A tiny stand-in DOM: the panel only needs innerHTML, listeners and a status line. */
function fakePanelPage({ href = 'https://www.moneymasteries.com/', uid = 'm1', inApp = false, lang = 'en', replies = {}, fail = {} } = {}) {
  const listeners = {}, docListeners = {}, calls = [], assigned = [], screens = [];
  let url = new URL(href);
  const el = {
    dataset: inApp ? { inApp: '1' } : {}, classList: { add() {} }, innerHTML: '', lang: '',
    addEventListener: (type, fn) => { listeners[type] = fn; },
    querySelector: () => null,
  };
  const window = {
    currentUser: uid ? { uid } : null,
    get location() { return { href: url.href, search: url.search, hostname: url.hostname, assign: (u) => assigned.push(u) }; },
    history: { state: null, replaceState: (_s, _t, next) => { url = new URL(next, url); } },
    localStorage: { getItem: () => null },
    showScreen: (id) => screens.push(id),
    mmCall: async (name, data) => {
      calls.push([name, data]);
      if (fail[name]) throw Object.assign(new Error(fail[name]), { code: 'permission-denied' });
      return typeof replies[name] === 'function' ? replies[name](data) : replies[name];
    },
  };
  const document = { cookie: '', documentElement: { lang }, addEventListener: (type, fn) => { docListeners[type] = fn; }, createTextNode: (t) => t };
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const click = (action) => listeners.click({ target: { closest: () => ({ dataset: { ubpAction: action } }) } });
  return { el, window, document, calls, assigned, screens, settle, click, url: () => url.href };
}
const overview = (state) => ({ ...billing.sampleOverview(state, 1e12), history: { periods: [], usage: [] } });

test('Update Card helpers accept only Stripe Checkout and real session ids', () => {
  assert.deepEqual(billing.cardReturn('?card_update=cs_test_a1B2'), { kind: 'session', sessionId: 'cs_test_a1B2' });
  assert.deepEqual(billing.cardReturn('?billing=usage&card_update=cancelled'), { kind: 'cancelled' });
  assert.deepEqual(billing.cardReturn('?card_update=<script>'), { kind: 'invalid' });
  assert.equal(billing.cardReturn('?billing=usage'), null);
  assert.equal(billing.cardReturnUrl('https://www.moneymasteries.com/pricing?view=billing&card_update=cs_x#top'), 'https://www.moneymasteries.com/pricing?view=billing');
  assert.equal(billing.checkoutAddress('https://checkout.stripe.com/c/pay/cs_test_1'), 'https://checkout.stripe.com/c/pay/cs_test_1');
  for (const bad of ['https://billing.stripe.com/p/session/x', 'http://checkout.stripe.com/x', 'https://checkout.stripe.com.evil.example/x', 'javascript:alert(1)', undefined])
    assert.throws(() => billing.checkoutAddress(bad), undefined, String(bad));
  for (const lang of ['en', 'es']) for (const key of ['cardOpening', 'cardOpenFailed', 'cardConfirming', 'cardUpdated', 'cardCanceled', 'cardFailed']) assert.ok(billing.COPY[lang][key], `${lang} ${key}`);
  assert.match(billing.COPY.es.cardUpdated, /tarjeta/);
  assert.match(billing.COPY.es.ownerNote, /comercio bursátil/, 'Spanish branch terminology is kept');
  const src = read('assets/revamp/usage-billing-panel.js');
  assert.doesNotMatch(src.replace(/\/\*[\s\S]*?\*\//g, ''), /call\('mmUsagePortal'/, 'the panel never opens the legacy metered portal');
  assert.match(read('assets/usage-billing.js'), /mmUsagePortal/, 'the legacy metered portal is left as it was');
});

test('both Update Card buttons open the card update in live mode', async () => {
  for (const state of ['action_needed', 'active']) {
    const page = fakePanelPage({ href: 'https://www.moneymasteries.com/pricing?view=billing&card_update=cs_stale#x', replies: { mmBillingOverview: overview(state), mmCreateCardUpdateCheckout: { url: 'https://checkout.stripe.com/c/pay/cs_test_setup1' } } });
    // Drop the stale return value so this run only covers the button.
    page.window.history.replaceState(null, '', 'https://www.moneymasteries.com/pricing?view=billing#x');
    billing.mountOne(page.window, page.document, page.el, { preview: false });
    await page.settle();
    assert.equal((page.el.innerHTML.match(/data-ubp-action="card"/g) || []).length, state === 'action_needed' ? 2 : 1, state);
    page.click('card');
    page.click('card');
    await page.settle();
    const opens = page.calls.filter(([n]) => n === 'mmCreateCardUpdateCheckout');
    assert.equal(opens.length, 1, 'a double click opens one session');
    assert.deepEqual(opens[0][1], { returnUrl: 'https://www.moneymasteries.com/pricing?view=billing' });
    assert.deepEqual(page.assigned, ['https://checkout.stripe.com/c/pay/cs_test_setup1']);
    assert.ok(!page.calls.some(([n]) => n === 'mmUsagePortal' || n === 'mmUpdateSavedCard'));
  }
  // A non-Stripe address from the server is refused with a translated message.
  const page = fakePanelPage({ lang: 'es', replies: { mmBillingOverview: overview('active'), mmCreateCardUpdateCheckout: { url: 'https://billing.stripe.com/p/session/x' } } });
  billing.mountOne(page.window, page.document, page.el, { preview: false });
  await page.settle(); page.click('card'); await page.settle();
  assert.deepEqual(page.assigned, []);
  assert.ok(page.el.innerHTML.includes(billing.COPY.es.cardOpenFailed));
});

test('preview mode never calls the server or Stripe for Update Card or a return', async () => {
  const page = fakePanelPage({ href: 'https://www.moneymasteries.com/pricing?view=billing&billingState=action_needed&card_update=cs_test_1' });
  billing.mountOne(page.window, page.document, page.el, { preview: true, previewState: 'action_needed' });
  await page.settle(); page.click('card'); await page.settle();
  assert.deepEqual(page.calls, []);
  assert.deepEqual(page.assigned, []);
  assert.ok(page.el.innerHTML.includes(billing.COPY.en.cardPreview));
});

test('coming back from Stripe confirms once, refreshes the panel and shows the outcome in English or Spanish', async () => {
  const fresh = { ...overview('active'), card: { hasSavedCard: true, cardBrand: 'mastercard', cardLast4: '5555' } };
  const page = fakePanelPage({ inApp: true, href: 'https://www.moneymasteries.com/?billing=usage&card_update=cs_test_setup1', replies: { mmConfirmCardUpdate: { updated: true }, mmBillingOverview: fresh } });
  const panel = billing.mountOne(page.window, page.document, page.el, { preview: false });
  panel.reload(); // start-up and mm:auth can overlap
  await page.settle(); await page.settle();
  assert.deepEqual(page.calls.filter(([n]) => n === 'mmConfirmCardUpdate'), [['mmConfirmCardUpdate', { sessionId: 'cs_test_setup1' }]]);
  assert.ok(page.calls.findIndex(([n]) => n === 'mmBillingOverview') > page.calls.findIndex(([n]) => n === 'mmConfirmCardUpdate'), 'refreshes after confirming');
  assert.equal(page.url(), 'https://www.moneymasteries.com/?billing=usage', 'the session id is removed from the address bar');
  assert.ok(page.screens.includes('plans'), 'the app opens Billing & Usage');
  assert.ok(page.el.innerHTML.includes(billing.COPY.en.cardUpdated));
  assert.ok(page.el.innerHTML.includes('ending in 5555'));
  delete page.window.__mmCardUpdateConfirmed;

  const canceled = fakePanelPage({ lang: 'es', href: 'https://www.moneymasteries.com/pricing?view=billing&card_update=cancelled', replies: { mmBillingOverview: overview('action_needed') } });
  billing.mountOne(canceled.window, canceled.document, canceled.el, { preview: false });
  await canceled.settle();
  assert.ok(!canceled.calls.some(([n]) => n === 'mmConfirmCardUpdate'));
  assert.ok(canceled.el.innerHTML.includes(billing.COPY.es.cardCanceled));
  assert.equal(canceled.url(), 'https://www.moneymasteries.com/pricing?view=billing');

  const failed = fakePanelPage({ href: 'https://www.moneymasteries.com/?card_update=cs_test_other', replies: { mmBillingOverview: overview('action_needed') }, fail: { mmConfirmCardUpdate: 'This card update belongs to a different account.' } });
  billing.mountOne(failed.window, failed.document, failed.el, { preview: false });
  await failed.settle(); await failed.settle();
  assert.ok(failed.el.innerHTML.includes(billing.COPY.en.cardFailed));
  assert.ok(!failed.el.innerHTML.includes('different account'), 'server text is not shown raw');

  const signedOut = fakePanelPage({ uid: null, href: 'https://www.moneymasteries.com/?card_update=cs_test_setup1' });
  billing.mountOne(signedOut.window, signedOut.document, signedOut.el, { preview: false });
  await signedOut.settle();
  assert.deepEqual(signedOut.calls, []);
  assert.equal(signedOut.url(), 'https://www.moneymasteries.com/?card_update=cs_test_setup1', 'kept until the member is signed in');
});

/* ── In Chrome ───────────────────────────────────────────────────────── */
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((file) => fs.existsSync(file));
let playwright = null;
try { playwright = require('playwright'); } catch { /* not installed */ }
const browserTest = chrome && playwright ? test : test.skip;

browserTest('the 5-step enrollment, the step-aware agent and the billing panel work in the browser', { timeout: 120000 }, async () => {
  const { server, base } = await serve();
  const browser = await playwright.chromium.launch({ executablePath: chrome, args: ['--use-gl=swiftshader'] });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.addInitScript(() => { window.MM_IDLE_HELP_MS = 300; window.voiceBodies = []; });
    // The voice server is never reached: the request is captured and refused.
    await context.route('**/api/grok-voice/session', async (route) => { await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"off"}' }); });
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (r) => { if (r.url().includes('/api/grok-voice/session')) page.evaluate((b) => window.voiceBodies.push(b), r.postData()).catch(() => {}); });
    const leaving = [];
    page.on('request', (r) => { if (/stripe\.com|cloudfunctions|mmCreateAllAccessCheckout/.test(r.url())) leaving.push(r.url()); });

    /* Every step opens by its address. */
    for (let n = 1; n <= 5; n++) {
      await page.goto(`${base}/pricing?enrollStep=${n}`, { waitUntil: 'load' });
      const count = await page.locator('#mmGuidedEnrollment .ge-count').innerText();
      assert.equal(count.toLowerCase(), `step ${n === 5 ? 4 : n} of 5`, `?enrollStep=${n}`); // step 5 needs a mastery first
      assert.equal(await page.locator('#mmGuidedEnrollment .ge-primary').count() <= 1 || n === 4, true, `step ${n} has one primary action`);
    }

    /* A full run in English. */
    await page.goto(`${base}/pricing?enrollStep=1&lang=en`, { waitUntil: 'load' });
    const ge = page.locator('#mmGuidedEnrollment');
    const step = () => page.evaluate(() => window.MM_VOICE_GUIDE.getState().step);
    assert.equal((await step()).stepNumber, 1);
    await page.evaluate(() => { window.steps = []; document.addEventListener('mm:enrollment-step', (e) => window.steps.push(e.detail && e.detail.stepNumber)); });
    await ge.locator('input[name=name]').fill('Sample Member');
    await ge.locator('input[name=email]').fill('member@example.test');
    await ge.locator('button[type=submit]').click();
    assert.equal(await ge.locator('.ge-count').innerText().then((t) => t.toLowerCase()), 'step 2 of 5');
    assert.ok((await ge.innerText()).includes(EN));
    for (const name of ['Real Estate Mastery', 'Ecommerce Mastery', 'Trading Mastery']) assert.ok((await ge.innerText()).includes(name), name);
    await ge.getByRole('button', { name: 'Continue to Card Setup' }).click();
    const pay = ge.getByRole('button', { name: 'Start for $17/month' });
    assert.equal(await pay.isDisabled(), true, 'pay waits for consent');
    assert.equal(await ge.locator('.ge-chip, select, input[type=radio]').count(), 0, 'no auto-reload pickers');
    assert.equal(await ge.locator('[data-ge-consent-text]').innerText(), 'I understand usage is billed monthly at actual use, with a $30 monthly usage minimum.');
    const fine = ge.locator('#geFine');
    assert.equal(await fine.innerText(), 'Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime.');
    const fineStyle = await fine.evaluate((n) => { const cs = getComputedStyle(n); return { color: cs.color, size: parseFloat(cs.fontSize), opacity: cs.opacity }; });
    const titleSize = await ge.locator('.ge-title').evaluate((n) => parseFloat(getComputedStyle(n).fontSize));
    assert.ok(fineStyle.size < titleSize && fineStyle.size >= 12, 'fine print is smaller but readable');
    assert.equal(fineStyle.opacity, '1');
    const [r, g, b] = fineStyle.color.match(/\d+/g).map(Number);
    assert.ok((r + g + b) / 3 > 190, 'fine print is light on the dark card, not faint grey: ' + fineStyle.color);
    assert.doesNotMatch(await ge.innerText(), PREPAID);
    await ge.locator('[data-ge-consent]').check();
    assert.equal(await pay.isDisabled(), false);
    assert.equal((await step()).stepNumber, 3);
    await pay.click();
    await ge.locator('.ge-mastery').first().waitFor();
    assert.equal(await ge.locator('.ge-mastery').count(), 3);
    await ge.locator('[data-ge-mastery="trading"]').click();
    assert.equal(await ge.locator('.ge-title').innerText(), "You're In!");
    assert.equal(await ge.locator('[data-ge-launch]').getAttribute('href'), '/trading-master/setup');
    assert.match(await ge.innerText(), /Usage: billed monthly at actual use, \$30 monthly usage minimum/);
    assert.deepEqual(await page.evaluate(() => window.steps), [2, 3, 4, 5]);
    assert.equal((await step()).stepNumber, 5);
    assert.match(page.url(), /enrollStep=5/);
    assert.deepEqual(leaving, [], 'preview never leaves the browser');

    /* The agent banner and the idle helper follow the step and the language. */
    await page.goto(`${base}/pricing?enrollStep=2`, { waitUntil: 'load' });
    const pill = page.locator('[data-idle-help]');
    await pill.waitFor({ state: 'visible', timeout: 3000 });
    assert.equal(await pill.locator('.gvb-help-go').innerText(), "Need a hand with Step 2? Tap to talk or chat — I'll walk you through it.");
    assert.equal((await page.evaluate(() => window.MM_VOICE_GUIDE.getState())).idleHelpVisible, true);
    await page.locator('.rv-lang [data-l="es"]').click();
    assert.equal(await pill.locator('.gvb-help-go').innerText(), '¿Necesitas ayuda con el Paso 2? Toca para hablar o chatear — te guío paso a paso.');
    assert.equal(await ge.locator('.ge-count').innerText().then((t) => t.toLowerCase()), 'paso 2 de 5');
    await pill.locator('.gvb-help-go').click();
    const banner = page.locator('[data-step-banner]');
    assert.equal(await banner.isVisible(), true);
    assert.match(await banner.innerText(), /PASO 2 DE 5|Paso 2 de 5/i);
    assert.match(await banner.innerText(), /Desbloquea acceso completo/);
    assert.equal(await banner.locator('[data-quick]').count(), 3);
    await banner.locator('[data-quick]').nth(1).click();
    await page.waitForFunction(() => /mínimo de uso de \$30 al mes/.test(document.querySelector('.gvb-log').innerText));
    // Live voice asks the server for a session that carries the step, in Spanish.
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => { throw new DOMException('no', 'NotAllowedError'); } }, configurable: true });
    });
    await page.locator('.gvb-go').click();
    await page.waitForFunction(() => window.voiceBodies.length > 0, null, { timeout: 5000 });
    const body = JSON.parse(await page.evaluate(() => window.voiceBodies[0]));
    assert.equal(body.lang, 'es');
    assert.deepEqual(body.step, { stepNumber: 2, totalSteps: 5, stepTitle: 'Desbloquea acceso completo — $17 al mes', nextAction: 'Toca "Continuar a guardar tarjeta"', language: 'es' });
    await page.locator('.rv-lang [data-l="en"]').click();

    /* ?lang=es on first visit. */
    const spanish = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const es = await spanish.newPage();
    es.on('pageerror', (error) => errors.push(error.message));
    await es.goto(`${base}/pricing?enrollStep=3&lang=es`, { waitUntil: 'load' });
    assert.equal(await es.evaluate(() => document.documentElement.lang), 'es');
    assert.equal(await es.locator('#mmGuidedEnrollment .ge-count').innerText().then((t) => t.toLowerCase()), 'paso 3 de 5');
    assert.ok(await es.getByRole('button', { name: 'Empezar por $17 al mes', exact: true }).isDisabled());
    assert.match(await es.locator('#mmGuidedEnrollment [data-ge-consent-text]').innerText(), /mínimo de uso de \$30 al mes/);
    assert.equal((await es.evaluate(() => window.MM_VOICE_GUIDE.getState())).lang, 'es');
    assert.equal(await es.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, 'fits a phone');
    await spanish.close();

    /* Billing & Usage in preview. */
    await page.goto(`${base}/pricing?view=billing`, { waitUntil: 'load' });
    const panel = page.locator('#mmUsageBillingPanel');
    assert.equal(await page.locator('#enroll').isVisible(), false, 'the billing view replaces the wizard');
    assert.equal(await panel.locator('[data-ubp-usage]').innerText(), '$12.40');
    assert.equal(await panel.locator('[data-ubp-minimum]').innerText(), '$30.00');
    assert.equal(await panel.locator('[data-ubp-estimate]').innerText(), '$30.00');
    assert.equal(await panel.locator('[data-ubp-badge]').innerText(), 'Active');
    assert.match(await panel.locator('[data-ubp-fine]').innerText(), /\$30\.00 monthly usage minimum, whichever is higher[\s\S]*\$17\.60 “Usage minimum adjustment”/);
    assert.equal(await panel.locator('.ubp-table tbody tr').count(), 5);
    assert.equal(await panel.locator('.ubp-table tbody tr[data-type="adjustment"]').count(), 1);
    assert.match(await panel.locator('.ubp-table tbody tr[data-type="adjustment"]').innerText(), /Usage minimum adjustment[\s\S]*\$18\.00[\s\S]*Paid/);
    assert.equal(await panel.locator('[data-ubp-owner]').count(), 0, 'members do not see the owner minimum');
    assert.equal(await panel.locator('input[type=checkbox], select').count(), 0, 'no auto-reload toggle or pickers');
    assert.doesNotMatch(await panel.innerText(), PREPAID);
    assert.match(await panel.locator('.ubp-cardline').innerText(), /Visa ending in 4242/);
    await panel.locator('.ubp-cardrow [data-ubp-action="card"]').click();
    assert.match(await panel.locator('[data-ubp-note]').innerText(), /Preview: in live mode this opens Stripe/);

    /* The $17/month membership: cancel at the end of the paid month, then keep it. Preview never calls out. */
    const membershipBox = panel.locator('[data-ubp-membership]');
    assert.match(await membershipBox.innerText(), /\$17\/month \+ usage[\s\S]*Renews on .+\. Cancel anytime\./);
    page.once('dialog', (d) => { assert.match(d.message(), /Cancel your \$17\/month All-Access membership\? You keep access until/); d.accept(); });
    await membershipBox.getByRole('button', { name: 'Cancel membership' }).click();
    assert.match(await membershipBox.innerText(), /Canceled\. Your access stays on until .+, then it ends and you are not billed again\./);
    assert.match(await membershipBox.locator('[data-ubp-mem-note]').innerText(), /Vista previa|Preview: in live mode this updates your Stripe subscription/);
    await membershipBox.getByRole('button', { name: 'Keep my membership' }).click();
    assert.match(await membershipBox.locator('[data-ubp-mem-note]').innerText(), /Your membership will keep renewing each month\./);
    page.once('dialog', (d) => d.dismiss());
    await membershipBox.getByRole('button', { name: 'Cancel membership' }).click();
    assert.equal(await membershipBox.getAttribute('data-cancel-at-period-end'), '0', 'dismissing the confirm changes nothing');

    await page.goto(`${base}/pricing?view=billing&billingState=action_needed&admin=1&lang=es`, { waitUntil: 'load' });
    assert.equal(await panel.locator('[data-ubp-badge]').innerText(), 'Acción necesaria — Actualiza tu tarjeta');
    assert.match(await panel.locator('.ubp-alert').innerText(), /No pudimos cobrar \$30\.00[\s\S]*agentes de IA de pago están en pausa/);
    assert.match(await panel.locator('.ubp-table tbody tr[data-type="charge"]').first().innerText(), /Pago fallido/);
    await panel.locator('.ubp-alert button').click();
    assert.match(await panel.locator('[data-ubp-note]').innerText(), /Vista previa/);
    const owner = panel.locator('[data-ubp-owner]');
    assert.equal(await owner.isVisible(), true);
    assert.equal(await owner.locator('input[name=minimumDollars]').inputValue(), '30');
    await owner.locator('input[name=minimumDollars]').fill('25');
    await owner.getByRole('button', { name: 'Guardar mínimo' }).click();
    assert.match(await owner.locator('.ubp-note').innerText(), /^Mínimo guardado/);
    await owner.locator('input[name=minimumDollars]').fill('-3');
    await owner.getByRole('button', { name: 'Guardar mínimo' }).click();
    assert.match(await owner.locator('.ubp-note').innerText(), /dólares enteros/);
    assert.match(await panel.locator('[data-ubp-membership]').innerText(), /\$17 al mes \+ uso[\s\S]*Cancela cuando quieras/);
    await page.goto(`${base}/pricing?view=billing&membership=canceling&lang=es`, { waitUntil: 'load' });
    assert.match(await panel.locator('[data-ubp-membership]').innerText(), /Cancelada\. Tu acceso sigue activo hasta el/);
    assert.equal(await panel.getByRole('button', { name: 'Mantener mi membresía' }).count(), 1);
    await page.goto(`${base}/pricing?view=billing&billingState=action_needed&admin=1&lang=es`, { waitUntil: 'load' });
    await page.locator('.rv-lang [data-l="en"]').click();
    assert.equal(await panel.locator('[data-ubp-badge]').innerText(), 'Action Needed — Update Card');

    assert.deepEqual(leaving, []);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
});

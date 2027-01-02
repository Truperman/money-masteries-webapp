/* Opens the built site in Chrome. Run `npm run build` first, then `npm run test:site:ui`.
   Add a folder (node test/browser.cjs <folder>) to save review screenshots. Set CHROME_PATH if Chrome is elsewhere.
   The member screens use a made-up member and workspace: nothing signs in or reaches a server. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('./static.cjs');

const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const ROUTES = { home: '/', academy: '/academy', 'trading-master': '/trading-master/', commerce: '/agents/commerce', rei: '/agents/rei', 'rei-setup': '/agents/rei/setup', 'rei-guide': '/agents/rei/guide', 'commerce-setup': '/agents/commerce/setup', 'commerce-guide': '/agents/commerce/guide', pricing: '/pricing', community: '/community', legal: '/legal' };
const BANNED = /paid membership platform|credential revalidation|havenhomesdesignbuild|#1 way|loved by members|real commissions paid out|while you (learn and earn|sleep)|get paid while you learn|proven income|zero experience needed|founding member pricing ends|\$1,000\/month|unlock every course|mientras duermes|enquanto você dorme/i;
const MARKUP = /mark-?up|multiplier|margen de uso|cost times/i;
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((file) => fs.existsSync(file));
const shots = process.argv[2];
const OFFER = {
  en: { line: '$17/month + usage — full access to everything. Cancel anytime.', tag: '/month' },
  es: { line: '$17 al mes + uso — acceso completo a todo. Cancela cuando quieras.', tag: '/mes' },
  pt: { line: '$17/mês + uso — acesso completo a tudo. Cancele quando quiser.', tag: '/mês' },
};
const OLD_OFFER = /February 28|28 de febrero|28 de fevereiro|Limited time|tiempo limitado|tempo limitado|\$50|\$97|\$100|one[- ]time|un solo pago|pago único|pagamento único|nothing to cancel|nada que cancelar|nada para cancelar/i;

/* Signs in a sample member inside the page only. */
function sampleMember() {
  const iso = (hours) => new Date(Date.now() - hours * 36e5).toISOString();
  localStorage.setItem('mm-building-visit:demo', String(Date.now() - 20 * 36e5));
  const workspace = {
    projects: [{ id: 'p1', name: 'Candle shop' }, { id: 'p2', name: 'Lot research' }],
    agents: [{ id: 'a', name: 'Nova', role: 'Product research' }, { id: 'b', name: 'Forge', role: 'Store build', paused: true }],
    tasks: [
      { id: '1', title: 'Compare three candle suppliers', status: 'In progress', agent: 'a', project: 'p1' },
      { id: '2', title: 'Approve product page draft', status: 'Needs review', agent: 'a', project: 'p1' },
      { id: '3', title: 'Check flood zone for lot 14', status: 'Queued', project: 'p2' },
    ],
    activity: [{ text: 'Margin sheet saved', time: iso(5), project: 'p1' }],
    workLog: [{ kind: 'complete', time: iso(3), task: '9', title: 'Keyword list', agent: 'a', projectName: 'Candle shop' }], sales: [],
  };
  window.mmControlState = async () => ({ uid: 'demo', workspace, revision: 1 });
  window.currentUser = { uid: 'demo', email: 'member@example.test', displayName: 'Sample Member', photoURL: '/assets/revamp/logo.png' };
  window.userData = { plan: 'free', progress: {}, affiliateCode: 'MM000000' };
  window.showLoggedIn(window.currentUser, window.userData);
  document.dispatchEvent(new Event('mm:auth'));
  window.showScreen('dashboard');
  // No server here, so the app's own "could not verify membership" notice would cover the page.
  document.head.insertAdjacentHTML('beforeend', '<style>#notifToast{display:none!important}</style>');
  scrollTo(0, 0);
}

/* Stands in for the microphone and Grok Voice, inside the page. Real audio contexts play the rest. */
function fakeVoice() {
  const fake = window.fake = { sent: [], starts: [], stops: 0, contexts: 0, tracks: 0, closed: false, deny: false };
  const Context = window.AudioContext;
  window.AudioContext = class extends Context { constructor(...args) { super(...args); fake.contexts++; } };
  const { start, stop } = AudioBufferSourceNode.prototype;
  AudioBufferSourceNode.prototype.start = function (when) { fake.starts.push(when); return start.call(this, when); };
  AudioBufferSourceNode.prototype.stop = function () { fake.stops++; return stop.call(this); };
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => {
    if (fake.deny) throw new DOMException('no', 'NotAllowedError');
    const context = new Context(), tone = context.createOscillator(), out = context.createMediaStreamDestination();
    tone.connect(out); tone.start();
    const track = out.stream.getAudioTracks()[0], end = track.stop.bind(track);
    fake.tracks++;
    track.stop = () => { fake.tracks--; context.close(); end(); };
    return out.stream;
  } } });
  window.WebSocket = class {
    constructor(url, protocols) { Object.assign(fake, { url, protocols, socket: this, closed: false }); this.readyState = 0; setTimeout(() => { this.readyState = 1; this.onopen(); }, 150); }
    send(text) { fake.sent.push(JSON.parse(text)); }
    close() { this.readyState = 3; fake.closed = true; }
  };
}

(async () => {
  const { server, base } = await serve();
  const browser = await chromium.launch({ executablePath: chrome, args: ['--use-gl=swiftshader'] });
  let checks = 0;
  const ok = (value, message) => { assert.ok(value, message); checks++; };
  const same = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };

  /* Types, talks, interrupts and switches voice and language. The microphone, socket and token are stand-ins. */
  async function checkBubble({ name, address, size, viewport, mobile }) {
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage(), errors = [], asked = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (r) => { if (/x\.ai|grok\.com/.test(r.url())) errors.push('live call: ' + r.url()); });
    await page.route('**/api/grok-voice/session', (route) => { asked.push(route.request().postDataJSON()); return route.fulfill({ json: { clientSecret: 'short-lived' } }); });
    await page.addInitScript(fakeVoice);
    await page.goto(base + address, { waitUntil: 'domcontentloaded' });
    await page.locator('.gvb-launch').waitFor({ state: 'visible', timeout: 15000 });
    const at = `${name} ${size} bubble: `;
    const launch = page.locator('.gvb-launch'), panel = page.locator('.gvb-panel'), go = page.locator('.gvb-go'), input = page.locator('.gvb-input');
    const sent = () => page.evaluate(() => window.fake.sent);
    const get = (event) => page.evaluate((data) => window.fake.socket.onmessage({ data: JSON.stringify(data) }), event);
    const fits = async (when) => {
      same(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, at + 'fits ' + when);
      const box = await panel.boundingBox();
      ok(box.width <= 320 && box.height <= 420 && box.x >= 0 && box.x + box.width <= viewport.width, at + 'stays compact ' + when);
    };
    same(await page.locator('.gvb').count(), 1, at + 'one bubble');
    same((await launch.innerText()).trim(), 'Agent', at + 'launcher label');
    const pill = await launch.boundingBox();
    ok(pill.height >= 40 && pill.height <= 44, at + 'launcher height ' + pill.height);
    ok(!(await panel.isVisible()), at + 'starts closed');
    await launch.click();
    await fits('when open');
    same(await input.getAttribute('placeholder'), 'Type or tap to speak…', at + 'idle');
    same(await go.getAttribute('data-mode'), 'voice', at + 'empty shows the waveform');
    if (shots) await page.screenshot({ path: path.join(shots, `bubble-${name}-${size}.png`) });

    await input.fill('How does pricing work?');
    same(await go.getAttribute('data-mode'), 'send', at + 'text shows the arrow');
    await input.press('Enter');
    await page.locator('.gvb-log').getByText(/\$17\/month \+ usage — full access to everything/).waitFor();
    same(await input.inputValue(), '', at + 'the box clears');

    await go.click();
    await page.waitForFunction(() => window.MMGrokVoiceBubble.getState().status === 'listening');
    // On /pricing the guided enrollment is on screen, so the token request carries its step.
    same(asked.map(({ step, ...choice }) => choice), [{ voice: 'eve', gender: 'female', lang: 'en' }], at + 'asks for a token');
    same(asked[0].step?.stepNumber ?? null, name === 'pricing' ? 1 : null, at + 'step context');
    same(await page.evaluate(() => [window.fake.url, window.fake.protocols]), ['wss://api.x.ai/v1/realtime?model=grok-voice-latest', ['xai-client-secret.short-lived']], at + 'socket');
    same(await page.evaluate(() => window.fake.contexts), 1, at + 'one audio context');
    let first = (await sent())[0];
    same([first.type, first.session.voice, first.session.audio.input.format.rate], ['session.update', 'eve', 24000], at + 'sets up the session first');
    await page.waitForFunction(() => window.fake.sent.some((e) => e.type === 'input_audio_buffer.append' && atob(e.audio).length === 4800));
    same([await go.getAttribute('data-mode'), await page.locator('.gvb-bars i').count(), await input.getAttribute('placeholder')], ['live', 4, 'Listening…'], at + 'live bars');
    same(await page.locator('.gvb-status').textContent(), 'Listening…', at + 'status is announced');
    same(await go.getAttribute('aria-label'), 'End voice chat', at + 'the button says what it does');

    await get({ type: 'input_audio_buffer.committed', item_id: 'u1' });
    same(await input.getAttribute('placeholder'), 'Thinking…', at + 'thinking');
    for (const transcript of ['What is', 'What is the Academy?']) await get({ type: 'conversation.item.input_audio_transcription.updated', item_id: 'u1', transcript });
    same(await page.locator('.gvb-user').last().innerText(), 'What is the Academy?', at + 'your words replace the draft');
    await get({ type: 'response.created', response: { id: 'r1' } });
    for (const delta of ['Free ', 'lessons.']) await get({ type: 'response.output_audio_transcript.delta', response_id: 'r1', delta });
    await fits('during a voice chat');
    const chunk = Buffer.alloc(48000 * 2).toString('base64');
    const audioCheck = await page.evaluate((delta) => {
      const fire = (data) => window.fake.socket.onmessage({ data: JSON.stringify(data) });
      fire({ type: 'response.output_audio.delta', response_id: 'r1', delta });
      fire({ type: 'response.audio.delta', response_id: 'r1', delta });
      const placeholder = document.querySelector('.gvb-input').getAttribute('placeholder');
      const reply = [...document.querySelectorAll('.gvb-agent')].at(-1).innerText;
      const starts = [...window.fake.starts];
      fire({ type: 'input_audio_buffer.speech_started' });
      return { placeholder, reply, starts, stops: window.fake.stops };
    }, chunk);
    same(audioCheck.placeholder, 'Speaking…', at + 'speaking');
    same(audioCheck.reply, 'Free lessons.', at + 'the reply streams in');
    const [a, b] = audioCheck.starts;
    ok(Math.abs(b - a - 2) < 1e-6, at + 'audio pieces touch: ' + (b - a));
    same(audioCheck.stops, 2, at + 'barge-in stops the audio');
    await get({ type: 'response.output_audio.delta', response_id: 'r1', delta: chunk });
    await get({ type: 'response.output_audio_transcript.delta', response_id: 'r1', delta: 'late' });
    await get({ type: 'response.done', response: { id: 'r1' } });
    same([await page.evaluate(() => window.fake.starts.length), await input.getAttribute('placeholder')], [2, 'Listening…'], at + 'late audio is dropped');

    await page.locator('[data-voice-gender="male"]').click();
    let last = (await sent()).filter((e) => e.type === 'session.update').at(-1);
    same([last.session.voice, await page.evaluate(() => localStorage.getItem('mm_grok_voice_gender'))], ['rex', 'male'], at + 'Male is rex, right away');
    await page.locator('.rv-lang [data-l="es"]').click();
    const updates = (await sent()).filter((e) => e.type === 'session.update');
    ok(updates.length === 3 && /^Eres el Agente/.test(updates[2].session.instructions), at + 'the agent switches to Spanish once');
    same([await page.locator('.gvb-voice').innerText(), await input.getAttribute('placeholder'), await page.locator('.gvb-title').textContent()].map((x) => x.replace(/\s+/g, ' ')), ['Mujer Hombre', 'Escuchando…', 'Agente IA'], at + 'labels in Spanish');
    await fits('in Spanish');
    if (shots && name === 'pricing') await page.screenshot({ path: path.join(shots, `bubble-es-${size}.png`) });

    await input.fill('¿Y el trading?');
    await go.click();
    same((await sent()).slice(-40).filter((e) => !/append/.test(e.type)).slice(-2).map((e) => e.item?.content[0].text || e.type), ['¿Y el trading?', 'response.create'], at + 'typed text goes into the call');
    await go.click();
    same(await page.evaluate(() => [window.MMGrokVoiceBubble.getState().status, window.fake.closed, window.fake.tracks]), ['idle', true, 0], at + 'the button ends the call and frees the microphone');
    same([await go.getAttribute('data-mode'), await input.getAttribute('placeholder')], ['voice', 'Escribe o toca para hablar…'], at + 'back to idle');

    /* No microphone, then no server. Typing still works, and the panel says what happened. */
    await page.evaluate(() => { window.fake.deny = true; });
    await go.click();
    await page.getByText(/No puedo usar tu micrófono/).waitFor();
    await page.evaluate(() => { window.fake.deny = false; });
    await page.route('**/api/grok-voice/session', (route) => route.fulfill({ status: 405, body: '<html>' }));
    await go.click();
    await page.getByText(/La voz en vivo no está disponible/).waitFor();
    same(await page.evaluate(() => [window.MMGrokVoiceBubble.getState().status, window.fake.tracks]), ['idle', 0], at + 'nothing is left running');

    await page.keyboard.press('Escape');
    if (await panel.isVisible()) await page.locator('.gvb-close').click();
    ok(!(await panel.isVisible()), at + 'closes');
    await page.reload();
    same(await page.evaluate(() => window.MMGrokVoiceBubble.getState().voice), 'rex', at + 'remembers the voice');
    same(errors, [], at + 'errors');
    await context.close();
  }

  try {
    for (const [size, viewport] of Object.entries(SIZES)) {
      const mobile = size === 'mobile';
      const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('response', (r) => { if (r.url().startsWith(base) && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
      const fits = (name) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        .then((extra) => ok(extra <= 0, `${name} ${size} scrolls sideways by ${extra}px`));
      const save = async (name) => { if (shots) await page.screenshot({ path: path.join(shots, `${name}-${size}.png`) }); };
      const language = async (code) => { await context.addCookies([{ name: 'mmlang', value: code, url: base }]); };

      /* Public pages, three languages each. */
      for (const [name, address] of Object.entries(ROUTES)) {
        const seen = {};
        for (const code of ['en', 'es', 'pt']) {
          await language(code);
          await page.goto(base + address, { waitUntil: 'load' });
          await page.waitForTimeout(code === 'en' ? 2200 : 500);
          const text = await page.locator('body').innerText();
          ok(!BANNED.test(text), `${name} ${code}: ${text.match(BANNED)?.[0]}`);
          ok(!MARKUP.test(text), `${name} ${code}: ${text.match(MARKUP)?.[0]}`);
          same(await page.evaluate(() => document.documentElement.lang), code, `${name} language`);
          seen[code] = await page.locator('h1:visible').first().innerText();
          await fits(`${name} ${code}`);
          if (code === 'en') await save(name);
        }
        if (name !== 'legal') ok(seen.es !== seen.en && seen.pt !== seen.en, `${name} heading is not translated`);
      }

      /* The header menu. */
      await language('en');
      await page.goto(base + '/pricing');
      if (mobile) await page.locator('.rv-burger').click();
      else await page.locator('.rv-dd-btn').click();
      await page.locator('#rvAgents a[href="/agents/rei"]').waitFor({ state: 'visible', timeout: 3000 });
      checks++;
      same(await page.locator('.rv-lang [data-l]').count(), 2, 'the switch has two languages');
      await page.evaluate(() => { window.sameDocument = true; });
      await page.locator('.rv-lang [data-l="es"]').click();
      ok((await page.locator('.rv-nav').innerText()).includes('Precios'), 'the switch translates without a reload');
      ok(await page.evaluate(() => window.sameDocument && document.documentElement.lang === 'es' && /mmlang=es/.test(document.cookie)), 'it sets the page language and the cookie');
      same(await page.locator('.rv-lang [aria-pressed="true"]').getAttribute('data-l'), 'es', 'ES is pressed');
      await language('en');

      /* The agent bubble, on a public page and on the homepage. */
      for (const [name, address] of [['pricing', '/pricing'], ['home', '/']]) await checkBubble({ name, address, size, viewport, mobile });

      /* The $17/month + usage offer: no timer, no deadline, no other tiers, in every language. Any date gives the same page. */
      for (const [name, address] of Object.entries({ pricing: '/pricing', home: '/', rei: '/agents/rei', commerce: '/agents/commerce' })) {
        const sale = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile });
        sale.on('pageerror', (error) => errors.push(error.message));
        await sale.clock.install({ time: new Date('2027-03-01T00:00:00-07:00') });
        await sale.goto(base + address, { waitUntil: 'domcontentloaded' });
        const box = sale.locator(address.startsWith('/agents') ? '.of-band' : '#rvPricing');
        await box.scrollIntoViewIfNeeded();
        same(await sale.locator('[data-offer-timer]').count(), 0, `${name} has no timer`);
        for (const code of ['es', 'pt', 'en']) {
          if (code === 'pt') {
            // Portuguese is not in the switch. The cookie still works.
            await sale.context().addCookies([{ name: 'mmlang', value: 'pt', url: base }]);
            await sale.reload({ waitUntil: 'domcontentloaded' });
            await box.scrollIntoViewIfNeeded();
          } else await sale.locator(`.rv-lang [data-l="${code}"]`).click(); // Through rv:lang, without a reload.
          const text = await box.innerText();
          ok(text.includes(OFFER[code].line), `${name} ${code} offer line`);
          ok(text.includes(OFFER[code].tag), `${name} ${code} monthly tag`);
          ok(!OLD_OFFER.test(text), `${name} ${code} old offer: ${text.match(OLD_OFFER)?.[0]}`);
          if (address === '/' || address === '/pricing') same(await box.locator('[data-plan]').evaluateAll((els) => els.map((el) => el.dataset.plan)), ['allaccess', 'free'], `${name} ${code} plans`);
          ok(!BANNED.test(text) && !MARKUP.test(text), `${name} ${code} offer wording`);
          same(await sale.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, `${name} ${code} offer fits`);
        }
        if (shots) await box.screenshot({ path: path.join(shots, `offer-${name}-${size}.png`) });
        await sale.close();
      }
      /* On /pricing the gold button opens the guided enrollment instead of leaving the page. */
      await page.goto(base + '/pricing');
      await page.locator('#rvPricing [data-rv-checkout]').click();
      ok(/Step 1 of 5/i.test(await page.locator('#mmGuidedEnrollment .ge-count').innerText()), 'Start All-Access opens step 1');

      /* Owner billing screen, in preview. Nothing may leave for the billing functions or Stripe's API. */
      const admin = await context.newPage(), live = [];
      admin.on('pageerror', (error) => errors.push(error.message));
      admin.on('request', (r) => { if (/api\.stripe\.com|mmTradingBot/.test(r.url())) live.push(r.url()); });
      await admin.goto(base + '/?adminView=trading-bot-billing&previewTradingBilling=1', { waitUntil: 'domcontentloaded' });
      await admin.locator('#tbbMembers').waitFor({ state: 'visible' });
      ok(await admin.getByText('Local Preview Mode (no live Stripe calls)').isVisible(), 'preview is labeled');
      ok(!(await admin.locator('#admtab-members').isVisible()), 'preview does not open the rest of the portal');
      const line = (id) => admin.locator(`#tbbMembers tr[data-uid="sample.${id}"]`);
      for (const [id, reason] of [['new', /18 days left \(usage-only\)/], ['nocard', /No saved card/], ['noconsent', /No consent/], ['billed', /Billed \$420\.00/]]) {
        ok(reason.test(await line(id).innerText()), `${id} says why it is locked`);
        same(await line(id).locator('input:disabled,button:disabled').count(), 3, `${id} is locked`);
      }
      await admin.evaluate(() => { window.tbbCalls = []; window.mmCall = async (name) => { window.tbbCalls.push(name); throw new Error('no server in preview'); }; });
      const ledgerRows = admin.locator('#tbbLedger tbody tr');
      /* Unlocks a row by hand and submits it, as someone with dev tools could. */
      const force = async (id) => {
        const before = await ledgerRows.count();
        await line(id).locator('form').evaluate((form) => {
          const controls = [...form.querySelectorAll('input,button')];
          controls.forEach((c) => { c.disabled = false; });
          form.elements.amount.value = '99.00'; form.elements.memo.value = 'Forced';
          form.requestSubmit();
          controls.forEach((c) => { c.disabled = true; });
        });
        await admin.waitForTimeout(150);
        same(await ledgerRows.count(), before, `${id} cannot be billed even when unlocked by hand`);
      };
      for (const id of ['new', 'nocard', 'noconsent', 'billed']) await force(id);
      const ready = line('ready'), month = new Date().toISOString().slice(0, 7);
      ok((await ready.innerText()).includes('Ready to bill'), 'the eligible member is ready');
      const rowsBefore = await admin.locator('#tbbLedger tbody tr').count();
      for (const wrong of ['', '0.50', 'abc', '100000.01']) {
        await ready.locator('[name=amount]').fill(wrong);
        await ready.locator('button').click();
        ok(/Enter an amount/.test(await ready.locator('.tbb-note').innerText()), `amount "${wrong}" is refused`);
      }
      await ready.locator('[name=amount]').fill('250');
      const memo = await ready.locator('[name=memo]').inputValue();
      await ready.locator('[name=memo]').fill(' ');
      await ready.locator('button').click();
      ok(/Describe the agreed/.test(await ready.locator('.tbb-note').innerText()), 'a memo is required');
      await ready.locator('[name=memo]').fill(memo);
      // Sign-in can settle after the owner starts typing. It must not clear the form.
      await admin.evaluate(() => document.dispatchEvent(new Event('mm:auth')));
      await admin.waitForTimeout(300);
      same(await ready.locator('[name=amount]').inputValue(), '250', 'a late sign-in event keeps the typed amount');
      same(await ready.locator('button').innerText(), 'Bill for ' + month, 'the button names the month');
      await ready.locator('button').click();
      await ready.getByText('Billed $250.00').waitFor();
      same(await ready.locator('input:disabled,button:disabled').count(), 3, 'billed once, then locked');
      same(await admin.locator('#tbbLedger tbody tr').count(), rowsBefore + 1, 'the ledger has the new charge');
      ok((await admin.locator('#tbbLedger tbody tr').first().innerText()).includes('$250.00'), 'the newest charge is first');
      await force('ready');
      same(await ready.locator('[data-month-status]').innerText(), 'Billed $250.00', 'the first charge stands');
      await admin.evaluate(() => { window.switchAdminTab('overview'); window.switchAdminTab('trading-bot-billing'); });
      same(await ready.locator('button:disabled').count(), 1, 'the lock survives switching tabs');
      ok(!MARKUP.test(await admin.locator('.tbb').innerText()), 'billing screen wording');
      same(await admin.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, 'billing screen fits');
      ok(await admin.locator('.tbb').evaluate((el) => [...el.querySelectorAll('*')].every((x) => x.offsetWidth < 2 || x.getBoundingClientRect().right <= innerWidth + 1)), 'nothing in the billing screen is cut off');
      same([...live, ...await admin.evaluate(() => window.tbbCalls)], [], 'preview makes no billing calls');
      if (shots) await admin.screenshot({ path: path.join(shots, `trading-bot-billing-${size}.png`) });
      await admin.close();

      /* Without preview, a signed-out visitor gets nothing. */
      const outsider = await context.newPage();
      await outsider.goto(base + '/?adminView=trading-bot-billing', { waitUntil: 'domcontentloaded' });
      await outsider.waitForTimeout(2000);
      same(await outsider.locator('#admpanel-trading-bot-billing').evaluate((el) => el.childElementCount), 0, 'the billing screen is owner only');
      ok(!(await outsider.locator('#screen-admin').isVisible()), 'the admin portal stays closed');
      await outsider.close();

      /* Join and log in open the right form on the homepage. */
      await page.goto(base + '/?join=1');
      await page.waitForFunction(() => document.activeElement?.id === 'suName', null, { timeout: 8000 });
      checks++;

      /* Trading Mastery: stages, preview desk, admin page not in the build. */
      await page.goto(base + '/trading-master/');
      same(await page.locator('#method h3').allInnerTexts(), ['Your setup', 'Your trading bot', 'Master Control Center'], 'three stages');
      same(await page.title(), 'Trading Mastery v.1.0 (Genio)', 'official name in the title');
      const control = 'https://master-control-center.apps.grok.bot';
      same(await page.locator('#genio .btn').evaluateAll((links) => links.map((a) => [a.href, a.target, a.rel])),
        [[control + '/funnel', '_blank', 'noopener noreferrer'], [control + '/dashboard', '_blank', 'noopener noreferrer']], 'Genio calls to action');
      ok((await page.locator('#genio').innerText()).includes('Demo / paper-validation mode'), 'Genio status is labeled');
      ok(await page.locator('#genio .cftc').isVisible(), 'CFTC Rule 4.41 notice beside Genio');
      same(await page.locator('a[href*="gen.io" i]').count(), 0, 'Gen.io is text, not a link');
      same(await page.locator('.caps article').count(), 6, 'six capabilities');
      ok(await page.getByText('Preview — simulated data').isVisible(), 'control center is labeled');
      same(await page.locator('.mc-pane').count(), 4, 'four panes');
      await page.locator('.mc-pane button[aria-expanded]').first().click();
      same(await page.locator('.mc-pane').count(), 1, 'one pane expanded');
      await page.keyboard.press('Escape');
      same(await page.locator('.mc-pane').count(), 4, 'Esc returns to four panes');
      await page.goto(base + '/trading-master/admin');
      same(await page.locator('h1').innerText(), 'Follow the trade.', 'the public build has no admin page');
      await page.goto(base + '/trading-master/guide');
      same(await page.locator('.stage-bar .now span').innerText(), 'Your setup', 'the guide starts at stage one');

      /* Trading Mastery AI Setup Coach: four paths, partner buttons pending until configured. */
      await page.goto(base + '/trading-master/setup');
      await page.locator('[data-setup-coach]').waitFor({ state: 'visible' });
      same(await page.locator('.coach-path').count(), 4, 'four setup paths');
      same(await page.evaluate(() => typeof window.MM_AFFILIATE?.resolveAffiliateLink), 'function', 'the live partner config is loaded');
      await page.locator('.coach-path[data-path=prop]').click();
      ok((await page.locator('[data-copy-rule]').innerText()).includes('Tradovate is the broker path for copy trading'), 'the copy-trading rule is on the coach');
      await page.locator('.coach-steps button').nth(1).click();
      same(await page.locator('.coach-bubble [data-partner=tradeify]').getAttribute('data-partner-state'), 'pending', 'Tradeify waits for its partner link');
      await page.locator('.coach-chips [data-question=prop-copy]').click();
      ok((await page.locator('.coach-answer').innerText()).includes('Tradovate broker path'), 'the coach answers the copy question');
      await page.locator('.coach-path[data-path=multi]').click();
      ok((await page.locator('.coach-partners').innerText()).includes('Interactive Brokers'), 'IBKR is on the multi-asset path');
      same(await page.locator('a[data-partner], a[href*="example.com"], a[href*="tradovate.com"], a[href*="ninjatrader.com"], a[href*="kraken.com"], a[href*="interactivebrokers.com"], a[href*="tradeify.co"]').count(), 0, 'no partner or generic signup link before one is configured');
      ok(await page.locator('[data-affiliate-disclosure]').first().isVisible(), 'the affiliate disclosure is beside the partner links');
      await fits('trading setup coach');
      await page.goto(base + '/trading-master/dashboard?sample=maya');
      await page.waitForTimeout(1200);
      ok(await page.locator('.footer .cftc').isVisible(), 'CFTC Rule 4.41 notice on the sample desk');
      await fits('sample desk');

      /* REAL ESTATE MASTERY and Ecommerce Mastery: React apps with the AI guide, Setup Coach, desk and checkout. */
      const tapTargets = async (scope, name) => same(await page.locator(`${scope} button:visible, ${scope} a:visible`).evaluateAll((all) => all.filter((el) => el.offsetHeight < 44).map((el) => el.textContent.trim())), [], `${name} small tap targets`);
      const coachProgress = () => page.locator('[data-coach-progress]').innerText();
      await language('en');
      await page.goto(base + '/agents/rei');
      same(await page.title(), 'REAL ESTATE MASTERY v.1.0 (Genio) | Money Masteries', 'rei title');
      same(await page.locator('.desk-bar-title').innerText(), 'REAL ESTATE MASTERY v.1.0 (Genio)', 'rei desk bar');
      same(await page.locator('.desk-bar-links a').evaluateAll((all) => all.map((a) => new URL(a.href).pathname + new URL(a.href).hash)), ['/agents/rei#method', '/agents/rei/setup', '/agents/rei/terms', '/agents/rei/dashboard'], 'rei desk bar links');
      same(await page.locator('.desk-bar-go').getAttribute('href'), '/agents/rei/guide', 'rei Get started');
      same(await page.locator('.hero-actions a').evaluateAll((all) => all.map((a) => a.getAttribute('href'))), ['/agents/rei/guide', '/agents/rei/setup'], 'rei hero actions');
      same(await page.locator('.hero-copy .text-link').getAttribute('href'), '/agents/rei/dashboard?sample=1', 'rei sample desk link');
      ok(await page.locator('.genio .orb').isVisible() && (await page.locator('.genio-bubble').innerText()).startsWith("Hi, I'm Genio"), 'rei Genio greets');
      same(await page.locator('.pm-parcel').count(), 4, 'four parcels');
      await page.locator('.pm-parcel[data-parcel=C]').click();
      ok((await page.locator('.pm-detail').innerText()).includes('Lots & land'), 'a parcel opens its deal type');
      same(await page.locator('#method .method li').count(), 6, 'six steps in how it works');
      ok((await page.locator('#status').innerText()).includes('Planned, not live yet'), 'rei is honest about what is planned');
      ok((await page.locator('.of-band').innerText()).includes(OFFER.en.line), 'rei offer band');
      await fits('rei landing');

      /* The AI guide: five questions, Genio follows each tap, then hands off to the recommended path. */
      await page.goto(base + '/agents/rei/guide');
      same(await page.locator('.stage-bar li').count(), 6, 'rei guide stages');
      ok(await page.locator('[data-voice-toggle]').isVisible(), 'the guide has a voice toggle');
      await page.locator('[data-voice-toggle]').click();
      same(await page.locator('[data-voice-toggle]').getAttribute('aria-pressed'), 'false', 'the voice can be muted');
      for (const [key, value] of [['strategy', 'foreclosure'], ['experience', 'new'], ['market', 'county'], ['budget', 'low'], ['goal', 'first']]) {
        await page.locator(`[data-key=${key}][data-value=${value}]`).click();
        same(await page.locator(`[data-key=${key}][aria-pressed=true]`).count(), 1, `one ${key} at a time`);
        if (key === 'strategy') ok((await page.locator('[data-genio-say]').innerText()).startsWith('Pre-foreclosures and surplus'), 'Genio follows the strategy');
        if (key === 'market') await page.locator('[data-guide-input=market]').fill('<img src=x onerror=alert(1)>');
        await page.locator('[data-guide-next]').click();
      }
      same(await page.locator('[data-summary=market]').innerText(), 'My own county · <img src=x onerror=alert(1)>', 'typed text stays text');
      same(await page.locator('[data-guide] img').count(), 0, 'typed text never becomes HTML');
      same(await page.locator('[data-handoff=setup]').getAttribute('href'), '/agents/rei/setup?path=foreclosure', 'the guide hands off to the recommended path');
      same(await page.locator('[data-handoff=checkout]').getAttribute('href'), '/agents/rei/checkout', 'and to checkout');
      await tapTargets('[data-guide]', 'rei guide');
      await fits('rei guide');
      await page.locator('[data-handoff=setup]').click();
      await page.locator('[data-setup-coach]').waitFor({ state: 'visible' });
      same(await page.locator('.coach-path[aria-pressed=true]').getAttribute('data-path'), 'foreclosure', 'the recommended path is pre-selected');
      ok((await page.locator('.coach-path[data-path=foreclosure]').innerText()).includes('Recommended for you'), 'and marked');

      /* The AI Setup Coach: four paths, five steps, progress saved, chat that moves to the next step. */
      same(await page.locator('.coach-path').count(), 4, 'four REI paths');
      same(await page.locator('.coach-steps li').count(), 5, 'five steps');
      ok((await coachProgress()).includes('0/5 done'), 'progress starts at zero');
      await page.locator('[data-coach=done]').click();
      ok((await coachProgress()).includes('1/5 done'), 'mark step done counts');
      await page.locator('[data-question=time]').click();
      ok((await page.locator('[data-coach-log]').innerText()).includes('About 1 hour.'), 'quick questions answer for this step');
      await page.locator('[data-coach-input]').fill('next step');
      await page.locator('[data-coach-send]').click();
      same(await page.locator('.coach-steps [aria-current=step]').getAttribute('data-step'), 'fc-trace', 'asking for the next step moves on');
      same(await page.evaluate(() => window.MMGrokVoiceBubble?.getState().step?.stepNumber), 2, 'the voice Agent hears the step');
      same(await page.locator('[data-partner-state=pending]').count(), 4, 'REI partner tools wait for their official links');
      same(await page.locator('a[data-partner]').count(), 0, 'no partner link before one is configured');
      ok(await page.locator('[data-affiliate-disclosure]').isVisible(), 'the FTC disclosure is beside the partner links');
      ok((await page.locator('[data-niche-notice]').innerText()).includes('No legal or financial advice'), 'no legal or financial advice notice');
      await page.reload();
      await page.locator('[data-setup-coach]').waitFor({ state: 'visible' });
      ok((await coachProgress()).includes('1/5 done') && (await page.locator('.coach-steps [aria-current=step]').getAttribute('data-step')) === 'fc-trace', 'progress survives a reload');
      await page.locator('.rv-lang [data-l="es"]').click();
      await page.locator('[data-coach-input]').fill('siguiente paso');
      await page.locator('[data-coach-send]').click();
      ok((await page.locator('[data-coach-log] li').last().innerText()).includes('Paso 3 de 5'), 'the coach answers in Spanish and moves on');
      same(await page.evaluate(() => window.MMGrokVoiceBubble?.getState().step?.stepNumber), 3, 'the voice Agent follows');
      await tapTargets('[data-setup-coach]', 'rei setup');
      await fits('rei setup es');
      await language('en');

      /* Ecommerce Mastery. */
      await page.goto(base + '/agents/commerce');
      same(await page.title(), 'Ecommerce Mastery v.1.0 (Genio) | Money Masteries', 'commerce title');
      same(await page.locator('.desk-bar-title').innerText(), 'Ecommerce Mastery v.1.0 (Genio)', 'commerce desk bar');
      same(await page.locator('.sb-card').count(), 3, 'three storyboard cards');
      await page.locator('.sb-card[data-card=offer]').click();
      ok((await page.locator('.sb-detail').innerText()).includes('No fake countdowns'), 'a storyboard card opens its tip');
      same(await page.locator('.margin-result').getAttribute('data-verdict'), 'go', 'the margin validator starts healthy');
      await page.locator('[data-margin=price]').fill('16');
      same(await page.locator('.margin-result').getAttribute('data-verdict'), 'loss', 'the margin validator follows the price');
      ok((await page.locator('.of-band').innerText()).includes(OFFER.en.line), 'commerce offer band');
      await fits('commerce landing');
      await page.goto(base + '/agents/commerce/setup?path=shopify');
      await page.locator('.coach-steps button').nth(1).click();
      const shop = page.locator('.coach-bubble [data-partner=shopify]');
      same(await shop.getAttribute('data-partner-state'), 'pending', 'Shopify waits for its partner link');
      ok((await shop.innerText()).includes('activating shortly'), 'it says the official link is activating');
      same(await page.locator('a[href*="shopify.com"], a[href*="example.com"], a[href*="tiktok.com"], a[href*="amazon.com"], a[href*="walmart.com"]').count(), 0, 'no generic signup links');
      same(await page.locator('[data-channel]').evaluateAll((all) => all.map((el) => el.dataset.channel)), ['TikTok Shop', 'Amazon', 'Walmart Marketplace'], 'honest channel notes');
      await page.locator('[data-question=partner]').click();
      ok((await page.locator('[data-coach-log]').innerText()).includes('official Money Masteries partner link'), 'the coach explains the partner link');
      await tapTargets('[data-setup-coach]', 'commerce setup');
      await fits('commerce setup');
      await page.goto(base + '/agents/commerce/guide');
      for (const [key, value] of [['stage', 'selling'], ['model', 'pod'], ['niche', 'pets'], ['channel', 'tiktok'], ['goal', 'content']]) {
        await page.locator(`[data-key=${key}][data-value=${value}]`).click();
        await page.locator('[data-guide-next]').click();
      }
      same(await page.locator('[data-handoff=setup]').getAttribute('href'), '/agents/commerce/setup?path=ads', 'the commerce guide recommends the ads path');

      /* Guided enrollment: the agreement is required, then the local preview desk opens. */
      await page.goto(base + '/agents/commerce/checkout');
      ok((await page.locator('main').innerText()).includes('$30 monthly usage minimum'), 'checkout shows the usage minimum');
      await page.locator('[data-checkout] input[autocomplete=name]').fill('Rosa');
      await page.locator('[data-checkout] input[autocomplete=email]').fill('rosa@mail.test');
      await page.locator('[data-checkout] button[type=submit]').click();
      ok((await page.locator('[data-checkout] .error').innerText()).includes('check the box'), 'the agreement is required');
      await page.locator('[data-agree]').check();
      await page.locator('[data-checkout] button[type=submit]').click();
      await page.locator('[data-desk=enrolled]').waitFor({ state: 'visible' });
      ok((await page.locator('.sample-banner').innerText()).includes('Preview data'), 'the enrolled desk is labeled preview data');
      same(await page.locator('.desk-panel').count(), 4, 'four commerce desk panels');
      await fits('commerce desk');
      await page.goto(base + '/agents/rei/dashboard?sample=1');
      ok((await page.locator('.sample-banner').innerText()).includes('Sample preview'), 'the sample desk is labeled');
      same(await page.locator('.desk-panel').count(), 4, 'four rei desk panels');
      await fits('rei sample desk');
      for (const address of ['/agents/rei/checklist?sample=1', '/agents/rei/terms', '/agents/commerce/terms']) {
        await page.goto(base + address);
        ok(await page.locator('h1').isVisible(), address + ' renders');
        await fits(address);
      }
      /* The live voice endpoint exists: unconfigured, it answers 503, never 405. */
      const voice = await page.request.post(base + '/api/grok-voice/session', { data: { lang: 'en' } });
      same([voice.status(), (await voice.json()).error], [503, 'Voice agent is not configured yet'], 'the voice endpoint answers 503 when unconfigured');
      await language('en');

      /* Signed-out member routes ask for a login. */
      await page.goto(base + '/dashboard');
      await page.waitForTimeout(2200);

      /* Sign-in lands on the three niches, with the sample member. */
      await page.evaluate(sampleMember);
      await page.waitForTimeout(1500);
      same(await page.locator('#mmNiches .hm-door').count(), 3, 'three niches on the signed-in home');
      ok(await page.locator('#mmNiches').isVisible(), 'the niches show after sign-in');
      ok(!(await page.locator('#mmTower').isVisible()), 'the building waits behind My Building');
      ok(!(await page.locator('.gvb-panel').isVisible()), 'the agent chat stays closed after sign-in');
      await fits('signed-in home');
      await save('home-niches');
      for (const [code, title] of [['es', 'Agente IA'], ['en', 'AI Agent']]) {
        await page.locator(`#mainNav .site-lang [data-l="${code}"]`).click();
        same(await page.evaluate(() => document.documentElement.lang), code, 'the dashboard switch');
        same(await page.locator('#mainNav .site-lang [aria-pressed="true"]').getAttribute('data-l'), code, 'the dashboard switch shows it');
        same(await page.locator('.gvb-title').textContent(), title, 'the bubble follows the dashboard switch');
      }
      same(await page.locator('.gvb').count(), 1, 'one bubble');
      await page.locator('.gvb-launch').click();
      await fits('dashboard with the bubble open');
      await save('dashboard-bubble');
      await page.locator('.gvb-close').click();
      /* My Building, from the menu (the quick bar on phones). */
      await page.locator(mobile ? '.mm-mobile-bar [data-route="mybuilding"]' : '#nav-dashboard').click();
      await page.locator('#mmTower').waitFor({ state: 'visible' });
      ok(page.url().endsWith('/dashboard?view=mybuilding'), 'My Building has its own address');
      same(await page.locator('#mmTower .tw-zone').count(), 6, 'six zones');
      for (const label of ['Lobby', 'Trading Floor', 'Studio', 'Land Office', 'Coach Suite', 'Finance Office']) ok(await page.locator('#mmTower .tw-zones').getByText(label, { exact: true }).isVisible(), label);
      same(await page.locator('#mmTower select').count(), 1, 'one floor picker');
      ok(!(await page.locator('#twPanel').isVisible()), 'the panel starts closed');
      ok(!(await page.locator('#sidebarAff').isVisible()), 'no affiliate box on the dashboard');
      ok(!(await page.locator('#dashLegacySection').isVisible()), 'no goal, sales or quick action tiles');
      await fits('dashboard');
      await save('dashboard');
      await page.locator('.tw-panel-btn').click();
      await page.waitForTimeout(500);
      ok(await page.locator('#twPanel').isVisible(), 'the panel opens');
      const work = await page.locator('#twPanel').innerText();
      ok(work.includes('Approve product page draft'), 'it shows work waiting for approval: ' + work);
      if (shots) await page.screenshot({ path: path.join(shots, `dashboard-panel-${size}.png`) });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      ok(!(await page.locator('#twPanel').isVisible()), 'Esc closes the panel');
      await page.locator('#mmTower .tw-zone').filter({ hasText: 'Finance Office' }).locator('button').first().click();
      await page.waitForTimeout(700);
      ok(page.url().endsWith('/billing'), 'Finance Office opens /billing');
      await page.goBack();
      await page.waitForTimeout(700);
      ok(page.url().endsWith('/dashboard?view=mybuilding'), 'Back returns to the building');
      ok(await page.locator('#mmTower').isVisible(), 'the building shows again');
      for (const view of ['plans', 'account', 'commissions', 'universitymaster', 'communitymaster', 'aicoach']) {
        await page.evaluate((screen) => window.showScreen(screen), view);
        await page.waitForTimeout(700);
        const text = await page.locator('#appLayout .screen.active').innerText();
        ok(!BANNED.test(text), `${view}: ${text.match(BANNED)?.[0]}`);
        ok(!MARKUP.test(text), `${view}: ${text.match(MARKUP)?.[0]}`);
        await fits(view);
      }
      same(errors, [], `${size} page errors`);
      await context.close();
    }

    /* Reduced motion. */
    const calm = await browser.newPage({ reducedMotion: 'reduce' });
    for (const address of ['/agents/commerce', '/agents/rei', '/pricing', '/trading-master/']) {
      await calm.goto(base + address);
      await calm.waitForTimeout(600);
      const moving = await calm.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity && a.effect.getComputedTiming().duration > 1).length);
      same(moving, 0, `${address} keeps moving with reduced motion on`);
    }
    console.log(`site browser checks passed: ${checks}`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });

/* Opens the built site in Chrome. Run `npm run build` first, then `npm run test:site:ui`.
   Add a folder (node test/browser.cjs <folder>) to save review screenshots. Set CHROME_PATH if Chrome is elsewhere.
   The member screens use a made-up member and workspace: nothing signs in or reaches a server. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('./static.cjs');
const offer = require('../assets/revamp/offer-timer.js');

const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const ROUTES = { home: '/', academy: '/academy', 'trading-master': '/trading-master/', commerce: '/agents/commerce', rei: '/agents/rei', pricing: '/pricing', community: '/community', legal: '/legal' };
const BANNED = /paid membership platform|credential revalidation|havenhomesdesignbuild|#1 way|loved by members|real commissions paid out|while you (learn and earn|sleep)|get paid while you learn|proven income|zero experience needed|founding member pricing ends|\$1,000\/month|unlock every course|mientras duermes|enquanto você dorme/i;
const MARKUP = /mark-?up|multiplier|margen de uso|cost times/i;
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((file) => fs.existsSync(file));
const shots = process.argv[2];
const OFFER = {
  en: { lead: /^Ends in 71 days \(February 28, 2027\)$/, units: ['Days', 'Hours', 'Minutes', 'Seconds'], after: '$50/month and $100/month' },
  es: { lead: /^Termina en 71 días \(28 de febrero de 2027\)$/, units: ['Días', 'Horas', 'Minutos', 'Segundos'], after: '$50/mes y $100/mes' },
  pt: { lead: /^Termina em 71 dias \(28 de fevereiro de 2027\)$/, units: ['Dias', 'Horas', 'Minutos', 'Segundos'], after: '$50/mês e $100/mês' },
};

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
    await page.getByText(/Current prices are on the Pricing page/).waitFor();
    same(await input.inputValue(), '', at + 'the box clears');

    await go.click();
    await page.waitForFunction(() => window.MMGrokVoiceBubble.getState().status === 'listening');
    same(asked, [{ voice: 'eve', gender: 'female', lang: 'en' }], at + 'asks for a token');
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

      /* The $17 offer. The clock is fixed so this passes on any date. A set clock covers a whole context, so these pages get their own. */
      const start = new Date('2026-12-19T12:00:00-07:00');
      for (const [name, address] of Object.entries({ pricing: '/pricing', home: '/', rei: '/agents/rei', commerce: '/agents/commerce' })) {
        const sale = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile });
        sale.on('pageerror', (error) => errors.push(error.message));
        await sale.clock.install({ time: start });
        await sale.goto(base + address, { waitUntil: 'domcontentloaded' });
        const box = sale.locator(address.startsWith('/agents') ? '.of-band' : '#rvPricing');
        const timer = box.locator('[data-offer-timer]');
        await timer.scrollIntoViewIfNeeded();
        const seconds = () => timer.locator('[data-offer-value="seconds"]').innerText();
        const before = await seconds(), size1 = await timer.evaluate((el) => [el.offsetWidth, el.offsetHeight]);
        await sale.clock.fastForward(3000);
        ok(await seconds() !== before, `${name} timer ticks`);
        same(await timer.evaluate((el) => [el.offsetWidth, el.offsetHeight]), size1, `${name} timer keeps its size`);
        for (const code of ['es', 'pt', 'en']) {
          if (code === 'pt') {
            // Portuguese is not in the switch. The cookie still works.
            await sale.context().addCookies([{ name: 'mmlang', value: 'pt', url: base }]);
            await sale.reload({ waitUntil: 'domcontentloaded' });
            await timer.scrollIntoViewIfNeeded();
          } else await sale.locator(`.rv-lang [data-l="${code}"]`).click(); // Through rv:lang, without a reload.
          ok(OFFER[code].lead.test(await timer.locator('[data-offer-lead]').innerText()), `${name} ${code} timer line`);
          same(await timer.locator('[data-offer-value="days"]').innerText(), '71', `${name} ${code} days`);
          const values = await timer.locator('[data-offer-value]').allInnerTexts();
          ok(values.length === 4 && values.every((v) => /^\d{2}$/.test(v)), `${name} ${code} numbers: ${values}`);
          // One of anything is singular, so "Hours" may read "Hour".
          const units = await timer.locator('[data-offer-unit]').allInnerTexts();
          same(units, OFFER[code].units.map((unit, i) => (values[i] === '01' ? unit.slice(0, -1) : unit)), `${name} ${code} labels`);
          if (address === '/' || address === '/pricing') same(await box.locator('.pc-pro .pc-price b, .pc-elite .pc-price b').allInnerTexts(), ['$50', '$100'], `${name} ${code} later plans`);
          const text = await box.innerText();
          ok(text.includes(OFFER[code].after), `${name} ${code} later prices`);
          ok(!BANNED.test(text) && !MARKUP.test(text), `${name} ${code} offer wording`);
          same(await sale.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, `${name} ${code} offer fits`);
        }
        if (shots) await box.screenshot({ path: path.join(shots, `offer-${name}-${size}.png`) });
        await sale.close();
      }
      /* And once on the real clock. */
      await page.goto(base + '/pricing');
      const shown = await page.locator('[data-offer-timer] [data-offer-value]').allInnerTexts(), due = offer.getCountdownParts();
      const total = ([d, h, m, s]) => ((+d * 24 + +h) * 60 + +m) * 60 + +s;
      ok(Math.abs(total(shown) - total(offer.UNITS.map((unit) => due[unit]))) <= 5, `the timer matches today: ${shown}`);
      const late = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile });
      await late.clock.install({ time: new Date('2027-03-01T00:00:00-07:00') });
      await late.goto(base + '/pricing', { waitUntil: 'domcontentloaded' });
      same(await late.locator('[data-offer-lead]').innerText(), 'Ended February 28, 2027', 'the offer ends');
      ok(!(await late.locator('[data-rv-checkout]').isVisible()), 'no $17 sign-up after the offer');
      ok(await late.locator('[data-plan="elite"] .pc-btn').isVisible(), 'Elite opens after the offer');
      await late.close();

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

      /* The two agent funnels: choices, stages, sample workspace, language. */
      const shownCaps = () => page.locator('.fn-cap').evaluateAll((all) => all.map((el) => el.dataset.cap));
      const current = () => page.locator('.fn-bar [aria-current=step]').innerText().then((text) => text.replace(/\s+/g, ' ').trim());
      const next = (n) => page.locator(`.fn-stage:visible .fn-actions [data-go="${n}"]`).click();
      const tapTargets = async (name) => same(await page.locator('[data-funnel] button:visible, [data-funnel] a:visible').evaluateAll((all) => all.filter((el) => el.offsetHeight < 44).map((el) => el.textContent)), [], `${name} small tap targets`);

      await language('en');
      await page.goto(base + '/agents/commerce');
      const guideSays = () => page.locator('.fn-guide-say').innerText();
      same(await current(), '1 Model & niche', 'commerce starts at stage one');
      ok((await guideSays()).includes('Dropshipping: start with 3 to 5 products'), 'the AI Setup Guide follows the default model');
      await page.locator('[data-value=scale]').click();
      await page.locator('[data-value=pod]').click();
      await page.locator('[data-value=pets]').click();
      await page.locator('[data-value=content]').click();
      same(await page.locator('[data-key=goal][aria-pressed=true]').count(), 1, 'one goal at a time');
      const tailored = await guideSays();
      ok(tailored.includes('Print on demand:') && tailored.includes('Pet buyers') && tailored.includes('You are scaling') && !tailored.includes('Dropshipping:'), 'the guide updates with each pick: ' + tailored);
      await page.locator('.fn-chip[data-ask=why]').click();
      same(await page.locator('.fn-chip[data-ask=why]').getAttribute('aria-expanded'), 'true', 'the question chip opens');
      ok((await page.locator('[data-answer=why]').innerText()).includes('official Money Masteries way in'), 'the guide answers about the partner link');
      await page.locator('.fn-chip[data-ask=first]').click();
      ok(!(await page.locator('[data-answer=why]').isVisible()) && (await page.locator('[data-answer=first]').innerText()).includes('5 to 10 designs'), 'one answer at a time, tailored to the model');
      await tapTargets('commerce stage 1');
      await next(2);
      same(await current(), '2 Store setup', 'commerce stage two');
      same(await page.evaluate(() => document.activeElement.id), 'fnStage2', 'focus moves to the new stage');
      ok((await guideSays()).includes('open your Shopify store through the Money Masteries partner link'), 'the guide sends members to the partner link');
      /* No partner URL is configured yet: a labeled, inert button and no generic signup link anywhere. */
      const partner = page.locator('[data-affiliate=shopify]');
      same(await partner.evaluate((el) => [el.tagName, el.getAttribute('href'), el.getAttribute('aria-disabled'), el.dataset.affState]), ['BUTTON', null, 'true', 'pending'], 'the Shopify partner button waits for its link');
      ok((await partner.innerText()).includes('activating shortly'), 'it says the official link is activating');
      const before = page.url();
      await partner.click({ force: true });
      same(page.url(), before, 'the pending button goes nowhere');
      same(await page.locator('a[href*="shopify.com"], a[href*="example.com"]').count(), 0, 'no generic Shopify signup link');
      ok(await page.locator('.fn-stage:visible .fn-disclose').isVisible(), 'the FTC disclosure is next to the partner link');
      await page.locator('.fn-stage:visible [data-ready=store]').check();
      await fits('commerce stage 2');
      await tapTargets('commerce stage 2');
      await page.locator('.fn-bar [data-go="3"]').press('Enter');
      same(await page.locator('.fn-bar .done').count(), 2, 'two stages done');
      same(await shownCaps(), ['content', 'time', 'find', 'store'], 'the chosen goal comes first');
      ok((await page.locator('.fn-stage:visible .fn-intro').innerText()).includes('You are scaling'), 'the introduction follows the store stage');
      ok(await page.getByText('Preview — simulated').isVisible(), 'the sample workspace is labeled');
      ok(await page.locator('#fnPane-script').isVisible(), 'it opens on the chosen goal');
      await page.locator('#fnTab-script').press('ArrowLeft');
      ok(await page.locator('#fnPane-products').isVisible(), 'arrow keys move between tabs');
      await page.locator('[data-key=product][data-value=roller]').click();
      await page.locator('#fnTab-brief').click();
      ok((await page.locator('#fnPane-brief').innerText()).includes('Pet hair roller'), 'the brief uses the chosen product');
      same(await page.locator('.fn-stage:visible [data-ready-done]').innerText(), '1', 'the partner-link step from stage two counts toward readiness');
      await page.locator('#fnPane-brief [data-approve]').click();
      ok((await page.locator('#fnPane-brief').innerText()).includes('Nothing was published'), 'approving publishes nothing');
      same(await page.locator('.fn-stage:visible [data-ready-done]').innerText(), '2', 'approving ticks readiness');
      await page.locator('.rv-lang [data-l="es"]').click();
      const brief = await page.locator('#fnPane-brief').innerText();
      ok(brief.includes('No se publicó nada') && brief.includes('Deshacer aprobación'), 'text written by the script changes language: ' + brief);
      ok((await guideSays()).includes('Tu tienda es el centro'), 'the guide changes language');
      // The switch shows EN/ES only; Portuguese still applies through the same language event an mmlang=pt cookie uses.
      await page.evaluate(() => document.dispatchEvent(new CustomEvent('mm:langchange', { detail: { lang: 'pt' } })));
      ok((await page.locator('#fnPane-brief').innerText()).includes('Nada foi publicado'), 'and again in Portuguese');
      await fits('commerce workspace pt');
      await tapTargets('commerce stage 3');
      await page.locator('.fn-bar [data-go="1"]').click();
      same(await page.locator('[data-key=goal][aria-pressed=true]').getAttribute('data-value'), 'content', 'going back keeps the choices');

      /* With a partner URL configured, the same button becomes that link only (an in-page override; the config file is untouched). */
      await language('en');
      await page.goto(base + '/agents/commerce');
      same(await page.evaluate(() => window.MM_AFFILIATE.hydrate(document, { shopify: 'https://shopify.pxf.io/mm-browser-test' })), 1, 'one partner control on the page');
      await next(2);
      const partnerLive = page.locator('a[data-affiliate=shopify]');
      same(await partnerLive.evaluate((el) => [el.getAttribute('href'), el.target, el.rel, el.dataset.affState]), ['https://shopify.pxf.io/mm-browser-test', '_blank', 'noopener noreferrer sponsored', 'ready'], 'the partner link opens only the affiliate URL');
      ok((await partnerLive.innerText()).includes('Open my Shopify store with the Money Masteries partner link'), 'and says what it does');
      await tapTargets('commerce partner link live');

      await language('en');
      await page.goto(base + '/agents/rei');
      same(await current(), '1 Strategy & market', 'rei starts at stage one');
      await page.locator('[data-value=capital]').click();
      await page.locator('[data-value=pro]').click();
      await page.locator('[data-value=state]').click();
      const coach = await guideSays();
      ok(coach.includes('Raising capital:') && coach.includes('You are experienced') && coach.includes('Another state works'), 'the guide follows the strategy, level and market: ' + coach);
      await page.locator('.fn-chip[data-ask=criteria]').click();
      ok((await page.locator('[data-answer=criteria]').innerText()).includes('two contractor quotes'), 'the criteria answer follows the strategy');
      await page.locator('#rePlace').fill('<img src=x onerror=alert(1)>');
      await tapTargets('rei stage 1');
      await next(2);
      same(await current(), '2 Deal rules', 'rei stage two');
      same(await page.locator('.fn-stage:visible [data-place]').innerText(), '<img src=x onerror=alert(1)>', 'typed text stays text');
      same(await page.locator('[data-funnel] img').count(), 0, 'typed text never becomes HTML');
      same(await page.locator('.fn-rules li:visible').count(), 3, 'three criteria for the chosen strategy');
      await page.locator('.fn-rules li:visible input').first().check();
      ok(await page.getByText('Preview — simulated').isVisible(), 'the sample desk is labeled');
      ok(await page.locator('#fnPane-pitch').isVisible(), 'it opens on the project brief');
      await page.locator('#fnTab-numbers').click();
      same(await page.locator('[data-row=left] td').allInnerTexts(), ['−$20k', '$370k', '$590k'], 'the sample math adds up');
      await page.locator('#rePrice').fill('250');
      same(await page.locator('[data-row=left] td').allInnerTexts(), ['$180k', '$570k', '$790k'], 'the price slider updates every case');
      ok((await page.locator('.fn-verdict').innerText()).startsWith('All three cases hold'), 'the verdict follows the price');
      await fits('rei stage 2');
      await page.locator('.rv-lang [data-l="es"]').click();
      ok((await page.locator('.fn-verdict').innerText()).startsWith('Los tres casos'), 'the verdict changes language');
      await fits('rei workspace es');
      await page.locator('#fnTab-outreach').click();
      await page.locator('#fnPane-outreach [data-approve]').click();
      ok((await page.locator('#fnPane-outreach').innerText()).includes('No se envió nada'), 'approving sends nothing');
      await tapTargets('rei stage 2');
      await next(3);
      same(await current(), '3 Lanzar el espacio', 'rei stage three, in Spanish');
      same(await shownCaps(), ['pitch', 'outreach', 'numbers', 'screen'], 'the strategy sets the order');
      same(await page.locator('.fn-stage:visible [data-ready-done]').innerText(), '3', 'criteria, numbers and approval count toward readiness');
      await fits('rei stage 3 es');
      await tapTargets('rei stage 3');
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

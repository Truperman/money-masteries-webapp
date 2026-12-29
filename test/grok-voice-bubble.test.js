/* The agent bubble's rules. Clicks, layout and a full voice chat are in browser.cjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root } = require('./static.cjs');
const bubble = require('../assets/revamp/grok-voice-bubble.js');
const server = require('../server/grok-voice');

const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const walk = (dir) => (fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
  const name = path.posix.join(dir, entry.name);
  return entry.isDirectory() ? walk(name) : [name];
}) : []);
const PAGES = ['index.html', ...walk('pages')];

test('Female is eve, Male is rex, and a bad saved choice falls back to Female', () => {
  assert.equal(bubble.voiceFor('female'), 'eve');
  assert.equal(bubble.voiceFor('male'), 'rex');
  for (const saved of [null, undefined, '', 'robot', 'toString', '__proto__']) assert.equal(bubble.normalizeGender(saved), 'female');
  assert.equal(bubble.STORAGE_KEY, 'mm_grok_voice_gender');
});

test('the browser and the server describe the same session', () => {
  assert.deepEqual(bubble.VOICES, server.VOICE_MAP);
  assert.equal(bubble.WS_URL, server.REALTIME_WS_URL);
  for (const lang of ['en', 'es']) for (const gender of ['female', 'male']) assert.deepEqual(bubble.buildSessionUpdate({ gender, lang }), server.buildSessionUpdate({ gender, lang }));
  const step = { stepNumber: 3, totalSteps: 5, stepTitle: 'Guarda tu tarjeta y confirma el cobro de uso', nextAction: 'Marca la casilla y toca "Empezar por $17 al mes"', language: 'es' };
  for (const lang of ['en', 'es', undefined]) assert.deepEqual(bubble.buildSessionUpdate({ gender: 'male', lang, step }), server.buildSessionUpdate({ gender: 'male', lang, step }));
  const { session } = bubble.buildSessionUpdate();
  assert.equal(session.voice, 'eve');
  assert.deepEqual(session.turn_detection, { type: 'server_vad' });
  assert.equal(session.audio.input.transcription.model, 'grok-transcribe');
});

test('every label exists in English and Spanish', () => {
  const { en, es } = bubble.COPY;
  assert.deepEqual(Object.keys(en), Object.keys(es));
  for (const key of Object.keys(en)) assert.ok(en[key] && es[key], key);
  const pick = (c) => [c.launcher, c.title, c.female, c.male, c.idle, c.connecting, c.listening, c.thinking, c.speaking];
  assert.deepEqual(pick(en), ['Agent', 'AI Agent', 'Female', 'Male', 'Type or tap to speak…', 'Connecting…', 'Listening…', 'Thinking…', 'Speaking…']);
  assert.deepEqual(pick(es), ['Agente', 'Agente IA', 'Mujer', 'Hombre', 'Escribe o toca para hablar…', 'Conectando…', 'Escuchando…', 'Pensando…', 'Hablando…']);
  assert.equal(bubble.normalizeLang('es-MX'), 'es');
  assert.equal(bubble.normalizeLang('pt'), 'en');
});

test('the one button: waveform, send arrow, or live bars', () => {
  const live = ['connecting', 'listening', 'thinking', 'speaking'];
  assert.equal(bubble.composerMode({ text: '', status: 'idle' }), 'voice');
  assert.equal(bubble.composerMode({ text: '   ', status: 'idle' }), 'voice');
  assert.equal(bubble.composerMode({ text: 'hi', status: 'idle' }), 'send');
  for (const status of live) {
    assert.equal(bubble.composerMode({ text: '', status }), 'live');
    assert.equal(bubble.composerMode({ text: 'hi', status }), 'send');
  }
});

test('typed questions get an answer in the same language, with a way to talk', () => {
  for (const [question, lang, about] of [
    ['How do I find land deals?', 'en', /REAL ESTATE MASTERY/], ['¿Cómo vendo productos en Shopify?', 'es', /Ecommerce Mastery/],
    ['Tell me about the trading bot', 'en', /Trading can lose money/], ['¿Cuánto cuesta?', 'es', /^\$17 al mes \+ uso — acceso completo a todo\. Cancela cuando quieras\./],
    ['How much does it cost?', 'en', /^\$17\/month \+ usage — full access to everything\. Cancel anytime\./],
    ['How is usage billed?', 'en', /usage is billed monthly at actual use, with a \$30 monthly usage minimum\. If your usage is under \$30, the difference shows as a "Usage minimum adjustment" line\./],
    ['¿Cómo se cobra el uso?', 'es', /el uso se cobra cada mes según el uso real, con un mínimo de uso de \$30 al mes\. .*"Ajuste por mínimo de uso"/],
    ['¿Por qué guardo mi tarjeta?', 'es', /membresía de \$17 al mes y tu uso real, que se cobra cada mes en cada renovación, con un mínimo de uso de \$30 al mes/],
    ['How much does it cost?', 'en', /Usage is billed monthly at actual use, with a \$30 monthly usage minimum\./],
    ['¿Cuánto cuesta?', 'es', /El uso se cobra cada mes según el uso real, con un mínimo de uso de \$30 al mes\./],
    ['Can I cancel anytime?', 'en', /Cancel anytime in Billing & Usage: it stops renewing and you keep access until the end of the month you paid for\./],
    ['¿Puedo cancelar cuando quiera?', 'es', /Cancela cuando quieras en Facturación y Uso/],
    ['Where do I start?', 'en', /The Academy is a good first step\. Its lessons are on Skool/], ['asdf', 'es', /¿Cuál te interesa\?$|¿Cuál te interesa\?/],
  ]) {
    const reply = bubble.localReply(question, lang);
    assert.match(reply, about, question);
    assert.match(reply, lang === 'es' ? /Toca la onda/ : /Tap the waveform/);
  }
});

test('no prepaid credit or auto-reload claims in the bubble copy, answers or prompts', () => {
  const banned = /auto-?reload|prepaid|recarga autom|cr[ée]dito (de uso )?prepagado|usage credit|cr[ée]dito de uso|drops below \$5|baja de \$5|grace/i;
  const all = JSON.stringify(bubble.COPY.en.quickReplies) + JSON.stringify(bubble.COPY.es.quickReplies) + bubble.INSTRUCTIONS.en + bubble.INSTRUCTIONS.es;
  assert.doesNotMatch(all, banned);
  assert.deepEqual(bubble.COPY.en.quickReplies, ['Why do I save my card?', 'How is usage billed?', 'Can I cancel anytime?']);
  assert.deepEqual(bubble.COPY.es.quickReplies, ['¿Por qué guardo mi tarjeta?', '¿Cómo se cobra el uso?', '¿Puedo cancelar cuando quiera?']);
  for (const [q, lang] of [['How does auto-reload work?', 'en'], ['How is usage billed?', 'en'], ['Why do I save my card?', 'en'], ['How much does it cost?', 'en'], ['¿Cómo funciona la recarga?', 'es'], ['¿Cuánto cuesta?', 'es'], ['¿Por qué guardo mi tarjeta?', 'es']]) {
    const reply = bubble.localReply(q, lang);
    assert.doesNotMatch(reply, banned, q);
    assert.match(reply, lang === 'es' ? /mínimo de uso de \$30 al mes/ : /\$30 monthly usage minimum/, q);
  }
});

test('a typed message during a voice chat is sent as user text', () => {
  assert.deepEqual(bubble.textMessage('Hola'), { type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Hola' }] } });
});

test('samples are little-endian 16-bit PCM in base64', () => {
  assert.deepEqual([...Buffer.from(bubble.encodePcm16(new Float32Array([0, 1, -1, 2, -2])), 'base64')], [0, 0, 0xff, 0x7f, 0, 0x80, 0xff, 0x7f, 0, 0x80]);
  const wave = Float32Array.from({ length: 40000 }, (_, i) => Math.sin(i / 9) * 0.8);
  const back = bubble.decodePcm16(bubble.encodePcm16(wave));
  assert.equal(back.length, wave.length);
  assert.ok(wave.every((v, i) => Math.abs(v - back[i]) < 1e-4));
  assert.equal(bubble.decodePcm16('').length, 0);
  assert.equal(bubble.decodePcm16(Buffer.from([1, 2, 3]).toString('base64')).length, 1, 'a stray byte is ignored');
});

test('the microphone is resampled to 24 kHz from any device rate', () => {
  const tone = (rate) => Float32Array.from({ length: rate / 10 }, (_, i) => Math.sin(2 * Math.PI * 300 * i / rate));
  const same = tone(24000);
  assert.equal(bubble.resample(same, 24000), same);
  for (const rate of [16000, 44100, 48000]) {
    const out = bubble.resample(tone(rate), rate);
    assert.equal(out.length, 2400, String(rate));
    assert.ok(out.every((v, i) => Math.abs(v - same[i]) < 0.08), `${rate} keeps its shape`);
  }
  assert.equal(bubble.resample(new Float32Array(0), 48000).length, 0);
});

test('every page loads the bubble once, before the script that announces the language', () => {
  for (const name of PAGES) {
    const html = read(name);
    assert.equal(html.match(/<script src="\/assets\/revamp\/grok-voice-bubble\.js"><\/script>/g)?.length, 1, name);
    assert.equal(html.match(/<link rel="stylesheet" href="\/assets\/revamp\/grok-voice-bubble\.css">/g)?.length, 1, name);
    assert.ok(html.indexOf('grok-voice-bubble.js') < html.indexOf('/assets/revamp/site.js'), name);
  }
});

test('the old Genie panel is gone and its names still open the bubble', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /id="genieFab"|id="genieFabPanel"|class="genie-fab/);
  for (const name of ['toggleGenieFab', 'sendGenieFab', 'genieFabQuickAsk', 'genieFabMicToggle', 'mmAgentTextReply']) assert.match(html, new RegExp(`window\\.${name} = `), name);
  assert.doesNotMatch(read('assets/masters.js') + read('assets/masters.css') + read('assets/cinematic.css'), /genieFabPanel|#genieFab\b/);
});

test('the header switch is English and Spanish only', () => {
  for (const name of PAGES) {
    for (const group of read(name).match(/<div class="(?:rv|site)-lang"[\s\S]*?<\/div>/g)) {
      assert.deepEqual([...group.matchAll(/data-l="(\w+)"/g)].map((m) => m[1]), ['en', 'es'], name);
      assert.match(group, /role="group"/);
      assert.equal(group.match(/aria-pressed="(true|false)"/g).length, 2, name);
    }
  }
});

test('no browser file names the server key or the token address', () => {
  const files = [...PAGES, ...walk('assets').filter((name) => /\.(html|js|mjs|css|json|svg|txt)$/.test(name))];
  assert.ok(files.length > 40);
  for (const name of files) assert.doesNotMatch(read(name), /XAI_API_KEY|client_secrets/, name);
});

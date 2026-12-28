'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const grok = require('..');

const KEY = 'xai-test-key-do-not-leak';
const env = { XAI_API_KEY: KEY };
/* Stands in for xAI. Nothing here uses the network. */
function provider(reply = { value: 'ephemeral-1', expires_at: 1800000000 }, status = 200) {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, ...init, body: JSON.parse(init.body) }); return { ok: status < 400, status, json: async () => reply }; };
  return { calls, fetchImpl };
}
function response() {
  const res = { headers: {}, set(name, value) { res.headers[name] = value; return res; }, status(code) { res.code = code; return res; }, json(body) { res.body = body; return res; } };
  return res;
}

test('Female is eve, Male is rex, and anything else is Female', () => {
  const female = { gender: 'female', voice: 'eve' }, male = { gender: 'male', voice: 'rex' };
  for (const input of [{ gender: 'female' }, { voice: 'eve' }, { voice: 'FEMALE' }, {}, undefined, { gender: 'robot' }, { voice: '__proto__' }]) assert.deepEqual(grok.resolveVoice(input), female);
  for (const input of [{ gender: 'male' }, { voice: 'rex' }, { gender: ' Male ' }, { voice: 'rex', gender: 'female' }]) assert.deepEqual(grok.resolveVoice(input), male);
  assert.deepEqual(grok.VOICE_MAP, { female: 'eve', male: 'rex' });
  assert.equal(grok.DEFAULT_GENDER, 'female');
  assert.equal(grok.DEFAULT_VOICE, 'eve');
});

test('only Spanish codes are Spanish', () => {
  for (const code of ['es', 'es-MX', 'ES_us']) assert.equal(grok.normalizeLang(code), 'es');
  for (const code of ['en', 'en-US', 'pt', '', null, undefined]) assert.equal(grok.normalizeLang(code), 'en');
});

test('the instructions cover every area in both languages and promise nothing', () => {
  const topics = {
    en: [/^You are the Money Masteries Agent/, /Real Estate/, /Ecommerce/, /Trading Mastery/, /- Academy: the lessons are on Skool at www\.skool\.com\/moneymasteries/, /All-Access/, /not guaranteed/],
    es: [/^Eres el Agente de Money Masteries/, /Bienes Raíces/, /Ecommerce/, /Trading Mastery/, /- Academia: las lecciones están en Skool/, /All-Access/, /no están garantizados/],
  };
  for (const [lang, patterns] of Object.entries(topics)) for (const pattern of patterns) assert.match(grok.buildAgentInstructions(lang), pattern);
  assert.equal(grok.buildAgentInstructions('pt'), grok.buildAgentInstructions('en'));
  // The banned list lives in the site test, so the two cannot drift apart.
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../../test/site.test.js'), 'utf8');
  const banned = new Function(source.match(/const BANNED = \[[\s\S]*?\n\];/)[0] + 'return BANNED;')();
  assert.ok(banned.length > 20);
  for (const lang of ['en', 'es']) for (const phrase of banned) assert.ok(!grok.buildAgentInstructions(lang).toLowerCase().includes(phrase), phrase);
});

test('session.update has the exact shape xAI expects', () => {
  assert.deepEqual(grok.buildSessionUpdate({ gender: 'male', lang: 'es' }), {
    type: 'session.update',
    session: {
      voice: 'rex',
      instructions: grok.buildAgentInstructions('es'),
      turn_detection: { type: 'server_vad' },
      audio: {
        input: { format: { type: 'audio/pcm', rate: 24000 }, transcription: { model: 'grok-transcribe', language_hint: 'es-MX' } },
        output: { format: { type: 'audio/pcm', rate: 24000 } },
      },
    },
  });
  assert.equal(grok.buildSessionUpdate().session.voice, 'eve');
});

test('a session is a short-lived token and the key stays here', async () => {
  const { calls, fetchImpl } = provider();
  const session = await grok.createRealtimeSession({ env, fetchImpl, gender: 'male', lang: 'es-MX' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.x.ai/v1/realtime/client_secrets');
  assert.equal(calls[0].method, 'POST');
  assert.deepEqual(calls[0].headers, { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' });
  assert.deepEqual(calls[0].body, { expires_after: { seconds: 300 } });
  assert.deepEqual(session, {
    clientSecret: 'ephemeral-1', expiresAt: 1800000000, model: 'grok-voice-latest', wsUrl: 'wss://api.x.ai/v1/realtime?model=grok-voice-latest',
    voice: 'rex', gender: 'male', lang: 'es', sessionConfig: grok.buildSessionUpdate({ gender: 'male', lang: 'es' }).session,
  });
  assert.ok(!JSON.stringify(session).includes(KEY));
});

test('every token shape xAI has used is read', async () => {
  for (const [reply, expires] of [[{ client_secret: { value: 't', expires_at: 5 } }, 5], [{ value: 't', expires_at: 6 }, 6], [{ token: 't' }, null]]) {
    const session = await grok.createRealtimeSession({ env, fetchImpl: provider(reply).fetchImpl });
    assert.deepEqual([session.clientSecret, session.expiresAt], ['t', expires]);
  }
});

test('the token lifetime stays between one and ten minutes', async () => {
  for (const [asked, sent] of [[5, 60], [0, 60], [90, 90], [9999, 600], [undefined, 300], [null, 300], ['soon', 300]]) {
    const { calls, fetchImpl } = provider();
    await grok.createRealtimeSession({ env, fetchImpl, ttlSeconds: asked });
    assert.equal(calls[0].body.expires_after.seconds, sent, String(asked));
  }
});

test('a server without a key says so with 503, and never names the key', async () => {
  const { calls, fetchImpl } = provider();
  await assert.rejects(grok.createRealtimeSession({ env: {}, fetchImpl }), (error) => {
    assert.equal(error.status, 503);
    assert.equal(error.message, 'Voice agent is not configured on this server');
    return true;
  });
  assert.equal(calls.length, 0);
});

test('provider failures become a plain 502', async () => {
  const broken = [
    provider({ error: `bad key ${KEY}` }, 401).fetchImpl,
    provider({}).fetchImpl,
    provider(null).fetchImpl,
    async () => { throw new Error(`connect failed ${KEY}`); },
    async () => ({ ok: true, json: async () => { throw new SyntaxError('not json'); } }),
  ];
  for (const fetchImpl of broken) {
    await assert.rejects(grok.createRealtimeSession({ env, fetchImpl }), (error) => error.status === 502 && error.message === 'Voice agent is unavailable right now');
  }
});

test('the Express route', async () => {
  const { calls, fetchImpl } = provider();
  const handler = grok.createExpressHandler({ env, fetchImpl });
  for (const body of [{ gender: 'male', lang: 'es', ttlSeconds: 600 }, '{"voice":"rex","lang":"es"}']) {
    const res = response();
    await handler({ method: 'POST', body }, res);
    assert.equal(res.code, 200);
    assert.deepEqual([res.body.voice, res.body.lang, res.body.clientSecret], ['rex', 'es', 'ephemeral-1']);
    assert.equal(res.headers['Cache-Control'], 'no-store');
  }
  assert.equal(calls[0].body.expires_after.seconds, 300, 'a visitor cannot choose the token lifetime');

  const empty = response();
  await handler({ method: 'POST' }, empty);
  assert.equal(empty.body.voice, 'eve');

  const cases = [
    [handler, { method: 'GET' }, 405, 'Use POST'],
    [handler, { method: 'POST', body: '{oops' }, 400, 'Send a JSON body'],
    [grok.createExpressHandler({ env: {}, fetchImpl }), { method: 'POST', body: {} }, 503, 'Voice agent is not configured on this server'],
    [grok.createExpressHandler({ env, fetchImpl: provider({ error: KEY }, 500).fetchImpl }), { method: 'POST', body: {} }, 502, 'Voice agent is unavailable right now'],
  ];
  for (const [route, req, code, message] of cases) {
    const res = response();
    await route(req, res);
    assert.equal(res.code, code);
    assert.deepEqual(res.body, { error: message });
    assert.equal(res.headers['Cache-Control'], 'no-store');
  }
});

test('the Firebase callable', async () => {
  class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
  let options;
  const onCall = (opts, run) => { options = opts; return run; };
  const make = (over) => grok.createFirebaseCallable({ onCall, HttpsError, env, fetchImpl: provider().fetchImpl, ...over });
  const session = await make()({ data: { gender: 'male', lang: 'en' } });
  assert.deepEqual([session.voice, session.clientSecret], ['rex', 'ephemeral-1']);
  assert.ok(!JSON.stringify(session).includes(KEY));
  assert.deepEqual(options.secrets, ['XAI_API_KEY']);
  assert.equal((await make()({})).voice, 'eve');
  await assert.rejects(make({ env: {} })({ data: {} }), (e) => e instanceof HttpsError && e.code === 'failed-precondition' && !/XAI/.test(e.message));
  await assert.rejects(make({ fetchImpl: provider({ error: KEY }, 401).fetchImpl })({ data: {} }), (e) => e.code === 'unavailable' && !e.message.includes(KEY));
});

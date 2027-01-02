'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createVoiceServer, createRateLimiter, MAX_BODY } = require('../server');

const KEY = 'xai-test-key-do-not-leak';
/* Stands in for xAI. Nothing here uses the network beyond 127.0.0.1. */
function provider(reply = { value: 'ephemeral-1', expires_at: 1800000000 }, status = 200) {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, ...init, body: JSON.parse(init.body) }); return { ok: status < 400, status, json: async () => reply }; };
  return { calls, fetchImpl };
}

async function start(options) {
  const server = createVoiceServer(options);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, init = {}) => {
    const res = await fetch(base + path, init);
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* plain text */ }
    return { status: res.status, headers: res.headers, text, json };
  };
  return { call, close: () => new Promise((done) => server.close(done)) };
}
const post = (body, headers = {}) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('GET /healthz answers ok', async () => {
  const s = await start({ env: {} });
  try {
    const res = await s.call('/healthz');
    assert.equal(res.status, 200);
    assert.equal(res.text, 'ok\n');
  } finally { await s.close(); }
});

test('without XAI_API_KEY the session endpoint answers 503, not 405', async () => {
  const { calls, fetchImpl } = provider();
  const s = await start({ env: {}, fetchImpl });
  try {
    const res = await s.call('/api/grok-voice/session', post({ gender: 'female', lang: 'en' }));
    assert.equal(res.status, 503);
    assert.deepEqual(res.json, { error: 'Voice agent is not configured yet' });
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(calls.length, 0, 'xAI is never called without a key');
  } finally { await s.close(); }
});

test('with a key, POST returns a short-lived session and never the key', async () => {
  const { calls, fetchImpl } = provider();
  const s = await start({ env: { XAI_API_KEY: KEY }, fetchImpl });
  try {
    const res = await s.call('/api/grok-voice/session', post({ gender: 'male', lang: 'es', step: { stepNumber: 2, totalSteps: 5, stepTitle: 'Saca la lista del condado' } }));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.json.clientSecret, 'ephemeral-1');
    assert.equal(res.json.voice, 'rex');
    assert.equal(res.json.lang, 'es');
    assert.equal(res.json.step.stepNumber, 2);
    assert.ok(!res.text.includes(KEY), 'the key never leaves the server');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].headers.Authorization, `Bearer ${KEY}`);
  } finally { await s.close(); }
});

test('an upstream failure is a 502 without provider details', async () => {
  const { fetchImpl } = provider({ error: 'secret upstream detail' }, 500);
  const s = await start({ env: { XAI_API_KEY: KEY }, fetchImpl });
  try {
    const res = await s.call('/api/grok-voice/session', post({}));
    assert.equal(res.status, 502);
    assert.doesNotMatch(res.text, /secret upstream detail/);
  } finally { await s.close(); }
});

test('other methods get 405 Use POST', async () => {
  const s = await start({ env: {} });
  try {
    for (const method of ['GET', 'PUT', 'DELETE']) {
      const res = await s.call('/api/grok-voice/session', { method });
      assert.equal(res.status, 405, method);
      assert.deepEqual(res.json, { error: 'Use POST' });
    }
  } finally { await s.close(); }
});

test('invalid JSON is a 400 and a body over 2048 bytes is a 413', async () => {
  const s = await start({ env: { XAI_API_KEY: KEY }, fetchImpl: provider().fetchImpl });
  try {
    assert.equal((await s.call('/api/grok-voice/session', post('{not json'))).status, 400);
    assert.equal((await s.call('/api/grok-voice/session', post('[1,2]'))).status, 400);
    const big = JSON.stringify({ lang: 'en', pad: 'x'.repeat(MAX_BODY) });
    assert.equal((await s.call('/api/grok-voice/session', post(big))).status, 413);
    assert.equal(MAX_BODY, 2048);
  } finally { await s.close(); }
});

test('unknown paths are 404', async () => {
  const s = await start({ env: {} });
  try { assert.equal((await s.call('/api/other', post({}))).status, 404); } finally { await s.close(); }
});

test('each visitor gets a sliding window of requests, then 429', async () => {
  const s = await start({ env: {}, rateLimit: { limit: 3 } });
  try {
    const statuses = [];
    for (let i = 0; i < 5; i++) statuses.push((await s.call('/api/grok-voice/session', post({}, { 'X-Real-IP': '203.0.113.7' }))).status);
    assert.deepEqual(statuses, [503, 503, 503, 429, 429]);
    const blocked = await s.call('/api/grok-voice/session', post({}, { 'X-Real-IP': '203.0.113.7' }));
    assert.deepEqual(blocked.json, { error: 'Too many voice requests. Please wait a moment.' });
    assert.equal((await s.call('/api/grok-voice/session', post({}, { 'X-Real-IP': '198.51.100.2' }))).status, 503, 'another visitor is not blocked');
  } finally { await s.close(); }
});

test('GROK_VOICE_RATE_LIMIT sets the limit', async () => {
  const s = await start({ env: { GROK_VOICE_RATE_LIMIT: '1' } });
  try {
    assert.equal((await s.call('/api/grok-voice/session', post({}))).status, 503);
    assert.equal((await s.call('/api/grok-voice/session', post({}))).status, 429);
  } finally { await s.close(); }
});

test('the window slides: old requests stop counting', () => {
  let now = 0;
  const limiter = createRateLimiter({ limit: 2, windowMs: 1000, now: () => now });
  assert.equal(limiter.allow('a'), true);
  now = 500;
  assert.equal(limiter.allow('a'), true);
  assert.equal(limiter.allow('a'), false);
  now = 1001;
  assert.equal(limiter.allow('a'), true, 'the first request left the window');
  assert.equal(limiter.allow('a'), false);
  now = 1501;
  assert.equal(limiter.allow('a'), true);
});

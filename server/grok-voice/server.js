'use strict';
/*
 * Zero-dependency HTTP server for the live voice agent, run next to nginx in the Railway image.
 * nginx proxies POST /api/grok-voice/session here (127.0.0.1:8081). The xAI key stays in this process.
 */
const http = require('node:http');
const { createRealtimeSession } = require('./service');

const MAX_BODY = 2048;
const WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_LIMIT = 20;
const SESSION_PATH = '/api/grok-voice/session';

/* Same visitor choices as handlers.js: voice, gender, lang and optional step context. */
const STEP_KEYS = ['stepNumber', 'totalSteps', 'stepTitle', 'nextAction', 'language'];
const stepFrom = (body) => {
  if (body?.step && typeof body.step === 'object') return body.step;
  return STEP_KEYS.some((k) => body?.[k] != null) ? Object.fromEntries(STEP_KEYS.map((k) => [k, body[k]])) : undefined;
};
const choices = (body) => ({ voice: body?.voice, gender: body?.gender, lang: body?.lang, step: stepFrom(body) });

/* Per-IP sliding window: at most `limit` requests in any `windowMs`. */
function createRateLimiter({ limit = DEFAULT_LIMIT, windowMs = WINDOW_MS, now = Date.now } = {}) {
  const hits = new Map();
  return {
    allow(key) {
      const t = now();
      const recent = (hits.get(key) || []).filter((at) => t - at < windowMs);
      if (recent.length >= limit) { hits.set(key, recent); return false; }
      recent.push(t);
      hits.set(key, recent);
      if (hits.size > 10_000) for (const [k, list] of hits) if (!list.some((at) => t - at < windowMs)) hits.delete(k);
      return true;
    },
  };
}

function limitFrom(env) {
  const n = Number(env.GROK_VOICE_RATE_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_LIMIT;
}

/* nginx sets X-Real-IP / X-Forwarded-For; the socket address is the fallback. */
function clientIp(req) {
  const real = String(req.headers['x-real-ip'] || '').trim();
  if (real) return real;
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket?.remoteAddress || 'unknown';
}

function send(res, status, body, headers = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(text),
    ...headers,
  });
  res.end(text);
}

function readBody(req, max = MAX_BODY) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > max) { reject(Object.assign(new Error('too large'), { status: 413 })); return; }
    const chunks = [];
    let size = 0;
    let failed = false;
    req.on('data', (chunk) => {
      if (failed) return;
      size += chunk.length;
      if (size > max) { failed = true; reject(Object.assign(new Error('too large'), { status: 413 })); return; }
      chunks.push(chunk);
    });
    req.on('end', () => { if (!failed) resolve(Buffer.concat(chunks).toString('utf8')); });
    req.on('error', (error) => { if (!failed) { failed = true; reject(error); } });
  });
}

/* Returns a plain (req, res) handler. Also used by test/static.cjs for the local browser checks. */
function createVoiceHandler({ env = process.env, fetchImpl = globalThis.fetch, rateLimit } = {}) {
  const limiter = rateLimit && typeof rateLimit.allow === 'function'
    ? rateLimit
    : createRateLimiter({ limit: rateLimit?.limit ?? limitFrom(env), windowMs: rateLimit?.windowMs ?? WINDOW_MS, now: rateLimit?.now });

  return async function handle(req, res) {
    const { pathname } = new URL(req.url || '/', 'http://localhost');
    if (pathname === '/healthz') { send(res, 200, 'ok\n'); return; }
    if (pathname !== SESSION_PATH) { send(res, 404, { error: 'Not found' }); return; }
    if (req.method !== 'POST') { send(res, 405, { error: 'Use POST' }, { Allow: 'POST' }); return; }
    if (!limiter.allow(clientIp(req))) { send(res, 429, { error: 'Too many voice requests. Please wait a moment.' }, { 'Retry-After': '60' }); return; }

    let raw;
    try { raw = await readBody(req); } catch (error) {
      if (error.status === 413) { send(res, 413, { error: 'Request body is too large' }); req.resume(); return; }
      send(res, 400, { error: 'Send a JSON body' });
      return;
    }
    let body;
    try { body = raw.trim() ? JSON.parse(raw) : {}; } catch { send(res, 400, { error: 'Send a JSON body' }); return; }
    if (!body || typeof body !== 'object' || Array.isArray(body)) { send(res, 400, { error: 'Send a JSON body' }); return; }

    if (!env.XAI_API_KEY) { send(res, 503, { error: 'Voice agent is not configured yet' }); return; }
    try {
      send(res, 200, await createRealtimeSession({ env, fetchImpl, ...choices(body) }));
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 500;
      send(res, status, { error: status === 500 ? 'Voice agent is unavailable right now' : error.message });
    }
  };
}

function createVoiceServer(options = {}) {
  return http.createServer(createVoiceHandler(options));
}

module.exports = { createVoiceServer, createVoiceHandler, createRateLimiter, MAX_BODY, SESSION_PATH };

if (require.main === module) {
  const port = Number(process.env.GROK_VOICE_PORT) || 8081;
  createVoiceServer().listen(port, '127.0.0.1', () => {
    console.log(`grok-voice listening on 127.0.0.1:${port}`);
  });
}

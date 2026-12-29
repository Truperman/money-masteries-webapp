'use strict';
const { createRealtimeSession } = require('./service');

/* Only these choices come from the visitor. The token lifetime is set on the server.
 * Step context may come as `step: {...}` or as top-level stepNumber/totalSteps/stepTitle/nextAction/language. */
const STEP_KEYS = ['stepNumber', 'totalSteps', 'stepTitle', 'nextAction', 'language'];
const stepFrom = (body) => {
  if (body?.step && typeof body.step === 'object') return body.step;
  return STEP_KEYS.some((k) => body?.[k] != null) ? Object.fromEntries(STEP_KEYS.map((k) => [k, body[k]])) : undefined;
};
const choices = (body) => ({ voice: body?.voice, gender: body?.gender, lang: body?.lang, step: stepFrom(body) });
/* Errors made by the service carry a status and a safe message. Anything else is hidden. */
const describe = (error) => (Number.isInteger(error?.status)
  ? { status: error.status, message: error.message }
  : { status: 500, message: 'Voice agent is unavailable right now' });

function parseBody(body) {
  if (typeof body !== 'string' && !Buffer.isBuffer(body)) return body ?? {};
  try { return JSON.parse(String(body) || '{}'); } catch { throw Object.assign(new Error('Send a JSON body'), { status: 400 }); }
}

/* POST /api/grok-voice/session */
function createExpressHandler({ env = process.env, fetchImpl = fetch } = {}) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
    try {
      return res.status(200).json(await createRealtimeSession({ env, fetchImpl, ...choices(parseBody(req.body)) }));
    } catch (error) {
      const { status, message } = describe(error);
      return res.status(status).json({ error: message });
    }
  };
}

const CALLABLE_CODE = { 503: 'failed-precondition', 502: 'unavailable' };

/* Firebase callable `createGrokVoiceSession`. The secret is bound here so env.XAI_API_KEY is filled in at run time. */
function createFirebaseCallable({ onCall, HttpsError, env = process.env, fetchImpl = fetch }) {
  return onCall({ region: 'us-central1', secrets: ['XAI_API_KEY'], maxInstances: 5, timeoutSeconds: 30 }, async (request) => {
    try {
      return await createRealtimeSession({ env, fetchImpl, ...choices(request.data) });
    } catch (error) {
      const { status, message } = describe(error);
      throw new HttpsError(CALLABLE_CODE[status] || 'internal', message);
    }
  });
}

module.exports = { createExpressHandler, createFirebaseCallable };

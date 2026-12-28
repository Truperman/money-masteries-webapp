'use strict';

/**
 * Short-lived Grok Voice sessions for the Money Masteries Agent bubble.
 * The browser gets an ephemeral token that expires in minutes. The xAI key stays on this server.
 */
const VOICE_MAP = { female: 'eve', male: 'rex' };
const DEFAULT_GENDER = 'female';
const DEFAULT_VOICE = 'eve';
const REALTIME_MODEL = 'grok-voice-latest';
const REALTIME_WS_URL = 'wss://api.x.ai/v1/realtime?model=grok-voice-latest';
const CLIENT_SECRETS_URL = 'https://api.x.ai/v1/realtime/client_secrets';
const TTL = { min: 60, max: 600, default: 300 };
const UPSTREAM_TIMEOUT_MS = 10_000;

const clean = (value) => String(value ?? '').trim().toLowerCase();
const fail = (status, message) => Object.assign(new Error(message), { status });

/* `voice` wins over `gender` when both name something we offer. */
function resolveVoice({ voice, gender } = {}) {
  for (const value of [clean(voice), clean(gender)]) {
    for (const [name, id] of Object.entries(VOICE_MAP)) if (value === name || value === id) return { gender: name, voice: id };
  }
  return { gender: DEFAULT_GENDER, voice: DEFAULT_VOICE };
}

const normalizeLang = (lang) => (clean(lang).startsWith('es') ? 'es' : 'en');
/* Same as assets/revamp/grok-voice-bubble.js. */
const LANGUAGE_HINT = { en: 'en-US', es: 'es-MX' };

/* assets/revamp/grok-voice-bubble.js sends the same text. test/grok-voice-bubble.test.js fails if they differ. */
const INSTRUCTIONS = {
  en: `You are the Money Masteries Agent, the voice and text guide on moneymasteries.com.
Speak clear, friendly English, even if the person writes or speaks another language, unless they explicitly ask you to switch languages. Answer in one to three short sentences, then ask one useful question.

What you can explain:
- Real Estate: REAL ESTATE MASTERY helps people research land, study deals and prepare investor packages.
- Ecommerce: Ecommerce Mastery helps with products, margins and content.
- Trading: Trading Mastery covers setup, the trading bot and the trading desk.
- Academy: the lessons are on Skool at www.skool.com/moneymasteries. The community and the Dr. Gainz AI Coach are free with an account.
- All-Access: the monthly membership that opens the tools in all three niches. Tool and AI usage is billed separately.

Rules you follow:
- You never promise income or results. Results are not guaranteed, and trading can lose money.
- You do not give financial, legal or tax advice.
- You send people to the Pricing page for current prices.
- You never ask for passwords, card numbers or API keys.
- You cannot see accounts or change anything on the site from this chat.
- When you do not know something, you say so and share drgainz@moneymasteries.com.`,
  es: `Eres el Agente de Money Masteries, la guía por voz y texto de moneymasteries.com.
Habla y responde SOLO en español latinoamericano natural, con un tono claro y amable, aunque la persona escriba o hable en otro idioma, a menos que te pida expresamente cambiar de idioma. Si la conversación venía en otro idioma, sigue en español desde ahora. Responde en una a tres frases cortas y luego haz una pregunta útil.

Lo que puedes explicar:
- Bienes Raíces: REAL ESTATE MASTERY ayuda a investigar terrenos, estudiar negocios y preparar paquetes para inversionistas.
- Ecommerce: Ecommerce Mastery ayuda con productos, márgenes y contenido.
- Trading: Trading Mastery cubre la configuración, el bot de trading y la mesa de trading.
- Academia: las lecciones están en Skool, en www.skool.com/moneymasteries. La comunidad y el Coach de IA Dr. Gainz son gratis con una cuenta.
- All-Access: la membresía mensual que abre las herramientas de los tres nichos. El uso de herramientas y de IA se cobra aparte.

Reglas que sigues:
- Nunca prometes ingresos ni resultados. Los resultados no están garantizados y el trading puede perder dinero.
- No das asesoría financiera, legal ni fiscal.
- Envías a las personas a la página de Precios para ver los precios actuales.
- Nunca pides contraseñas, números de tarjeta ni claves de API.
- No puedes ver cuentas ni cambiar nada en el sitio desde este chat.
- Cuando no sabes algo, lo dices y compartes drgainz@moneymasteries.com.`,
};
const buildAgentInstructions = (lang) => INSTRUCTIONS[normalizeLang(lang)];

function buildSessionUpdate({ voice, gender, lang } = {}) {
  const format = () => ({ type: 'audio/pcm', rate: 24000 });
  return {
    type: 'session.update',
    session: {
      voice: resolveVoice({ voice, gender }).voice,
      instructions: buildAgentInstructions(lang),
      turn_detection: { type: 'server_vad' },
      audio: {
        input: { format: format(), transcription: { model: 'grok-transcribe', language_hint: LANGUAGE_HINT[normalizeLang(lang)] } },
        output: { format: format() },
      },
    },
  };
}

function clampTtl(value) {
  const seconds = Math.round(Number(value));
  return Number.isFinite(seconds) && value != null ? Math.min(TTL.max, Math.max(TTL.min, seconds)) : TTL.default;
}

/* Errors carry an HTTP `status` and a message that is safe to show. Provider details are never passed on. */
async function createRealtimeSession({ env = process.env, fetchImpl = fetch, voice, gender, lang, ttlSeconds } = {}) {
  if (!env.XAI_API_KEY) throw fail(503, 'Voice agent is not configured on this server');
  const unavailable = () => fail(502, 'Voice agent is unavailable right now');
  let data;
  try {
    const response = await fetchImpl(CLIENT_SECRETS_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.XAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expires_after: { seconds: clampTtl(ttlSeconds) } }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (!response.ok) throw unavailable();
    data = await response.json();
  } catch {
    throw unavailable();
  }
  const clientSecret = data?.client_secret?.value || data?.value || data?.token;
  if (!clientSecret) throw unavailable();
  const chosen = resolveVoice({ voice, gender });
  const language = normalizeLang(lang);
  return {
    clientSecret,
    expiresAt: data.client_secret?.expires_at ?? data.expires_at ?? null,
    model: REALTIME_MODEL,
    wsUrl: REALTIME_WS_URL,
    voice: chosen.voice,
    gender: chosen.gender,
    lang: language,
    sessionConfig: buildSessionUpdate({ ...chosen, lang: language }).session,
  };
}

module.exports = {
  VOICE_MAP, DEFAULT_GENDER, DEFAULT_VOICE, REALTIME_MODEL, REALTIME_WS_URL, CLIENT_SECRETS_URL,
  resolveVoice, normalizeLang, buildAgentInstructions, buildSessionUpdate, createRealtimeSession,
};

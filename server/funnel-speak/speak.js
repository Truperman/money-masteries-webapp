"use strict";

/**
 * Funnel speech for POST /funnel-speak on the Railway service
 * MONEY MASTERIES WEBAPP-GENIE (host money-masteries-webapp-genie-production.up.railway.app).
 * The live process is genie_voice.py, which is not in this repository.
 * Call synthesize() from that handler. Set XAI_API_KEY on that service.
 * The key must never be sent to the browser.
 */

const crypto = require("node:crypto");

/** Eve is the energetic, upbeat built-in voice. Ara is warmer, Rex is clearer. */
const GROK_VOICE = "eve";
const GROK_VOICES = new Set(["eve", "ara", "rex"]);

function speechText(input) {
  return String(input || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cacheKey(text, voice) {
  return crypto.createHash("sha256").update(`${voice}\n${text}`).digest("hex");
}

function grokVoice(requested) {
  const name = String(requested || "").trim().toLowerCase();
  return GROK_VOICES.has(name) ? name : GROK_VOICE;
}

function languageOf(lang) {
  const code = String(lang || "en").trim().toLowerCase();
  if (code === "es" || code.startsWith("es-")) return "es";
  return "en";
}

/**
 * Public funnel speech. Grok when XAI_API_KEY is set. ElevenLabs only when it is not.
 * `elevenLabs` is the existing provider call so the current voice map stays intact.
 */
async function synthesize({ text, lang, voice, env, fetchImpl, cache, elevenLabs }) {
  const spoken = speechText(text).slice(0, 1500);
  if (!spoken) {
    const error = new Error("empty");
    error.status = 400;
    throw error;
  }
  const useGrok = Boolean(env.XAI_API_KEY);
  const voiceId = useGrok ? grokVoice(voice) : String(voice || "default");
  const key = cacheKey(spoken, `${useGrok ? "grok" : "eleven"}:${voiceId}:${languageOf(lang)}`);
  const hit = cache.get(key);
  if (hit) return { audio: hit, cached: true, provider: useGrok ? "grok" : "elevenlabs" };

  let audio;
  let provider;
  if (useGrok) {
    provider = "grok";
    const response = await fetchImpl("https://api.x.ai/v1/tts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.XAI_API_KEY}`,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: spoken,
        voice_id: voiceId,
        language: languageOf(lang),
        text_normalization: true,
      }),
    });
    if (!response.ok) {
      const error = new Error("grok");
      error.status = 502;
      throw error;
    }
    audio = Buffer.from(await response.arrayBuffer());
  } else if (env.ELEVENLABS_API_KEY && elevenLabs) {
    provider = "elevenlabs";
    audio = await elevenLabs({ text: spoken, lang: languageOf(lang), voice });
  } else {
    const error = new Error("no-speech-key");
    error.status = 503;
    throw error;
  }
  if (!audio || audio.length < 200) {
    const error = new Error("empty-audio");
    error.status = 502;
    throw error;
  }
  cache.set(key, audio);
  return { audio, cached: false, provider };
}

module.exports = { GROK_VOICE, cacheKey, grokVoice, languageOf, speechText, synthesize };

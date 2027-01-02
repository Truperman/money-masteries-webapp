/**
 * Genio's voice, matching trading-master and Money Masteries Genie:
 * - First choice: the lifelike Money Masteries voice. VITE_MM_SPEAK_URL points at funnel-speak
 *   (POST { text, lang, voice? }, audio/mpeg back). vite.config.ts defaults it to
 *   https://money-masteries-webapp-genie-production.up.railway.app/funnel-speak for every mode,
 *   and the Dockerfile sets the same value. Optional VITE_MM_VOICE_ID is forwarded as `voice`.
 * - Fallback only when funnel-speak fails: the browser's speechSynthesis with the most natural
 *   installed voice for the language.
 * No API key belongs in this file.
 */

import { localeFor, type Lang } from "./lang";
import { speechText } from "./speechText";

export const MUTE_KEY = "mm-niche-voice-muted";

export type SpeakVia = "browser" | "money-masteries";
export type SpeakResult = { seconds: number; via: SpeakVia; cancelled: boolean };
export type LevelFn = (level: number) => void;

/** How long funnel-speak gets before Genio falls back to the browser voice. */
export const REMOTE_TIMEOUT_MS = 9000;

let stopCurrent: (() => void) | null = null;
/** Bumped by every speak/stop so a slow funnel-speak reply for an old line never plays. */
let generation = 0;

/* Static access so Vite can inline the values at build time. */
export function speakUrl(): string {
  const value: unknown = import.meta.env.VITE_MM_SPEAK_URL;
  return typeof value === "string" ? value.trim() : "";
}

function voiceId(): string {
  const value: unknown = import.meta.env.VITE_MM_VOICE_ID;
  return typeof value === "string" ? value.trim() : "";
}

function browserVoiceAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
}

function remoteVoiceAvailable(): boolean {
  return Boolean(speakUrl()) && typeof fetch === "function" && typeof Audio === "function";
}

/** True when Genio can talk at all: the lifelike voice, or at least the browser's. */
export function voiceSupported(): boolean {
  return remoteVoiceAvailable() || browserVoiceAvailable();
}

/** Speech settings for a language: the utterance locale and the funnel-speak `lang`. */
export function speechLangFor(lang: Lang): { locale: string; remote: Lang } {
  return { locale: localeFor(lang), remote: lang };
}

type VoiceLike = { lang: string; name: string; localService?: boolean; default?: boolean };

/* Voices that sound human (Edge "Natural"/neural, Chrome "Google", Apple "Premium"/"Enhanced"). */
const NATURAL = /natural|neural|online|premium|enhanced|google/i;
const ROBOTIC = /compact|espeak|eloquence|novelty/i;

function naturalness(voice: VoiceLike): number {
  if (ROBOTIC.test(voice.name)) return -1;
  return NATURAL.test(voice.name) ? 2 : voice.localService === false ? 1 : 0;
}

/**
 * Best installed voice for a locale, in trading-master's order — exact match (es-MX), then for
 * Spanish es-US/es-419, then the language (any es-*) — and inside each tier the most natural voice.
 */
export function pickVoice<V extends VoiceLike>(voices: readonly V[], locale: string): V | null {
  const want = locale.toLowerCase();
  const base = want.split("-")[0];
  const norm = (voice: V) => voice.lang.toLowerCase().replace("_", "-");
  const best = (match: (voice: V) => boolean) =>
    voices.filter(match).reduce<V | undefined>((top, voice) => (top && naturalness(top) >= naturalness(voice) ? top : voice), undefined);
  return (
    best((voice) => norm(voice) === want) ??
    (base === "es" ? best((voice) => /^es-(us|419|la)/.test(norm(voice))) : undefined) ??
    best((voice) => norm(voice).split("-")[0] === base) ??
    null
  );
}

export function estimateSpeechSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(30, Math.max(1.4, words / 2.5));
}

export function stopSpeaking(): void {
  generation += 1;
  stopCurrent?.();
  stopCurrent = null;
  if (browserVoiceAvailable()) window.speechSynthesis.cancel();
}

/**
 * Speaks `text` in `lang`: funnel-speak first, the browser voice only if that fails.
 * `onLevel` gets 0..1 while speaking (for the orb) and 0 at the end.
 */
export async function speak(text: string, lang: Lang, onLevel?: LevelFn): Promise<SpeakResult> {
  stopSpeaking();
  const mine = generation;
  const { locale, remote: remoteLang } = speechLangFor(lang);
  const spoken = speechText(text, lang);
  const seconds = estimateSpeechSeconds(spoken);
  if (!spoken) return { seconds: 0, via: "browser", cancelled: true };
  const url = speakUrl();
  if (url && remoteVoiceAvailable()) {
    try {
      return await speakRemote(spoken, url, seconds, remoteLang, mine, onLevel);
    } catch {
      /* funnel-speak is down or the audio would not play: fall through to the browser voice, like Genie. */
    }
    if (mine !== generation) return { seconds, via: "money-masteries", cancelled: true };
  }
  return speakBrowser(spoken, seconds, locale, onLevel);
}

function speakBrowser(text: string, seconds: number, locale: string, onLevel?: LevelFn): Promise<SpeakResult> {
  return new Promise((resolve) => {
    if (!browserVoiceAvailable()) {
      resolve({ seconds, via: "browser", cancelled: true });
      return;
    }
    const synth = window.speechSynthesis;
    let settled = false;
    let spike = 0;
    let raf = 0;
    const finish = (cancelled: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      onLevel?.(0);
      if (stopCurrent === finishStop) stopCurrent = null;
      resolve({ seconds, via: "browser", cancelled });
    };
    const finishStop = () => finish(true);
    stopCurrent = finishStop;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.98;
    utterance.pitch = 0.94;
    utterance.lang = locale;
    const voice = pickVoice(synth.getVoices?.() ?? [], locale);
    if (voice) utterance.voice = voice;
    utterance.onboundary = () => {
      spike = 1;
    };
    utterance.onend = () => finish(false);
    utterance.onerror = () => finish(false);
    const pump = () => {
      spike *= 0.84;
      const breath = 0.2 + Math.abs(Math.sin(performance.now() / 95)) * 0.35;
      onLevel?.(Math.min(1, breath * 0.45 + spike * 0.7));
      raf = requestAnimationFrame(pump);
    };
    const timer = window.setTimeout(() => finish(false), seconds * 1000 + 1500);
    pump();
    synth.cancel();
    synth.speak(utterance);
  });
}

async function speakRemote(text: string, url: string, seconds: number, lang: Lang, mine: number, onLevel?: LevelFn): Promise<SpeakResult> {
  const cancelled: SpeakResult = { seconds, via: "money-masteries", cancelled: true };
  const body: { text: string; lang: string; voice?: string } = { text: text.slice(0, 700), lang };
  const voice = voiceId();
  if (voice) body.voice = voice;
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const abortTimer = setTimeout(() => controller?.abort(), REMOTE_TIMEOUT_MS);
  /* A stop while the request is in flight cancels it instead of letting the old line play later. */
  const abortStop = () => controller?.abort();
  stopCurrent = abortStop;
  let blob: Blob;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller?.signal,
    });
    if (!response.ok) throw new Error(String(response.status));
    blob = await response.blob();
  } catch (error) {
    if (mine !== generation) return cancelled;
    throw error;
  } finally {
    clearTimeout(abortTimer);
    if (stopCurrent === abortStop) stopCurrent = null;
  }
  if (mine !== generation) return cancelled;
  if (blob.size < 200) throw new Error("empty audio");

  const objectUrl = URL.createObjectURL(blob);
  const audio = new Audio(objectUrl);
  return new Promise((resolve, reject) => {
    let settled = false;
    let raf = 0;
    let analyserStop = () => {};
    const done = () => {
      settled = true;
      analyserStop();
      cancelAnimationFrame(raf);
      audio.pause();
      URL.revokeObjectURL(objectUrl);
      onLevel?.(0);
      if (stopCurrent === finishStop) stopCurrent = null;
    };
    const finish = (wasCancelled: boolean) => {
      if (settled) return;
      done();
      resolve({ seconds: Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : seconds, via: "money-masteries", cancelled: wasCancelled });
    };
    const fail = (reason: string) => {
      if (settled) return;
      done();
      reject(new Error(reason));
    };
    const finishStop = () => finish(true);
    stopCurrent = finishStop;
    audio.onended = () => finish(false);
    audio.onerror = () => fail("audio");

    /* Real loudness for the orb when Web Audio is there; a gentle pulse otherwise. */
    const Ctx = typeof AudioContext === "function" ? AudioContext : null;
    let levelFromAudio: (() => number) | null = null;
    if (Ctx) {
      try {
        const context = new Ctx();
        const source = context.createMediaElementSource(audio);
        const analyser = context.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyser.connect(context.destination);
        const bins = new Uint8Array(analyser.frequencyBinCount);
        levelFromAudio = () => {
          analyser.getByteTimeDomainData(bins);
          let sum = 0;
          for (const value of bins) {
            const sample = (value - 128) / 128;
            sum += sample * sample;
          }
          return Math.min(1, Math.sqrt(sum / bins.length) * 4);
        };
        analyserStop = () => void context.close().catch(() => {});
      } catch {
        levelFromAudio = null;
      }
    }
    const pump = () => {
      onLevel?.(levelFromAudio ? levelFromAudio() : 0.3 + Math.abs(Math.sin(performance.now() / 110)) * 0.35);
      raf = requestAnimationFrame(pump);
    };
    if (onLevel) pump();
    void Promise.resolve(audio.play()).catch(() => fail("play"));
  });
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* storage is off */
  }
}

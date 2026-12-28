/**
 * Voice seam, matching Money Masteries Genie:
 * - Demo speaks with speechSynthesis and listens with SpeechRecognition.
 * - Set VITE_MM_SPEAK_URL to the funnel-speak endpoint (POST { text, lang, voice? }, audio back).
 *   Genie uses https://money-masteries-webapp-genie-production.up.railway.app/funnel-speak
 *   Optional VITE_MM_VOICE_ID is forwarded as `voice` when that service accepts it.
 *   No speech API key belongs in this file.
 * - Set VITE_MM_ASK_AI_URL and VITE_MM_ID_TOKEN to call the askAI Cloud Function
 *   (Authorization: Bearer, body { prompt, masterId }). It returns
 *   { reply, inputTokens, outputTokens, billedCost }. The guide does not use it to pick venues.
 * No API key is stored in this file. A missing endpoint falls back to the browser, the way Genie does.
 */

import { currentLang, localeFor, translator, type Lang } from "./lang";
import { speechText } from "./speechText";

export type SpeakVia = "browser" | "money-masteries";

export type SpeakResult = {
  seconds: number;
  via: SpeakVia;
  cancelled: boolean;
};

type LevelFn = (level: number) => void;

let stopCurrent: (() => void) | null = null;

function readEnv(key: "VITE_MM_SPEAK_URL" | "VITE_MM_VOICE_ID" | "VITE_MM_ASK_AI_URL" | "VITE_MM_ID_TOKEN"): string {
  const value = import.meta.env[key];
  return typeof value === "string" ? value.trim() : "";
}

export function voiceBackendLabel(lang: Lang = currentLang()): string {
  const t = translator(lang);
  return readEnv("VITE_MM_SPEAK_URL")
    ? t("Money Masteries voice", "Voz de Money Masteries", "Voz da Money Masteries")
    : t("Browser voice · demo", "Voz del navegador · demo", "Voz do navegador · demo");
}

/** Speech settings for a language: the recognizer/utterance locale and the funnel-speak `lang`. */
export function speechLangFor(lang: Lang): { locale: string; remote: Lang } {
  return { locale: localeFor(lang), remote: lang };
}

type VoiceLike = { lang: string; name: string; localService?: boolean; default?: boolean };

/** Best installed voice for a locale: exact match first (es-MX), then the language (any es-*). */
export function pickVoice<V extends VoiceLike>(voices: readonly V[], locale: string): V | null {
  const want = locale.toLowerCase();
  const base = want.split("-")[0];
  const norm = (voice: V) => voice.lang.toLowerCase().replace("_", "-");
  return (
    voices.find((voice) => norm(voice) === want) ??
    (base === "es" ? voices.find((voice) => /^es-(us|419|la)/.test(norm(voice))) : undefined) ??
    voices.find((voice) => norm(voice).split("-")[0] === base) ??
    null
  );
}

export function askAiConfigured(): boolean {
  return Boolean(readEnv("VITE_MM_ASK_AI_URL") && readEnv("VITE_MM_ID_TOKEN"));
}

export function stopSpeaking(): void {
  stopCurrent?.();
  stopCurrent = null;
  if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
}

export function estimateSpeechSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(12, Math.max(1.4, words / 2.5));
}

export async function speak(text: string, onLevel?: LevelFn, lang: Lang = currentLang()): Promise<SpeakResult> {
  stopSpeaking();
  const { locale, remote: remoteLang } = speechLangFor(lang);
  const spoken = speechText(text, lang);
  const seconds = estimateSpeechSeconds(spoken);
  const remote = readEnv("VITE_MM_SPEAK_URL");
  if (remote) {
    try {
      return await speakRemote(spoken, remote, seconds, remoteLang, onLevel);
    } catch {
      /* Genie falls through to the browser voice when funnel-speak is down. */
    }
  }
  return speakBrowser(spoken, seconds, locale, onLevel);
}

export type ListenSession = {
  done: Promise<string>;
  cancel: () => void;
};

export function speechRecognitionAvailable(): boolean {
  return Boolean(recognitionCtor());
}

export function listenOnce(onLevel?: LevelFn, lang: Lang = currentLang()): ListenSession {
  const Ctor = recognitionCtor();
  let cancel = () => {};
  const done = new Promise<string>((resolve, reject) => {
    if (!Ctor) {
      reject(new Error("unsupported"));
      return;
    }
    const rec = new Ctor();
    let stopped = false;
    let meterStop = () => {};
    const finish = (error?: Error, transcript?: string) => {
      if (stopped) return;
      stopped = true;
      meterStop();
      onLevel?.(0);
      window.clearTimeout(timer);
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
      if (error) reject(error);
      else resolve(transcript ?? "");
    };
    cancel = () => finish(new Error("aborted"));
    rec.lang = speechLangFor(lang).locale;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    const timer = window.setTimeout(() => finish(new Error("timeout")), 8000);
    rec.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      const transcript = last?.[0]?.transcript ?? "";
      if (last?.isFinal) finish(undefined, transcript.trim());
    };
    rec.onerror = (event) => {
      if (event.error === "aborted" || event.error === "no-speech") finish(new Error(event.error));
      else finish(new Error(event.error || "mic"));
    };
    rec.onend = () => {
      if (!stopped) finish(new Error("no-speech"));
    };
    meterStop = startMeter(onLevel);
    try {
      rec.start();
    } catch {
      finish(new Error("mic"));
    }
  });
  return { done, cancel };
}

export type AskAiResult = {
  reply: string;
  inputTokens?: number;
  outputTokens?: number;
  billedCost?: number;
};

/** Optional pass-through to Money Masteries askAI. Returns null when no token is configured. */
export async function askMoneyMasteries(prompt: string, masterId = "trading-master"): Promise<AskAiResult | null> {
  const url = readEnv("VITE_MM_ASK_AI_URL");
  const token = readEnv("VITE_MM_ID_TOKEN");
  if (!url || !token) return null;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ prompt, masterId }),
  });
  const data = (await response.json()) as AskAiResult & { error?: string };
  if (!response.ok) throw new Error(data.error || "AI request failed");
  return data;
}

function speakBrowser(text: string, seconds: number, locale: string, onLevel?: LevelFn): Promise<SpeakResult> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      resolve({ seconds, via: "browser", cancelled: true });
      return;
    }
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
    const voice = pickVoice(window.speechSynthesis.getVoices?.() ?? [], locale);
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
    const timer = window.setTimeout(() => finish(false), seconds * 1000 + 400);
    pump();
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  });
}

async function speakRemote(text: string, url: string, seconds: number, lang: Lang, onLevel?: LevelFn): Promise<SpeakResult> {
  const voice = readEnv("VITE_MM_VOICE_ID");
  const body: { text: string; lang: string; voice?: string } = { text: text.slice(0, 700), lang };
  if (voice) body.voice = voice;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(String(response.status));
  const blob = await response.blob();
  if (blob.size < 200) throw new Error("empty audio");
  const objectUrl = URL.createObjectURL(blob);
  const audio = new Audio(objectUrl);
  return new Promise((resolve, reject) => {
    let settled = false;
    let raf = 0;
    let analyserStop = () => {};
    const finish = (cancelled: boolean) => {
      if (settled) return;
      settled = true;
      analyserStop();
      cancelAnimationFrame(raf);
      audio.pause();
      URL.revokeObjectURL(objectUrl);
      onLevel?.(0);
      if (stopCurrent === finishStop) stopCurrent = null;
      resolve({ seconds: Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : seconds, via: "money-masteries", cancelled });
    };
    const finishStop = () => finish(true);
    stopCurrent = finishStop;
    audio.onended = () => finish(false);
    audio.onerror = () => {
      finish(true);
      reject(new Error("audio"));
    };
    const context = new AudioContext();
    const source = context.createMediaElementSource(audio);
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    analyser.connect(context.destination);
    const bins = new Uint8Array(analyser.frequencyBinCount);
    const pump = () => {
      analyser.getByteTimeDomainData(bins);
      let sum = 0;
      for (const value of bins) {
        const sample = (value - 128) / 128;
        sum += sample * sample;
      }
      onLevel?.(Math.min(1, Math.sqrt(sum / bins.length) * 4));
      raf = requestAnimationFrame(pump);
    };
    analyserStop = () => {
      cancelAnimationFrame(raf);
      void context.close();
    };
    pump();
    void audio.play().catch(() => {
      finish(true);
      reject(new Error("play"));
    });
  });
}

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const host = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

function startMeter(onLevel?: LevelFn): () => void {
  let raf = 0;
  let closed = false;
  let stream: MediaStream | null = null;
  const pumpSynth = () => {
    if (closed) return;
    onLevel?.(0.22 + Math.abs(Math.sin(performance.now() / 120)) * 0.4);
    raf = requestAnimationFrame(pumpSynth);
  };
  if (!navigator.mediaDevices?.getUserMedia) {
    pumpSynth();
    return () => {
      closed = true;
      cancelAnimationFrame(raf);
    };
  }
  void navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((live) => {
      if (closed) {
        live.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = live;
      const context = new AudioContext();
      const source = context.createMediaStreamSource(live);
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);
      const pump = () => {
        if (closed) return;
        analyser.getByteTimeDomainData(bins);
        let sum = 0;
        for (const value of bins) {
          const sample = (value - 128) / 128;
          sum += sample * sample;
        }
        onLevel?.(Math.min(1, Math.sqrt(sum / bins.length) * 5));
        raf = requestAnimationFrame(pump);
      };
      pump();
    })
    .catch(() => {
      if (!closed) pumpSynth();
    });
  return () => {
    closed = true;
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((track) => track.stop());
  };
}

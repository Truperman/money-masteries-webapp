import { localeFor, type Lang } from "./lang";

/** Genio's narration in the guide: the browser's own speech (Web Speech API). Nothing leaves the device. */
export const MUTE_KEY = "mm-niche-voice-muted";

export function voiceSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
}

export function stopSpeaking(): void {
  if (voiceSupported()) window.speechSynthesis.cancel();
}

/** Speaks `text` in the page language. Returns false when speech is not available. */
export function speak(text: string, lang: Lang, onEnd?: () => void): boolean {
  if (!voiceSupported() || !text.trim()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const locale = localeFor(lang);
  utterance.lang = locale;
  const voice = synth.getVoices().find((item) => item.lang === locale) ?? synth.getVoices().find((item) => item.lang.startsWith(lang));
  if (voice) utterance.voice = voice;
  utterance.rate = 1;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  synth.speak(utterance);
  return true;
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

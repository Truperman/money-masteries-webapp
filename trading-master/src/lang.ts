import { useSyncExternalStore } from "react";

/** Same `mmlang` cookie as the rest of moneymasteries.com. */
export type Lang = "en" | "es" | "pt";
export const LANGS: Lang[] = ["en", "es", "pt"];

const listeners = new Set<() => void>();

export function langFrom(cookie: string): Lang {
  const found = cookie.match(/(?:^|;\s*)mmlang=([a-z]{2})/)?.[1];
  return found === "es" || found === "pt" ? found : "en";
}

function read(): Lang {
  return langFrom(document.cookie);
}

export function setLang(lang: Lang): void {
  document.cookie = `mmlang=${lang};path=/;max-age=31536000`;
  listeners.forEach((listener) => listener());
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => "en",
  );
}

export type Translate = (en: string, es: string, pt: string) => string;

/** Every call carries all three languages, so a string cannot ship without its translations. */
export function useT(): Translate {
  const lang = useLang();
  return (en, es, pt) => (lang === "es" ? es : lang === "pt" ? pt : en);
}

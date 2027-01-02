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
  return typeof document === "undefined" ? "en" : langFrom(document.cookie);
}

/** The language right now, for code outside React (voice, store messages). */
export function currentLang(): Lang {
  return read();
}

export function setLang(lang: Lang): void {
  document.cookie = `mmlang=${lang};path=/;max-age=31536000`;
  listeners.forEach((listener) => listener());
  /* The shared voice/chat Agent bubble follows the same language event as the rest of the site. */
  document.dispatchEvent(new CustomEvent("mm:langchange", { detail: { lang } }));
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

/** Pure version of useT, for modules outside React. */
export function translator(lang: Lang): Translate {
  return (en, es, pt) => (lang === "es" ? es : lang === "pt" ? pt : en);
}

/** Canonical All-Access offer: $17/month subscription plus usage, full access to all three masteries and every AI tool. */
export const ALL_ACCESS_OFFER = {
  en: "$17/month + usage — full access to everything. Cancel anytime.",
  es: "$17 al mes + uso — acceso completo a todo. Cancela cuando quieras.",
  pt: "$17/mês + uso — acesso completo a tudo. Cancele quando quiser.",
} as const;

/** How usage is paid (fine print on pricing and checkout): billed monthly at actual use, with a $30 monthly usage minimum. */
export const USAGE_BILLING = {
  en: "Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime.",
  es: "El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes. Cancela cuando quieras.",
  pt: "O uso é cobrado mensalmente pelo uso real, com um mínimo de uso de $30 por mês. Cancele quando quiser.",
} as const;

/** The line a month's bill shows when actual usage is below the $30 minimum. */
export const USAGE_MINIMUM_ADJUSTMENT = {
  en: "Usage minimum adjustment",
  es: "Ajuste por mínimo de uso",
  pt: "Ajuste pelo mínimo de uso",
} as const;

/** Every call carries all three languages, so a string cannot ship without its translations. */
export function useT(): Translate {
  return translator(useLang());
}

/** BCP 47 locale for speech and display formatting. */
export function localeFor(lang: Lang): "en-US" | "es-MX" | "pt-BR" {
  return lang === "es" ? "es-MX" : lang === "pt" ? "pt-BR" : "en-US";
}

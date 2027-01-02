import { useSyncExternalStore } from "react";

/**
 * Same `mmlang` cookie as the rest of moneymasteries.com and trading-master, mirrored to
 * localStorage `mm_lang` and <html lang>. EN / ES / PT.
 */
export type Lang = "en" | "es" | "pt";
export const LANGS: Lang[] = ["en", "es", "pt"];
export const STORAGE_KEY = "mm_lang";

/** Every visible string carries [English, Spanish, Portuguese]. */
export type Tri = readonly [en: string, es: string, pt: string];

const listeners = new Set<() => void>();

export function normalizeLang(value: unknown): Lang | null {
  const code = String(value ?? "").trim().toLowerCase().slice(0, 2);
  return code === "en" || code === "es" || code === "pt" ? code : null;
}

export function langFrom(cookie: string, stored?: string | null): Lang {
  const found = normalizeLang(cookie.match(/(?:^|;\s*)mmlang=([a-z]{2})/)?.[1]);
  return found ?? normalizeLang(stored) ?? "en";
}

function stored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function read(): Lang {
  return typeof document === "undefined" ? "en" : langFrom(document.cookie, stored());
}

/** The language right now, for code outside React. */
export function currentLang(): Lang {
  return read();
}

/** Writes the cookie, localStorage and <html lang>, then tells the page (and the Agent bubble). */
export function setLang(lang: Lang): void {
  document.cookie = `mmlang=${lang};path=/;max-age=31536000;samesite=lax`;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* storage is off */
  }
  document.documentElement.lang = lang;
  listeners.forEach((listener) => listener());
  document.dispatchEvent(new CustomEvent("mm:langchange", { detail: { lang } }));
}

/** Keeps cookie, storage and <html lang> in step with the language in use (also on first load). */
export function syncLang(lang: Lang): void {
  document.documentElement.lang = lang;
  try {
    if (localStorage.getItem(STORAGE_KEY) !== lang) localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* storage is off */
  }
}

if (typeof document !== "undefined") {
  /* Another script (or the static site) may announce a language change. */
  document.addEventListener("mm:langchange", (event) => {
    const lang = normalizeLang((event as CustomEvent<{ lang?: string }>).detail?.lang);
    if (lang && lang !== read()) {
      document.cookie = `mmlang=${lang};path=/;max-age=31536000;samesite=lax`;
      listeners.forEach((listener) => listener());
    }
  });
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

export function translator(lang: Lang): Translate {
  return (en, es, pt) => (lang === "es" ? es : lang === "pt" ? pt : en);
}

export function pick(tri: Tri, lang: Lang): string {
  return lang === "es" ? tri[1] : lang === "pt" ? tri[2] : tri[0];
}

export function useT(): Translate {
  return translator(useLang());
}

/** BCP 47 locale for speech. */
export function localeFor(lang: Lang): "en-US" | "es-MX" | "pt-BR" {
  return lang === "es" ? "es-MX" : lang === "pt" ? "pt-BR" : "en-US";
}

/** Canonical All-Access offer, word for word the same as /pricing and trading-master. */
export const ALL_ACCESS_OFFER: Record<Lang, string> = {
  en: "$17/month + usage — full access to everything. Cancel anytime.",
  es: "$17 al mes + uso — acceso completo a todo. Cancela cuando quieras.",
  pt: "$17/mês + uso — acesso completo a tudo. Cancele quando quiser.",
};

/** Fine print under the offer: post-paid usage with a $30 monthly minimum. */
export const USAGE_BILLING: Record<Lang, string> = {
  en: "Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime.",
  es: "El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes. Cancela cuando quieras.",
  pt: "O uso é cobrado mensalmente pelo uso real, com um mínimo de uso de $30 por mês. Cancele quando quiser.",
};

export const MONTHLY_TAG: Record<Lang, string> = { en: "/month", es: "/mes", pt: "/mês" };

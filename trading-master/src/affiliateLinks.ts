/**
 * Bridge to the one partner-link config: ../../assets/revamp/affiliate-links.js.
 * That file is also loaded live by index.html (<script src="/assets/revamp/affiliate-links.js">),
 * so a URL pasted there reaches this app without a rebuild. The bundled copy below is the
 * fallback when the live script is missing (local dev, tests).
 *
 * Never put a partner URL in this file or anywhere else in trading-master.
 */
import "../../assets/revamp/affiliate-links.js";
import type { Lang } from "./lang";

export const TRADING_AFFILIATE_KEYS = ["ninjatrader", "tradovate", "kraken", "ibkr", "tradeify"] as const;
export type TradingAffiliateKey = (typeof TRADING_AFFILIATE_KEYS)[number];
export type AffiliateKey = TradingAffiliateKey | "shopify";

export type ResolvedLink = {
  key: string;
  name: string;
  label: string;
  configured: boolean;
  url: string | null;
  rel: string | null;
  target: string | null;
};

type Overrides = Record<string, string | { url: string }>;

type SharedConfig = {
  KEYS: readonly string[];
  TRADING_KEYS: readonly string[];
  REL: string;
  TARGET: string;
  GENERIC_DOMAINS: readonly string[];
  DISCLOSURE: Record<Lang, string>;
  PENDING: Record<Lang, string>;
  resolveAffiliateLink: (key: string, overrides?: Overrides) => ResolvedLink;
  validAffiliateUrl: (value: unknown, key?: string) => string | null;
};

function shared(): SharedConfig {
  const api = (globalThis as { MM_AFFILIATE?: SharedConfig }).MM_AFFILIATE;
  if (!api) throw new Error("assets/revamp/affiliate-links.js did not load");
  return api;
}

export const AFFILIATE_REL = "noopener noreferrer sponsored";
export const AFFILIATE_TARGET = "_blank";

export function isCentralKey(key: string): key is AffiliateKey {
  return shared().KEYS.includes(key);
}

/** One of the six central partners, straight from assets/revamp/affiliate-links.js. */
export function resolveAffiliateLink(key: string, overrides?: Overrides): ResolvedLink {
  return shared().resolveAffiliateLink(key, overrides);
}

/**
 * Any link the app shows. Central keys come only from the shared config (the admin preview
 * cannot override them). Other venues use the admin preview's value, with the same rule:
 * no stand-in host and no generic signup page, otherwise the link is pending.
 */
export function resolvePartnerLink(key: string, adminLinks: Record<string, string> = {}, overrides?: Overrides): ResolvedLink {
  if (isCentralKey(key)) return resolveAffiliateLink(key, overrides);
  const url = shared().validAffiliateUrl(adminLinks[key], key);
  return url
    ? { key, name: key, label: "", configured: true, url, rel: AFFILIATE_REL, target: AFFILIATE_TARGET }
    : { key, name: key, label: "", configured: false, url: null, rel: null, target: null };
}

export function affiliateDisclosure(lang: Lang): string {
  const table = shared().DISCLOSURE;
  return table[lang] ?? table.en;
}

export function pendingPartnerLabel(lang: Lang): string {
  const table = shared().PENDING;
  return table[lang] ?? table.en;
}

/** Hosts an unconfigured link must never open. */
export function genericSignupDomains(): readonly string[] {
  return shared().GENERIC_DOMAINS;
}

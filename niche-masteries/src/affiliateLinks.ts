/**
 * Bridge to the one partner-link config: ../../assets/revamp/affiliate-links.js.
 * index.html also loads that file live, so a URL pasted there reaches this app without a rebuild.
 * The bundled copy below is the fallback when the live script is missing (local dev, tests).
 *
 * Never put a partner URL in this file or anywhere else in niche-masteries.
 */
import "../../assets/revamp/affiliate-links.js";
import type { Lang } from "./lang";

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

export function isCentralKey(key: string): boolean {
  return shared().KEYS.includes(key);
}

/**
 * Central keys (shopify, …) resolve only from the shared config. Keys that are not in it yet
 * (the REI tool partners) have no URL anywhere, so they stay pending: never a generic signup page.
 */
export function resolvePartnerLink(key: string, overrides?: Overrides): ResolvedLink {
  if (isCentralKey(key)) return shared().resolveAffiliateLink(key, overrides);
  const url = overrides ? shared().validAffiliateUrl(typeof overrides[key] === "string" ? overrides[key] : (overrides[key] as { url?: string } | undefined)?.url, key) : null;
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

export function genericSignupDomains(): readonly string[] {
  return shared().GENERIC_DOMAINS;
}

import { describe, expect, it } from "vitest";
import {
  AFFILIATE_REL,
  TRADING_AFFILIATE_KEYS,
  affiliateDisclosure,
  genericSignupDomains,
  pendingPartnerLabel,
  resolveAffiliateLink,
  resolvePartnerLink,
} from "./affiliateLinks";
import { DEFAULT_LINKS, LINK_FIELDS } from "./data";
import { signupFor } from "./journey";
import { buildPlan, checklistFor, sourceLinks } from "./recommend";
import { PARTNER_NAMES, PROP_COPY_RULE, SETUP_PATHS, coachAnswer, pathById, questionsFor, recommendPaths } from "./setupCoach";

const GENERIC = /https?:\/\/[^\s"'`)]*(example\.com|shopify\.com|ninjatrader\.com|kraken\.com|tradovate\.com|interactivebrokers\.com|ibkr\.com|tradeify\.co)/i;

describe("central partner links", () => {
  it("reads all five trading keys from assets/revamp/affiliate-links.js", () => {
    const shared = (globalThis as unknown as { MM_AFFILIATE: { TRADING_KEYS: string[]; KEYS: string[] } }).MM_AFFILIATE;
    expect([...TRADING_AFFILIATE_KEYS].sort()).toEqual(["ibkr", "kraken", "ninjatrader", "tradeify", "tradovate"]);
    expect([...shared.TRADING_KEYS].sort()).toEqual([...TRADING_AFFILIATE_KEYS].sort());
    for (const key of TRADING_AFFILIATE_KEYS) expect(shared.KEYS).toContain(key);
    const links = (globalThis as unknown as { MM_AFFILIATE_LINKS: Record<string, { url: string }> }).MM_AFFILIATE_LINKS;
    for (const key of TRADING_AFFILIATE_KEYS) expect(typeof links[key]?.url).toBe("string");
  });

  it("keeps the five keys out of the app's own link table", () => {
    for (const key of TRADING_AFFILIATE_KEYS) {
      expect(DEFAULT_LINKS).not.toHaveProperty(key);
      expect(LINK_FIELDS.some((field) => field.key === key)).toBe(false);
    }
    expect(Object.values(DEFAULT_LINKS).some((value) => GENERIC.test(value))).toBe(false);
  });

  it("never hardcodes a partner, stand-in or generic signup URL in the app source", () => {
    const sources = import.meta.glob(["./**/*.ts", "./**/*.tsx", "!./**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    expect(Object.keys(sources).length).toBeGreaterThan(20);
    const hits = Object.entries(sources).filter(([, text]) => GENERIC.test(text)).map(([name]) => name);
    expect(hits).toEqual([]);
  });

  it("leaves unconfigured links pending, with no URL at all", () => {
    for (const key of TRADING_AFFILIATE_KEYS) {
      const link = resolveAffiliateLink(key);
      expect(link).toMatchObject({ key, configured: false, url: null, rel: null, target: null });
      // The admin preview cannot put a stand-in or generic page in front of a central partner.
      expect(resolvePartnerLink(key, { [key]: `https://example.com/${key}` }).configured).toBe(false);
    }
    for (const value of ["", "   ", "https://example.com/tradovate", "javascript:alert(1)", "https://www.tradovate.com/", "https://tradovate.com", "PASTE_HERE"]) {
      expect(resolveAffiliateLink("tradovate", { tradovate: value }).url).toBeNull();
    }
    expect(resolvePartnerLink("apex", {}).configured).toBe(false);
    expect(resolvePartnerLink("apex", { apex: "https://example.com/apex" }).configured).toBe(false);
    expect(genericSignupDomains()).toEqual(expect.arrayContaining(["example.com", "tradovate.com", "ninjatrader.com", "kraken.com", "interactivebrokers.com", "tradeify.co", "shopify.com"]));
  });

  it("opens only the configured affiliate URL, in a new tab, marked sponsored", () => {
    const urls = {
      tradovate: "https://trader.tradovate.com/welcome?ref=mm",
      ninjatrader: "https://ninjatrader.pxf.io/mm",
      kraken: "https://kraken.pxf.io/mm",
      ibkr: "https://ibkr.com/referral/mm",
      tradeify: "https://tradeify.co/?ref=mm",
    };
    for (const key of TRADING_AFFILIATE_KEYS) {
      const link = resolveAffiliateLink(key, urls);
      expect(link.configured).toBe(true);
      expect(link.url).toBe(new URL(urls[key]).toString());
      expect(link.target).toBe("_blank");
      expect(link.rel).toBe("noopener noreferrer sponsored");
    }
    expect(AFFILIATE_REL).toBe("noopener noreferrer sponsored");
    expect(resolvePartnerLink("apex", { apex: "https://apextraderfunding.com/member/aff/go/mm" })).toMatchObject({ configured: true, rel: AFFILIATE_REL, target: "_blank" });
  });

  it("carries the FTC disclosure and the pending label in three languages", () => {
    for (const lang of ["en", "es", "pt"] as const) {
      expect(affiliateDisclosure(lang)).toMatch(/Money Masteries/);
      expect(pendingPartnerLabel(lang)).toMatch(/Money Masteries/);
    }
    expect(affiliateDisclosure("en")).toMatch(/commission/);
    expect(affiliateDisclosure("es")).toMatch(/comisión/);
    expect(affiliateDisclosure("pt")).toMatch(/comissão/);
  });
});

describe("AI Setup Coach and recommendations", () => {
  const base = { experience: "some" as const, budget: "2k-10k" as const, goal: "copy" as const, country: "US" };

  it("covers the four paths and exactly the five trading partners", () => {
    expect(SETUP_PATHS.map((path) => path.id)).toEqual(["futures", "crypto", "multi", "prop"]);
    expect(pathById("futures").partners).toEqual(["tradovate", "ninjatrader"]);
    expect(pathById("crypto").partners).toEqual(["kraken"]);
    expect(pathById("multi").partners).toEqual(["ibkr"]);
    expect(pathById("prop").partners).toEqual(["tradeify"]);
    expect(SETUP_PATHS.flatMap((path) => path.partners).sort()).toEqual([...TRADING_AFFILIATE_KEYS].sort());
    for (const path of SETUP_PATHS) {
      const stepPartners = path.steps.flatMap((step) => (step.partner ? [step.partner] : []));
      expect(stepPartners.length).toBeGreaterThan(0);
      for (const key of stepPartners) expect(path.partners).toContain(key);
    }
  });

  it("wires IBKR and Tradeify Lightning into the route", () => {
    expect(sourceLinks("futures", "bot").map((link) => link.linkKey)).toContain("ibkr");
    const prop = sourceLinks("prop", "bot");
    expect(prop[0]).toEqual({ label: "Tradeify Lightning · Instant Funding", linkKey: "tradeify" });
    expect(signupFor("prop-1", "bot")?.linkKey).toBe("tradeify");
    expect(signupFor("fut-1", "bot")?.linkKey).toBe("tradovate");
    const plan = buildPlan({ ...base, market: "futures" });
    expect(plan.sections.find((section) => section.id === "futures")?.body).toMatch(/Interactive Brokers \(IBKR\)/);
    expect(plan.sections.find((section) => section.id === "prop")?.body).toMatch(/Tradeify Lightning[\s\S]*90% profit split[\s\S]*end-of-day drawdown/);
    expect(checklistFor(plan, "bot").find((item) => item.id === "prop-1")?.detail).toMatch(/Tradeify Lightning/);
    expect(PARTNER_NAMES.ibkr).toMatch(/Interactive Brokers/);
    expect(PARTNER_NAMES.tradeify).toMatch(/Lightning/);
  });

  it("recommends a path from the member's answers", () => {
    expect(recommendPaths({ market: "futures", goal: "copy", budget: "under-500" })[0]).toBe("futures");
    expect(recommendPaths({ market: "crypto", goal: "learn", budget: "500-2k" })[0]).toBe("crypto");
    expect(recommendPaths({ market: "futures", goal: "independent", budget: "2k-10k" })[0]).toBe("prop");
    expect(recommendPaths({ market: "both", goal: "mix", budget: "10k-plus" })).toEqual(["futures", "crypto", "multi", "prop"]);
    expect(recommendPaths({})).toEqual(["futures", "crypto", "multi", "prop"]);
  });

  it("says prop firms are for your own funded account and Tradovate is the copy-trading path", () => {
    const [en, es, pt] = PROP_COPY_RULE;
    expect(en).toMatch(/Tradeify and other prop firms are for trading your own funded account/);
    expect(en).toMatch(/do not allow copying another person's trades or feed/);
    expect(en).toMatch(/Tradovate is the broker path for copy trading/);
    expect(es).toMatch(/Tradovate/);
    expect(pt).toMatch(/Tradovate/);
    expect(pathById("prop").copyTrading).toBe(false);
    expect(pathById("futures").copyTrading).toBe(true);
    expect(pathById("prop").steps.some((step) => step.detail === PROP_COPY_RULE)).toBe(true);
    expect(coachAnswer("prop", "prop-copy")?.[0]).toMatch(/^No\. .*Tradovate broker path/);
    const plan = buildPlan({ ...base, market: "futures" });
    expect(plan.sections.find((section) => section.id === "prop")?.notes).toContain(en);
    expect(plan.sections.find((section) => section.id === "futures")?.body).toMatch(/Tradovate is the broker path for copy trading/);
  });

  it("answers every question in three languages, including the partner-link ones", () => {
    for (const path of SETUP_PATHS) {
      const questions = questionsFor(path.id);
      expect(questions.map((question) => question.id)).toEqual(expect.arrayContaining(["why-link", "link-live"]));
      const lines = [path.name, path.tagline, ...path.steps.flatMap((step) => [step.title, step.detail]), ...questions.flatMap((question) => [question.q, question.a])];
      for (const line of lines) {
        expect(line).toHaveLength(3);
        for (const text of line) expect(text.trim().length).toBeGreaterThan(0);
        expect(GENERIC.test(line.join(" "))).toBe(false);
      }
    }
  });
});

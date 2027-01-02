import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ALL_ACCESS_OFFER, MONTHLY_TAG, USAGE_BILLING } from "./lang";
import { NICHES, nicheId } from "./niche";
import { PARCELS } from "./content/rei";
import { STORYBOARD } from "./content/commerce";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const { englishWords } = require(join(root, "test/spanish-detect.cjs")) as { englishWords: (text: string) => string[] };

const sources = readdirSync(here, { recursive: true, encoding: "utf8" })
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\.ts$/.test(name))
  .map((name) => ({ name, text: readFileSync(join(here, name), "utf8") }));

const isTri = (value: unknown): value is [string, string, string] => Array.isArray(value) && value.length === 3 && value.every((item) => typeof item === "string");
const SKIP = new Set(["id", "key", "path", "points", "basename", "partner", "stepId", "kind", "tone"]);

/** Every visible string of the content tree: Tri entries and language-neutral strings (numbers, names). */
function visible(node: unknown, out: { es: string; tri: boolean }[] = [], key = ""): { es: string; tri: boolean }[] {
  if (SKIP.has(key)) return out;
  if (isTri(node)) out.push({ es: node[1], tri: true });
  else if (typeof node === "string") out.push({ es: node, tri: false });
  else if (Array.isArray(node)) node.forEach((item) => visible(item, out));
  else if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) if (typeof v !== "function") visible(v, out, k);
  return out;
}

/** t("en", "es", "pt") calls in the components. */
function tCalls(): { file: string; en: string; es: string; pt: string }[] {
  const out: { file: string; en: string; es: string; pt: string }[] = [];
  const str = String.raw`"((?:[^"\\]|\\.)*)"`;
  const re = new RegExp(String.raw`\bt\(\s*${str},\s*${str},\s*${str}\s*,?\s*\)`, "g");
  for (const { name, text } of sources) for (const m of text.matchAll(re)) out.push({ file: name, en: m[1]!, es: m[2]!, pt: m[3]! });
  return out;
}

describe("two niches from one codebase", () => {
  it("picks the niche from the build mode", () => {
    expect(nicheId("commerce")).toBe("commerce");
    expect(nicheId("rei")).toBe("rei");
    expect(nicheId(undefined)).toBe("rei");
    expect(NICHES.rei.productName).toBe("REAL ESTATE MASTERY v.1.0 (Genio)");
    expect(NICHES.commerce.productName).toBe("Ecommerce Mastery v.1.0 (Genio)");
    expect(NICHES.rei.basename).toBe("/agents/rei");
    expect(NICHES.commerce.basename).toBe("/agents/commerce");
  });

  it("REI has the four required paths, five numbered steps each", () => {
    const paths = NICHES.rei.paths;
    expect(paths.map((p) => [p.id, p.name[0]])).toEqual([
      ["wholesaling", "Wholesaling & Assignments"],
      ["foreclosure", "Pre-Foreclosures, Surplus & Tax Liens"],
      ["flips", "Flips & Rentals"],
      ["land", "Lots, Land & Investor Packages"],
    ]);
    expect(paths.map((p) => p.steps.map((s) => s.title[0]))).toEqual([
      ["Finding deals", "Motivated sellers", "Running comps & MAO", "Offers & assignment contracts", "Building a cash buyer list"],
      ["Pulling county lists", "Finding contact details for leads", "Compliant seller and claimant outreach", "Verifying title & liens", "Closing workflow"],
      ["Target market & buy box", "Underwriting ARV & rehab budget", "Financing & lender prep", "Contractor scope & bids", "Exit or hold checklist"],
      ["Parcel & zoning screening", "Flood, access & utilities check", "Land comping & offer", "Building an investor project brief", "Partner outreach"],
    ]);
    expect(paths[1]!.steps[1]!.detail[0]).toMatch(/skip tracing/);
  });

  it("Ecommerce has the four required paths, five numbered steps each, Shopify through the partner link", () => {
    const paths = NICHES.commerce.paths;
    expect(paths.map((p) => [p.id, p.name[0]])).toEqual([
      ["shopify", "Shopify Store Launch"],
      ["research", "Product Research & Margin Validation"],
      ["channels", "Listings & Multi-Channel Sales"],
      ["ads", "Short-Form Ads & Fulfillment"],
    ]);
    expect(paths.map((p) => p.steps.map((s) => s.title[0]))).toEqual([
      ["Pick model & store name", "Open Shopify with the official partner link", "Configure core pages & policies", "Set up payments, shipping & taxes", "Publish & test checkout"],
      ["Spot active demand", "Calculate landed cost & net margin", "Verify supplier lead times", "Order & test physical samples", "Final go/no-go scorecard"],
      ["Write high-clarity product pages", "Prepare TikTok Shop catalog", "Prepare Amazon listing basics", "Prepare Walmart Marketplace readiness", "Sync inventory & pricing rules"],
      ["Script Hook / Demo / Offer clips", "Set daily test budget & stop-loss rules", "Launch creative tests", "Connect order fulfillment & tracking", "Review daily KPI brief"],
    ]);
    expect(paths[0]!.steps[1]!.partner).toBe("shopify");
    expect(NICHES.commerce.partners.cards.map((c) => c.key)).toEqual(["shopify"]);
    expect(NICHES.commerce.partners.channels.map((c) => c.name)).toEqual(["TikTok Shop", "Amazon", "Walmart Marketplace"]);
  });

  it("REI partner cards are skip tracing, county records and CRM, all pending until configured", () => {
    expect(NICHES.rei.partners.cards.map((c) => c.key)).toEqual(["skiptrace", "records", "crm"]);
    expect(NICHES.rei.partners.notice[0]).toMatch(/No legal or financial advice/);
  });

  it("the guides ask the five niche questions and recommend a real path", () => {
    expect(NICHES.rei.guide.questions.map((q) => q.id)).toEqual(["strategy", "experience", "market", "budget", "goal"]);
    expect(NICHES.commerce.guide.questions.map((q) => q.id)).toEqual(["stage", "model", "niche", "channel", "goal"]);
    for (const niche of Object.values(NICHES)) for (const q of niche.guide.questions) expect(q.options.length).toBeGreaterThanOrEqual(3);
    expect(NICHES.rei.recommend({ strategy: "foreclosure" })).toBe("foreclosure");
    expect(NICHES.rei.recommend({ strategy: "land" })).toBe("land");
    expect(NICHES.commerce.recommend({ stage: "idea" })).toBe("research");
    expect(NICHES.commerce.recommend({ stage: "building", channel: "shopify", goal: "first" })).toBe("shopify");
    expect(NICHES.commerce.recommend({ stage: "selling", channel: "amazon", goal: "first" })).toBe("channels");
    expect(NICHES.commerce.recommend({ stage: "selling", channel: "shopify", goal: "content" })).toBe("ads");
    for (const niche of Object.values(NICHES)) expect(niche.paths.map((p) => p.id)).toContain(niche.recommend({}));
  });

  it("the landing visuals: four parcels A-D and a Hook / Demo / Offer storyboard", () => {
    expect(PARCELS.map((p) => [p.id, p.name[0]])).toEqual([
      ["A", "Surplus & tax liens"], ["B", "Pre-foreclosures & motivated sellers"], ["C", "Lots & land"], ["D", "Investor project packages"],
    ]);
    expect(STORYBOARD.map((c) => c.name[0])).toEqual(["Hook", "Demo", "Offer"]);
  });

  it("each niche has six method steps, today and planned lists, and a desk", () => {
    for (const niche of Object.values(NICHES)) {
      expect(niche.method).toHaveLength(6);
      expect(niche.today.length).toBeGreaterThan(0);
      expect(niche.planned.length).toBeGreaterThan(0);
      expect(niche.desk.panels.length).toBeGreaterThanOrEqual(4);
    }
    expect(NICHES.rei.desk.panels.map((p) => p.id)).toEqual(["pipeline", "buyers", "underwriting", "outreach"]);
    expect(NICHES.commerce.desk.panels.map((p) => p.id)).toEqual(["products", "margin", "content", "fulfillment"]);
  });
});

describe("copy rules", () => {
  it("every line has English, Spanish and Portuguese", () => {
    const missing = [...Object.values(NICHES), PARCELS, STORYBOARD].flatMap((n) => {
      const all: string[][] = [];
      const walk = (node: unknown) => {
        if (isTri(node)) all.push(node);
        else if (Array.isArray(node)) node.forEach(walk);
        else if (node && typeof node === "object") Object.values(node).forEach(walk);
      };
      walk(n);
      return all.filter((tri) => tri.some((s) => !s.trim()));
    });
    expect(missing).toEqual([]);
    for (const call of tCalls()) expect(call.es.trim() && call.pt.trim(), call.en).toBeTruthy();
  });

  it("no English is left in the Spanish copy (same check as test/spanish-coverage.cjs)", () => {
    const strings = [
      ...visible([NICHES.rei, NICHES.commerce, PARCELS, STORYBOARD]).map((s) => s.es),
      ...tCalls().map((c) => c.es.replace(/\\"/g, '"')),
      ALL_ACCESS_OFFER.es, USAGE_BILLING.es, MONTHLY_TAG.es,
    ];
    const hits = strings.map((s) => [s, englishWords(s).join(", ")]).filter(([, words]) => words);
    expect(hits).toEqual([]);
  });

  it("no banned copy, old offers, deadlines or multipliers", () => {
    const banned = /paid membership platform|#1 way|loved by members|proven income|zero experience needed|while you sleep|make money from home|free academy|\$50|\$97|\$100|one[- ]time|un solo pago|pago único|pagamento único|February 28|28 de febrero|Limited time|tiempo limitado|mark-?up|multiplier|countdown timer|prepaid|auto-?reload|havenhomesdesignbuild/i;
    const files = [...sources, { name: "rei/index.html", text: readFileSync(join(here, "../rei/index.html"), "utf8") }, { name: "commerce/index.html", text: readFileSync(join(here, "../commerce/index.html"), "utf8") }];
    expect(files.filter((f) => banned.test(f.text)).map((f) => `${f.name}: ${f.text.match(banned)![0]}`)).toEqual([]);
  });

  it("no generic signup links or partner URLs live in this app", () => {
    const generic = /https?:\/\/[^\s"'<>)]*(shopify\.com|ninjatrader\.com|kraken\.com|tradovate\.com|interactivebrokers\.com|tradeify\.co|example\.com|tiktok\.com|amazon\.com|walmart\.com)/i;
    expect(sources.filter((f) => generic.test(f.text)).map((f) => f.name)).toEqual([]);
    const bridge = sources.filter((f) => /affiliate-links\.js/.test(f.text) && /(import|require)\b/.test(f.text)).map((f) => f.name);
    expect(bridge).toEqual(["affiliateLinks.ts"]);
  });
});

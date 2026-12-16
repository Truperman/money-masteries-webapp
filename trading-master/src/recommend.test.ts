import { describe, expect, it } from "vitest";
import { buildPlan, checklistFor, portfolioLink, sourceLinks } from "./recommend";
import type { CopySource } from "./types";

const base = {
  experience: "some" as const,
  budget: "2k-10k" as const,
  goal: "copy" as const,
};

function ids(country: string, market: "crypto" | "futures" | "both", extra: Partial<Parameters<typeof buildPlan>[0]> = {}) {
  return buildPlan({ ...base, country, market, ...extra }).sections.map((section) => section.id);
}

function keys(country: string, market: "crypto" | "futures" | "both", source: CopySource = "bot") {
  const plan = buildPlan({ ...base, country, market });
  return plan.sections.flatMap((section) => sourceLinks(section.id, source).map((link) => link.linkKey));
}

describe("buildPlan", () => {
  it("routes US crypto to spot venues and never to Bitget", () => {
    expect(ids("US", "crypto")).toEqual(["us-crypto", "prop"]);
    const linkKeys = keys("US", "crypto", "manual");
    expect(linkKeys).toContain("kraken");
    expect(linkKeys).toContain("coinbase");
    expect(linkKeys).toContain("traderspostManual");
    expect(linkKeys.some((key) => key.startsWith("bitget") || key === "bybit" || key === "bingx")).toBe(false);
  });

  it("routes Singapore crypto to a Bitget private portfolio with alternates", () => {
    expect(ids("SG", "crypto")).toEqual(["intl-crypto", "prop"]);
    expect(keys("SG", "crypto", "bot")).toEqual(["bitgetBot", "bybit", "bingx", "apex", "topstep", "tradeify", "myfundedfutures", "takeprofittrader"]);
  });

  it("blocks offshore copy for Germany and still offers futures when asked", () => {
    expect(ids("DE", "both", { budget: "under-500" })).toEqual(["crypto-blocked", "paper", "futures", "prop"]);
    const linkKeys = keys("DE", "crypto");
    expect(linkKeys.some((key) => key.startsWith("bitget") || key === "bybit" || key === "bingx")).toBe(false);
  });

  it("puts futures on the student's own broker and adds paper under $500", () => {
    expect(ids("US", "futures", { budget: "under-500" })).toEqual(["paper", "futures", "prop"]);
    expect(ids("AU", "futures", { budget: "10k-plus" })).toEqual(["futures", "prop"]);
  });

  it("leads with the prop track for independent traders and never attaches a copy feed", () => {
    const plan = buildPlan({ ...base, country: "US", market: "futures", goal: "independent" });
    expect(plan.sections[0]?.id).toBe("prop");
    expect(plan.sections.find((section) => section.id === "prop")?.body).toMatch(/no bot feed/i);
    const propKeys = sourceLinks("prop", "bot").map((link) => link.linkKey);
    expect(propKeys).not.toContain("bitgetBot");
    expect(propKeys).not.toContain("traderspostBot");
  });

  it("switches only the assigned invite, not the route", () => {
    const bot = sourceLinks("intl-crypto", "bot").map((link) => link.linkKey);
    const manual = sourceLinks("intl-crypto", "manual").map((link) => link.linkKey);
    expect(bot[0]).toBe("bitgetBot");
    expect(manual[0]).toBe("bitgetManual");
    expect(buildPlan({ ...base, country: "SG", market: "crypto" }).routeLabel).toBe("International crypto");
  });

  it("tells the student to re-follow when the assignment changes", () => {
    const plan = buildPlan({ ...base, country: "SG", market: "crypto" });
    const items = checklistFor(plan, "bot");
    expect(items.some((item) => /unfollow/i.test(item.detail))).toBe(true);
    expect(portfolioLink({ country: "SG", market: "crypto", copySource: "manual" })?.switchHint).toMatch(/unfollow/i);
    expect(portfolioLink({ country: "US", market: "futures", copySource: "bot" })).toBeNull();
  });
});

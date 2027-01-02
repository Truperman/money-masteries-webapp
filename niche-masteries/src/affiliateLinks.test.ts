import { describe, expect, it } from "vitest";
import { AFFILIATE_REL, affiliateDisclosure, pendingPartnerLabel, resolvePartnerLink } from "./affiliateLinks";

describe("partner links come only from assets/revamp/affiliate-links.js", () => {
  it("Shopify is pending while the shared config is empty, and never a generic signup page", () => {
    const link = resolvePartnerLink("shopify", { shopify: "" });
    expect(link.configured).toBe(false);
    expect(link.url).toBeNull();
    expect(resolvePartnerLink("shopify", { shopify: "https://www.shopify.com/" }).configured).toBe(false);
  });
  it("a configured Shopify link opens only that URL, sponsored, in a new tab", () => {
    const link = resolvePartnerLink("shopify", { shopify: "https://shopify.pxf.io/mm-test" });
    expect(link).toMatchObject({ configured: true, url: "https://shopify.pxf.io/mm-test", rel: AFFILIATE_REL, target: "_blank" });
  });
  it("REI tool partners have no URL anywhere yet, so they stay pending", () => {
    for (const key of ["skiptrace", "records", "crm"]) expect(resolvePartnerLink(key).configured).toBe(false);
  });
  it("the disclosure and the pending label exist in EN / ES / PT", () => {
    expect(pendingPartnerLabel("en")).toBe("Official Money Masteries partner link — activating shortly");
    expect(pendingPartnerLabel("es")).toMatch(/Money Masteries/);
    expect(affiliateDisclosure("pt")).toMatch(/Money Masteries/);
  });
});

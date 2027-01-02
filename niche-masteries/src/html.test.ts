import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const html = (niche: string) => readFileSync(join(here, "..", niche, "index.html"), "utf8");

describe("each niche index.html describes itself", () => {
  const pages = { rei: html("rei"), commerce: html("commerce") };
  it("has a unique title and description and its own canonical", () => {
    const titles = Object.values(pages).map((p) => p.match(/<title>([^<]+)<\/title>/)![1]);
    const descriptions = Object.values(pages).map((p) => p.match(/<meta name="description" content="([^"]+)"/)![1]);
    expect(new Set(titles).size).toBe(2);
    expect(new Set(descriptions).size).toBe(2);
    expect(pages.rei).toContain('<link rel="canonical" href="https://www.moneymasteries.com/agents/rei" />');
    expect(pages.commerce).toContain('<link rel="canonical" href="https://www.moneymasteries.com/agents/commerce" />');
  });
  it("loads the live partner links and the voice Agent bubble", () => {
    for (const page of Object.values(pages)) {
      expect(page).toContain('<script src="/assets/revamp/affiliate-links.js"></script>');
      expect(page).toContain('<script src="/assets/revamp/grok-voice-bubble.js" defer></script>');
      expect(page).toContain('<link rel="stylesheet" href="/assets/revamp/grok-voice-bubble.css" />');
    }
  });
});

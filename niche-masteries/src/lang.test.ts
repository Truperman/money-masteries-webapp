import { describe, expect, it } from "vitest";
import { ALL_ACCESS_OFFER, USAGE_BILLING, langFrom, normalizeLang, pick, translator } from "./lang";

describe("language", () => {
  it("reads the site-wide mmlang cookie first, then localStorage mm_lang", () => {
    expect(langFrom("a=1; mmlang=es")).toBe("es");
    expect(langFrom("mmlang=pt")).toBe("pt");
    expect(langFrom("", "es")).toBe("es");
    expect(langFrom("mmlang=xx", "pt")).toBe("pt");
    expect(langFrom("")).toBe("en");
    expect(normalizeLang("es-MX")).toBe("es");
  });
  it("picks EN / ES / PT", () => {
    expect(pick(["a", "b", "c"], "pt")).toBe("c");
    expect(translator("es")("a", "b", "c")).toBe("b");
  });
  it("uses the live /pricing offer word for word", () => {
    expect(ALL_ACCESS_OFFER).toEqual({
      en: "$17/month + usage — full access to everything. Cancel anytime.",
      es: "$17 al mes + uso — acceso completo a todo. Cancela cuando quieras.",
      pt: "$17/mês + uso — acesso completo a tudo. Cancele quando quiser.",
    });
    expect(USAGE_BILLING.en).toBe("Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime.");
  });
});

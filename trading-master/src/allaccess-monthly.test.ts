import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ALL_ACCESS_OFFER, USAGE_BILLING, USAGE_MINIMUM_ADJUSTMENT } from "./lang";

const SRC = join(__dirname);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx|css)$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}

const read = (rel: string) => readFileSync(join(SRC, rel), "utf8");

describe("$17/month All-Access copy", () => {
  it("carries the canonical monthly offer in English, Spanish and Portuguese", () => {
    expect(ALL_ACCESS_OFFER.en).toContain("$17/month + usage");
    expect(ALL_ACCESS_OFFER.en).toContain("Cancel anytime");
    expect(ALL_ACCESS_OFFER.es).toContain("$17 al mes + uso");
    expect(ALL_ACCESS_OFFER.es).toContain("Cancela cuando quieras");
    expect(ALL_ACCESS_OFFER.pt).toContain("$17/mês + uso");
    expect(ALL_ACCESS_OFFER.pt).toContain("Cancele quando quiser");
  });

  it("describes post-paid usage with the $30 monthly minimum in every language", () => {
    expect(USAGE_BILLING.en).toBe("Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime.");
    expect(USAGE_BILLING.es).toBe("El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes. Cancela cuando quieras.");
    expect(USAGE_BILLING.pt).toBe("O uso é cobrado mensalmente pelo uso real, com um mínimo de uso de $30 por mês. Cancele quando quiser.");
    expect(USAGE_MINIMUM_ADJUSTMENT).toEqual({ en: "Usage minimum adjustment", es: "Ajuste por mínimo de uso", pt: "Ajuste pelo mínimo de uso" });
    for (const page of ["pages/Landing.tsx", "pages/Checkout.tsx", "pages/Guide.tsx"]) expect(read(page)).toContain("USAGE_BILLING");
    const terms = read("pages/Terms.tsx");
    expect(terms).toContain("with a $30 monthly usage minimum");
    expect(terms).toContain("con un mínimo de uso de $30 al mes");
    expect(terms).toContain("com um mínimo de uso de $30 por mês");
    expect(terms).toContain("Usage minimum adjustment");
    expect(terms).toContain("paid AI agents pause until it is paid");
  });

  it("leaves no prepaid credit or auto-reload copy in source", () => {
    const banned = /auto-?reload|prepaid|recarga autom|recargas?\b|cr[ée]dito (de uso )?prepagado|pr[ée]-pago|recarrega|USAGE_RELOAD|drops below \$5|baja de \$5|abaixo de \$5/i;
    const offenders = sourceFiles(SRC).filter((file) => banned.test(read(file.slice(SRC.length + 1))));
    expect(offenders).toEqual([]);
  });

  it("shows the monthly price wherever All-Access pricing appears", () => {
    const landing = read("pages/Landing.tsx");
    expect(landing).toContain("ALL_ACCESS_OFFER.en, ALL_ACCESS_OFFER.es, ALL_ACCESS_OFFER.pt");
    expect(landing).toContain("/month + usage");
    expect(landing).toContain("al mes + uso");
    expect(landing).toContain("/mês + uso");
    const terms = read("pages/Terms.tsx");
    expect(terms).toContain("All-Access is $17/month + usage");
    expect(terms).toContain("All-Access cuesta $17 al mes + uso");
    expect(terms).toContain("O All-Access custa $17/mês + uso");
    expect(read("pages/Checkout.tsx")).toContain("$17/month + usage. Cancel anytime.");
    expect(read("pages/Guide.tsx")).toContain("/month + usage for All-Access");
  });

  it("leaves no one-time, countdown, deadline or other-tier copy in source", () => {
    const banned =
      /one[- ]time|pay once|paid once|single payment|un solo pago|pago [úu]nico|una sola vez|pagamento [úu]nico|[úu]nico pagamento|nothing to cancel|nada que cancelar|nothing to renew|no monthly fee|not a subscription|no es una suscripci[óo]n|n[ãa]o [ée] uma assinatura|Feb(ruary)? 28|2027-02-28|limited time|tiempo limitado|tempo limitado|countdown|\$50\/mo|\$100\/mo|\$97/i;
    const offenders = sourceFiles(SRC).filter((file) => banned.test(read(file.slice(SRC.length + 1))));
    expect(offenders).toEqual([]);
  });
});

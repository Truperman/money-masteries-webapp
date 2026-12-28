import { describe, expect, it } from "vitest";
import { countriesFor, countryName, experienceOptions, EXPERIENCE_OPTIONS, linkFieldsFor, LINK_FIELDS, paymentNoteFor, usageDetailFor } from "./data";
import { formatDate, goalDisclaimer, GOAL_DISCLAIMER, programBillCopy } from "./format";
import { buildPlan, checklistFor, portfolioLink, sourceLinks } from "./recommend";

const answers = { experience: "new", market: "both", budget: "2k-10k", country: "BR", goal: "copy" } as const;

describe("data and route in Spanish and Portuguese", () => {
  it("keeps English as the default", () => {
    expect(experienceOptions()).toEqual(EXPERIENCE_OPTIONS);
    expect(linkFieldsFor("en")).toEqual(LINK_FIELDS);
    expect(goalDisclaimer()).toBe(GOAL_DISCLAIMER);
    expect(countryName("DE")).toBe("Germany");
    expect(countryName(null)).toBe("your country");
  });

  it("names countries in the reader's language", () => {
    expect(countryName("DE", "es")).toBe("Alemania");
    expect(countryName("DE", "pt")).toBe("Alemanha");
    expect(countryName(null, "es")).toBe("tu país");
    expect(countriesFor("es").map((c) => c.code).sort()).toEqual(countriesFor().map((c) => c.code).sort());
  });

  it("builds the route and checklist in Spanish and Portuguese", () => {
    const es = buildPlan(answers, "es");
    expect(es.routeLabel).toBe("Cripto internacional + futuros");
    expect(es.lede).toContain("Brasil");
    expect(checklistFor(es, "bot", "es")[0]?.title).toBe("Lee el aviso y luego abre la invitación de Bitget");
    expect(sourceLinks("intl-crypto", "bot", "es")[0]?.label).toBe("Invitación de Bitget · bot de David");
    const pt = buildPlan(answers, "pt");
    expect(pt.headline).toBe("Bitget para cripto. Sua corretora para futuros.");
    expect(portfolioLink({ country: "US", market: "crypto", copySource: "bot" }, "pt")?.switchHint).toMatch(/TradersPost não troca você/);
    const ids = (plan: typeof es) => plan.sections.map((s) => s.id);
    expect(ids(es)).toEqual(ids(buildPlan(answers)));
  });

  it("translates the bill, stored notes and dates", () => {
    expect(programBillCopy(4200, 1_000_000, true, "es")).toContain("$1,260");
    expect(programBillCopy(4200, 0, true, "pt")).toContain("100%");
    const payment = { id: "x", at: "2026-09-02T12:00:00Z", amount: 17, kind: "program" as const, note: "September program bill" };
    expect(paymentNoteFor(payment)).toBe("September program bill");
    expect(paymentNoteFor(payment, "es")).toBe("Cargo del programa de septiembre");
    expect(paymentNoteFor({ ...payment, note: "Enrollment" }, "pt")).toBe("Inscrição");
    expect(usageDetailFor({ id: "u", at: payment.at, kind: "voice", detail: "Voice · 12 min · sample $0.08/min", cost: 1 }, "es")).toBe("Voz · 12 min · muestra $0.08/min");
    expect(formatDate(payment.at)).toBe("Sep 2, 2026");
    expect(formatDate(payment.at, "es")).toMatch(/sept?\.? 2026|2 sept/);
  });
});

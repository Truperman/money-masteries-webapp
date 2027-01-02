import { describe, expect, it } from "vitest";
import { coachReply, detectIntent, quickQuestions, voiceStep } from "./coach";
import { NICHES } from "./niche";

const rei = NICHES.rei;
const commerce = NICHES.commerce;
const wholesaling = rei.paths.find((p) => p.id === "wholesaling")!;
const shopify = commerce.paths.find((p) => p.id === "shopify")!;

describe("intent detection in English, Spanish and Portuguese", () => {
  it.each([
    ["next step", "next"], ["Next step please", "next"], ["siguiente paso", "next"], ["Siguiente", "next"], ["próximo passo", "next"],
    ["go back", "back"], ["atrás", "back"], ["voltar", "back"],
    ["I'm done", "done"], ["ya terminé", "done"], ["terminei", "done"],
    ["how long does this take?", "time"], ["¿cuánto tiempo toma?", "time"], ["quanto tempo leva?", "time"],
    ["what can go wrong?", "watch"], ["¿qué riesgos hay?", "watch"], ["qual o risco?", "watch"],
    ["how do I know it's done?", "finish"], ["¿cómo sé que está listo?", "finish"],
    ["why the partner link?", "partner"], ["¿por qué el enlace de socio?", "partner"],
    ["how much does it cost?", "price"], ["¿cuánto cuesta?", "price"],
    ["do I need a lawyer?", "advice"], ["¿necesito un abogado?", "advice"],
    ["what do I do here?", "how"], ["¿qué hago aquí?", "how"],
    ["banana", "unknown"], ["", "unknown"],
  ])("%s → %s", (text, intent) => {
    expect(detectIntent(text)).toBe(intent);
  });
});

describe("coach replies are step-aware", () => {
  it("advances on 'next step' / 'siguiente paso' and names the new step", () => {
    const en = coachReply({ path: wholesaling, stepIndex: 0, text: "next step", lang: "en" });
    expect(en.move).toBe("next");
    expect(en.text).toContain("Step 2 of 5: Motivated sellers.");
    const es = coachReply({ path: wholesaling, stepIndex: 1, text: "siguiente paso", lang: "es" });
    expect(es.move).toBe("next");
    expect(es.text).toContain("Paso 3 de 5: Comparables y oferta máxima (MAO).");
    const pt = coachReply({ path: wholesaling, stepIndex: 1, text: "próximo passo", lang: "pt" });
    expect(pt.text).toContain("Passo 3 de 5");
  });

  it("does not move past the last step or before the first", () => {
    const last = coachReply({ path: wholesaling, stepIndex: 4, text: "next step", lang: "en" });
    expect(last.move).toBeUndefined();
    expect(last.text).toMatch(/last step/);
    const first = coachReply({ path: wholesaling, stepIndex: 0, text: "back", lang: "es" });
    expect(first.move).toBeUndefined();
    expect(first.text).toMatch(/paso 1/);
  });

  it("answers time, risk and done-criteria from the current step", () => {
    const step = wholesaling.steps[2]!;
    expect(coachReply({ path: wholesaling, stepIndex: 2, intent: "time", lang: "en" }).text).toContain(step.time[0]);
    expect(coachReply({ path: wholesaling, stepIndex: 2, intent: "watch", lang: "es" }).text).toContain(step.watch[1]);
    expect(coachReply({ path: wholesaling, stepIndex: 2, intent: "finish", lang: "pt" }).text).toContain(step.done[2]);
    expect(coachReply({ path: wholesaling, stepIndex: 2, text: "I did it", lang: "en" }).markDone).toBe(true);
  });

  it("explains the partner link only on partner steps", () => {
    expect(coachReply({ path: shopify, stepIndex: 1, intent: "partner", lang: "en" }).text).toMatch(/official Money Masteries partner link/);
    expect(coachReply({ path: shopify, stepIndex: 0, intent: "partner", lang: "en" }).text).toMatch(/no partner link/);
  });

  it("quotes the exact offer for price questions, with the $30 monthly usage minimum", () => {
    const reply = coachReply({ path: shopify, stepIndex: 0, text: "how much does it cost?", lang: "en" }).text;
    expect(reply).toContain("$17/month + usage — full access to everything. Cancel anytime.");
    expect(reply).toContain("$30 monthly usage minimum");
    expect(coachReply({ path: shopify, stepIndex: 0, text: "¿cuánto cuesta?", lang: "es" }).text).toContain("mínimo de uso de $30 al mes");
  });

  it("never gives legal or financial advice", () => {
    expect(coachReply({ path: wholesaling, stepIndex: 3, text: "do I need a lawyer?", lang: "en" }).text).toMatch(/do not give legal, tax or financial advice/);
  });
});

describe("quick questions and the voice step", () => {
  it("gives four chips per step and a partner chip on partner steps", () => {
    expect(quickQuestions(wholesaling, 0).map((q) => q.intent)).toEqual(["how", "time", "watch", "finish"]);
    expect(quickQuestions(shopify, 1).map((q) => q.intent)).toContain("partner");
  });

  it("describes the step for the Agent bubble in English and Spanish", () => {
    const step = voiceStep(commerce, shopify, 1, "es");
    expect(step).toMatchObject({ stepNumber: 2, totalSteps: 5, language: "es", stepId: "commerce:shopify:sh-open" });
    expect(step.stepTitleEs).toBe("Lanzamiento de tienda en Shopify — Abre Shopify con el enlace oficial de socio");
    expect(step.stepTitleEn).toBe("Shopify Store Launch — Open Shopify with the official partner link");
    expect(step.stepTitle).toBe(step.stepTitleEs);
    expect(step.nextActionEs).toBeTruthy();
  });
});

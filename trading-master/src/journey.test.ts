import { describe, expect, it } from "vitest";
import {
  ONBOARDING_SLOTS_THIS_WEEK,
  STUDENT_AI_LINE,
  advance,
  buildSteps,
  emptyJourney,
  spokenFor,
  stageFor,
  stepProgress,
  studentAiLine,
} from "./journey";

describe("guided journey", () => {
  it("hides the slot count until someone sets a real number", () => {
    expect(ONBOARDING_SLOTS_THIS_WEEK).toBeNull();
  });

  it("keeps AI billing to one plain student sentence", () => {
    expect(STUDENT_AI_LINE).toBe("AI usage is billed separately based on what you use.");
    expect(STUDENT_AI_LINE).not.toMatch(/markup|multiplier|2×|2x|at cost|cost times/i);
    expect(spokenFor("offer", emptyJourney())).toContain(STUDENT_AI_LINE);
    expect(spokenFor("offer", emptyJourney())).not.toMatch(/markup|multiplier|2×/);
  });

  it("inserts a state step only for the United States", () => {
    const abroad = buildSteps({ ...emptyJourney(), country: "SG", experience: "new", market: "crypto", budget: "2k-10k", copy: "bot" });
    expect(abroad.some((step) => step.kind === "state")).toBe(false);
    const home = buildSteps({ ...emptyJourney(), country: "US", experience: "new", market: "crypto", budget: "2k-10k", copy: "bot" });
    expect(home.some((step) => step.kind === "state")).toBe(true);
    expect(home.some((step) => step.kind === "setup")).toBe(true);
    expect(home.at(-1)?.kind).toBe("celebrate");
  });

  it("groups every step into setup, trading bot, then Master Control Center", () => {
    const steps = buildSteps({ ...emptyJourney(), country: "US", experience: "new", market: "crypto", budget: "2k-10k", copy: "bot" });
    const stages = steps.map((step) => stageFor(step.kind));
    expect(stages.filter((stage, index) => stage !== stages[index - 1])).toEqual(["setup", "bot", "master"]);
  });

  it("labels progress and moves one step forward", () => {
    const start = emptyJourney();
    expect(stepProgress(start).label).toBe("Step 1 of 9");
    const next = advance(start, { change: "family" });
    expect(next.stepKey).toBe("change");
    expect(stepProgress({ ...next, stepKey: "experience" }).label.startsWith("Step ")).toBe(true);
  });

  it("speaks and labels the guide in Spanish and Portuguese", () => {
    const es = spokenFor("welcome", emptyJourney(), "es");
    expect(es).toMatch(/^Bienvenido a Trading Mastery v\.1\.0 \(Genio\)\./);
    expect(es).toContain("diez millones de dólares");
    expect(es).not.toMatch(/Welcome|one thing at a time/);
    expect(spokenFor("welcome", emptyJourney(), "pt")).toContain("dez milhões de dólares");
    expect(spokenFor("offer", emptyJourney(), "es")).toContain(studentAiLine("es"));
    expect(stepProgress(emptyJourney(), "es").label).toBe("Paso 1 de 9");
    expect(stepProgress(emptyJourney(), "pt").label).toBe("Passo 1 de 9");
    expect(stepProgress(emptyJourney(), "es").time).toMatch(/^Faltan unos \d+ min$/);
  });
});

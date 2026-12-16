import { describe, expect, it } from "vitest";
import { hear } from "./hear";

describe("hear", () => {
  it("maps spoken intake onto the same fields the cards use", () => {
    expect(hear("experience", "I'm brand new")).toEqual({ kind: "experience", value: "new" });
    expect(hear("experience", "I trade actively")).toEqual({ kind: "experience", value: "active" });
    expect(hear("market", "crypto and futures")).toEqual({ kind: "market", value: "both" });
    expect(hear("market", "just futures")).toEqual({ kind: "market", value: "futures" });
    expect(hear("budget", "under five hundred")).toEqual({ kind: "budget", value: "under-500" });
    expect(hear("budget", "about two thousand")).toEqual({ kind: "budget", value: "2k-10k" });
    expect(hear("goal", "I want to trade on my own")).toEqual({ kind: "goal", value: "independent" });
    expect(hear("goal", "copy the bot")).toEqual({ kind: "goal", value: "copy" });
  });

  it("resolves countries, including the ones withheld from Bitget", () => {
    expect(hear("country", "United States")).toEqual({ kind: "country", value: "US" });
    expect(hear("country", "I'm in France")).toEqual({ kind: "country", value: "FR" });
    expect(hear("country", "Germany")).toEqual({ kind: "country", value: "DE" });
    expect(hear("country", "Japan")).toEqual({ kind: "country", value: "JP" });
    expect(hear("country", "Canada")).toEqual({ kind: "country", value: "CA" });
    expect(hear("country", "Singapore")).toEqual({ kind: "country", value: "SG" });
  });

  it("treats a short yes as advance only outside the questions", () => {
    expect(hear("checklist", "next")).toEqual({ kind: "advance" });
    expect(hear("experience", "yes")).toEqual({ kind: "miss" });
    expect(hear("enroll", "my name is David Trujillo")).toEqual({ kind: "name", value: "David Trujillo" });
    expect(hear("enroll", "david@example.com")).toEqual({ kind: "email", value: "david@example.com" });
  });
});

import { describe, expect, it } from "vitest";
import { speechText } from "./speechText";

describe("speech text", () => {
  it("strips markdown before anything is spoken", () => {
    expect(speechText("**Hello** [desk](https://example.com) `route`")).toBe("Hello desk route");
    expect(speechText("# Welcome\n\nA goal, not a promise.")).toBe("Welcome A goal, not a promise.");
  });

  it("reads a version number as words", () => {
    expect(speechText("Trading Mastery v.1.0 (Genio)")).toBe("Trading Mastery version 1.0 (Genio)");
  });
});

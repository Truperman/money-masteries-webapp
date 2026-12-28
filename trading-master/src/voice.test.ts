import { describe, expect, it } from "vitest";
import { pickVoice, speechLangFor, voiceBackendLabel } from "./voice";

describe("voice language", () => {
  it("speaks and listens in the selected language", () => {
    expect(speechLangFor("en")).toEqual({ locale: "en-US", remote: "en" });
    expect(speechLangFor("es")).toEqual({ locale: "es-MX", remote: "es" });
    expect(speechLangFor("pt")).toEqual({ locale: "pt-BR", remote: "pt" });
  });

  it("picks a voice for the locale, falling back to the same language", () => {
    const voices = [
      { lang: "en-US", name: "Samantha" },
      { lang: "es-ES", name: "Monica" },
      { lang: "es-US", name: "Paulina" },
      { lang: "pt-PT", name: "Joana" },
    ];
    expect(pickVoice(voices, "es-MX")?.name).toBe("Paulina");
    expect(pickVoice(voices, "pt-BR")?.name).toBe("Joana");
    expect(pickVoice(voices, "en-US")?.name).toBe("Samantha");
    expect(pickVoice([{ lang: "en-US", name: "Samantha" }], "es-MX")).toBeNull();
  });

  it("labels the voice backend in each language", () => {
    expect(voiceBackendLabel("en")).toBe("Browser voice · demo");
    expect(voiceBackendLabel("es")).toBe("Voz del navegador · demo");
    expect(voiceBackendLabel("pt")).toBe("Voz do navegador · demo");
  });
});

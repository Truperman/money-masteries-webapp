import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import config, { DEFAULT_SPEAK_URL } from "../vite.config";
import { pickVoice, speak, speechLangFor, stopSpeaking, voiceSupported } from "./voice";

const SPEAK_URL = "https://money-masteries-webapp-genie-production.up.railway.app/funnel-speak";

/* ── Minimal browser doubles ── */
class FakeAudio {
  static last: FakeAudio | null = null;
  static playFails = false;
  src: string;
  duration = 2.5;
  paused = true;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(src: string) {
    this.src = src;
    FakeAudio.last = this;
  }
  play() {
    if (FakeAudio.playFails) return Promise.reject(new Error("NotAllowedError"));
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

class FakeAudioContext {
  createMediaElementSource() {
    return { connect: () => {} };
  }
  createAnalyser() {
    return {
      fftSize: 0,
      frequencyBinCount: 8,
      connect: () => {},
      getByteTimeDomainData: (bins: Uint8Array) => bins.fill(200),
    };
  }
  get destination() {
    return {};
  }
  close() {
    return Promise.resolve();
  }
}

class FakeUtterance {
  text: string;
  lang = "";
  rate = 1;
  pitch = 1;
  voice: unknown = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onboundary: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

const browserVoices = [
  { lang: "en-US", name: "Fred", localService: true },
  { lang: "en-US", name: "Microsoft Aria Online (Natural) - English (United States)", localService: false },
  { lang: "es-ES", name: "Monica" },
  { lang: "es-MX", name: "Google español de Estados Unidos" },
];

let spoken: FakeUtterance[] = [];
const synth = {
  speak: vi.fn((utterance: FakeUtterance) => {
    spoken.push(utterance);
    queueMicrotask(() => utterance.onend?.());
  }),
  cancel: vi.fn(),
  getVoices: () => browserVoices,
};

function audioResponse(bytes = 4000) {
  return new Response(new Blob([new Uint8Array(bytes)], { type: "audio/mpeg" }), { status: 200, headers: { "Content-Type": "audio/mpeg" } });
}

beforeEach(() => {
  spoken = [];
  FakeAudio.last = null;
  FakeAudio.playFails = false;
  synth.speak.mockClear();
  synth.cancel.mockClear();
  vi.stubGlobal("window", { speechSynthesis: synth, SpeechSynthesisUtterance: FakeUtterance, setTimeout, clearTimeout });
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:genio");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  vi.stubEnv("VITE_MM_SPEAK_URL", SPEAK_URL);
  vi.stubEnv("VITE_MM_VOICE_ID", "");
});

afterEach(() => {
  stopSpeaking();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** Resolves once the fake audio element exists, then ends playback. */
async function endPlayback() {
  await vi.waitFor(() => expect(FakeAudio.last).not.toBeNull());
  FakeAudio.last!.onended?.();
}

describe("voice language", () => {
  it("speaks in the selected language (en, es, pt)", () => {
    expect(speechLangFor("en")).toEqual({ locale: "en-US", remote: "en" });
    expect(speechLangFor("es")).toEqual({ locale: "es-MX", remote: "es" });
    expect(speechLangFor("pt")).toEqual({ locale: "pt-BR", remote: "pt" });
  });
});

describe("pickVoice", () => {
  it("keeps trading-master's order: exact locale, then es-US/es-419 for Spanish, then the language", () => {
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

  it("prefers a natural/neural voice over a robotic one in the same tier", () => {
    expect(pickVoice(browserVoices, "en-US")?.name).toContain("Natural");
    const apple = [
      { lang: "pt-BR", name: "Luciana (Compact)" },
      { lang: "pt-BR", name: "Luciana" },
      { lang: "pt-BR", name: "Luciana (Enhanced)" },
    ];
    expect(pickVoice(apple, "pt-BR")?.name).toBe("Luciana (Enhanced)");
    expect(pickVoice([{ lang: "en_US", name: "eSpeak English" }, { lang: "en-US", name: "Google US English" }], "en-US")?.name).toBe("Google US English");
  });
});

describe("speak", () => {
  it("uses the lifelike funnel-speak voice first, with the page language and no voice id when none is set", async () => {
    const fetchMock = vi.fn(async () => audioResponse());
    vi.stubGlobal("fetch", fetchMock);
    const levels: number[] = [];
    const pending = speak("Hola, **soy Genio**.", "es", (level) => levels.push(level));
    await endPlayback();
    const result = await pending;

    expect(result).toEqual({ seconds: 2.5, via: "money-masteries", cancelled: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(SPEAK_URL);
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ text: "Hola, soy Genio.", lang: "es" });
    expect(synth.speak).not.toHaveBeenCalled();
    expect(levels.some((level) => level > 0)).toBe(true);
    expect(levels.at(-1)).toBe(0);
  });

  it("forwards VITE_MM_VOICE_ID as `voice` when set, like trading-master", async () => {
    vi.stubEnv("VITE_MM_VOICE_ID", "genio-voice");
    const fetchMock = vi.fn(async () => audioResponse());
    vi.stubGlobal("fetch", fetchMock);
    const pending = speak("Hello", "en");
    await endPlayback();
    await pending;
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.parse(String(init.body))).toEqual({ text: "Hello", lang: "en", voice: "genio-voice" });
  });

  it.each([
    ["a server error", async () => new Response("down", { status: 503 })],
    ["a network error", async () => Promise.reject(new TypeError("Failed to fetch"))],
    ["empty audio", async () => audioResponse(10)],
  ])("falls back to the most natural browser voice on %s", async (_label, reply) => {
    vi.stubGlobal("fetch", vi.fn(reply));
    const result = await speak("Hello there", "en");
    expect(result.via).toBe("browser");
    expect(spoken).toHaveLength(1);
    expect(spoken[0]!.lang).toBe("en-US");
    expect((spoken[0]!.voice as { name: string }).name).toContain("Natural");
  });

  it("falls back to the browser voice when the audio will not play", async () => {
    FakeAudio.playFails = true;
    vi.stubGlobal("fetch", vi.fn(async () => audioResponse()));
    const result = await speak("Olá", "pt");
    expect(result.via).toBe("browser");
    expect(spoken[0]!.lang).toBe("pt-BR");
  });

  it("uses only the browser voice when no funnel-speak URL is configured", async () => {
    vi.stubEnv("VITE_MM_SPEAK_URL", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await speak("Hola", "es");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.via).toBe("browser");
    expect((spoken[0]!.voice as { name: string }).name).toBe("Google español de Estados Unidos");
  });

  it("stopSpeaking cancels a line still downloading, so it never plays and never falls back", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))),
      ),
    );
    const pending = speak("First line", "en");
    stopSpeaking();
    const result = await pending;
    expect(result.cancelled).toBe(true);
    expect(FakeAudio.last).toBeNull();
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it("stopSpeaking stops audio that is playing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => audioResponse()));
    const pending = speak("Long line", "en");
    await vi.waitFor(() => expect(FakeAudio.last?.paused).toBe(false));
    stopSpeaking();
    const result = await pending;
    expect(result).toMatchObject({ via: "money-masteries", cancelled: true });
    expect(FakeAudio.last!.paused).toBe(true);
  });

  it("counts as supported when only the lifelike voice is available", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("fetch", vi.fn());
    expect(voiceSupported()).toBe(true);
  });
});

describe("build config", () => {
  it.each(["rei", "commerce", "development"])("bakes the funnel-speak URL into --mode %s builds", (mode) => {
    vi.stubEnv("VITE_MM_SPEAK_URL", "");
    const resolved = typeof config === "function" ? config({ mode, command: "build" }) : config;
    expect(DEFAULT_SPEAK_URL).toBe(SPEAK_URL);
    expect((resolved as { define: Record<string, string> }).define["import.meta.env.VITE_MM_SPEAK_URL"]).toBe(JSON.stringify(SPEAK_URL));
  });
});

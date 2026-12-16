"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { GROK_VOICE, cacheKey, synthesize } = require("../speak");

test("strips markdown and prefers Grok eve when the key is set", async () => {
  const calls = [];
  const cache = new Map();
  const result = await synthesize({
    text: "**Hello** [desk](https://example.com)",
    lang: "en",
    voice: "voice1",
    env: { XAI_API_KEY: "test-key", ELEVENLABS_API_KEY: "el-key" },
    cache,
    fetchImpl: async (url, init) => {
      calls.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization });
      return { ok: true, arrayBuffer: async () => Buffer.alloc(240, 1) };
    },
    elevenLabs: async () => {
      throw new Error("eleven should not run");
    },
  });
  assert.equal(result.provider, "grok");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.x.ai/v1/tts");
  assert.equal(calls[0].auth, "Bearer test-key");
  assert.equal(calls[0].body.voice_id, GROK_VOICE);
  assert.equal(calls[0].body.language, "en");
  assert.equal(calls[0].body.text_normalization, true);
  assert.equal(calls[0].body.text, "Hello desk");
  assert.equal(calls[0].body.voice_id, "eve");
});

test("reuses audio for the same text and voice", async () => {
  let fetches = 0;
  const cache = new Map();
  const input = {
    text: "Same line.",
    lang: "en",
    voice: "eve",
    env: { XAI_API_KEY: "test-key" },
    cache,
    fetchImpl: async () => {
      fetches += 1;
      return { ok: true, arrayBuffer: async () => Buffer.alloc(240, 2) };
    },
  };
  const first = await synthesize(input);
  const second = await synthesize(input);
  assert.equal(fetches, 1);
  assert.equal(second.cached, true);
  assert.equal(cacheKey("Same line.", "grok:eve:en"), cacheKey("Same line.", "grok:eve:en"));
  assert.equal(first.audio.length, second.audio.length);
});

test("falls back to ElevenLabs only when XAI_API_KEY is absent", async () => {
  let eleven = 0;
  const result = await synthesize({
    text: "Fallback line.",
    lang: "es",
    voice: "voice2",
    env: { ELEVENLABS_API_KEY: "el-key" },
    cache: new Map(),
    fetchImpl: async () => {
      throw new Error("grok should not run");
    },
    elevenLabs: async (body) => {
      eleven += 1;
      assert.equal(body.lang, "es");
      assert.equal(body.voice, "voice2");
      return Buffer.alloc(240, 3);
    },
  });
  assert.equal(result.provider, "elevenlabs");
  assert.equal(eleven, 1);
});

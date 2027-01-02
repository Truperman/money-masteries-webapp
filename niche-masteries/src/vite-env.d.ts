/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** funnel-speak endpoint for Genio's lifelike voice (vite.config.ts supplies the default). */
  readonly VITE_MM_SPEAK_URL?: string;
  /** Optional voice id forwarded to funnel-speak as `voice`. Unset in trading-master and here. */
  readonly VITE_MM_VOICE_ID?: string;
}

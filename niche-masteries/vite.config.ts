import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, searchForWorkspaceRoot } from "vite";
import react from "@vitejs/plugin-react";

/* One codebase, two apps. `--mode rei` or `--mode commerce` picks the niche. */
const NICHES = {
  rei: { base: "/agents/rei/", outDir: "dist-rei" },
  commerce: { base: "/agents/commerce/", outDir: "dist-commerce" },
} as const;
type Niche = keyof typeof NICHES;

/* The partner-link config is shared with the static site and trading-master and lives outside this folder. */
const affiliateLinks = fileURLToPath(new URL("../assets/revamp/affiliate-links.js", import.meta.url));
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/*
 * Genio's lifelike voice: the same public funnel-speak trading-master uses (no key involved).
 * Builds run with --mode rei / --mode commerce, so a .env.production file would never load; the
 * default lives here instead and applies to dev, both builds and tests alike. A VITE_MM_SPEAK_URL
 * from the environment (the Dockerfile sets the same value) or a .env file still wins.
 */
export const DEFAULT_SPEAK_URL = "https://money-masteries-webapp-genie-production.up.railway.app/funnel-speak";

export default defineConfig(({ mode }) => {
  const niche: Niche = mode === "commerce" ? "commerce" : "rei";
  const { base, outDir } = NICHES[niche];
  const env = loadEnv(mode, here("."), "VITE_");
  const speakUrl = (env.VITE_MM_SPEAK_URL ?? "").trim() || DEFAULT_SPEAK_URL;
  return {
    base,
    /* Each niche keeps its own index.html (title, description, canonical) in rei/ or commerce/. */
    root: here(`./${niche}`),
    publicDir: here("./public"),
    envDir: here("."),
    define: {
      "import.meta.env.VITE_NICHE": JSON.stringify(niche),
      "import.meta.env.VITE_MM_SPEAK_URL": JSON.stringify(speakUrl),
    },
    plugins: [react()],
    build: { outDir: here(`./${outDir}`), emptyOutDir: true },
    server: { host: "127.0.0.1", strictPort: true, fs: { allow: [searchForWorkspaceRoot(process.cwd()), affiliateLinks] } },
  };
});

import { fileURLToPath } from "node:url";
import { defineConfig, searchForWorkspaceRoot } from "vite";
import react from "@vitejs/plugin-react";

/* The partner-link config is shared with the static site and lives outside this folder. */
const affiliateLinks = fileURLToPath(new URL("../assets/revamp/affiliate-links.js", import.meta.url));

export default defineConfig({
  base: "/trading-master/",
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5173, strictPort: true, fs: { allow: [searchForWorkspaceRoot(process.cwd()), affiliateLinks] } },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
});

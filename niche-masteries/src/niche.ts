import { commerce } from "./content/commerce";
import { rei } from "./content/rei";
import type { Niche, NicheId } from "./content/types";

export const NICHES: Record<NicheId, Niche> = { rei, commerce };

/** Set at build time by vite.config.ts (`--mode rei` or `--mode commerce`). */
export function nicheId(value: unknown = import.meta.env.VITE_NICHE): NicheId {
  return value === "commerce" ? "commerce" : "rei";
}

export const NICHE: Niche = NICHES[nicheId()];

export function pathById(niche: Niche, id: string | null | undefined) {
  return niche.paths.find((path) => path.id === id) ?? null;
}

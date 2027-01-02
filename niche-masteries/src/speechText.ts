import type { Lang } from "./lang";

const VERSION_WORD: Record<Lang, string> = { en: "version ", es: "versión ", pt: "versão " };

/** Plain speech (same as trading-master). Markdown is read as words, not spoken as symbols. */
export function speechText(input: string, lang: Lang = "en"): string {
  return input
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>]/g, "")
    .replace(/\bv\.(?=\d)/g, VERSION_WORD[lang])
    .replace(/\s+/g, " ")
    .trim();
}

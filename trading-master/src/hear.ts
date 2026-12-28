import { COUNTRIES, countriesFor } from "./data";
import type { Lang } from "./lang";
import type { Budget, Experience, Goal, Market } from "./types";

export const GUIDE_STAGES = [
  "welcome",
  "enroll",
  "experience",
  "market",
  "budget",
  "country",
  "goal",
  "route",
  "checklist",
  "connect",
  "feed",
  "trade",
  "desk",
] as const;

export type GuideStage = (typeof GUIDE_STAGES)[number];

export type Heard =
  | { kind: "experience"; value: Experience }
  | { kind: "market"; value: Market }
  | { kind: "budget"; value: Budget }
  | { kind: "country"; value: string }
  | { kind: "goal"; value: Goal }
  | { kind: "advance" }
  | { kind: "email"; value: string }
  | { kind: "name"; value: string }
  | { kind: "miss" };

const ADVANCE = /^(ok|okay|yes|yeah|yep|next|done|continue|got it|let's go|lets go|sure|go on|i'm ready|im ready)$/i;
const ADVANCE_ES = /^(sí|si|listo|lista|siguiente|continuar|continúa|continua|sigue|vale|claro|dale|de acuerdo|vamos|ya|hecho|estoy listo|estoy lista)$/i;
const ADVANCE_PT = /^(sim|pronto|pronta|próximo|proximo|continuar|continua|claro|beleza|bora|vamos|feito|tá bom|ta bom|estou pronto|estou pronta)$/i;

export function hear(stage: GuideStage, transcript: string, lang: Lang = "en"): Heard {
  const text = transcript.trim();
  if (!text) return { kind: "miss" };
  const spoken = text.toLowerCase();

  if (stage === "enroll") {
    const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    if (email) return { kind: "email", value: email[0] };
    if (isAdvance(spoken, lang)) return { kind: "advance" };
    const name = text.replace(NAME_PREFIX[lang], "").trim();
    if (name.length >= 2) return { kind: "name", value: name.slice(0, 80) };
    return { kind: "miss" };
  }

  if (stage === "experience") {
    const value = matchExperience(spoken, lang);
    return value ? { kind: "experience", value } : { kind: "miss" };
  }
  if (stage === "market") {
    const value = matchMarket(spoken, lang);
    return value ? { kind: "market", value } : { kind: "miss" };
  }
  if (stage === "budget") {
    const value = matchBudget(spoken, lang);
    return value ? { kind: "budget", value } : { kind: "miss" };
  }
  if (stage === "country") {
    const value = matchCountry(spoken, lang);
    return value ? { kind: "country", value } : { kind: "miss" };
  }
  if (stage === "goal") {
    const value = matchGoal(spoken, lang);
    return value ? { kind: "goal", value } : { kind: "miss" };
  }

  if (isAdvance(spoken, lang)) return { kind: "advance" };
  return { kind: "miss" };
}

const NAME_PREFIX: Record<Lang, RegExp> = {
  en: /^(my name is|i am|i'm|it's|it is)\s+/i,
  es: /^(mi nombre es|me llamo|soy|yo soy)\s+/i,
  pt: /^(meu nome é|meu nome e|me chamo|eu sou|sou)\s+/i,
};

function isAdvance(spoken: string, lang: Lang): boolean {
  const clean = spoken.replace(/[.!?¡¿,]/g, "").trim();
  if (ADVANCE.test(clean)) return true;
  if (lang === "es") return ADVANCE_ES.test(clean);
  if (lang === "pt") return ADVANCE_PT.test(clean);
  return false;
}

function matchExperience(spoken: string, lang: Lang): Experience | null {
  if (lang === "es") {
    if (/(nuev[oa]|principiante|nunca he operado|empezando|apenas empiezo)/.test(spoken)) return "new";
    if (/(activ[oa]|activamente|todos los días|a diario|tiempo completo|ya opero)/.test(spoken)) return "active";
    if (/(algun[oa]s?|un poco|ya operé|he operado)/.test(spoken)) return "some";
  }
  if (lang === "pt") {
    if (/(iniciante|nov[oa]|nunca operei|começando|comecando)/.test(spoken)) return "new";
    if (/(ativ[oa]|ativamente|todo dia|todos os dias|tempo integral|já opero|ja opero)/.test(spoken)) return "active";
    if (/(algum[as]?|um pouco|já operei|ja operei)/.test(spoken)) return "some";
  }
  if (/\b(brand new|i'm new|i am new|beginner|never traded|just starting|\bnew\b)/.test(spoken)) return "new";
  if (/\b(actively|active|every day|regularly|full[- ]time|already trade)\b/.test(spoken)) return "active";
  if (/\b(some|a few|a bit|traded before|some trades)\b/.test(spoken)) return "some";
  return null;
}

function matchMarket(spoken: string, lang: Lang): Market | null {
  if (lang !== "en" && /(ambos|ambas|los dos|las dos|os dois|as duas|cripto y futuros|cripto e futuros|futuros y cripto|futuros e cripto)/.test(spoken)) return "both";
  if (/\bboth\b|crypto and futures|futures and crypto/.test(spoken)) return "both";
  if (/futur/.test(spoken)) return "futures";
  if (/crypto|cripto|bitcoin|spot/.test(spoken)) return "crypto";
  return null;
}

function matchBudget(spoken: string, lang: Lang): Budget | null {
  if (lang === "es") {
    if (/diez mil|o más/.test(spoken)) return "10k-plus";
    if (/dos mil/.test(spoken)) return "2k-10k";
    if (/(menos de|por debajo de).{0,12}(500|quinientos)/.test(spoken)) return "under-500";
    if (/quinientos/.test(spoken)) return "500-2k";
  }
  if (lang === "pt") {
    if (/dez mil|ou mais/.test(spoken)) return "10k-plus";
    if (/dois mil/.test(spoken)) return "2k-10k";
    if (/(menos de|abaixo de).{0,12}(500|quinhentos)/.test(spoken)) return "under-500";
    if (/quinhentos/.test(spoken)) return "500-2k";
  }
  if (/10[, .]?000|ten thousand|\b10k\b|or more/.test(spoken)) return "10k-plus";
  if (/2[, .]?000|two thousand|\b2k\b/.test(spoken)) return "2k-10k";
  if (/(under|less than|below|menos de|abaixo de|por debajo de).{0,12}(500|five hundred)/.test(spoken)) return "under-500";
  if (/500|five hundred/.test(spoken)) return "500-2k";
  return null;
}

function matchGoal(spoken: string, lang: Lang): Goal | null {
  if (lang === "es") {
    if (/(mezcla|un poco de todo|ambas cosas)/.test(spoken)) return "mix";
    if (/(independiente|por mi cuenta|yo mismo|yo misma|fondeo)/.test(spoken)) return "independent";
    if (/(aprender|proceso|estudiar|entender)/.test(spoken)) return "learn";
    if (/(copiar|seguir|\bbot\b)/.test(spoken)) return "copy";
  }
  if (lang === "pt") {
    if (/(mistura|um pouco de cada|as duas coisas)/.test(spoken)) return "mix";
    if (/(independente|por conta própria|por conta propria|sozinh[oa]|mesa proprietária)/.test(spoken)) return "independent";
    if (/(aprender|processo|estudar|entender)/.test(spoken)) return "learn";
    if (/(copiar|seguir|robô|robo|\bbot\b)/.test(spoken)) return "copy";
  }
  if (/\bmix\b|both goals|copy and/.test(spoken)) return "mix";
  if (/independent|on my own|by myself|\bprop\b/.test(spoken)) return "independent";
  if (/\blearn\b|process|study|understand/.test(spoken)) return "learn";
  if (/\bcopy\b|\bfollow\b|\bbot\b/.test(spoken)) return "copy";
  return null;
}

function matchCountry(spoken: string, lang: Lang): string | null {
  if (/\b(united states of america|united states|u\.s\.a\.|usa|america)\b/.test(spoken)) return "US";
  if (/\b(u\.s\.|us)\b/.test(spoken)) return "US";
  if (/(estados unidos|eeuu|ee\. ?uu\.|eua)/.test(spoken)) return "US";
  if (/\b(united kingdom|britain|england|uk)\b/.test(spoken)) return "GB";
  if (/(reino unido|inglaterra)/.test(spoken)) return "GB";
  if (/\b(uae|emirates)\b|emiratos|emirados/.test(spoken)) return "AE";
  const pool = lang === "en" ? COUNTRIES : [...countriesFor(lang), ...COUNTRIES];
  const ordered = [...pool].sort((a, b) => b.name.length - a.name.length);
  for (const country of ordered) {
    if (spoken.includes(country.name.toLowerCase())) return country.code;
  }
  return null;
}

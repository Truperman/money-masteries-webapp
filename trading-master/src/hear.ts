import { COUNTRIES } from "./data";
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

export function hear(stage: GuideStage, transcript: string): Heard {
  const text = transcript.trim();
  if (!text) return { kind: "miss" };
  const spoken = text.toLowerCase();

  if (stage === "enroll") {
    const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    if (email) return { kind: "email", value: email[0] };
    if (isAdvance(spoken)) return { kind: "advance" };
    const name = text.replace(/^(my name is|i am|i'm|it's|it is)\s+/i, "").trim();
    if (name.length >= 2) return { kind: "name", value: name.slice(0, 80) };
    return { kind: "miss" };
  }

  if (stage === "experience") {
    const value = matchExperience(spoken);
    return value ? { kind: "experience", value } : { kind: "miss" };
  }
  if (stage === "market") {
    const value = matchMarket(spoken);
    return value ? { kind: "market", value } : { kind: "miss" };
  }
  if (stage === "budget") {
    const value = matchBudget(spoken);
    return value ? { kind: "budget", value } : { kind: "miss" };
  }
  if (stage === "country") {
    const value = matchCountry(spoken);
    return value ? { kind: "country", value } : { kind: "miss" };
  }
  if (stage === "goal") {
    const value = matchGoal(spoken);
    return value ? { kind: "goal", value } : { kind: "miss" };
  }

  if (isAdvance(spoken)) return { kind: "advance" };
  return { kind: "miss" };
}

function isAdvance(spoken: string): boolean {
  return ADVANCE.test(spoken.replace(/[.!?]/g, "").trim());
}

function matchExperience(spoken: string): Experience | null {
  if (/\b(brand new|i'm new|i am new|beginner|never traded|just starting|\bnew\b)/.test(spoken)) return "new";
  if (/\b(actively|active|every day|regularly|full[- ]time|already trade)\b/.test(spoken)) return "active";
  if (/\b(some|a few|a bit|traded before|some trades)\b/.test(spoken)) return "some";
  return null;
}

function matchMarket(spoken: string): Market | null {
  if (/\bboth\b|crypto and futures|futures and crypto/.test(spoken)) return "both";
  if (/future/.test(spoken)) return "futures";
  if (/crypto|bitcoin|spot/.test(spoken)) return "crypto";
  return null;
}

function matchBudget(spoken: string): Budget | null {
  if (/10[, ]?000|ten thousand|\b10k\b|or more/.test(spoken)) return "10k-plus";
  if (/2[, ]?000|two thousand|\b2k\b/.test(spoken)) return "2k-10k";
  if (/(under|less than|below).{0,12}(500|five hundred)/.test(spoken)) return "under-500";
  if (/500|five hundred/.test(spoken)) return "500-2k";
  return null;
}

function matchGoal(spoken: string): Goal | null {
  if (/\bmix\b|both goals|copy and/.test(spoken)) return "mix";
  if (/independent|on my own|by myself|\bprop\b/.test(spoken)) return "independent";
  if (/\blearn\b|process|study|understand/.test(spoken)) return "learn";
  if (/\bcopy\b|\bfollow\b|\bbot\b/.test(spoken)) return "copy";
  return null;
}

function matchCountry(spoken: string): string | null {
  if (/\b(united states of america|united states|u\.s\.a\.|usa|america)\b/.test(spoken)) return "US";
  if (/\b(u\.s\.|us)\b/.test(spoken)) return "US";
  if (/\b(united kingdom|britain|england|uk)\b/.test(spoken)) return "GB";
  if (/\b(uae|emirates)\b/.test(spoken)) return "AE";
  const ordered = [...COUNTRIES].sort((a, b) => b.name.length - a.name.length);
  for (const country of ordered) {
    if (spoken.includes(country.name.toLowerCase())) return country.code;
  }
  return null;
}

import { PRODUCT_NAME } from "./genioConfig";
import { GOAL_DISCLAIMER } from "./format";
import { buildPlan, checklistFor, draftReady, sourceLinks } from "./recommend";
import type { Budget, CopySource, Experience, Goal, IntakeDraft, Market } from "./types";

/** The only student-facing sentence about AI billing. */
export const STUDENT_AI_LINE = "AI usage is billed separately based on what you use.";

/** Set a number to show a real slot count. Null hides the line. */
export const ONBOARDING_SLOTS_THIS_WEEK: number | null = null;

export const JOURNEY_KEY = "trading-master-journey-v1";

export type ChangeId = "time" | "quit" | "family" | "options";
export type RiskId = "careful" | "steady" | "swings";
export type CopyPick = "bot" | "manual" | "own";
export type ToolId = "tradingview" | "tradovate" | "ninjatrader" | "have";

export type Journey = {
  stepKey: string;
  change: ChangeId | null;
  experience: Experience | null;
  market: Market | null;
  country: string | null;
  state: string | null;
  budget: Budget | null;
  risk: RiskId | null;
  copy: CopyPick | null;
  apiTested: boolean;
  tool: ToolId | null;
  name: string;
  email: string;
};

export type JourneyStep = { key: string; kind: string; checkId?: string };

export function emptyJourney(): Journey {
  return {
    stepKey: "welcome",
    change: null,
    experience: null,
    market: null,
    country: null,
    state: null,
    budget: null,
    risk: null,
    copy: null,
    apiTested: false,
    tool: null,
    name: "",
    email: "",
  };
}

export const CHANGE_CHIPS: { id: ChangeId; title: string; detail: string }[] = [
  { id: "time", title: "More time with people I love", detail: "The number is a calendar, not a trophy." },
  { id: "quit", title: "Leave work I don't want", detail: "A reason to follow the setup all the way through." },
  { id: "family", title: "Take care of my family", detail: "The goal is care, and the desk is the path." },
  { id: "options", title: "More options, less pressure", detail: "Room to choose the next thing." },
];

export const RISK_CHIPS: { id: RiskId; title: string; detail: string }[] = [
  { id: "careful", title: "Keep it small", detail: "Size I can lose without it changing my month." },
  { id: "steady", title: "Steady, with a plan", detail: "I can follow a rule when a day goes red." },
  { id: "swings", title: "I can sit with swings", detail: "I already know a red week is part of this." },
];

export const COPY_CHIPS: { id: CopyPick; title: string; detail: string }[] = [
  { id: "bot", title: "David's bot", detail: "Follow the automated book on an account I open." },
  { id: "manual", title: "David's manual book", detail: "Follow the trades he places by hand." },
  { id: "own", title: "I'll trade it myself", detail: "Show the prop track. No copy feed on that account." },
];

export const TOOL_CHIPS: { id: ToolId; title: string; detail: string; linkKey: string | null }[] = [
  { id: "tradingview", title: "TradingView", detail: "Charts and alerts. A paid plan is needed for webhooks.", linkKey: "tradingview" },
  { id: "tradovate", title: "Tradovate", detail: "A futures broker many students start with.", linkKey: "tradovate" },
  { id: "ninjatrader", title: "NinjaTrader", detail: "Charts and order tools on your own account.", linkKey: "ninjatrader" },
  { id: "have", title: "I already have my charts", detail: "Keep what you use. We'll still show the route.", linkKey: null },
];

export const US_STATE_CHIPS: [string, string][] = [
  ["CA", "California"],
  ["TX", "Texas"],
  ["FL", "Florida"],
  ["NY", "New York"],
  ["IL", "Illinois"],
  ["WA", "Washington"],
  ["GA", "Georgia"],
  ["NC", "North Carolina"],
];

export const US_STATES: [string, string][] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
  ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["FL", "Florida"], ["GA", "Georgia"],
  ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"],
  ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"],
  ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"],
  ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"],
  ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
  ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
];

export const POPULAR_COUNTRIES = ["US", "CA", "GB", "AU", "SG", "AE", "BR", "DE"];

export function intakeFrom(journey: Journey): IntakeDraft {
  return {
    experience: journey.experience,
    market: journey.market,
    budget: journey.budget,
    country: journey.country,
    goal: journey.copy === "own" ? "independent" : journey.copy ? "copy" : null,
  };
}

export function copySourceFrom(journey: Journey): CopySource {
  return journey.copy === "manual" ? "manual" : "bot";
}

export function goalFrom(journey: Journey): Goal {
  return journey.copy === "own" ? "independent" : "copy";
}

export function buildSteps(journey: Journey): JourneyStep[] {
  const steps: JourneyStep[] = [
    { key: "welcome", kind: "welcome" },
    { key: "change", kind: "change" },
    { key: "experience", kind: "experience" },
    { key: "market", kind: "market" },
    { key: "country", kind: "country" },
  ];
  if (journey.country === "US") steps.push({ key: "state", kind: "state" });
  steps.push(
    { key: "size", kind: "size" },
    { key: "risk", kind: "risk" },
    { key: "copy", kind: "copy" },
    { key: "route", kind: "route" },
  );
  const draft = intakeFrom(journey);
  if (draftReady(draft)) {
    for (const item of checklistFor(buildPlan(draft), copySourceFrom(journey))) {
      steps.push({ key: `setup:${item.id}`, kind: "setup", checkId: item.id });
    }
  }
  steps.push(
    { key: "api", kind: "api" },
    { key: "tool", kind: "tool" },
    { key: "offer", kind: "offer" },
    { key: "celebrate", kind: "celebrate" },
  );
  return steps;
}

export function stepProgress(journey: Journey): { index: number; total: number; label: string; time: string; percent: number } {
  const steps = buildSteps(journey);
  const found = steps.findIndex((step) => step.key === journey.stepKey);
  const index = found < 0 ? 0 : found;
  const routeAt = Math.max(0, steps.findIndex((step) => step.kind === "route"));
  const step = steps[index];
  const inTail = step ? step.kind === "setup" || step.kind === "api" || step.kind === "tool" || step.kind === "offer" || step.kind === "celebrate" : false;
  const phase = inTail ? steps.slice(routeAt + 1) : steps.slice(0, routeAt + 1);
  const phaseIndex = Math.max(0, phase.findIndex((item) => item.key === step?.key));
  const remaining = Math.max(0, steps.length - index);
  const minutes = Math.max(1, Math.round((remaining * 40) / 60));
  const time = remaining <= 1 ? "Under a minute left" : `About ${minutes} min left`;
  return {
    index,
    total: steps.length,
    label: `Step ${phaseIndex + 1} of ${phase.length}`,
    time,
    percent: steps.length <= 1 ? 100 : (index / (steps.length - 1)) * 100,
  };
}

export type StageId = "setup" | "bot" | "master";

/** The three-part initiation: your setup, your trading bot, the Master Control Center. */
export function stageFor(kind: string): StageId {
  if (kind === "api" || kind === "tool") return "bot";
  if (kind === "offer" || kind === "celebrate") return "master";
  return "setup";
}

export function neighborKey(journey: Journey, direction: 1 | -1): string {
  const steps = buildSteps(journey);
  const index = Math.max(0, steps.findIndex((step) => step.key === journey.stepKey));
  const next = steps[Math.min(steps.length - 1, Math.max(0, index + direction))];
  return next?.key ?? journey.stepKey;
}

export function signupFor(checkId: string, source: CopySource): { label: string; linkKey: string } | null {
  if (checkId.startsWith("intl")) return sourceLinks("intl-crypto", source)[0] ?? null;
  if (checkId.startsWith("us")) return sourceLinks("us-crypto", source)[0] ?? null;
  if (checkId.startsWith("fut")) return sourceLinks("futures", source)[0] ?? null;
  if (checkId.startsWith("prop")) return sourceLinks("prop", source)[0] ?? null;
  return null;
}

export function signupName(label: string): string {
  return label.split("·")[0]?.trim() || "the venue";
}

export function spokenFor(kind: string, journey: Journey): string {
  if (kind === "welcome") {
    const who = journey.name.trim();
    const hello = who ? `Welcome back, ${who}.` : `Welcome to ${PRODUCT_NAME}.`;
    return `${hello} I'll ask one thing at a time, and every answer is a button. Our goal is to help you reach ten million dollars with copy trading and bots. That is a goal, not a promise. Trading can lose money.`;
  }
  if (kind === "change") return "What would hitting your ten million dollar goal change for you? Tap the closest chip.";
  if (kind === "experience") return "How long have you been around the markets? New, some trades, or active.";
  if (kind === "market") return "What should the desk cover? Crypto, futures, or both.";
  if (kind === "country") return "Which country is the account in? The route follows that answer. Tap a country, or search.";
  if (kind === "state") return "Which state? It stays on this device and only helps the setup notes.";
  if (kind === "size") return "What range can you put in an account without it hurting? This only changes the setup.";
  if (kind === "risk") return "How do you want risk to feel? Small, steady, or able to sit with swings.";
  if (kind === "copy") return "How do you want to follow? David's bot, his manual book, or trade it yourself.";
  if (kind === "route") return "Here is the route the rules picked for your country. It is a setup, not a promise of profit.";
  if (kind === "setup") return "One setup step. Open the signup if there is one, then tap I did it. If you get stuck, tap I'm stuck and I'll stay on this step.";
  if (kind === "api") return "Now your trading bot. It follows written rules, and it starts on paper. Genio, the bot for CME Micro Futures, is in Demo and paper validation. A read-only key lets the desk see a balance and trades. It cannot withdraw. This preview only pretends to connect, and it does not send the key anywhere.";
  if (kind === "tool") return "Pick the chart or broker tool you'll use. TradingView is the usual charts seat.";
  if (kind === "offer") return `You pay seventeen dollars to enroll. After that you only pay thirty percent when the copy trading profits, with a seventeen dollar minimum, until our share reaches one million. ${STUDENT_AI_LINE} ${GOAL_DISCLAIMER}`;
  return "You're in. The ten million is a goal, starting at zero. The desk is the next step.";
}

export function loadJourney(): Journey {
  try {
    const raw = localStorage.getItem(JOURNEY_KEY);
    if (!raw) return emptyJourney();
    const parsed = JSON.parse(raw) as Partial<Journey>;
    const journey = { ...emptyJourney(), ...parsed, stepKey: parsed.stepKey || "welcome" };
    const steps = buildSteps(journey);
    if (!steps.some((step) => step.key === journey.stepKey)) journey.stepKey = "welcome";
    return journey;
  } catch {
    return emptyJourney();
  }
}

export function saveJourney(journey: Journey): void {
  localStorage.setItem(JOURNEY_KEY, JSON.stringify(journey));
}

export function advance(journey: Journey, patch: Partial<Journey>): Journey {
  const next = { ...journey, ...patch };
  const steps = buildSteps(next);
  const index = Math.max(0, steps.findIndex((step) => step.key === journey.stepKey));
  next.stepKey = steps[Math.min(steps.length - 1, index + 1)]?.key ?? journey.stepKey;
  return next;
}

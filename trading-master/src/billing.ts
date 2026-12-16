/** Copy-trading share and AI-usage math. Pure, so the desk and the admin report stay identical.
 *  PROGRAM_TOTAL is Money Masteries' share cap, not a debt. STUDENT_GOAL is the student's own target. */

export const PROGRAM_TOTAL = 1_000_000;
export const STUDENT_GOAL = 10_000_000;
export const ENROLL_FEE = 17;
export const MONTHLY_FLOOR = 17;
export const PROFIT_SHARE = 0.3;
export const DEFAULT_AI_MARKUP = 2;
/** Sample stand-in for a metered voice minute. Not an invoice from ElevenLabs. */
export const SAMPLE_VOICE_USD_PER_MINUTE = 0.08;

export function shareAmount(monthlyBotProfit: number): number {
  if (!Number.isFinite(monthlyBotProfit) || monthlyBotProfit <= 0) return 0;
  return Math.round(monthlyBotProfit * PROFIT_SHARE);
}

export type ProgramBillParts = {
  profit: number;
  share: number;
  uncapped: number;
  billed: number;
  cappedByBalance: boolean;
};

/** This month's copy-trading share: the higher of $17 and 30% of copy-feed profit, capped by share still available. */
export function programBillParts(monthlyBotProfit: number, remaining: number): ProgramBillParts {
  const profit = Number.isFinite(monthlyBotProfit) ? monthlyBotProfit : 0;
  const share = shareAmount(profit);
  const uncapped = Math.max(MONTHLY_FLOOR, share);
  const left = Math.max(0, Math.round(Number.isFinite(remaining) ? remaining : 0));
  const billed = Math.min(left, uncapped);
  return { profit, share, uncapped, billed, cappedByBalance: left < uncapped };
}

export function programBill(monthlyBotProfit: number, remaining: number): number {
  return programBillParts(monthlyBotProfit, remaining).billed;
}

export function voiceCost(seconds: number): number {
  const safe = Number.isFinite(seconds) ? Math.max(seconds, 1) : 1;
  const raw = (safe / 60) * SAMPLE_VOICE_USD_PER_MINUTE;
  return Math.max(0.01, Math.round(raw * 100) / 100);
}

export type UsageTotals = { cost: number; billed: number; margin: number };

export function usageTotals(costs: number[], markup: number): UsageTotals {
  const cost = round2(costs.reduce((sum, value) => sum + (Number.isFinite(value) ? Math.max(0, value) : 0), 0));
  const multiplier = Number.isFinite(markup) && markup > 0 ? markup : DEFAULT_AI_MARKUP;
  const billed = round2(cost * multiplier);
  return { cost, billed, margin: round2(billed - cost) };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

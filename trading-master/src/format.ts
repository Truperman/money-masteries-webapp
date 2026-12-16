import { MONTHLY_FLOOR, SHARE_CAP, programBillParts } from "./billing";

export { DEFAULT_AI_MARKUP, ENROLL_FEE, MONTHLY_FLOOR, PROFIT_GOAL, PROFIT_SHARE, PROGRAM_TOTAL, SHARE_CAP } from "./billing";

export const GOAL_DISCLAIMER =
  "A goal, not a promise. Trading involves risk of loss; past or sample results don't guarantee future results.";

export function money(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function moneyExact(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function signedMoney(amount: number): string {
  const body = money(Math.abs(amount));
  if (amount > 0) return `+${body}`;
  if (amount < 0) return `−${body}`;
  return body;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function programPaid(payments: { amount: number; kind: string }[]): number {
  return payments
    .filter((payment) => payment.kind !== "enrollment" && payment.kind !== "usage")
    .reduce((sum, payment) => sum + payment.amount, 0);
}

export function remainingOf(payments: { amount: number; kind: string }[]): number {
  return Math.max(0, SHARE_CAP - programPaid(payments));
}

export function programBillCopy(monthlyProfit: number, remaining: number, sample: boolean): string {
  const parts = programBillParts(monthlyProfit, remaining);
  const source = sample ? "sample copy trading" : "copy trading";
  if (remaining <= 0) {
    return "Our $1,000,000 share cap is already reached, so there is no program payment this month. You keep 100%.";
  }
  const after = Math.max(0, Math.round(remaining) - parts.billed);
  if (parts.cappedByCap) {
    return `The higher of ${money(MONTHLY_FLOOR)} and 30% of this month's ${source} profit is ${money(parts.uncapped)}. ${money(remaining)} is all that remains under the $1,000,000 cap, so this payment is ${money(parts.billed)} and reaches the cap. After that you keep 100%.`;
  }
  if (monthlyProfit < 0) {
    return `This month the ${source} is down ${money(Math.abs(monthlyProfit))}. There is no profit, so the program payment is the ${money(MONTHLY_FLOOR)} floor. ${money(parts.billed)} counts toward the $1,000,000 cap. ${money(after)} of cap room would remain after it.`;
  }
  if (monthlyProfit === 0) {
    return `No ${source} profit is on file this month. The program payment is the ${money(MONTHLY_FLOOR)} floor. ${money(parts.billed)} counts toward the $1,000,000 cap. ${money(after)} of cap room would remain after it.`;
  }
  const relation =
    parts.share > MONTHLY_FLOOR
      ? `above the ${money(MONTHLY_FLOOR)} floor`
      : parts.share === MONTHLY_FLOOR
        ? `the same as the ${money(MONTHLY_FLOOR)} floor`
        : `under the ${money(MONTHLY_FLOOR)} floor, so the floor is the bill`;
  return `This month the ${source} made ${money(monthlyProfit)}. 30% of that is ${money(parts.share)}, ${relation}. The program payment is ${money(parts.billed)}, counted toward the $1,000,000 cap. ${money(after)} of cap room would remain after it. Prepay is allowed and also counts toward the cap.`;
}

/** Accept only http(s) hrefs. Anything else falls back to a harmless placeholder. */
export function safeUrl(value: string | undefined): string {
  const fallback = "https://example.com";
  if (!value) return fallback;
  try {
    const url = new URL(value.trim());
    if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
  } catch {
    return fallback;
  }
  return fallback;
}

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/** Illustrative walk from 0 toward `pnl`. Not a market series. */
export function equityCurve(seed: number, pnl: number, points = 36): number[] {
  let state = Math.abs(seed) % 2147483646 || 1;
  const noise: number[] = [];
  for (let index = 0; index < points; index += 1) {
    state = (state * 48271) % 2147483647;
    noise.push(state / 2147483647 - 0.5);
  }
  let acc = 0;
  const walk = noise.map((n) => (acc += n));
  const start = walk[0] ?? 0;
  const end = walk[walk.length - 1] ?? 0;
  const span = end - start || 1;
  return walk.map((value, index) => {
    const t = index / (points - 1);
    const base = pnl * t;
    const wiggle = ((value - start) / span - t) * Math.max(Math.abs(pnl) * 0.35, 180);
    return Math.round((base + wiggle) * 100) / 100;
  });
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

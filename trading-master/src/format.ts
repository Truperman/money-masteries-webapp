import { MONTHLY_FLOOR, PROGRAM_TOTAL, STUDENT_GOAL, programBillParts } from "./billing";

export { DEFAULT_AI_MARKUP, ENROLL_FEE, MONTHLY_FLOOR, PROFIT_SHARE, PROGRAM_TOTAL, STUDENT_GOAL } from "./billing";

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
  return Math.max(0, PROGRAM_TOTAL - programPaid(payments));
}

export function programBillCopy(monthlyProfit: number, remaining: number, sample: boolean): string {
  const parts = programBillParts(monthlyProfit, remaining);
  const source = sample ? "sample copy feed" : "copy feed";
  const goal = `The ${money(STUDENT_GOAL)} figure is the student's own goal. Results are not guaranteed.`;
  if (remaining <= 0) {
    return `Money Masteries' ${money(PROGRAM_TOTAL)} share cap for this student is reached, so there is no copy-trading share this month. ${goal}`;
  }
  const after = Math.max(0, Math.round(remaining) - parts.billed);
  if (parts.cappedByBalance) {
    return `The higher of ${money(MONTHLY_FLOOR)} and 30% of this month's ${source} profit is ${money(parts.uncapped)}. ${money(remaining)} of the share cap is still open, so this month's share is ${money(parts.billed)} and reaches the ${money(PROGRAM_TOTAL)} cap. ${goal}`;
  }
  if (monthlyProfit < 0) {
    return `This month the ${source} is down ${money(Math.abs(monthlyProfit))}. The 30% share of profit is ${money(0)}, so the bill is the ${money(MONTHLY_FLOOR)} floor. ${money(after)} of the ${money(PROGRAM_TOTAL)} share cap would still be open after it. ${goal}`;
  }
  if (monthlyProfit === 0) {
    return `No ${source} profit is on file this month. 30% of that is ${money(0)}, under the ${money(MONTHLY_FLOOR)} floor, so the bill is ${money(parts.billed)}. ${money(after)} of the ${money(PROGRAM_TOTAL)} share cap would still be open after it. ${goal}`;
  }
  const relation =
    parts.share > MONTHLY_FLOOR
      ? `above the ${money(MONTHLY_FLOOR)} floor`
      : parts.share === MONTHLY_FLOOR
        ? `the same as the ${money(MONTHLY_FLOOR)} floor`
        : `under the ${money(MONTHLY_FLOOR)} floor, so the floor is the bill`;
  return `This month the ${source} made ${money(monthlyProfit)}. 30% of that is ${money(parts.share)}, ${relation}. This month's copy-trading share is ${money(parts.billed)}. ${money(after)} of Money Masteries' ${money(PROGRAM_TOTAL)} share cap would still be open after it. ${goal}`;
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

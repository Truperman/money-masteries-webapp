/** The Ecommerce Mastery margin validator. Pure, so the page and the tests agree. */
export type MarginInput = { price: number; cost: number; shipping: number; fees: number; returns: number; ads: number };
export type MarginResult = { costs: number; profit: number; margin: number; verdict: "go" | "thin" | "loss"; profitText: string; marginText: string };

const num = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);
const round2 = (value: number) => Math.round(value * 100) / 100;

/** Net profit = price − product − shipping − fees% − returns% − ad cost per sale. Go at 20% or more. */
export function marginCheck(input: MarginInput): MarginResult {
  const price = num(input.price);
  const percent = (num(input.fees) + num(input.returns)) / 100;
  const costs = round2(num(input.cost) + num(input.shipping) + num(input.ads) + price * percent);
  const profit = round2(price - costs);
  const margin = price > 0 ? Math.round((profit / price) * 1000) / 10 : 0;
  const verdict = profit <= 0 ? "loss" : margin >= 20 ? "go" : "thin";
  const sign = profit < 0 ? "−" : "";
  return { costs, profit, margin, verdict, profitText: `${sign}$${Math.abs(profit).toFixed(2)}`, marginText: `${margin.toFixed(1)}%` };
}

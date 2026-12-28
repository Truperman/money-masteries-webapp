import { MONTHLY_FLOOR, SHARE_CAP, programBillParts } from "./billing";
import { localeFor, translator, type Lang } from "./lang";

export { DEFAULT_AI_MARKUP, ENROLL_FEE, MONTHLY_FLOOR, PROFIT_GOAL, PROFIT_SHARE, PROGRAM_TOTAL, SHARE_CAP } from "./billing";

export function goalDisclaimer(lang: Lang = "en"): string {
  return translator(lang)(
    "A goal, not a promise. Trading involves risk of loss; past or sample results don't guarantee future results.",
    "Una meta, no una promesa. El trading implica riesgo de pérdida; los resultados pasados o de muestra no garantizan resultados futuros.",
    "Uma meta, não uma promessa. O trading envolve risco de perda; resultados passados ou de amostra não garantem resultados futuros.",
  );
}

export const GOAL_DISCLAIMER = goalDisclaimer("en");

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

export function formatDate(iso: string, lang: Lang = "en"): string {
  return new Intl.DateTimeFormat(localeFor(lang), {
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

export function programBillCopy(monthlyProfit: number, remaining: number, sample: boolean, lang: Lang = "en"): string {
  const t = translator(lang);
  const parts = programBillParts(monthlyProfit, remaining);
  const source = sample
    ? t("sample copy trading", "copia de operaciones de muestra", "cópia de operações de amostra")
    : t("copy trading", "copia de operaciones", "cópia de operações");
  if (remaining <= 0) {
    return t(
      "Our $1,000,000 share cap is already reached, so there is no program payment this month. You keep 100%.",
      "Ya se alcanzó nuestro tope de $1,000,000, así que este mes no hay pago del programa. Te quedas con el 100%.",
      "Nosso teto de $1,000,000 já foi atingido, então não há pagamento do programa este mês. Você fica com 100%.",
    );
  }
  const after = Math.max(0, Math.round(remaining) - parts.billed);
  const floor = money(MONTHLY_FLOOR);
  if (parts.cappedByCap) {
    return t(
      `The higher of ${floor} and 30% of this month's ${source} profit is ${money(parts.uncapped)}. ${money(remaining)} is all that remains under the $1,000,000 cap, so this payment is ${money(parts.billed)} and reaches the cap. After that you keep 100%.`,
      `Lo mayor entre ${floor} y el 30% de la ganancia de ${source} de este mes es ${money(parts.uncapped)}. Bajo el tope de $1,000,000 solo quedan ${money(remaining)}, así que este pago es de ${money(parts.billed)} y alcanza el tope. Después te quedas con el 100%.`,
      `O maior valor entre ${floor} e 30% do lucro de ${source} deste mês é ${money(parts.uncapped)}. Só restam ${money(remaining)} abaixo do teto de $1,000,000, então este pagamento é de ${money(parts.billed)} e atinge o teto. Depois disso você fica com 100%.`,
    );
  }
  const capLine = t(
    `${money(parts.billed)} counts toward the $1,000,000 cap. ${money(after)} of cap room would remain after it.`,
    `${money(parts.billed)} cuenta para el tope de $1,000,000. Después quedarían ${money(after)} de margen bajo el tope.`,
    `${money(parts.billed)} conta para o teto de $1,000,000. Depois sobrariam ${money(after)} de margem até o teto.`,
  );
  if (monthlyProfit < 0) {
    return t(
      `This month the ${source} is down ${money(Math.abs(monthlyProfit))}. There is no profit, so the program payment is the ${floor} floor. ${capLine}`,
      `Este mes el ${source} va abajo ${money(Math.abs(monthlyProfit))}. No hay ganancia, así que el pago del programa es el mínimo de ${floor}. ${capLine}`,
      `Este mês o ${source} está ${money(Math.abs(monthlyProfit))} abaixo. Não há lucro, então o pagamento do programa é o mínimo de ${floor}. ${capLine}`,
    );
  }
  if (monthlyProfit === 0) {
    return t(
      `No ${source} profit is on file this month. The program payment is the ${floor} floor. ${capLine}`,
      `Este mes no hay ganancia de ${source} registrada. El pago del programa es el mínimo de ${floor}. ${capLine}`,
      `Não há lucro de ${source} registrado este mês. O pagamento do programa é o mínimo de ${floor}. ${capLine}`,
    );
  }
  const relation =
    parts.share > MONTHLY_FLOOR
      ? t(`above the ${floor} floor`, `por encima del mínimo de ${floor}`, `acima do mínimo de ${floor}`)
      : parts.share === MONTHLY_FLOOR
        ? t(`the same as the ${floor} floor`, `igual al mínimo de ${floor}`, `igual ao mínimo de ${floor}`)
        : t(
            `under the ${floor} floor, so the floor is the bill`,
            `por debajo del mínimo de ${floor}, así que se cobra el mínimo`,
            `abaixo do mínimo de ${floor}, então a cobrança é o mínimo`,
          );
  return t(
    `This month the ${source} made ${money(monthlyProfit)}. 30% of that is ${money(parts.share)}, ${relation}. The program payment is ${money(parts.billed)}, counted toward the $1,000,000 cap. ${money(after)} of cap room would remain after it. Prepay is allowed and also counts toward the cap.`,
    `Este mes el ${source} ganó ${money(monthlyProfit)}. El 30% de eso es ${money(parts.share)}, ${relation}. El pago del programa es de ${money(parts.billed)} y cuenta para el tope de $1,000,000. Después quedarían ${money(after)} de margen bajo el tope. Puedes pagar por adelantado y eso también cuenta para el tope.`,
    `Este mês o ${source} rendeu ${money(monthlyProfit)}. 30% disso é ${money(parts.share)}, ${relation}. O pagamento do programa é de ${money(parts.billed)} e conta para o teto de $1,000,000. Depois sobrariam ${money(after)} de margem até o teto. Você pode pagar adiantado, e isso também conta para o teto.`,
  );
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

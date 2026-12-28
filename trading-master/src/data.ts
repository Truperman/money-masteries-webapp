import { PROGRAM_TOTAL, SAMPLE_VOICE_USD_PER_MINUTE, programBill } from "./billing";
import { hashString } from "./format";
import { localeFor, translator, type Lang } from "./lang";
import type { IntakeDraft, LinkField, Payment, Student, UsageEvent } from "./types";

/**
 * Partner links: Tradovate, NinjaTrader, Kraken, Interactive Brokers (IBKR) and Tradeify live only in
 * assets/revamp/affiliate-links.js (read through affiliateLinks.ts). The other venues below start empty;
 * the admin preview edits them in this browser. An empty or stand-in link shows as pending and never
 * opens a generic signup page.
 * SEAM: P&L figures are fictional. A later daily job can fill the same student fields
 * from read-only exchange adapters (Bitget, Kraken, Coinbase; Tradovate stub).
 */

export const COUNTRIES: { code: string; name: string }[] = [
  ["AE", "United Arab Emirates"],
  ["AR", "Argentina"],
  ["AT", "Austria"],
  ["AU", "Australia"],
  ["BE", "Belgium"],
  ["BR", "Brazil"],
  ["CA", "Canada"],
  ["CH", "Switzerland"],
  ["CL", "Chile"],
  ["CO", "Colombia"],
  ["CZ", "Czechia"],
  ["DE", "Germany"],
  ["DK", "Denmark"],
  ["ES", "Spain"],
  ["FI", "Finland"],
  ["FR", "France"],
  ["GB", "United Kingdom"],
  ["GR", "Greece"],
  ["HK", "Hong Kong"],
  ["HU", "Hungary"],
  ["ID", "Indonesia"],
  ["IE", "Ireland"],
  ["IL", "Israel"],
  ["IN", "India"],
  ["IT", "Italy"],
  ["JP", "Japan"],
  ["KE", "Kenya"],
  ["KR", "South Korea"],
  ["MX", "Mexico"],
  ["MY", "Malaysia"],
  ["NG", "Nigeria"],
  ["NL", "Netherlands"],
  ["NO", "Norway"],
  ["NZ", "New Zealand"],
  ["PE", "Peru"],
  ["PH", "Philippines"],
  ["PL", "Poland"],
  ["PT", "Portugal"],
  ["RO", "Romania"],
  ["SA", "Saudi Arabia"],
  ["SE", "Sweden"],
  ["SG", "Singapore"],
  ["TH", "Thailand"],
  ["TR", "Turkey"],
  ["TW", "Taiwan"],
  ["UA", "Ukraine"],
  ["US", "United States"],
  ["VN", "Vietnam"],
  ["ZA", "South Africa"],
]
  .map(([code, name]) => ({ code, name }))
  .sort((a, b) => a.name.localeCompare(b.name));

const regionNames = new Map<Lang, Intl.DisplayNames | null>();

function localRegionName(code: string, lang: Lang): string | null {
  if (!regionNames.has(lang)) {
    try {
      regionNames.set(lang, new Intl.DisplayNames([localeFor(lang)], { type: "region" }));
    } catch {
      regionNames.set(lang, null);
    }
  }
  try {
    const name = regionNames.get(lang)?.of(code);
    return name && name !== code ? name : null;
  } catch {
    return null;
  }
}

export function countryName(code: string | null | undefined, lang: Lang = "en"): string {
  if (!code) return translator(lang)("your country", "tu país", "seu país");
  const english = COUNTRIES.find((country) => country.code === code)?.name ?? code;
  if (lang === "en") return english;
  return localRegionName(code, lang) ?? english;
}

/** COUNTRIES with names in the given language, sorted in that language. */
export function countriesFor(lang: Lang = "en"): { code: string; name: string }[] {
  if (lang === "en") return COUNTRIES;
  const locale = localeFor(lang);
  return COUNTRIES.map((country) => ({ code: country.code, name: countryName(country.code, lang) })).sort((a, b) =>
    a.name.localeCompare(b.name, locale),
  );
}

export const DEFAULT_LINKS: Record<string, string> = {
  bitgetBot: "",
  bitgetManual: "",
  bybit: "",
  bingx: "",
  coinbase: "",
  traderspostBot: "",
  traderspostManual: "",
  tradingview: "",
  apex: "",
  topstep: "",
  myfundedfutures: "",
  takeprofittrader: "",
};

export function linkFieldsFor(lang: Lang = "en"): LinkField[] {
  const t = translator(lang);
  const intl = t("International crypto", "Cripto internacional", "Cripto internacional");
  const us = t("US crypto", "Cripto en EE. UU.", "Cripto nos EUA");
  const futures = t("Futures", "Futuros", "Futuros");
  const prop = t("Prop firms · independent only", "Firmas de fondeo · solo independiente", "Mesas proprietárias · só independente");
  const bot = t("David's bot", "bot de David", "robô do David");
  const manual = t("David manual", "David manual", "David manual");
  const portfolio = t("Bitget private portfolio", "Portafolio privado de Bitget", "Portfólio privado da Bitget");
  const strategy = t("TradersPost strategy", "Estrategia de TradersPost", "Estratégia da TradersPost");
  return [
    { key: "bitgetBot", label: `${portfolio} · ${bot}`, group: intl },
    { key: "bitgetManual", label: `${portfolio} · ${manual}`, group: intl },
    { key: "bybit", label: t("Bybit private mode (alternate)", "Modo privado de Bybit (alternativa)", "Modo privado da Bybit (alternativa)"), group: intl },
    { key: "bingx", label: t("BingX private copy (alternate)", "Copia privada de BingX (alternativa)", "Cópia privada da BingX (alternativa)"), group: intl },
    { key: "coinbase", label: "Coinbase", group: us },
    { key: "traderspostBot", label: `${strategy} · ${bot}`, group: us },
    { key: "traderspostManual", label: `${strategy} · ${manual}`, group: us },
    { key: "tradingview", label: "TradingView", group: futures },
    { key: "apex", label: "Apex Trader Funding", group: prop },
    { key: "topstep", label: "Topstep", group: prop },
    { key: "myfundedfutures", label: "MyFundedFutures", group: prop },
    { key: "takeprofittrader", label: "Take Profit Trader", group: prop },
  ];
}

export const LINK_FIELDS: LinkField[] = linkFieldsFor("en");

function monthName(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(localeFor(lang), { month: "long", timeZone: "UTC" }).format(new Date(iso));
}

/** Payment notes are stored in English. This shows them in the reader's language. */
export function paymentNoteFor(payment: Payment, lang: Lang = "en"): string {
  const note = payment.note;
  if (lang === "en") return note;
  const t = translator(lang);
  const preview = / · preview/.test(note);
  if (/^Enrollment · preview, no charge$/.test(note)) return t(note, "Inscripción · vista previa, sin cargo", "Inscrição · prévia, sem cobrança");
  if (/^Enrollment$/.test(note)) return t(note, "Inscripción", "Inscrição");
  if (/^Extra prepay( · preview)?$/.test(note)) {
    const base = t("Extra prepay", "Prepago extra", "Pré-pagamento extra");
    return preview ? `${base} · ${t("preview", "vista previa", "prévia")}` : base;
  }
  if (/^Program month · preview$/.test(note)) return t(note, "Mes del programa · vista previa", "Mês do programa · prévia");
  if (/^\w+ program bill$/.test(note)) {
    const month = monthName(payment.at, lang);
    return t(note, `Cargo del programa de ${month}`, `Cobrança do programa de ${month}`);
  }
  if (/^\w+ minimum$/.test(note)) {
    const month = monthName(payment.at, lang);
    return t(note, `Mínimo de ${month}`, `Mínimo de ${month}`);
  }
  return note;
}

/** Usage details are stored in English. This shows them in the reader's language. */
export function usageDetailFor(event: UsageEvent, lang: Lang = "en"): string {
  const detail = event.detail;
  if (lang === "en") return detail;
  const t = translator(lang);
  const voice = detail.match(/^Voice · (\d+(?:\.\d+)?) min · sample (\$[\d.]+)\/min$/);
  if (voice) return t(detail, `Voz · ${voice[1]} min · muestra ${voice[2]}/min`, `Voz · ${voice[1]} min · amostra ${voice[2]}/min`);
  if (detail === "Chat · sample token cost") return t(detail, "Chat · costo de tokens de muestra", "Chat · custo de tokens de amostra");
  if (detail === "Metered tool · sample") return t(detail, "Herramienta medida · muestra", "Ferramenta medida · amostra");
  return detail
    .replace(/^Voice\b/, t("Voice", "Voz", "Voz"))
    .replace(/^Chat\b/, "Chat")
    .replace(/^Metered tool\b/, t("Metered tool", "Herramienta medida", "Ferramenta medida"))
    .replace(/\bsample\b/g, t("sample", "muestra", "amostra"))
    .replace(/\bpreview\b/g, t("preview", "vista previa", "prévia"));
}

function pay(id: string, at: string, amount: number, kind: Payment["kind"], note: string): Payment {
  return { id, at, amount, kind, note };
}

export const emptyDraft = (): IntakeDraft => ({
  experience: null,
  market: null,
  budget: null,
  country: null,
  goal: null,
});

function rawStudents(): Array<Omit<Student, "usage" | "connected" | "firstTrade">> {
  return [
    {
      id: "maya",
      sample: true,
      name: "Maya Chen",
      email: "maya.chen@sample.tradingmaster.test",
      country: "SG",
      experience: "active",
      market: "crypto",
      budget: "10k-plus",
      goal: "copy",
      copySource: "bot",
      pnl: 18420,
      monthlyProfit: 4200,
      intakeComplete: true,
      checklist: { "intl-1": true, "intl-2": true, "intl-3": true },
      payments: [
        pay("maya-e", "2026-09-02T12:00:00Z", 17, "enrollment", "Enrollment"),
        pay("maya-1", "2026-09-02T12:00:00Z", 19, "program", "September minimum"),
        pay("maya-2", "2026-10-02T12:00:00Z", 19, "program", "October minimum"),
        pay("maya-3", "2026-11-02T12:00:00Z", 19, "program", "November minimum"),
      ],
    },
    {
      id: "andre",
      sample: true,
      name: "Andre Silva",
      email: "andre.silva@sample.tradingmaster.test",
      country: "BR",
      experience: "some",
      market: "crypto",
      budget: "2k-10k",
      goal: "mix",
      copySource: "manual",
      pnl: 4200,
      monthlyProfit: 900,
      intakeComplete: true,
      checklist: { "intl-1": true, "intl-2": true },
      payments: [
        pay("andre-e", "2026-08-14T12:00:00Z", 17, "enrollment", "Enrollment"),
        pay("andre-1", "2026-08-14T12:00:00Z", 19, "program", "August minimum"),
        pay("andre-2", "2026-09-14T12:00:00Z", 19, "program", "September minimum"),
        pay("andre-3", "2026-10-14T12:00:00Z", 80, "prepay", "Extra prepay"),
        pay("andre-4", "2026-11-14T12:00:00Z", 19, "program", "November minimum"),
      ],
    },
    {
      id: "jordan",
      sample: true,
      name: "Jordan Hale",
      email: "jordan.hale@sample.tradingmaster.test",
      country: "US",
      experience: "some",
      market: "crypto",
      budget: "2k-10k",
      goal: "copy",
      copySource: "bot",
      pnl: 860,
      monthlyProfit: 210,
      intakeComplete: true,
      checklist: { "us-1": true, "us-2": true },
      payments: [
        pay("jordan-e", "2026-10-01T12:00:00Z", 17, "enrollment", "Enrollment"),
        pay("jordan-1", "2026-10-01T12:00:00Z", 19, "program", "October minimum"),
        pay("jordan-2", "2026-11-01T12:00:00Z", 19, "program", "November minimum"),
      ],
    },
    {
      id: "priya",
      sample: true,
      name: "Priya Nair",
      email: "priya.nair@sample.tradingmaster.test",
      country: "US",
      experience: "active",
      market: "futures",
      budget: "10k-plus",
      goal: "mix",
      copySource: "manual",
      pnl: -320,
      monthlyProfit: -40,
      intakeComplete: true,
      checklist: { "fut-1": true, "fut-2": true, "fut-3": true },
      payments: [
        pay("priya-e", "2026-07-20T12:00:00Z", 17, "enrollment", "Enrollment"),
        pay("priya-1", "2026-07-20T12:00:00Z", 19, "program", "July minimum"),
        pay("priya-2", "2026-09-20T12:00:00Z", 200, "prepay", "Extra prepay"),
        pay("priya-3", "2026-11-20T12:00:00Z", 19, "program", "November minimum"),
      ],
    },
    {
      id: "lukas",
      sample: true,
      name: "Lukas Weber",
      email: "lukas.weber@sample.tradingmaster.test",
      country: "DE",
      experience: "new",
      market: "both",
      budget: "under-500",
      goal: "learn",
      copySource: "bot",
      pnl: 120,
      monthlyProfit: 80,
      intakeComplete: true,
      checklist: { "paper-1": true, "block-1": true },
      payments: [
        pay("lukas-e", "2026-11-08T12:00:00Z", 17, "enrollment", "Enrollment"),
        pay("lukas-1", "2026-11-08T12:00:00Z", 19, "program", "November minimum"),
      ],
    },
    {
      id: "elena",
      sample: true,
      name: "Elena Rossi",
      email: "elena.rossi@sample.tradingmaster.test",
      country: "IT",
      experience: "active",
      market: "both",
      budget: "10k-plus",
      goal: "copy",
      copySource: "manual",
      pnl: 9600,
      monthlyProfit: 3100,
      intakeComplete: true,
      checklist: { "intl-1": true, "intl-2": true, "fut-1": true },
      payments: [
        pay("elena-e", "2026-06-03T12:00:00Z", 17, "enrollment", "Enrollment"),
        pay("elena-1", "2026-06-03T12:00:00Z", 19, "program", "June minimum"),
        pay("elena-2", "2026-08-03T12:00:00Z", 19, "program", "August minimum"),
        pay("elena-3", "2026-10-03T12:00:00Z", 19, "program", "October minimum"),
        pay("elena-4", "2026-11-03T12:00:00Z", 19, "program", "November minimum"),
      ],
    },
    {
      id: "sam",
      sample: true,
      name: "Sam Okonkwo",
      email: "sam.okonkwo@sample.tradingmaster.test",
      country: "NG",
      experience: "some",
      market: "crypto",
      budget: "500-2k",
      goal: "learn",
      copySource: "bot",
      pnl: 2100,
      monthlyProfit: 640,
      intakeComplete: true,
      checklist: { "intl-1": true },
      payments: [
        pay("sam-e", "2026-09-18T12:00:00Z", 17, "enrollment", "Enrollment"),
        pay("sam-1", "2026-09-18T12:00:00Z", 19, "program", "September minimum"),
        pay("sam-2", "2026-10-18T12:00:00Z", 50, "prepay", "Extra prepay"),
        pay("sam-3", "2026-11-18T12:00:00Z", 19, "program", "November minimum"),
      ],
    },
    {
      id: "chris",
      sample: true,
      name: "Chris Dalton",
      email: "chris.dalton@sample.tradingmaster.test",
      country: "US",
      experience: "active",
      market: "futures",
      budget: "10k-plus",
      goal: "independent",
      copySource: "manual",
      pnl: 15400,
      monthlyProfit: 2800,
      intakeComplete: true,
      checklist: { "fut-1": true, "prop-1": true, "prop-2": true },
      payments: [
        pay("chris-e", "2026-05-11T12:00:00Z", 17, "enrollment", "Enrollment"),
        pay("chris-1", "2026-05-11T12:00:00Z", 19, "program", "May minimum"),
        pay("chris-2", "2026-07-11T12:00:00Z", 250, "prepay", "Extra prepay"),
        pay("chris-3", "2026-10-11T12:00:00Z", 19, "program", "October minimum"),
        pay("chris-4", "2026-11-11T12:00:00Z", 19, "program", "November minimum"),
      ],
    },
  ];
}

function sampleUsage(id: string): UsageEvent[] {
  const hash = hashString(id);
  const minutes = 6 + (hash % 24);
  const chat = Math.round((0.18 + (hash % 80) / 100) * 100) / 100;
  const tool = Math.round((0.05 + (hash % 25) / 100) * 100) / 100;
  return [
    {
      id: `${id}-voice`,
      at: "2026-11-02T15:00:00Z",
      kind: "voice",
      detail: `Voice · ${minutes} min · sample $${SAMPLE_VOICE_USD_PER_MINUTE.toFixed(2)}/min`,
      cost: Math.round(minutes * SAMPLE_VOICE_USD_PER_MINUTE * 100) / 100,
    },
    { id: `${id}-chat`, at: "2026-11-14T15:00:00Z", kind: "chat", detail: "Chat · sample token cost", cost: chat },
    { id: `${id}-tool`, at: "2026-11-21T15:00:00Z", kind: "tool", detail: "Metered tool · sample", cost: tool },
  ];
}

function presentStudent(student: Omit<Student, "usage" | "connected" | "firstTrade">): Student {
  const bill = programBill(student.monthlyProfit, PROGRAM_TOTAL);
  return {
    ...student,
    connected: student.intakeComplete,
    firstTrade: student.pnl !== 0,
    usage: sampleUsage(student.id),
    payments: student.payments.map((payment) => {
      if (payment.kind !== "program") return payment;
      const month = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(new Date(payment.at));
      return { ...payment, amount: bill, note: `${month} program bill` };
    }),
  };
}

export function seedStudents(): Student[] {
  return rawStudents().map(presentStudent);
}

export function experienceOptions(lang: Lang = "en") {
  const t = translator(lang);
  return [
    { id: "new" as const, title: t("I'm new", "Soy principiante", "Sou iniciante"), detail: t("I have not traded seriously yet.", "Todavía no he operado en serio.", "Ainda não operei de verdade.") },
    { id: "some" as const, title: t("Some trades", "Algunas operaciones", "Algumas operações"), detail: t("I have placed trades and I know the vocabulary.", "Ya hice operaciones y conozco el vocabulario.", "Já fiz operações e conheço o vocabulário.") },
    { id: "active" as const, title: t("I trade actively", "Opero activamente", "Opero ativamente"), detail: t("I already run a process on crypto, futures, or both.", "Ya sigo un proceso en cripto, futuros o ambos.", "Já sigo um processo em cripto, futuros ou ambos.") },
  ];
}

export function marketOptions(lang: Lang = "en") {
  const t = translator(lang);
  return [
    { id: "crypto" as const, title: t("Crypto", "Cripto", "Cripto"), detail: t("Spot, and copy portfolios where your country allows them.", "Spot y portafolios de copia donde tu país los permita.", "Spot e portfólios de cópia onde o seu país permitir.") },
    { id: "futures" as const, title: t("Futures", "Futuros", "Futuros"), detail: t("ES, NQ, gold, and the broker path that goes with them.", "ES, NQ, oro y la ruta de bróker que los acompaña.", "ES, NQ, ouro e o caminho de corretora que acompanha.") },
    { id: "both" as const, title: t("Both", "Ambos", "Ambos"), detail: t("A crypto route and a separate futures stack.", "Una ruta de cripto y un conjunto aparte para futuros.", "Uma rota de cripto e uma estrutura separada para futuros.") },
  ];
}

export function budgetOptions(lang: Lang = "en") {
  const t = translator(lang);
  return [
    { id: "under-500" as const, title: t("Under $500", "Menos de $500", "Menos de $500"), detail: t("Learning size. Tool minimums may not fit yet.", "Tamaño para aprender. Puede que aún no alcances los mínimos de las herramientas.", "Tamanho para aprender. Os mínimos das ferramentas talvez ainda não caibam.") },
    { id: "500-2k" as const, title: "$500 – $2,000", detail: t("Enough to open most cash venues. Automation add-ons may wait.", "Suficiente para abrir la mayoría de las plataformas de contado. Los complementos de automatización pueden esperar.", "Suficiente para abrir a maioria das plataformas à vista. Os complementos de automação podem esperar.") },
    { id: "2k-10k" as const, title: "$2,000 – $10,000", detail: t("Room for a funded futures account and a live connector.", "Alcanza para una cuenta de futuros fondeada y un conector en vivo.", "Dá para uma conta de futuros com saldo e um conector ao vivo.") },
    { id: "10k-plus" as const, title: t("$10,000 or more", "$10,000 o más", "$10,000 ou mais"), detail: t("Size is your choice. The route does not change because of it.", "El tamaño lo eliges tú. La ruta no cambia por eso.", "O tamanho é escolha sua. A rota não muda por causa disso.") },
  ];
}

export function goalOptions(lang: Lang = "en") {
  const t = translator(lang);
  return [
    { id: "learn" as const, title: t("Learn the process", "Aprender el proceso", "Aprender o processo"), detail: t("I want the setup and the rules before I size up.", "Quiero la configuración y las reglas antes de subir el tamaño.", "Quero a configuração e as regras antes de aumentar o tamanho.") },
    { id: "copy" as const, title: t("Copy David's trades", "Copiar las operaciones de David", "Copiar as operações do David"), detail: t("I want the bot or the manual book on my own account.", "Quiero el bot o el libro manual en mi propia cuenta.", "Quero o robô ou o livro manual na minha própria conta.") },
    { id: "independent" as const, title: t("Trade on my own", "Operar por mi cuenta", "Operar por conta própria"), detail: t("Include the prop-firm track. No copy feed on that account.", "Incluye la ruta de firmas de fondeo. Sin señal de copia en esa cuenta.", "Inclui a trilha das mesas proprietárias. Sem sinal de cópia nessa conta.") },
    { id: "mix" as const, title: t("A mix", "Una mezcla", "Um pouco de cada"), detail: t("Copy on one account. Independent trading on another.", "Copia en una cuenta. Comercio bursátil independiente en otra.", "Cópia em uma conta. Comércio no mercado independente em outra.") },
  ];
}

export const EXPERIENCE_OPTIONS = experienceOptions("en");
export const MARKET_OPTIONS = marketOptions("en");
export const BUDGET_OPTIONS = budgetOptions("en");
export const GOAL_OPTIONS = goalOptions("en");

export const QUOTES: [string, string, string][] = [
  ["ES", "6,012.50", "+0.34%"],
  ["NQ", "21,480.25", "+0.51%"],
  ["GC", "2,684.10", "-0.12%"],
  ["BTC", "97,420", "+1.08%"],
  ["ETH", "3,642", "+0.74%"],
  ["CL", "71.28", "-0.40%"],
];

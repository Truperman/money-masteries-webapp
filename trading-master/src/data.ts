import { PROGRAM_TOTAL, SAMPLE_VOICE_USD_PER_MINUTE, programBill } from "./billing";
import { hashString } from "./format";
import type { IntakeDraft, LinkField, Payment, Student, UsageEvent } from "./types";

/**
 * SEAM: these hrefs are placeholders. The admin preview edits them in this browser.
 * David replaces each one with his affiliate or invite link before a live launch.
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

export function countryName(code: string | null | undefined): string {
  if (!code) return "your country";
  return COUNTRIES.find((country) => country.code === code)?.name ?? code;
}

export const DEFAULT_LINKS: Record<string, string> = {
  bitgetBot: "https://example.com/bitget-private-bot",
  bitgetManual: "https://example.com/bitget-private-manual",
  bybit: "https://example.com/bybit-private",
  bingx: "https://example.com/bingx-private",
  kraken: "https://example.com/kraken",
  coinbase: "https://example.com/coinbase",
  traderspostBot: "https://example.com/traderspost-bot",
  traderspostManual: "https://example.com/traderspost-manual",
  tradovate: "https://example.com/tradovate",
  ninjatrader: "https://example.com/ninjatrader",
  tradingview: "https://example.com/tradingview",
  apex: "https://example.com/apex",
  topstep: "https://example.com/topstep",
  tradeify: "https://example.com/tradeify",
  myfundedfutures: "https://example.com/myfundedfutures",
  takeprofittrader: "https://example.com/take-profit-trader",
};

export const LINK_FIELDS: LinkField[] = [
  { key: "bitgetBot", label: "Bitget private portfolio · David's bot", group: "International crypto" },
  { key: "bitgetManual", label: "Bitget private portfolio · David manual", group: "International crypto" },
  { key: "bybit", label: "Bybit private mode (alternate)", group: "International crypto" },
  { key: "bingx", label: "BingX private copy (alternate)", group: "International crypto" },
  { key: "kraken", label: "Kraken", group: "US crypto" },
  { key: "coinbase", label: "Coinbase", group: "US crypto" },
  { key: "traderspostBot", label: "TradersPost strategy · David's bot", group: "US crypto" },
  { key: "traderspostManual", label: "TradersPost strategy · David manual", group: "US crypto" },
  { key: "tradovate", label: "Tradovate", group: "Futures" },
  { key: "ninjatrader", label: "NinjaTrader", group: "Futures" },
  { key: "tradingview", label: "TradingView", group: "Futures" },
  { key: "apex", label: "Apex Trader Funding", group: "Prop firms · independent only" },
  { key: "topstep", label: "Topstep", group: "Prop firms · independent only" },
  { key: "tradeify", label: "Tradeify", group: "Prop firms · independent only" },
  { key: "myfundedfutures", label: "MyFundedFutures", group: "Prop firms · independent only" },
  { key: "takeprofittrader", label: "Take Profit Trader", group: "Prop firms · independent only" },
];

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

export const EXPERIENCE_OPTIONS = [
  { id: "new" as const, title: "I'm new", detail: "I have not traded seriously yet." },
  { id: "some" as const, title: "Some trades", detail: "I have placed trades and I know the vocabulary." },
  { id: "active" as const, title: "I trade actively", detail: "I already run a process on crypto, futures, or both." },
];

export const MARKET_OPTIONS = [
  { id: "crypto" as const, title: "Crypto", detail: "Spot, and copy portfolios where your country allows them." },
  { id: "futures" as const, title: "Futures", detail: "ES, NQ, gold, and the broker path that goes with them." },
  { id: "both" as const, title: "Both", detail: "A crypto route and a separate futures stack." },
];

export const BUDGET_OPTIONS = [
  { id: "under-500" as const, title: "Under $500", detail: "Learning size. Tool minimums may not fit yet." },
  { id: "500-2k" as const, title: "$500 – $2,000", detail: "Enough to open most cash venues. Automation add-ons may wait." },
  { id: "2k-10k" as const, title: "$2,000 – $10,000", detail: "Room for a funded futures account and a live connector." },
  { id: "10k-plus" as const, title: "$10,000 or more", detail: "Size is your choice. The route does not change because of it." },
];

export const GOAL_OPTIONS = [
  { id: "learn" as const, title: "Learn the process", detail: "I want the setup and the rules before I size up." },
  { id: "copy" as const, title: "Copy David's trades", detail: "I want the bot or the manual book on my own account." },
  { id: "independent" as const, title: "Trade on my own", detail: "Include the prop-firm track. No copy feed on that account." },
  { id: "mix" as const, title: "A mix", detail: "Copy on one account. Independent trading on another." },
];

export const QUOTES: [string, string, string][] = [
  ["ES", "6,012.50", "+0.34%"],
  ["NQ", "21,480.25", "+0.51%"],
  ["GC", "2,684.10", "-0.12%"],
  ["BTC", "97,420", "+1.08%"],
  ["ETH", "3,642", "+0.74%"],
  ["CL", "71.28", "-0.40%"],
];

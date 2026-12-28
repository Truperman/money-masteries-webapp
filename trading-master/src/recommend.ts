import { countryName } from "./data";
import { PROP_COPY_RULE } from "./setupCoach";
import type { CopySource, Goal, IntakeDraft, Plan, PlanSection, SectionId, Student } from "./types";

/**
 * SEAM: the voice guide collects the same fields and then calls buildPlan().
 * The route stays in this file. The voice model does not invent venues.
 *
 * Offshore copy venues in this preview: Bitget is the default, Bybit and BingX are alternates.
 * Bitget's published terms restrict the United States, Canada, France, Germany, and Japan,
 * among others. Bybit, BingX, and OKX also exclude US residents. This is not a complete
 * prohibited-country list — the checklist tells the student to confirm before opening an account.
 */

export const OFFSHORE_COPY_BLOCKED = new Set(["US", "CA", "FR", "DE", "JP"]);

type Answers = {
  experience: Student["experience"];
  market: Student["market"];
  budget: Student["budget"];
  country: string;
  goal: Goal;
};

export function answersFromStudent(student: Pick<Student, "experience" | "market" | "budget" | "country" | "goal">): Answers {
  return {
    experience: student.experience,
    market: student.market,
    budget: student.budget,
    country: student.country,
    goal: student.goal,
  };
}

export function draftReady(draft: IntakeDraft): draft is IntakeDraft & Answers {
  return Boolean(draft.experience && draft.market && draft.budget && draft.country && draft.goal);
}

const EXPERIENCE_LINE: Record<Answers["experience"], string> = {
  new: "You said you are new, so the checklist stays step by step.",
  some: "You have some trades behind you, so this is a routing decision more than a lesson.",
  active: "You already trade, so the useful part is the venue and the assignment.",
};

function cryptoSection(country: string): PlanSection {
  if (country === "US") {
    return {
      id: "us-crypto",
      eyebrow: "United States · crypto",
      title: "Kraken or Coinbase, then TradersPost",
      body: "US students stay on a US spot venue. You connect your own Kraken or Coinbase account and subscribe to David's bot strategy or his manual strategy. Spot only. TradersPost does not copy crypto futures, and this path does not use an offshore exchange.",
      notes: [
        "David publishes two strategies. Your assignment is one of them.",
        "If he switches you, you subscribe to the other strategy yourself. The platform does not move you.",
        "You set the size. You can pause it. David never gets your password.",
      ],
    };
  }
  if (OFFSHORE_COPY_BLOCKED.has(country)) {
    return {
      id: "crypto-blocked",
      eyebrow: "Crypto · venue check",
      title: "No offshore copy link from this country",
      body: `${countryName(country)} is one of the places this preview will not send to Bitget. Canada, France, Germany, and Japan are on Bitget's restricted list along with the United States, and the US is also excluded from Bybit, BingX, and OKX copy trading. A later pass can add a venue that actually accepts your residence. Until then, crypto here is education only.`,
      notes: [
        "Do not open an account at a venue that prohibits your country.",
        "Futures, if you asked for them, stay on the broker path below.",
      ],
    };
  }
  return {
    id: "intl-crypto",
    eyebrow: "International · crypto",
    title: "Bitget private copy portfolio",
    body: "The default is David's private Bitget portfolio, opened from his invite. Bybit and BingX private modes are the alternates. Bot and manual are two different portfolios. This preview cannot move you between them — if your assignment changes, you unfollow one and follow the other.",
    notes: [
      "Confirm Bitget accepts your country before you use the invite. The blocked list in this preview is not exhaustive.",
      "Copy size is yours. You can unfollow without asking anyone.",
      "Profit share, if the exchange pays David as the lead, is separate from the monthly program payment.",
    ],
  };
}

function paperSection(): PlanSection {
  return {
    id: "paper",
    eyebrow: "Budget · start smaller",
    title: "Paper or simulator first",
    body: "Under $500 is a tight fit for the live tool stack. TradersPost live plans start near $49 a month at list price, and Tradovate's API add-on is aimed at a funded live account over $1,000. Use a simulator until those minimums are comfortable. Nothing here requires you to fund an account today.",
    notes: ["The route below is still the one you would use later. It is not a prompt to add risk now."],
  };
}

function futuresSection(): PlanSection {
  return {
    id: "futures",
    eyebrow: "Futures · any country",
    title: "Your broker, your alerts",
    body: "Futures run on your own Tradovate or NinjaTrader account, with TradingView alerts into a connector you control. Tradovate is the broker path for copy trading: the account is in your name, you set the size, and you can stop at any time. Interactive Brokers (IBKR) is the multi-asset option if you also want stocks, options, and forex in one global account. David never holds your login.",
    notes: [
      "Confirm the broker accepts your country. Tradovate opens many non-US accounts; ask them before you apply.",
      "Keep this stack off prop-firm evaluations. Those firms restrict copying another trader.",
      "Automation add-ons are a later choice. This preview does not send orders.",
    ],
  };
}

function propSection(): PlanSection {
  return {
    id: "prop",
    eyebrow: "Separate track",
    title: "Prop firms, independent trading only",
    body: "Tradeify Lightning (Instant Funding: a funded account from day one, a 90% profit split, and an end-of-day drawdown) is the featured partner. Apex, Topstep, MyFundedFutures, and Take Profit Trader are alternates. All of them are for an account you trade yourself. They are not a copy destination, and all five restrict copying or mirroring another person. No bot feed, no manual feed, no signal relay on that account.",
    notes: [
      PROP_COPY_RULE[0],
      "Apex forbids trade copying with other traders.",
      "Topstep's copier is for your own accounts. Coordinated trading with other people is banned.",
      "Tradeify prohibits copying or mirroring another person.",
      "MyFundedFutures allows copiers across your own accounts, not copying other traders.",
      "Take Profit Trader bars real-time mirroring and pre-arranged signals.",
    ],
    separate: true,
  };
}

function headlineFor(ids: SectionId[]): string {
  const crypto = ids.find((id) => id === "us-crypto" || id === "intl-crypto" || id === "crypto-blocked");
  const futures = ids.includes("futures");
  if (crypto === "crypto-blocked" && futures) return "Education for crypto. Your own broker for futures.";
  if (crypto === "crypto-blocked") return "We will not send a copy link to that country.";
  if (crypto === "us-crypto" && futures) return "US spot crypto, plus a futures stack you own.";
  if (crypto === "intl-crypto" && futures) return "Bitget for crypto. Your broker for futures.";
  if (crypto === "us-crypto") return "Spot crypto, on a US venue.";
  if (crypto === "intl-crypto") return "A private copy portfolio on Bitget.";
  if (futures) return "Futures on your own broker.";
  return "Your setup, in one place.";
}

function routeLabelFor(sections: PlanSection[]): string {
  const ids = sections.filter((section) => section.id !== "prop" && section.id !== "paper").map((section) => section.id);
  if (ids.includes("crypto-blocked") && ids.includes("futures")) return "Education + futures";
  if (ids.includes("crypto-blocked")) return "Education only";
  if (ids.includes("us-crypto") && ids.includes("futures")) return "US crypto + futures";
  if (ids.includes("intl-crypto") && ids.includes("futures")) return "Intl crypto + futures";
  if (ids.includes("us-crypto")) return "US crypto";
  if (ids.includes("intl-crypto")) return "International crypto";
  if (ids.includes("futures")) return "Futures";
  return "Desk";
}

export function buildPlan(input: Answers): Plan {
  const wantsCrypto = input.market === "crypto" || input.market === "both";
  const wantsFutures = input.market === "futures" || input.market === "both";
  const sections: PlanSection[] = [];

  if (wantsCrypto) sections.push(cryptoSection(input.country));
  if (wantsFutures && input.budget === "under-500") sections.push(paperSection());
  if (wantsFutures) sections.push(futuresSection());
  const prop = propSection();
  if (input.goal === "independent") sections.unshift(prop);
  else sections.push(prop);

  const marketIds = sections.map((section) => section.id);
  const where = countryName(input.country);
  const lede =
    input.goal === "independent"
      ? `${EXPERIENCE_LINE[input.experience]} You want to trade independently, so the prop track is first and it carries no copy feed. ${where} still decides the crypto venue, if you use one at all.`
      : `${EXPERIENCE_LINE[input.experience]} From ${where}, the rules pick the venue. Your goal — ${goalPhrase(input.goal)} — changes the emphasis, not the compliance line: copy never sits on a prop account.`;

  const caution =
    input.budget === "under-500"
      ? "This is a setup, not a signal to fund an account. Start with size you can afford to lose."
      : input.experience === "new"
        ? "New here is fine. The checklist is the product. It is not a promise that the next trade works."
        : null;

  return {
    routeLabel: routeLabelFor(sections),
    headline: headlineFor(marketIds),
    lede,
    caution,
    sections,
  };
}

function goalPhrase(goal: Goal): string {
  if (goal === "learn") return "learning the process";
  if (goal === "copy") return "copying David's trades";
  if (goal === "independent") return "trading on your own";
  return "a mix of copying and your own trades";
}

export function sourceLinks(id: SectionId, source: CopySource): { label: string; linkKey: string }[] {
  if (id === "intl-crypto") {
    return [
      {
        label: source === "bot" ? "Bitget invite · David's bot" : "Bitget invite · David manual",
        linkKey: source === "bot" ? "bitgetBot" : "bitgetManual",
      },
      { label: "Bybit private mode", linkKey: "bybit" },
      { label: "BingX private copy", linkKey: "bingx" },
    ];
  }
  if (id === "us-crypto") {
    return [
      { label: "Kraken", linkKey: "kraken" },
      { label: "Coinbase", linkKey: "coinbase" },
      {
        label: source === "bot" ? "TradersPost · David's bot" : "TradersPost · David manual",
        linkKey: source === "bot" ? "traderspostBot" : "traderspostManual",
      },
    ];
  }
  if (id === "futures") {
    return [
      { label: "Tradovate", linkKey: "tradovate" },
      { label: "NinjaTrader", linkKey: "ninjatrader" },
      { label: "Interactive Brokers (IBKR)", linkKey: "ibkr" },
      { label: "TradingView", linkKey: "tradingview" },
    ];
  }
  if (id === "prop") {
    return [
      { label: "Tradeify Lightning · Instant Funding", linkKey: "tradeify" },
      { label: "Apex Trader Funding", linkKey: "apex" },
      { label: "Topstep", linkKey: "topstep" },
      { label: "MyFundedFutures", linkKey: "myfundedfutures" },
      { label: "Take Profit Trader", linkKey: "takeprofittrader" },
    ];
  }
  return [];
}

export type CheckItem = { id: string; title: string; detail: string };

export function checklistFor(plan: Plan, source: CopySource): CheckItem[] {
  const items: CheckItem[] = [];
  const book = source === "bot" ? "David's bot" : "David manual";
  for (const section of plan.sections) {
    if (section.id === "intl-crypto") {
      items.push(
        { id: "intl-1", title: "Read the disclosure, then open the Bitget invite", detail: `Use the ${book} invite. The other portfolio is the one you would switch to later.` },
        { id: "intl-2", title: "Open the account in your own name", detail: "Complete the exchange's identity check. Private elite portfolios expect KYC." },
        { id: "intl-3", title: "Follow that portfolio and set your size", detail: "You choose the copy amount. Confirm you can unfollow on your own." },
        { id: "intl-4", title: "Remember how a switch works", detail: "If David changes your assignment, unfollow this portfolio and follow the other invite. The exchange does not move copiers across." },
      );
    }
    if (section.id === "us-crypto") {
      items.push(
        { id: "us-1", title: "Open Kraken or Coinbase from the disclosed link", detail: "This path is spot only. Skip any futures or offshore prompt." },
        { id: "us-2", title: "Verify the account yourself", detail: "David does not take the login, the password, or a withdrawal key." },
        { id: "us-3", title: `Subscribe to the TradersPost strategy for ${book}`, detail: "The other strategy is the one you would move to if your assignment changes." },
        { id: "us-4", title: "Set size and a pause", detail: "You should be able to stop the subscription without emailing anyone." },
      );
    }
    if (section.id === "crypto-blocked") {
      items.push(
        { id: "block-1", title: "Do not open a prohibited copy venue", detail: "If a link ever appears for Bitget, Bybit, or BingX, ignore it until someone confirms your country is accepted." },
        { id: "block-2", title: "Stay on education for crypto", detail: "Use the futures checklist only if you also asked for futures." },
      );
    }
    if (section.id === "paper") {
      items.push({
        id: "paper-1",
        title: "Use a simulator before you pay for live tools",
        detail: "Revisit the broker and connector steps when a funded account and the monthly tool cost both fit.",
      });
    }
    if (section.id === "futures") {
      items.push(
        { id: "fut-1", title: "Choose Tradovate or NinjaTrader and confirm your country", detail: "Tradovate is the broker path for copy trading. Ask the broker before you apply if you are outside the United States. Want stocks and options too? Interactive Brokers (IBKR) is the multi-asset option." },
        { id: "fut-2", title: "Keep the account off any prop evaluation", detail: "Prop rules in this desk ban copying another person. Use the separate prop track if you want an evaluation." },
        { id: "fut-3", title: "Plan alerts on your own TradingView seat", detail: "Webhooks need a paid TradingView plan. The connector, when you add one, webhooks into your account only." },
        { id: "fut-4", title: "Leave order routing for later", detail: "This preview does not connect a bot to your broker and does not store API keys." },
      );
    }
    if (section.id === "prop") {
      items.push(
        { id: "prop-1", title: "Pick at most one firm to read, not to copy", detail: "Tradeify Lightning is the featured partner: instant funding, a 90% profit split, and an end-of-day drawdown. Open the rule next to the link. If it forbids copying other people, believe the firm." },
        { id: "prop-2", title: "Keep David's bot and David manual away from that login", detail: "No invite, no strategy subscription, no alert relay on the evaluation." },
        { id: "prop-3", title: "Treat the link as a referral", detail: "Money Masteries may earn a commission. You still pay the firm's posted price. You trade it yourself." },
      );
    }
  }
  return items;
}

export function portfolioLink(student: Pick<Student, "country" | "market" | "copySource">): { label: string; linkKey: string; switchHint: string } | null {
  const source = student.copySource;
  const book = source === "bot" ? "David's bot" : "David manual";
  const other = source === "bot" ? "David manual" : "David's bot";
  if (student.market === "futures") return null;
  if (student.country === "US") {
    return {
      label: `TradersPost · ${book}`,
      linkKey: source === "bot" ? "traderspostBot" : "traderspostManual",
      switchHint: `To move to ${other}, subscribe to that strategy and leave this one. TradersPost does not switch you.`,
    };
  }
  if (OFFSHORE_COPY_BLOCKED.has(student.country)) return null;
  if (student.market === "crypto" || student.market === "both") {
    return {
      label: `Bitget private portfolio · ${book}`,
      linkKey: source === "bot" ? "bitgetBot" : "bitgetManual",
      switchHint: `To move to ${other}, unfollow this portfolio and follow the other invite. Bitget does not move copiers for you.`,
    };
  }
  return null;
}

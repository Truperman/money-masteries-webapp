export type Experience = "new" | "some" | "active";
export type Market = "crypto" | "futures" | "both";
export type Budget = "under-500" | "500-2k" | "2k-10k" | "10k-plus";
export type Goal = "learn" | "copy" | "independent" | "mix";
export type CopySource = "bot" | "manual";

export type PaymentKind = "enrollment" | "program" | "prepay";

export type UsageKind = "voice" | "chat" | "tool";

export type UsageEvent = {
  id: string;
  at: string;
  kind: UsageKind;
  detail: string;
  cost: number;
};

export type Payment = {
  id: string;
  at: string;
  amount: number;
  kind: PaymentKind;
  note: string;
};

export type Student = {
  id: string;
  sample: boolean;
  name: string;
  email: string;
  country: string;
  experience: Experience;
  market: Market;
  budget: Budget;
  goal: Goal;
  copySource: CopySource;
  payments: Payment[];
  pnl: number;
  monthlyProfit: number;
  checklist: Record<string, boolean>;
  intakeComplete: boolean;
  usage: UsageEvent[];
  connected: boolean;
  firstTrade: boolean;
};

export type IntakeDraft = {
  experience: Experience | null;
  market: Market | null;
  budget: Budget | null;
  country: string | null;
  goal: Goal | null;
};

export type SectionId =
  | "intl-crypto"
  | "us-crypto"
  | "crypto-blocked"
  | "futures"
  | "paper"
  | "prop";

export type PlanSection = {
  id: SectionId;
  eyebrow: string;
  title: string;
  body: string;
  notes: string[];
  separate?: boolean;
};

export type Plan = {
  routeLabel: string;
  headline: string;
  lede: string;
  caution: string | null;
  sections: PlanSection[];
};

export type LinkField = {
  key: string;
  label: string;
  group: string;
};

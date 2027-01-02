import type { Lang, Tri } from "../lang";

export type NicheId = "rei" | "commerce";

export type Choice = { id: string; label: Tri; hint: Tri };
/** One stage of the interactive AI guide: Genio asks, the member taps a chip. */
export type GuideQuestion = { id: string; stage: Tri; ask: Tri; options: Choice[]; input?: { label: Tri; placeholder: Tri } };
export type GuideAnswers = Record<string, string>;

/** One numbered step of a setup path. Every field is step-aware coach material. */
export type CoachStep = {
  id: string;
  title: Tri;
  detail: Tri;
  /** What to do next, in one line (sent to the voice Agent). */
  action: Tri;
  time: Tri;
  watch: Tri;
  done: Tri;
  partner?: string;
};
export type SetupPath = { id: string; name: Tri; tagline: Tri; steps: CoachStep[] };

export type PartnerCard = { key: string; name: Tri; role: Tri };
export type ChannelNote = { name: string; note: Tri };

export type Cell = string | Tri;
export type DeskPanel =
  | { id: string; kind: "table"; title: Tri; note?: Tri; columns: Tri[]; rows: Cell[][] }
  | { id: string; kind: "stats"; title: Tri; note?: Tri; stats: { label: Tri; value: Cell; tone?: "good" | "warn" }[] }
  | { id: string; kind: "list"; title: Tri; note?: Tri; items: { title: Cell; meta: Tri; status: Tri; tone?: "good" | "warn" }[] };

export type Niche = {
  id: NicheId;
  /** Official name shown in the desk bar and titles. */
  productName: string;
  basename: "/agents/rei" | "/agents/commerce";
  heroKicker: Tri;
  heroTitle: Tri;
  heroLede: Tri;
  greeting: Tri;
  method: { title: Tri; body: Tri }[];
  today: Tri[];
  planned: Tri[];
  guide: { intro: Tri; questions: GuideQuestion[]; finish: Tri };
  recommend: (answers: GuideAnswers) => string;
  paths: SetupPath[];
  partners: { intro: Tri; cards: PartnerCard[]; channels: ChannelNote[]; notice: Tri };
  desk: { title: Tri; lede: Tri; panels: DeskPanel[] };
  checklist: { id: string; title: Tri; detail: Tri }[];
  terms: { title: Tri; body: Tri }[];
  disclaimer: Tri;
  footNote: Tri;
};

export const pickCell = (cell: Cell, lang: Lang): string => (typeof cell === "string" ? cell : lang === "es" ? cell[1] : lang === "pt" ? cell[2] : cell[0]);

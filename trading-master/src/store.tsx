import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ENROLL_FEE, programBill } from "./billing";
import { DEFAULT_LINKS, emptyDraft, seedStudents } from "./data";
import { money, programPaid, remainingOf } from "./format";
import { currentLang, translator } from "./lang";
import { draftReady } from "./recommend";
import type { CopySource, IntakeDraft, Payment, Student, UsageKind } from "./types";

/**
 * SEAM: this browser store stands in for Postgres + Stripe.
 * enroll() becomes Stripe Checkout for the $17/month All-Access subscription (full access to all three masteries), plus usage.
 * recordProgramBill() becomes the monthly copy-trading program invoice: max($17, 30% of copy-feed profit), separate from the All-Access subscription.
 * AI usage is billed monthly at actual use to the saved card, with a $30 monthly usage minimum ("Usage minimum adjustment").
 * addPayment() becomes an extra prepay.
 * AI usage is a separate line and does not count toward the $1,000,000 share cap.
 * Nothing here is sent to a server.
 */

const STORAGE_KEY = "trading-master-visual-v2";

type State = {
  version: 2;
  youId: string | null;
  draft: IntakeDraft;
  students: Student[];
  links: Record<string, string>;
  aiMarkup: number;
};

type UsageInput = { kind: UsageKind; detail: string; cost: number };

type EnrollProfile = Pick<Student, "experience" | "market" | "budget" | "country" | "goal" | "copySource"> & {
  connected?: boolean;
};

type Store = {
  state: State;
  you: Student | null;
  enroll: (name: string, email: string, profile?: EnrollProfile) => void;
  setDraft: (patch: Partial<IntakeDraft>) => void;
  completeIntake: () => boolean;
  commitAnswers: (draft: IntakeDraft) => boolean;
  loadDraftFromYou: () => void;
  setCopySource: (id: string, source: CopySource) => void;
  addPayment: (id: string, amount: number) => string | null;
  recordProgramBill: (id: string) => string | null;
  addUsage: (id: string, input: UsageInput) => void;
  setMilestone: (id: string, key: "connected" | "firstTrade") => void;
  setAiMarkup: (value: number) => void;
  toggleCheck: (id: string, checkId: string) => void;
  setLink: (key: string, value: string) => void;
  reset: () => void;
};

const StoreContext = createContext<Store | null>(null);

function fresh(): State {
  return {
    version: 2,
    youId: null,
    draft: emptyDraft(),
    students: seedStudents(),
    links: { ...DEFAULT_LINKS },
    aiMarkup: 2,
  };
}

function normalizeStudent(student: Student): Student {
  return {
    ...student,
    usage: Array.isArray(student.usage) ? student.usage : [],
    connected: Boolean(student.connected),
    firstTrade: Boolean(student.firstTrade),
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fresh();
    const parsed = JSON.parse(raw) as State;
    if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.students)) return fresh();
    return {
      ...fresh(),
      ...parsed,
      aiMarkup: typeof parsed.aiMarkup === "number" && parsed.aiMarkup > 0 ? parsed.aiMarkup : 2,
      links: { ...DEFAULT_LINKS, ...parsed.links },
      draft: { ...emptyDraft(), ...parsed.draft },
      students: parsed.students.map((student) => normalizeStudent(student)),
    };
  } catch {
    return fresh();
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() => load());

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const api = useMemo<Store>(() => {
    const you = state.students.find((student) => student.id === state.youId) ?? null;
    return {
      state,
      you,
      enroll: (name, email, profile) => {
        setState((prev) => {
          const draft = profile
            ? { experience: profile.experience, market: profile.market, budget: profile.budget, country: profile.country, goal: profile.goal }
            : prev.draft;
          const ready = draftReady(draft);
          const paint = (student: Student): Student => ({
            ...student,
            name,
            email,
            ...(profile ?? {}),
            intakeComplete: ready || student.intakeComplete,
            connected: profile?.connected ?? student.connected,
          });
          const existing = prev.students.find((student) => student.id === prev.youId);
          if (existing) {
            return {
              ...prev,
              draft,
              students: prev.students.map((student) => (student.id === existing.id ? paint(student) : student)),
            };
          }
          const id = `you-${crypto.randomUUID()}`;
          const enrollment: Payment = {
            id: `${id}-enroll`,
            at: new Date().toISOString(),
            amount: ENROLL_FEE,
            kind: "enrollment",
            note: "Enrollment · preview, no charge",
          };
          const student: Student = paint({
            id,
            sample: false,
            name,
            email,
            country: "",
            experience: "new",
            market: "crypto",
            budget: "under-500",
            goal: "learn",
            copySource: "bot",
            payments: [enrollment],
            pnl: 0,
            monthlyProfit: 0,
            checklist: {},
            intakeComplete: false,
            usage: [],
            connected: false,
            firstTrade: false,
          });
          return { ...prev, youId: id, draft, students: [student, ...prev.students] };
        });
      },
      setDraft: (patch) => {
        setState((prev) => {
          const draft = { ...prev.draft, ...patch };
          if (
            draft.experience === prev.draft.experience &&
            draft.market === prev.draft.market &&
            draft.budget === prev.draft.budget &&
            draft.country === prev.draft.country &&
            draft.goal === prev.draft.goal
          ) {
            return prev;
          }
          return { ...prev, draft };
        });
      },
      completeIntake: () => {
        if (!state.youId || !draftReady(state.draft)) return false;
        setState((prev) => applyAnswers(prev, prev.draft));
        return true;
      },
      commitAnswers: (draft) => {
        if (!draftReady(draft)) return false;
        setState((prev) => applyAnswers({ ...prev, draft }, draft));
        return true;
      },
      loadDraftFromYou: () => {
        setState((prev) => {
          const current = prev.students.find((student) => student.id === prev.youId);
          if (!current || !current.intakeComplete) return prev;
          return {
            ...prev,
            draft: {
              experience: current.experience,
              market: current.market,
              budget: current.budget,
              country: current.country,
              goal: current.goal,
            },
          };
        });
      },
      setCopySource: (id, source) => {
        setState((prev) => ({
          ...prev,
          students: prev.students.map((student) => (student.id === id ? { ...student, copySource: source } : student)),
        }));
      },
      addPayment: (id, amount) => {
        const current = state.students.find((student) => student.id === id);
        const t = translator(currentLang());
        if (!current) return t("That student is not in this preview.", "Ese estudiante no está en esta vista previa.", "Esse aluno não está nesta prévia.");
        const left = remainingOf(current.payments);
        if (left <= 0) return t("Our $1,000,000 share cap is already reached.", "Ya se alcanzó nuestro tope de $1,000,000.", "Nosso teto de $1,000,000 já foi atingido.");
        const dollars = Math.round(amount);
        if (!Number.isFinite(dollars) || dollars < 1) return t("Enter at least $1.", "Ingresa al menos $1.", "Digite pelo menos $1.");
        if (dollars > left) return t(`Room left under the cap is ${money(left)}.`, `El margen que queda bajo el tope es de ${money(left)}.`, `A margem que resta até o teto é de ${money(left)}.`);
        const payment: Payment = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          amount: dollars,
          kind: "prepay",
          note: "Extra prepay · preview",
        };
        setState((prev) => ({
          ...prev,
          students: prev.students.map((student) => {
            if (student.id !== id) return student;
            const still = remainingOf(student.payments);
            if (dollars > still) return student;
            return { ...student, payments: [...student.payments, payment] };
          }),
        }));
        return null;
      },
      recordProgramBill: (id) => {
        const current = state.students.find((student) => student.id === id);
        const t = translator(currentLang());
        if (!current) return t("That student is not in this preview.", "Ese estudiante no está en esta vista previa.", "Esse aluno não está nesta prévia.");
        const due = programBill(current.monthlyProfit, remainingOf(current.payments));
        if (due < 1)
          return t(
            "Our $1,000,000 share cap is already reached, so there is no program payment.",
            "Ya se alcanzó nuestro tope de $1,000,000, así que no hay pago del programa.",
            "Nosso teto de $1,000,000 já foi atingido, então não há pagamento do programa.",
          );
        const payment: Payment = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          amount: due,
          kind: "program",
          note: "Program month · preview",
        };
        setState((prev) => ({
          ...prev,
          students: prev.students.map((student) => {
            if (student.id !== id) return student;
            const still = programBill(student.monthlyProfit, remainingOf(student.payments));
            if (still < 1) return student;
            return { ...student, payments: [...student.payments, { ...payment, amount: still }] };
          }),
        }));
        return null;
      },
      addUsage: (id, input) => {
        const cost = Math.round(Math.max(0, input.cost) * 100) / 100;
        const event = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          kind: input.kind,
          detail: input.detail,
          cost,
        };
        setState((prev) => ({
          ...prev,
          students: prev.students.map((student) =>
            student.id === id ? { ...student, usage: [...student.usage, event] } : student,
          ),
        }));
      },
      setMilestone: (id, key) => {
        setState((prev) => ({
          ...prev,
          students: prev.students.map((student) => (student.id === id ? { ...student, [key]: true } : student)),
        }));
      },
      setAiMarkup: (value) => {
        const next = Number.isFinite(value) ? Math.min(10, Math.max(1, Math.round(value * 10) / 10)) : 2;
        setState((prev) => ({ ...prev, aiMarkup: next }));
      },
      toggleCheck: (id, checkId) => {
        setState((prev) => ({
          ...prev,
          students: prev.students.map((student) =>
            student.id === id
              ? { ...student, checklist: { ...student.checklist, [checkId]: !student.checklist[checkId] } }
              : student,
          ),
        }));
      },
      setLink: (key, value) => {
        setState((prev) => ({ ...prev, links: { ...prev.links, [key]: value } }));
      },
      reset: () => {
        localStorage.removeItem(STORAGE_KEY);
        setState(fresh());
      },
    };
  }, [state]);

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}

function applyAnswers(prev: State, draft: IntakeDraft): State {
  if (!prev.youId || !draftReady(draft)) return prev;
  return {
    ...prev,
    draft,
    students: prev.students.map((student) =>
      student.id === prev.youId
        ? {
            ...student,
            experience: draft.experience,
            market: draft.market,
            budget: draft.budget,
            country: draft.country,
            goal: draft.goal,
            intakeComplete: true,
          }
        : student,
    ),
  };
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("Store missing");
  return store;
}

export function paidSummary(student: Student): { paid: number; left: number } {
  return { paid: programPaid(student.payments), left: remainingOf(student.payments) };
}

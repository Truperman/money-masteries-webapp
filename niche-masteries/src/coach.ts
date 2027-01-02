/**
 * The AI Setup Coach's brain: step-aware answers in English, Spanish and Portuguese.
 * Pure functions, so the chat, the quick-question chips and the tests all agree.
 */
import { ALL_ACCESS_OFFER, USAGE_BILLING, pick, type Lang, type Tri } from "./lang";
import type { Niche, SetupPath } from "./content/types";

export type Intent = "next" | "back" | "done" | "how" | "time" | "watch" | "finish" | "partner" | "price" | "advice" | "unknown";
export type CoachReply = { intent: Intent; text: string; move?: "next" | "back"; markDone?: boolean };

const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

/* Order matters: the first match wins. Accents are removed before matching. */
const INTENTS: [Intent, RegExp][] = [
  ["next", /\b(next( step)?|go on|continue|siguiente( paso)?|proximo( paso| passo)?|seguinte|avanza(r)?|avancar|continuar|sigamos|vamos al siguiente)\b/],
  ["back", /\b(back|previous|go back|atras|anterior|regresa(r)?|volver|voltar)\b/],
  ["finish", /\b(how do i know|finished looks|what counts|criteria|como se que|como sei|cuando esta listo|quando esta pronto)\b/],
  ["done", /\b(i'?m done|i did it|done|finished|mark (it )?done|listo|ya (lo )?termine|termine|lo hice|hecho|terminei|feito|conclui|eu fiz)\b/],
  ["price", /(\$|\bprice\b|\bcost(s)?\b|\bhow much\b|\bpay\b|\bbilling\b|\bprecio\b|\bcuesta\b|\bcuanto cuesta\b|\bpagar\b|\bcobro\b|\bpreco\b|\bcusta\b|\bquanto custa\b|\bmensualidad\b|\bmembership\b|\bmembresia\b|\bassinatura\b)/],
  ["advice", /\b(legal|lawyer|attorney|tax(es)?|advice|abogado|impuestos?|asesoria|advogado|impostos?|juridic[ao]|fiscal)\b/],
  ["partner", /\b(partner|link|affiliate|socio|enlace|afiliad[oa]|parceiro|shopify)\b/],
  ["time", /\b(how long|time|minutes?|hours?|days?|cuanto tiempo|tiempo|tarda|demora|quanto tempo|tempo|leva)\b/],
  ["watch", /\b(mistake|wrong|risk|avoid|careful|watch out|error(es)?|riesgos?|evitar|cuidado|equivoc|erro|risco|evite)\b/],
  ["how", /\b(how|what|explain|help|como|que hago|que tengo|explica|ayuda|o que|ajuda|explique)\b/],
];

export function detectIntent(text: string): Intent {
  const clean = normalize(text);
  if (!clean) return "unknown";
  for (const [intent, pattern] of INTENTS) if (pattern.test(clean)) return intent;
  return "unknown";
}

const L = {
  step: ["Step", "Paso", "Passo"] as Tri,
  of: ["of", "de", "de"] as Tri,
  nextIntro: ["Moving on. ", "Seguimos. ", "Seguindo. "] as Tri,
  lastStep: ["This is the last step of this path. Mark it done, or pick another path above.", "Este es el último paso de esta ruta. Márcalo como listo o elige otra ruta arriba.", "Este é o último passo deste caminho. Marque como pronto ou escolha outro caminho acima."] as Tri,
  firstStep: ["You are already on step 1. Here is what to do:", "Ya estás en el paso 1. Esto es lo que toca:", "Você já está no passo 1. Veja o que fazer:"] as Tri,
  backIntro: ["Going back. ", "Regresamos. ", "Voltando. "] as Tri,
  doneIntro: ["Nice work, I marked it done.", "Buen trabajo, lo marqué como listo.", "Bom trabalho, marquei como pronto."] as Tri,
  doneNext: ["Say “next step” when you are ready.", "Di “siguiente paso” cuando estés listo.", "Diga “próximo passo” quando estiver pronto."] as Tri,
  doneLast: ["That was the last step of this path.", "Ese era el último paso de esta ruta.", "Esse era o último passo deste caminho."] as Tri,
  time: ["Time:", "Tiempo:", "Tempo:"] as Tri,
  watch: ["Watch out:", "Cuidado:", "Atenção:"] as Tri,
  finish: ["It is done when:", "Está listo cuando:", "Está pronto quando:"] as Tri,
  action: ["Your next action:", "Tu siguiente acción:", "Sua próxima ação:"] as Tri,
  partnerYes: ["The button on this step is the official Money Masteries partner link, so your account lines up with these steps. Money Masteries may earn a commission at no extra cost to you. If it says it is activating, come back shortly instead of signing up on another page.", "El botón de este paso es el enlace oficial de socio de Money Masteries, así tu cuenta coincide con estos pasos. Money Masteries puede ganar una comisión sin costo extra para ti. Si dice que se activa, vuelve en un rato en lugar de registrarte en otra página.", "O botão deste passo é o link oficial de parceiro da Money Masteries, assim sua conta segue estes passos. A Money Masteries pode ganhar uma comissão sem custo extra para você. Se disser que está ativando, volte daqui a pouco em vez de se cadastrar em outra página."] as Tri,
  partnerNo: ["This step has no partner link. Partner tools for this path are listed on the right, each marked until its official Money Masteries link is live.", "Este paso no tiene enlace de socio. Las herramientas de socio de esta ruta están a la derecha, cada una marcada hasta que su enlace oficial de Money Masteries esté activo.", "Este passo não tem link de parceiro. As ferramentas de parceiro deste caminho estão ao lado, cada uma marcada até o link oficial da Money Masteries estar ativo."] as Tri,
  advice: ["I can explain the steps, but I do not give legal, tax or financial advice. For contracts, taxes or state rules, ask a licensed professional where you live.", "Puedo explicar los pasos, pero no doy asesoría legal, fiscal ni financiera. Para contratos, impuestos o reglas de tu estado, pregunta a un profesional con licencia donde vives.", "Posso explicar os passos, mas não dou orientação jurídica, fiscal ou financeira. Para contratos, impostos ou regras do seu estado, pergunte a um profissional licenciado onde você mora."] as Tri,
  unknown: ["Here is the short version of this step:", "Esta es la versión corta de este paso:", "Esta é a versão curta deste passo:"] as Tri,
  hint: ["Ask me “how long?”, “what can go wrong?” or say “next step”.", "Pregúntame “¿cuánto tiempo?”, “¿qué puede salir mal?” o di “siguiente paso”.", "Pergunte “quanto tempo?”, “o que pode dar errado?” ou diga “próximo passo”."] as Tri,
};

export function stepLabel(path: SetupPath, index: number, lang: Lang): string {
  const step = path.steps[index]!;
  return `${pick(L.step, lang)} ${index + 1} ${pick(L.of, lang)} ${path.steps.length}: ${pick(step.title, lang)}.`;
}

/** A fixed question (chip) or a typed message, answered for the step the member is on. */
export function coachReply({ path, stepIndex, text, intent: forced, lang }: { niche?: Niche; path: SetupPath; stepIndex: number; text?: string; intent?: Intent; lang: Lang }): CoachReply {
  const index = Math.max(0, Math.min(stepIndex, path.steps.length - 1));
  const step = path.steps[index]!;
  const intent = forced ?? detectIntent(text ?? "");
  const last = index >= path.steps.length - 1;
  const p = (tri: Tri) => pick(tri, lang);

  switch (intent) {
    case "next": {
      if (last) return { intent, text: p(L.lastStep) };
      const next = path.steps[index + 1]!;
      return { intent, move: "next", text: `${p(L.nextIntro)}${stepLabel(path, index + 1, lang)} ${p(next.detail)}` };
    }
    case "back": {
      if (index === 0) return { intent, text: `${p(L.firstStep)} ${p(step.detail)}` };
      const prev = path.steps[index - 1]!;
      return { intent, move: "back", text: `${p(L.backIntro)}${stepLabel(path, index - 1, lang)} ${p(prev.detail)}` };
    }
    case "done":
      return { intent, markDone: true, text: `${p(L.doneIntro)} ${last ? p(L.doneLast) : p(L.doneNext)}` };
    case "time":
      return { intent, text: `${p(L.time)} ${p(step.time)} ${p(L.action)} ${p(step.action)}` };
    case "watch":
      return { intent, text: `${p(L.watch)} ${p(step.watch)}` };
    case "finish":
      return { intent, text: `${p(L.finish)} ${p(step.done)}` };
    case "partner":
      return { intent, text: step.partner ? p(L.partnerYes) : p(L.partnerNo) };
    case "price":
      return { intent, text: `${ALL_ACCESS_OFFER[lang]} ${USAGE_BILLING[lang]}` };
    case "advice":
      return { intent, text: `${p(L.advice)} ${p(L.watch)} ${p(step.watch)}` };
    case "how":
      return { intent, text: `${stepLabel(path, index, lang)} ${p(step.detail)} ${p(L.action)} ${p(step.action)}` };
    default:
      return { intent: "unknown", text: `${p(L.unknown)} ${p(step.action)} ${p(L.hint)}` };
  }
}

/** The quick-question chips for a step. Partner steps get the partner question too. */
export function quickQuestions(path: SetupPath, stepIndex: number): { id: string; intent: Intent; q: Tri }[] {
  const step = path.steps[Math.max(0, Math.min(stepIndex, path.steps.length - 1))]!;
  const list: { id: string; intent: Intent; q: Tri }[] = [
    { id: `${step.id}-how`, intent: "how", q: ["What do I do here?", "¿Qué hago aquí?", "O que eu faço aqui?"] },
    { id: `${step.id}-time`, intent: "time", q: ["How long does it take?", "¿Cuánto tiempo toma?", "Quanto tempo leva?"] },
    { id: `${step.id}-watch`, intent: "watch", q: ["What can go wrong?", "¿Qué puede salir mal?", "O que pode dar errado?"] },
    { id: `${step.id}-finish`, intent: "finish", q: ["How do I know it's done?", "¿Cómo sé que está listo?", "Como sei que está pronto?"] },
  ];
  if (step.partner) list.push({ id: `${step.id}-partner`, intent: "partner", q: ["Why the partner link?", "¿Por qué el enlace de socio?", "Por que o link de parceiro?"] });
  return list;
}

/** What the voice Agent bubble hears about the current step (window.MMGrokVoiceBubble.setStep). */
export function voiceStep(niche: Niche, path: SetupPath, stepIndex: number, lang: Lang) {
  const index = Math.max(0, Math.min(stepIndex, path.steps.length - 1));
  const step = path.steps[index]!;
  return {
    stepId: `${niche.id}:${path.id}:${step.id}`,
    stepNumber: index + 1,
    totalSteps: path.steps.length,
    stepTitle: `${pick(path.name, lang)} — ${pick(step.title, lang)}`,
    stepTitleEn: `${path.name[0]} — ${step.title[0]}`,
    stepTitleEs: `${path.name[1]} — ${step.title[1]}`,
    nextAction: pick(step.action, lang),
    nextActionEn: step.action[0],
    nextActionEs: step.action[1],
    hintEn: step.detail[0],
    hintEs: step.detail[1],
    language: lang,
  };
}

import { PRODUCT_NAME } from "./genioConfig";
import { goalDisclaimer } from "./format";
import { translator, type Lang } from "./lang";
import { buildPlan, checklistFor, draftReady, sourceLinks } from "./recommend";
import type { Budget, CopySource, Experience, Goal, IntakeDraft, Market } from "./types";

/** The only student-facing sentence about AI billing. */
export const STUDENT_AI_LINE = "AI usage is billed separately based on what you use.";

export function studentAiLine(lang: Lang = "en"): string {
  return translator(lang)(
    STUDENT_AI_LINE,
    "El uso de IA se cobra aparte según lo que uses.",
    "O uso de IA é cobrado à parte, de acordo com o que você usar.",
  );
}

/** Set a number to show a real slot count. Null hides the line. */
export const ONBOARDING_SLOTS_THIS_WEEK: number | null = null;

export const JOURNEY_KEY = "trading-master-journey-v1";

export type ChangeId = "time" | "quit" | "family" | "options";
export type RiskId = "careful" | "steady" | "swings";
export type CopyPick = "bot" | "manual" | "own";
export type ToolId = "tradingview" | "tradovate" | "ninjatrader" | "have";

export type Journey = {
  stepKey: string;
  change: ChangeId | null;
  experience: Experience | null;
  market: Market | null;
  country: string | null;
  state: string | null;
  budget: Budget | null;
  risk: RiskId | null;
  copy: CopyPick | null;
  apiTested: boolean;
  tool: ToolId | null;
  name: string;
  email: string;
};

export type JourneyStep = { key: string; kind: string; checkId?: string };

export function emptyJourney(): Journey {
  return {
    stepKey: "welcome",
    change: null,
    experience: null,
    market: null,
    country: null,
    state: null,
    budget: null,
    risk: null,
    copy: null,
    apiTested: false,
    tool: null,
    name: "",
    email: "",
  };
}

type Chip<Id> = { id: Id; title: string; detail: string };

export function changeChips(lang: Lang = "en"): Chip<ChangeId>[] {
  const t = translator(lang);
  return [
    { id: "time", title: t("More time with people I love", "Más tiempo con la gente que quiero", "Mais tempo com quem eu amo"), detail: t("The number is a calendar, not a trophy.", "La cifra es un calendario, no un trofeo.", "O número é um calendário, não um troféu.") },
    { id: "quit", title: t("Leave work I don't want", "Dejar un trabajo que no quiero", "Sair de um trabalho que não quero"), detail: t("A reason to follow the setup all the way through.", "Una razón para seguir la configuración hasta el final.", "Um motivo para seguir a configuração até o fim.") },
    { id: "family", title: t("Take care of my family", "Cuidar a mi familia", "Cuidar da minha família"), detail: t("The goal is care, and the desk is the path.", "La meta es cuidar, y la mesa es el camino.", "A meta é cuidar, e a mesa é o caminho.") },
    { id: "options", title: t("More options, less pressure", "Más opciones, menos presión", "Mais opções, menos pressão"), detail: t("Room to choose the next thing.", "Espacio para elegir lo que sigue.", "Espaço para escolher o próximo passo.") },
  ];
}

export function riskChips(lang: Lang = "en"): Chip<RiskId>[] {
  const t = translator(lang);
  return [
    { id: "careful", title: t("Keep it small", "Mantenerlo pequeño", "Manter pequeno"), detail: t("Size I can lose without it changing my month.", "Un tamaño que puedo perder sin que me cambie el mes.", "Um tamanho que posso perder sem mudar meu mês.") },
    { id: "steady", title: t("Steady, with a plan", "Constante, con un plan", "Constante, com um plano"), detail: t("I can follow a rule when a day goes red.", "Puedo seguir una regla cuando un día cierra en rojo.", "Consigo seguir uma regra quando o dia fecha no vermelho.") },
    { id: "swings", title: t("I can sit with swings", "Aguanto las oscilaciones", "Aguento as oscilações"), detail: t("I already know a red week is part of this.", "Ya sé que una semana en rojo es parte de esto.", "Já sei que uma semana no vermelho faz parte.") },
  ];
}

export function copyChips(lang: Lang = "en"): Chip<CopyPick>[] {
  const t = translator(lang);
  return [
    { id: "bot", title: t("David's bot", "El bot de David", "O robô do David"), detail: t("Follow the automated book on an account I open.", "Seguir el libro automatizado en una cuenta que yo abro.", "Seguir a carteira automatizada em uma conta que eu abro.") },
    { id: "manual", title: t("David's manual book", "El libro manual de David", "A carteira manual do David"), detail: t("Follow the trades he places by hand.", "Seguir las operaciones que él hace a mano.", "Seguir as operações que ele faz manualmente.") },
    { id: "own", title: t("I'll trade it myself", "Voy a operar por mi cuenta", "Vou operar por conta própria"), detail: t("Show the prop track. No copy feed on that account.", "Muéstrame la ruta de firmas de fondeo. Sin copia de operaciones en esa cuenta.", "Mostre a trilha das mesas proprietárias. Sem cópia de operações nessa conta.") },
  ];
}

export function toolChips(lang: Lang = "en"): (Chip<ToolId> & { linkKey: string | null })[] {
  const t = translator(lang);
  return [
    { id: "tradingview", title: "TradingView", detail: t("Charts and alerts. A paid plan is needed for webhooks.", "Gráficos y alertas. Los webhooks requieren un plan de pago.", "Gráficos e alertas. Os webhooks exigem um plano pago."), linkKey: "tradingview" },
    { id: "tradovate", title: "Tradovate", detail: t("A futures broker many students start with.", "Un bróker de futuros con el que empiezan muchos estudiantes.", "Uma corretora de futuros com a qual muitos alunos começam."), linkKey: "tradovate" },
    { id: "ninjatrader", title: "NinjaTrader", detail: t("Charts and order tools on your own account.", "Gráficos y herramientas de órdenes en tu propia cuenta.", "Gráficos e ferramentas de ordens na sua própria conta."), linkKey: "ninjatrader" },
    { id: "have", title: t("I already have my charts", "Ya tengo mis gráficos", "Já tenho meus gráficos"), detail: t("Keep what you use. We'll still show the route.", "Quédate con lo que usas. Igual te mostramos la ruta.", "Fique com o que você usa. Ainda assim mostramos a rota."), linkKey: null },
  ];
}

export const CHANGE_CHIPS = changeChips();
export const RISK_CHIPS = riskChips();
export const COPY_CHIPS = copyChips();
export const TOOL_CHIPS = toolChips();

export const US_STATE_CHIPS: [string, string][] = [
  ["CA", "California"],
  ["TX", "Texas"],
  ["FL", "Florida"],
  ["NY", "New York"],
  ["IL", "Illinois"],
  ["WA", "Washington"],
  ["GA", "Georgia"],
  ["NC", "North Carolina"],
];

export const US_STATES: [string, string][] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
  ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["FL", "Florida"], ["GA", "Georgia"],
  ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"],
  ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"],
  ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"],
  ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"],
  ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
  ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
];

export const POPULAR_COUNTRIES = ["US", "CA", "GB", "AU", "SG", "AE", "BR", "DE"];

export function intakeFrom(journey: Journey): IntakeDraft {
  return {
    experience: journey.experience,
    market: journey.market,
    budget: journey.budget,
    country: journey.country,
    goal: journey.copy === "own" ? "independent" : journey.copy ? "copy" : null,
  };
}

export function copySourceFrom(journey: Journey): CopySource {
  return journey.copy === "manual" ? "manual" : "bot";
}

export function goalFrom(journey: Journey): Goal {
  return journey.copy === "own" ? "independent" : "copy";
}

export function buildSteps(journey: Journey): JourneyStep[] {
  const steps: JourneyStep[] = [
    { key: "welcome", kind: "welcome" },
    { key: "change", kind: "change" },
    { key: "experience", kind: "experience" },
    { key: "market", kind: "market" },
    { key: "country", kind: "country" },
  ];
  if (journey.country === "US") steps.push({ key: "state", kind: "state" });
  steps.push(
    { key: "size", kind: "size" },
    { key: "risk", kind: "risk" },
    { key: "copy", kind: "copy" },
    { key: "route", kind: "route" },
  );
  const draft = intakeFrom(journey);
  if (draftReady(draft)) {
    for (const item of checklistFor(buildPlan(draft), copySourceFrom(journey))) {
      steps.push({ key: `setup:${item.id}`, kind: "setup", checkId: item.id });
    }
  }
  steps.push(
    { key: "api", kind: "api" },
    { key: "tool", kind: "tool" },
    { key: "offer", kind: "offer" },
    { key: "celebrate", kind: "celebrate" },
  );
  return steps;
}

export function stepProgress(journey: Journey, lang: Lang = "en"): { index: number; total: number; label: string; time: string; percent: number } {
  const steps = buildSteps(journey);
  const found = steps.findIndex((step) => step.key === journey.stepKey);
  const index = found < 0 ? 0 : found;
  const routeAt = Math.max(0, steps.findIndex((step) => step.kind === "route"));
  const step = steps[index];
  const inTail = step ? step.kind === "setup" || step.kind === "api" || step.kind === "tool" || step.kind === "offer" || step.kind === "celebrate" : false;
  const phase = inTail ? steps.slice(routeAt + 1) : steps.slice(0, routeAt + 1);
  const phaseIndex = Math.max(0, phase.findIndex((item) => item.key === step?.key));
  const remaining = Math.max(0, steps.length - index);
  const minutes = Math.max(1, Math.round((remaining * 40) / 60));
  const t = translator(lang);
  const time =
    remaining <= 1
      ? t("Under a minute left", "Falta menos de un minuto", "Falta menos de um minuto")
      : t(`About ${minutes} min left`, `Faltan unos ${minutes} min`, `Faltam cerca de ${minutes} min`);
  return {
    index,
    total: steps.length,
    label: t(`Step ${phaseIndex + 1} of ${phase.length}`, `Paso ${phaseIndex + 1} de ${phase.length}`, `Passo ${phaseIndex + 1} de ${phase.length}`),
    time,
    percent: steps.length <= 1 ? 100 : (index / (steps.length - 1)) * 100,
  };
}

export type StageId = "setup" | "bot" | "master";

/** The three-part initiation: your setup, your trading bot, the Master Control Center. */
export function stageFor(kind: string): StageId {
  if (kind === "api" || kind === "tool") return "bot";
  if (kind === "offer" || kind === "celebrate") return "master";
  return "setup";
}

export function neighborKey(journey: Journey, direction: 1 | -1): string {
  const steps = buildSteps(journey);
  const index = Math.max(0, steps.findIndex((step) => step.key === journey.stepKey));
  const next = steps[Math.min(steps.length - 1, Math.max(0, index + direction))];
  return next?.key ?? journey.stepKey;
}

export function signupFor(checkId: string, source: CopySource, lang: Lang = "en"): { label: string; linkKey: string } | null {
  if (checkId.startsWith("intl")) return sourceLinks("intl-crypto", source, lang)[0] ?? null;
  if (checkId.startsWith("us")) return sourceLinks("us-crypto", source, lang)[0] ?? null;
  if (checkId.startsWith("fut")) return sourceLinks("futures", source, lang)[0] ?? null;
  if (checkId.startsWith("prop")) return sourceLinks("prop", source, lang)[0] ?? null;
  return null;
}

export function signupName(label: string, lang: Lang = "en"): string {
  return label.split("·")[0]?.trim() || translator(lang)("the venue", "la plataforma", "a plataforma");
}

export function spokenFor(kind: string, journey: Journey, lang: Lang = "en"): string {
  const t = translator(lang);
  if (kind === "welcome") {
    const who = journey.name.trim();
    const hello = who
      ? t(`Welcome back, ${who}.`, `Qué bueno verte de nuevo, ${who}.`, `Que bom ter você de volta, ${who}.`)
      : t(`Welcome to ${PRODUCT_NAME}.`, `Bienvenido a ${PRODUCT_NAME}.`, `Boas-vindas ao ${PRODUCT_NAME}.`);
    return `${hello} ${t(
      "I'll ask one thing at a time, and every answer is a button. Our goal is to help you reach ten million dollars with copy trading and bots. That is a goal, not a promise. Trading can lose money.",
      "Te voy a preguntar una cosa a la vez, y cada respuesta es un botón. Nuestra meta es ayudarte a llegar a diez millones de dólares con copia de operaciones y bots. Es una meta, no una promesa. En el comercio bursátil se puede perder dinero.",
      "Vou perguntar uma coisa de cada vez, e cada resposta é um botão. Nossa meta é ajudar você a chegar a dez milhões de dólares com cópia de operações e robôs. É uma meta, não uma promessa. No comércio no mercado é possível perder dinheiro.",
    )}`;
  }
  if (kind === "change")
    return t(
      "What would hitting your ten million dollar goal change for you? Tap the closest chip.",
      "¿Qué cambiaría para ti si llegaras a tu meta de diez millones de dólares? Toca la opción más cercana.",
      "O que mudaria para você ao chegar à sua meta de dez milhões de dólares? Toque na opção mais próxima.",
    );
  if (kind === "experience")
    return t(
      "How long have you been around the markets? New, some trades, or active.",
      "¿Cuánto tiempo llevas en los mercados? Nuevo, algunas operaciones o activo.",
      "Há quanto tempo você acompanha os mercados? Iniciante, algumas operações ou ativo.",
    );
  if (kind === "market")
    return t(
      "What should the desk cover? Crypto, futures, or both.",
      "¿Qué debe cubrir la mesa? Cripto, futuros o ambos.",
      "O que a mesa deve cobrir? Cripto, futuros ou os dois.",
    );
  if (kind === "country")
    return t(
      "Which country is the account in? The route follows that answer. Tap a country, or search.",
      "¿En qué país está la cuenta? La ruta sigue esa respuesta. Toca un país o búscalo.",
      "Em que país fica a conta? A rota segue essa resposta. Toque em um país ou pesquise.",
    );
  if (kind === "state")
    return t(
      "Which state? It stays on this device and only helps the setup notes.",
      "¿Qué estado? Se queda en este dispositivo y solo ayuda con las notas de configuración.",
      "Qual estado? Fica neste dispositivo e só ajuda nas notas de configuração.",
    );
  if (kind === "size")
    return t(
      "What range can you put in an account without it hurting? This only changes the setup.",
      "¿Qué rango puedes poner en una cuenta sin que te duela? Esto solo cambia la configuración.",
      "Que faixa você pode colocar em uma conta sem que doa? Isso só muda a configuração.",
    );
  if (kind === "risk")
    return t(
      "How do you want risk to feel? Small, steady, or able to sit with swings.",
      "¿Cómo quieres que se sienta el riesgo? Pequeño, constante o capaz de aguantar oscilaciones.",
      "Como você quer sentir o risco? Pequeno, constante ou capaz de aguentar oscilações.",
    );
  if (kind === "copy")
    return t(
      "How do you want to follow? David's bot, his manual book, or trade it yourself.",
      "¿Cómo quieres seguir? El bot de David, su libro manual u operar por tu cuenta.",
      "Como você quer seguir? O robô do David, a carteira manual dele ou operar por conta própria.",
    );
  if (kind === "route")
    return t(
      "Here is the route the rules picked for your country. It is a setup, not a promise of profit.",
      "Esta es la ruta que las reglas eligieron para tu país. Es una configuración, no una promesa de ganancias.",
      "Esta é a rota que as regras escolheram para o seu país. É uma configuração, não uma promessa de lucro.",
    );
  if (kind === "setup")
    return t(
      "One setup step. Open the signup if there is one, then tap I did it. If you get stuck, tap I'm stuck and I'll stay on this step.",
      "Un paso de configuración. Abre el registro si lo hay y luego toca Ya lo hice. Si te atoras, toca Me atoré y me quedo en este paso.",
      "Um passo de configuração. Abra o cadastro, se houver, e depois toque em Já fiz. Se travar, toque em Travei e eu fico neste passo.",
    );
  if (kind === "api")
    return t(
      "Now your trading bot. It follows written rules, and it starts on paper. Genio, the bot for CME Micro Futures, is in Demo and paper validation. A read-only key lets the desk see a balance and trades. It cannot withdraw. This preview only pretends to connect, and it does not send the key anywhere.",
      "Ahora tu bot de comercio bursátil. Sigue reglas escritas y empieza en simulado. Genio, el bot para CME Micro Futures, está en modo Demo y validación en simulado. Una clave de solo lectura deja que la mesa vea un saldo y las operaciones. No puede retirar dinero. Esta vista previa solo simula la conexión y no envía la clave a ningún lado.",
      "Agora o seu robô de comércio no mercado. Ele segue regras escritas e começa no simulado. O Genio, o robô para CME Micro Futures, está em modo Demo e validação no simulado. Uma chave somente leitura deixa a mesa ver o saldo e as operações. Ela não pode sacar. Esta prévia só simula a conexão e não envia a chave para lugar nenhum.",
    );
  if (kind === "tool")
    return t(
      "Pick the chart or broker tool you'll use. TradingView is the usual charts seat.",
      "Elige la herramienta de gráficos o de bróker que vas a usar. TradingView es la opción habitual para gráficos.",
      "Escolha a ferramenta de gráficos ou de corretora que você vai usar. O TradingView é a opção habitual para gráficos.",
    );
  if (kind === "offer")
    return `${t(
      "You pay seventeen dollars a month plus usage for All-Access, and that opens all three masteries and every AI tool. Usage is billed monthly at actual use, with a thirty dollar monthly usage minimum. You can cancel anytime. Copy trading has its own monthly program payment: thirty percent when the copy trading profits, with a seventeen dollar minimum, until our share reaches one million.",
      "Pagas diecisiete dólares al mes más uso por All-Access, y eso abre las tres maestrías y todas las herramientas de IA. El uso se cobra cada mes según el uso real, con un mínimo de uso de treinta dólares al mes. Puedes cancelar cuando quieras. La copia de operaciones tiene su propio pago mensual del programa: el treinta por ciento cuando la copia de operaciones da ganancias, con un mínimo de diecisiete dólares, hasta que nuestra parte llegue a un millón.",
      "Você paga dezessete dólares por mês mais uso pelo All-Access, e isso abre os três masteries e todas as ferramentas de IA. O uso é cobrado mensalmente pelo uso real, com um mínimo de uso de trinta dólares por mês. Você pode cancelar quando quiser. A cópia de operações tem o seu próprio pagamento mensal do programa: trinta por cento quando a cópia de operações dá lucro, com mínimo de dezessete dólares, até a nossa parte chegar a um milhão.",
    )} ${studentAiLine(lang)} ${goalDisclaimer(lang)}`;
  return t(
    "You're in. The ten million is a goal, starting at zero. The desk is the next step.",
    "Ya estás dentro. Los diez millones son una meta que empieza en cero. La mesa es el siguiente paso.",
    "Você está dentro. Os dez milhões são uma meta que começa do zero. A mesa é o próximo passo.",
  );
}

export function loadJourney(): Journey {
  try {
    const raw = localStorage.getItem(JOURNEY_KEY);
    if (!raw) return emptyJourney();
    const parsed = JSON.parse(raw) as Partial<Journey>;
    const journey = { ...emptyJourney(), ...parsed, stepKey: parsed.stepKey || "welcome" };
    const steps = buildSteps(journey);
    if (!steps.some((step) => step.key === journey.stepKey)) journey.stepKey = "welcome";
    return journey;
  } catch {
    return emptyJourney();
  }
}

export function saveJourney(journey: Journey): void {
  localStorage.setItem(JOURNEY_KEY, JSON.stringify(journey));
}

export function advance(journey: Journey, patch: Partial<Journey>): Journey {
  const next = { ...journey, ...patch };
  const steps = buildSteps(next);
  const index = Math.max(0, steps.findIndex((step) => step.key === journey.stepKey));
  next.stepKey = steps[Math.min(steps.length - 1, index + 1)]?.key ?? journey.stepKey;
  return next;
}

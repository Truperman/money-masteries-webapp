import { countryName } from "./data";
import { translator, type Lang, type Translate } from "./lang";
import { PROP_COPY_RULE, pick } from "./setupCoach";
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

function experienceLine(experience: Answers["experience"], t: Translate): string {
  if (experience === "new")
    return t(
      "You said you are new, so the checklist stays step by step.",
      "Dijiste que eres principiante, así que la lista va paso a paso.",
      "Você disse que é iniciante, então a lista segue passo a passo.",
    );
  if (experience === "some")
    return t(
      "You have some trades behind you, so this is a routing decision more than a lesson.",
      "Ya tienes algunas operaciones encima, así que esto es más una decisión de ruta que una lección.",
      "Você já tem algumas operações no currículo, então isto é mais uma decisão de rota do que uma aula.",
    );
  return t(
    "You already trade, so the useful part is the venue and the assignment.",
    "Ya operas, así que lo útil aquí es la plataforma y la asignación.",
    "Você já opera, então o que importa aqui é a plataforma e a atribuição.",
  );
}

function cryptoSection(country: string, lang: Lang): PlanSection {
  const t = translator(lang);
  if (country === "US") {
    return {
      id: "us-crypto",
      eyebrow: t("United States · crypto", "Estados Unidos · cripto", "Estados Unidos · cripto"),
      title: t("Kraken or Coinbase, then TradersPost", "Kraken o Coinbase, luego TradersPost", "Kraken ou Coinbase, depois TradersPost"),
      body: t(
        "US students stay on a US spot venue. You connect your own Kraken or Coinbase account and subscribe to David's bot strategy or his manual strategy. Spot only. TradersPost does not copy crypto futures, and this path does not use an offshore exchange.",
        "Los estudiantes de EE. UU. se quedan en una plataforma de compra al contado de EE. UU. Conectas tu propia cuenta de Kraken o Coinbase y te suscribes a la estrategia del bot de David o a su estrategia manual. Solo al contado. TradersPost no copia futuros de cripto y esta ruta no usa un exchange extranjero.",
        "Alunos dos EUA ficam em uma plataforma à vista dos EUA. Você conecta sua própria conta na Kraken ou na Coinbase e assina a estratégia do robô do David ou a estratégia manual dele. Só à vista. A TradersPost não copia futuros de cripto, e esta rota não usa uma exchange estrangeira.",
      ),
      notes: [
        t("David publishes two strategies. Your assignment is one of them.", "David publica dos estrategias. Tu asignación es una de ellas.", "David publica duas estratégias. A sua atribuição é uma delas."),
        t(
          "If he switches you, you subscribe to the other strategy yourself. The platform does not move you.",
          "Si te cambia, tú mismo te suscribes a la otra estrategia. La plataforma no te mueve.",
          "Se ele trocar você, você mesmo assina a outra estratégia. A plataforma não move você.",
        ),
        t(
          "You set the size. You can pause it. David never gets your password.",
          "Tú defines el tamaño. Puedes pausarla. David nunca recibe tu contraseña.",
          "Você define o tamanho. Pode pausar. David nunca recebe a sua senha.",
        ),
      ],
    };
  }
  if (OFFSHORE_COPY_BLOCKED.has(country)) {
    const where = countryName(country, lang);
    return {
      id: "crypto-blocked",
      eyebrow: t("Crypto · venue check", "Cripto · revisión de plataforma", "Cripto · verificação da plataforma"),
      title: t("No offshore copy link from this country", "Sin enlace de copia extranjero desde este país", "Sem link de cópia estrangeiro para este país"),
      body: t(
        `${where} is one of the places this preview will not send to Bitget. Canada, France, Germany, and Japan are on Bitget's restricted list along with the United States, and the US is also excluded from Bybit, BingX, and OKX copy trading. A later pass can add a venue that actually accepts your residence. Until then, crypto here is education only.`,
        `${where} es uno de los lugares que esta vista previa no enviará a Bitget. Canadá, Francia, Alemania y Japón están en la lista restringida de Bitget junto con Estados Unidos, y EE. UU. también está excluido del copy trading de Bybit, BingX y OKX. Más adelante se puede agregar una plataforma que sí acepte tu residencia. Mientras tanto, aquí la cripto es solo educación.`,
        `${where} é um dos lugares que esta prévia não vai mandar para a Bitget. Canadá, França, Alemanha e Japão estão na lista restrita da Bitget junto com os Estados Unidos, e os EUA também estão excluídos do copy trading da Bybit, BingX e OKX. Mais adiante dá para adicionar uma plataforma que aceite a sua residência. Até lá, cripto aqui é só educação.`,
      ),
      notes: [
        t("Do not open an account at a venue that prohibits your country.", "No abras una cuenta en una plataforma que prohíbe tu país.", "Não abra conta em uma plataforma que proíbe o seu país."),
        t(
          "Futures, if you asked for them, stay on the broker path below.",
          "Los futuros, si los pediste, siguen en la ruta de bróker de abajo.",
          "Os futuros, se você pediu, continuam no caminho de corretora abaixo.",
        ),
      ],
    };
  }
  return {
    id: "intl-crypto",
    eyebrow: t("International · crypto", "Internacional · cripto", "Internacional · cripto"),
    title: t("Bitget private copy portfolio", "Portafolio privado de copia en Bitget", "Portfólio privado de cópia na Bitget"),
    body: t(
      "The default is David's private Bitget portfolio, opened from his invite. Bybit and BingX private modes are the alternates. Bot and manual are two different portfolios. This preview cannot move you between them — if your assignment changes, you unfollow one and follow the other.",
      "Lo predeterminado es el portafolio privado de David en Bitget, que se abre con su invitación. Los modos privados de Bybit y BingX son las alternativas. Bot y manual son dos portafolios distintos. Esta vista previa no puede moverte entre ellos: si cambia tu asignación, dejas de seguir uno y sigues el otro.",
      "O padrão é o portfólio privado do David na Bitget, aberto pelo convite dele. Os modos privados da Bybit e da BingX são as alternativas. Robô e manual são dois portfólios diferentes. Esta prévia não consegue mover você entre eles: se a sua atribuição mudar, você deixa de seguir um e passa a seguir o outro.",
    ),
    notes: [
      t(
        "Confirm Bitget accepts your country before you use the invite. The blocked list in this preview is not exhaustive.",
        "Confirma que Bitget acepta tu país antes de usar la invitación. La lista de bloqueos de esta vista previa no es exhaustiva.",
        "Confirme que a Bitget aceita o seu país antes de usar o convite. A lista de bloqueios desta prévia não é completa.",
      ),
      t("Copy size is yours. You can unfollow without asking anyone.", "El tamaño de la copia es tuyo. Puedes dejar de seguir sin pedirle permiso a nadie.", "O tamanho da cópia é seu. Você pode deixar de seguir sem pedir a ninguém."),
      t(
        "Profit share, if the exchange pays David as the lead, is separate from the monthly program payment.",
        "El reparto de ganancias, si el exchange le paga a David como líder, es aparte del pago mensual del programa.",
        "A divisão de lucro, se a exchange pagar o David como líder, é separada do pagamento mensal do programa.",
      ),
    ],
  };
}

function paperSection(lang: Lang): PlanSection {
  const t = translator(lang);
  return {
    id: "paper",
    eyebrow: t("Budget · start smaller", "Presupuesto · empieza más pequeño", "Orçamento · comece menor"),
    title: t("Paper or simulator first", "Primero en papel o simulador", "Primeiro no papel ou no simulador"),
    body: t(
      "Under $500 is a tight fit for the live tool stack. TradersPost live plans start near $49 a month at list price, and Tradovate's API add-on is aimed at a funded live account over $1,000. Use a simulator until those minimums are comfortable. Nothing here requires you to fund an account today.",
      "Menos de $500 queda justo para las herramientas en vivo. Los planes en vivo de TradersPost empiezan cerca de $49 al mes a precio de lista, y el complemento de API de Tradovate está pensado para una cuenta en vivo fondeada de más de $1,000. Usa un simulador hasta que esos mínimos te resulten cómodos. Nada aquí te exige fondear una cuenta hoy.",
      "Menos de $500 fica apertado para as ferramentas ao vivo. Os planos ao vivo da TradersPost começam perto de $49 por mês no preço de tabela, e o complemento de API da Tradovate é voltado para uma conta ao vivo com mais de $1,000. Use um simulador até esses mínimos ficarem confortáveis. Nada aqui exige que você deposite em uma conta hoje.",
    ),
    notes: [
      t(
        "The route below is still the one you would use later. It is not a prompt to add risk now.",
        "La ruta de abajo sigue siendo la que usarías más adelante. No es una invitación a sumar riesgo ahora.",
        "A rota abaixo continua sendo a que você usaria mais tarde. Não é um convite para assumir risco agora.",
      ),
    ],
  };
}

function futuresSection(lang: Lang): PlanSection {
  const t = translator(lang);
  return {
    id: "futures",
    eyebrow: t("Futures · any country", "Futuros · cualquier país", "Futuros · qualquer país"),
    title: t("Your broker, your alerts", "Tu bróker, tus alertas", "Sua corretora, seus alertas"),
    body: t(
      "Futures run on your own Tradovate or NinjaTrader account, with TradingView alerts into a connector you control. Tradovate is the broker path for copy trading: the account is in your name, you set the size, and you can stop at any time. Interactive Brokers (IBKR) is the multi-asset option if you also want stocks, options, and forex in one global account. David never holds your login.",
      "Los futuros corren en tu propia cuenta de Tradovate o NinjaTrader, con alertas de TradingView hacia un conector que tú controlas. Tradovate es la ruta de bróker para copia de operaciones: la cuenta está a tu nombre, tú defines el tamaño y puedes detenerlo cuando quieras. Interactive Brokers (IBKR) es la opción multiactivo si también quieres acciones, opciones y divisas en una sola cuenta global. David nunca tiene tu acceso.",
      "Os futuros rodam na sua própria conta na Tradovate ou na NinjaTrader, com alertas do TradingView indo para um conector que você controla. A Tradovate é o caminho de corretora para a cópia de operações: a conta está no seu nome, você define o tamanho e pode parar quando quiser. A Interactive Brokers (IBKR) é a opção multiativos se você também quiser ações, opções e câmbio em uma única conta global. David nunca fica com o seu login.",
    ),
    notes: [
      t(
        "Confirm the broker accepts your country. Tradovate opens many non-US accounts; ask them before you apply.",
        "Confirma que el bróker acepta tu país. Tradovate abre muchas cuentas fuera de EE. UU.; pregúntales antes de aplicar.",
        "Confirme que a corretora aceita o seu país. A Tradovate abre muitas contas fora dos EUA; pergunte antes de se cadastrar.",
      ),
      t(
        "Keep this stack off prop-firm evaluations. Those firms restrict copying another trader.",
        "Mantén esto fuera de las evaluaciones de firmas de fondeo. Esas firmas restringen copiar a otro trader.",
        "Mantenha isto fora das avaliações de mesas proprietárias. Essas empresas restringem copiar outro trader.",
      ),
      t(
        "Automation add-ons are a later choice. This preview does not send orders.",
        "Los complementos de automatización son una decisión para después. Esta vista previa no envía órdenes.",
        "Os complementos de automação ficam para depois. Esta prévia não envia ordens.",
      ),
    ],
  };
}

function propSection(lang: Lang): PlanSection {
  const t = translator(lang);
  return {
    id: "prop",
    eyebrow: t("Separate track", "Ruta aparte", "Trilha separada"),
    title: t("Prop firms, independent trading only", "Firmas de fondeo, solo comercio bursátil independiente", "Mesas proprietárias, só comércio no mercado independente"),
    body: t(
      "Tradeify Lightning (Instant Funding: a funded account from day one, a 90% profit split, and an end-of-day drawdown) is the featured partner. Apex, Topstep, MyFundedFutures, and Take Profit Trader are alternates. All of them are for an account you trade yourself. They are not a copy destination, and all five restrict copying or mirroring another person. No bot feed, no manual feed, no signal relay on that account.",
      "Tradeify Lightning (Instant Funding: una cuenta fondeada desde el primer día, 90% de reparto de ganancias y drawdown al cierre del día) es el socio destacado. Apex, Topstep, MyFundedFutures y Take Profit Trader son alternativas. Todas son para una cuenta que operas tú. No son un destino de copia, y las cinco restringen copiar o replicar a otra persona. Sin señal del bot, sin señal manual y sin reenvío de señales en esa cuenta.",
      "Tradeify Lightning (Instant Funding: uma conta financiada desde o primeiro dia, 90% de divisão de lucro e drawdown no fim do dia) é o parceiro em destaque. Apex, Topstep, MyFundedFutures e Take Profit Trader são alternativas. Todas são para uma conta que você mesmo opera. Não são destino de cópia, e as cinco restringem copiar ou espelhar outra pessoa. Sem sinal do robô, sem sinal manual e sem repasse de sinais nessa conta.",
    ),
    notes: [
      pick(PROP_COPY_RULE, lang),
      t("Apex forbids trade copying with other traders.", "Apex prohíbe copiar operaciones con otros traders.", "A Apex proíbe copiar operações com outros traders."),
      t(
        "Topstep's copier is for your own accounts. Coordinated trading with other people is banned.",
        "El copiador de Topstep es para tus propias cuentas. El comercio bursátil coordinado con otras personas está prohibido.",
        "O copiador da Topstep é para as suas próprias contas. Operar de forma coordenada com outras pessoas é proibido.",
      ),
      t("Tradeify prohibits copying or mirroring another person.", "Tradeify prohíbe copiar o replicar a otra persona.", "A Tradeify proíbe copiar ou espelhar outra pessoa."),
      t(
        "MyFundedFutures allows copiers across your own accounts, not copying other traders.",
        "MyFundedFutures permite copiadores entre tus propias cuentas, no copiar a otros traders.",
        "A MyFundedFutures permite copiadores entre as suas próprias contas, não copiar outros traders.",
      ),
      t(
        "Take Profit Trader bars real-time mirroring and pre-arranged signals.",
        "Take Profit Trader prohíbe la réplica en tiempo real y las señales acordadas de antemano.",
        "A Take Profit Trader proíbe espelhamento em tempo real e sinais combinados de antemão.",
      ),
    ],
    separate: true,
  };
}

function headlineFor(ids: SectionId[], t: Translate): string {
  const crypto = ids.find((id) => id === "us-crypto" || id === "intl-crypto" || id === "crypto-blocked");
  const futures = ids.includes("futures");
  if (crypto === "crypto-blocked" && futures)
    return t("Education for crypto. Your own broker for futures.", "Educación para cripto. Tu propio bróker para futuros.", "Educação para cripto. Sua própria corretora para futuros.");
  if (crypto === "crypto-blocked")
    return t("We will not send a copy link to that country.", "No enviaremos un enlace de copia a ese país.", "Não vamos mandar um link de cópia para esse país.");
  if (crypto === "us-crypto" && futures)
    return t("US spot crypto, plus a futures stack you own.", "Cripto al contado en EE. UU., más un conjunto de futuros que es tuyo.", "Cripto à vista nos EUA, mais uma estrutura de futuros que é sua.");
  if (crypto === "intl-crypto" && futures)
    return t("Bitget for crypto. Your broker for futures.", "Bitget para cripto. Tu bróker para futuros.", "Bitget para cripto. Sua corretora para futuros.");
  if (crypto === "us-crypto") return t("Spot crypto, on a US venue.", "Cripto al contado, en una plataforma de EE. UU.", "Cripto à vista, em uma plataforma dos EUA.");
  if (crypto === "intl-crypto") return t("A private copy portfolio on Bitget.", "Un portafolio privado de copia en Bitget.", "Um portfólio privado de cópia na Bitget.");
  if (futures) return t("Futures on your own broker.", "Futuros en tu propio bróker.", "Futuros na sua própria corretora.");
  return t("Your setup, in one place.", "Tu configuración, en un solo lugar.", "Sua configuração, em um só lugar.");
}

function routeLabelFor(sections: PlanSection[], t: Translate): string {
  const ids = sections.filter((section) => section.id !== "prop" && section.id !== "paper").map((section) => section.id);
  if (ids.includes("crypto-blocked") && ids.includes("futures")) return t("Education + futures", "Educación + futuros", "Educação + futuros");
  if (ids.includes("crypto-blocked")) return t("Education only", "Solo educación", "Só educação");
  if (ids.includes("us-crypto") && ids.includes("futures")) return t("US crypto + futures", "Cripto en EE. UU. + futuros", "Cripto nos EUA + futuros");
  if (ids.includes("intl-crypto") && ids.includes("futures")) return t("Intl crypto + futures", "Cripto internacional + futuros", "Cripto internacional + futuros");
  if (ids.includes("us-crypto")) return t("US crypto", "Cripto en EE. UU.", "Cripto nos EUA");
  if (ids.includes("intl-crypto")) return t("International crypto", "Cripto internacional", "Cripto internacional");
  if (ids.includes("futures")) return t("Futures", "Futuros", "Futuros");
  return t("Desk", "Mesa", "Mesa");
}

export function buildPlan(input: Answers, lang: Lang = "en"): Plan {
  const t = translator(lang);
  const wantsCrypto = input.market === "crypto" || input.market === "both";
  const wantsFutures = input.market === "futures" || input.market === "both";
  const sections: PlanSection[] = [];

  if (wantsCrypto) sections.push(cryptoSection(input.country, lang));
  if (wantsFutures && input.budget === "under-500") sections.push(paperSection(lang));
  if (wantsFutures) sections.push(futuresSection(lang));
  const prop = propSection(lang);
  if (input.goal === "independent") sections.unshift(prop);
  else sections.push(prop);

  const marketIds = sections.map((section) => section.id);
  const where = countryName(input.country, lang);
  const line = experienceLine(input.experience, t);
  const goal = goalPhrase(input.goal, t);
  const lede =
    input.goal === "independent"
      ? t(
          `${line} You want to trade independently, so the prop track is first and it carries no copy feed. ${where} still decides the crypto venue, if you use one at all.`,
          `${line} Quieres operar de forma independiente, así que la ruta de fondeo va primero y no lleva señal de copia. ${where} sigue decidiendo la plataforma de cripto, si es que usas una.`,
          `${line} Você quer operar de forma independente, então a trilha das mesas proprietárias vem primeiro e não leva sinal de cópia. ${where} continua decidindo a plataforma de cripto, se você usar uma.`,
        )
      : t(
          `${line} From ${where}, the rules pick the venue. Your goal — ${goal} — changes the emphasis, not the compliance line: copy never sits on a prop account.`,
          `${line} Desde ${where}, las reglas eligen la plataforma. Tu meta (${goal}) cambia el énfasis, no la línea de cumplimiento: la copia nunca va en una cuenta de fondeo.`,
          `${line} De ${where}, as regras escolhem a plataforma. A sua meta (${goal}) muda a ênfase, não a regra de conformidade: cópia nunca fica em uma conta de mesa proprietária.`,
        );

  const caution =
    input.budget === "under-500"
      ? t(
          "This is a setup, not a signal to fund an account. Start with size you can afford to lose.",
          "Esto es una configuración, no una señal para fondear una cuenta. Empieza con un tamaño que puedas permitirte perder.",
          "Isto é uma configuração, não um sinal para depositar em uma conta. Comece com um tamanho que você pode perder.",
        )
      : input.experience === "new"
        ? t(
            "New here is fine. The checklist is the product. It is not a promise that the next trade works.",
            "Ser principiante está bien. La lista de pasos es el producto. No es una promesa de que la próxima operación salga bien.",
            "Ser iniciante não tem problema. A lista de passos é o produto. Não é uma promessa de que a próxima operação vai dar certo.",
          )
        : null;

  return {
    routeLabel: routeLabelFor(sections, t),
    headline: headlineFor(marketIds, t),
    lede,
    caution,
    sections,
  };
}

function goalPhrase(goal: Goal, t: Translate): string {
  if (goal === "learn") return t("learning the process", "aprender el proceso", "aprender o processo");
  if (goal === "copy") return t("copying David's trades", "copiar las operaciones de David", "copiar as operações do David");
  if (goal === "independent") return t("trading on your own", "operar por tu cuenta", "operar por conta própria");
  return t("a mix of copying and your own trades", "una mezcla de copia y operaciones propias", "um pouco de cópia e um pouco de operações próprias");
}

function bookName(source: CopySource, t: Translate): string {
  return source === "bot" ? t("David's bot", "bot de David", "robô do David") : t("David manual", "David manual", "David manual");
}

/** "of David's bot" with the article, for sentences in Spanish and Portuguese. */
function bookOf(source: CopySource, t: Translate): string {
  return source === "bot"
    ? t("David's bot", "del bot de David", "do robô do David")
    : t("David manual", "del libro manual de David", "do livro manual do David");
}

export function sourceLinks(id: SectionId, source: CopySource, lang: Lang = "en"): { label: string; linkKey: string }[] {
  const t = translator(lang);
  const book = bookName(source, t);
  if (id === "intl-crypto") {
    return [
      {
        label: `${t("Bitget invite", "Invitación de Bitget", "Convite da Bitget")} · ${book}`,
        linkKey: source === "bot" ? "bitgetBot" : "bitgetManual",
      },
      { label: t("Bybit private mode", "Modo privado de Bybit", "Modo privado da Bybit"), linkKey: "bybit" },
      { label: t("BingX private copy", "Copia privada de BingX", "Cópia privada da BingX"), linkKey: "bingx" },
    ];
  }
  if (id === "us-crypto") {
    return [
      { label: "Kraken", linkKey: "kraken" },
      { label: "Coinbase", linkKey: "coinbase" },
      {
        label: `TradersPost · ${book}`,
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

export function checklistFor(plan: Plan, source: CopySource, lang: Lang = "en"): CheckItem[] {
  const t = translator(lang);
  const items: CheckItem[] = [];
  const book = bookName(source, t);
  for (const section of plan.sections) {
    if (section.id === "intl-crypto") {
      items.push(
        {
          id: "intl-1",
          title: t("Read the disclosure, then open the Bitget invite", "Lee el aviso y luego abre la invitación de Bitget", "Leia o aviso e depois abra o convite da Bitget"),
          detail: t(
            `Use the ${book} invite. The other portfolio is the one you would switch to later.`,
            `Usa la invitación ${bookOf(source, t)}. El otro portafolio es al que te cambiarías después.`,
            `Use o convite ${bookOf(source, t)}. O outro portfólio é o que você usaria se trocasse depois.`,
          ),
        },
        {
          id: "intl-2",
          title: t("Open the account in your own name", "Abre la cuenta a tu nombre", "Abra a conta no seu nome"),
          detail: t(
            "Complete the exchange's identity check. Private elite portfolios expect KYC.",
            "Completa la verificación de identidad del exchange. Los portafolios privados elite piden KYC.",
            "Conclua a verificação de identidade da exchange. Os portfólios privados elite exigem KYC.",
          ),
        },
        {
          id: "intl-3",
          title: t("Follow that portfolio and set your size", "Sigue ese portafolio y define tu tamaño", "Siga esse portfólio e defina o seu tamanho"),
          detail: t(
            "You choose the copy amount. Confirm you can unfollow on your own.",
            "Tú eliges el monto de la copia. Confirma que puedes dejar de seguir por tu cuenta.",
            "Você escolhe o valor da cópia. Confirme que pode deixar de seguir sozinho.",
          ),
        },
        {
          id: "intl-4",
          title: t("Remember how a switch works", "Recuerda cómo funciona un cambio", "Lembre como funciona uma troca"),
          detail: t(
            "If David changes your assignment, unfollow this portfolio and follow the other invite. The exchange does not move copiers across.",
            "Si David cambia tu asignación, deja de seguir este portafolio y sigue la otra invitación. El exchange no mueve a los copiadores.",
            "Se o David mudar a sua atribuição, deixe de seguir este portfólio e siga o outro convite. A exchange não move os copiadores.",
          ),
        },
      );
    }
    if (section.id === "us-crypto") {
      items.push(
        {
          id: "us-1",
          title: t("Open Kraken or Coinbase from the disclosed link", "Abre Kraken o Coinbase desde el enlace indicado", "Abra a Kraken ou a Coinbase pelo link indicado"),
          detail: t(
            "This path is spot only. Skip any futures or offshore prompt.",
            "Esta ruta es solo al contado. Omite cualquier invitación a futuros o a plataformas extranjeras.",
            "Esta rota é só à vista. Ignore qualquer convite para futuros ou plataformas estrangeiras.",
          ),
        },
        {
          id: "us-2",
          title: t("Verify the account yourself", "Verifica la cuenta tú mismo", "Verifique a conta você mesmo"),
          detail: t(
            "David does not take the login, the password, or a withdrawal key.",
            "David no recibe el usuario, la contraseña ni una clave de retiro.",
            "David não recebe o login, a senha nem uma chave de saque.",
          ),
        },
        {
          id: "us-3",
          title: t(
            `Subscribe to the TradersPost strategy for ${book}`,
            `Suscríbete a la estrategia de TradersPost ${bookOf(source, t)}`,
            `Assine a estratégia da TradersPost ${bookOf(source, t)}`,
          ),
          detail: t(
            "The other strategy is the one you would move to if your assignment changes.",
            "La otra estrategia es a la que te pasarías si cambia tu asignación.",
            "A outra estratégia é a que você usaria se a sua atribuição mudar.",
          ),
        },
        {
          id: "us-4",
          title: t("Set size and a pause", "Define el tamaño y una pausa", "Defina o tamanho e uma pausa"),
          detail: t(
            "You should be able to stop the subscription without emailing anyone.",
            "Deberías poder detener la suscripción sin escribirle a nadie.",
            "Você deve conseguir parar a assinatura sem mandar e-mail para ninguém.",
          ),
        },
      );
    }
    if (section.id === "crypto-blocked") {
      items.push(
        {
          id: "block-1",
          title: t("Do not open a prohibited copy venue", "No abras una plataforma de copia prohibida", "Não abra uma plataforma de cópia proibida"),
          detail: t(
            "If a link ever appears for Bitget, Bybit, or BingX, ignore it until someone confirms your country is accepted.",
            "Si alguna vez aparece un enlace de Bitget, Bybit o BingX, ignóralo hasta que alguien confirme que aceptan tu país.",
            "Se algum dia aparecer um link da Bitget, Bybit ou BingX, ignore até alguém confirmar que o seu país é aceito.",
          ),
        },
        {
          id: "block-2",
          title: t("Stay on education for crypto", "Quédate en educación para cripto", "Fique na educação para cripto"),
          detail: t(
            "Use the futures checklist only if you also asked for futures.",
            "Usa la lista de futuros solo si también pediste futuros.",
            "Use a lista de futuros só se você também pediu futuros.",
          ),
        },
      );
    }
    if (section.id === "paper") {
      items.push({
        id: "paper-1",
        title: t("Use a simulator before you pay for live tools", "Usa un simulador antes de pagar herramientas en vivo", "Use um simulador antes de pagar ferramentas ao vivo"),
        detail: t(
          "Revisit the broker and connector steps when a funded account and the monthly tool cost both fit.",
          "Vuelve a los pasos del bróker y del conector cuando una cuenta fondeada y el costo mensual de las herramientas te cuadren.",
          "Volte aos passos da corretora e do conector quando uma conta com saldo e o custo mensal das ferramentas couberem no seu bolso.",
        ),
      });
    }
    if (section.id === "futures") {
      items.push(
        {
          id: "fut-1",
          title: t("Choose Tradovate or NinjaTrader and confirm your country", "Elige Tradovate o NinjaTrader y confirma tu país", "Escolha Tradovate ou NinjaTrader e confirme o seu país"),
          detail: t(
            "Tradovate is the broker path for copy trading. Ask the broker before you apply if you are outside the United States. Want stocks and options too? Interactive Brokers (IBKR) is the multi-asset option.",
            "Tradovate es la ruta de bróker para copia de operaciones. Si estás fuera de Estados Unidos, pregunta al bróker antes de aplicar. ¿También quieres acciones y opciones? Interactive Brokers (IBKR) es la opción multiactivo.",
            "A Tradovate é o caminho de corretora para a cópia de operações. Se você está fora dos Estados Unidos, pergunte à corretora antes de se cadastrar. Quer ações e opções também? A Interactive Brokers (IBKR) é a opção multiativos.",
          ),
        },
        {
          id: "fut-2",
          title: t("Keep the account off any prop evaluation", "Mantén la cuenta fuera de cualquier evaluación de fondeo", "Mantenha a conta fora de qualquer avaliação de mesa proprietária"),
          detail: t(
            "Prop rules in this desk ban copying another person. Use the separate prop track if you want an evaluation.",
            "Las reglas de fondeo en esta mesa prohíben copiar a otra persona. Usa la ruta de fondeo aparte si quieres una evaluación.",
            "As regras de mesa proprietária nesta mesa proíbem copiar outra pessoa. Use a trilha separada se quiser uma avaliação.",
          ),
        },
        {
          id: "fut-3",
          title: t("Plan alerts on your own TradingView seat", "Planea alertas en tu propia cuenta de TradingView", "Planeje alertas na sua própria conta do TradingView"),
          detail: t(
            "Webhooks need a paid TradingView plan. The connector, when you add one, webhooks into your account only.",
            "Los webhooks necesitan un plan pagado de TradingView. El conector, cuando agregues uno, envía webhooks solo a tu cuenta.",
            "Os webhooks exigem um plano pago do TradingView. O conector, quando você adicionar um, envia webhooks só para a sua conta.",
          ),
        },
        {
          id: "fut-4",
          title: t("Leave order routing for later", "Deja el enrutamiento de órdenes para después", "Deixe o roteamento de ordens para depois"),
          detail: t(
            "This preview does not connect a bot to your broker and does not store API keys.",
            "Esta vista previa no conecta un bot a tu bróker ni guarda claves de API.",
            "Esta prévia não conecta um robô à sua corretora e não guarda chaves de API.",
          ),
        },
      );
    }
    if (section.id === "prop") {
      items.push(
        {
          id: "prop-1",
          title: t("Pick at most one firm to read, not to copy", "Elige como máximo una firma para revisar, no para copiar", "Escolha no máximo uma empresa para ler, não para copiar"),
          detail: t(
            "Tradeify Lightning is the featured partner: instant funding, a 90% profit split, and an end-of-day drawdown. Open the rule next to the link. If it forbids copying other people, believe the firm.",
            "Tradeify Lightning es el socio destacado: fondeo instantáneo, 90% de reparto de ganancias y drawdown al cierre del día. Abre la regla junto al enlace. Si prohíbe copiar a otras personas, créele a la firma.",
            "Tradeify Lightning é o parceiro em destaque: financiamento instantâneo, 90% de divisão de lucro e drawdown no fim do dia. Abra a regra ao lado do link. Se ela proíbe copiar outras pessoas, acredite na empresa.",
          ),
        },
        {
          id: "prop-2",
          title: t(
            "Keep David's bot and David manual away from that login",
            "Mantén el bot de David y David manual lejos de ese acceso",
            "Mantenha o robô do David e o David manual longe desse login",
          ),
          detail: t(
            "No invite, no strategy subscription, no alert relay on the evaluation.",
            "Sin invitación, sin suscripción a estrategias y sin reenvío de alertas en la evaluación.",
            "Sem convite, sem assinatura de estratégia e sem repasse de alertas na avaliação.",
          ),
        },
        {
          id: "prop-3",
          title: t("Treat the link as a referral", "Trata el enlace como una referencia", "Trate o link como uma indicação"),
          detail: t(
            "Money Masteries may earn a commission. You still pay the firm's posted price. You trade it yourself.",
            "Money Masteries puede ganar una comisión. Igual pagas el precio publicado de la firma. La operas tú.",
            "A Money Masteries pode ganhar uma comissão. Você continua pagando o preço publicado da empresa. Quem opera é você.",
          ),
        },
      );
    }
  }
  return items;
}

export function portfolioLink(
  student: Pick<Student, "country" | "market" | "copySource">,
  lang: Lang = "en",
): { label: string; linkKey: string; switchHint: string } | null {
  const t = translator(lang);
  const source = student.copySource;
  const book = bookName(source, t);
  const other = bookName(source === "bot" ? "manual" : "bot", t);
  if (student.market === "futures") return null;
  if (student.country === "US") {
    return {
      label: `TradersPost · ${book}`,
      linkKey: source === "bot" ? "traderspostBot" : "traderspostManual",
      switchHint: t(
        `To move to ${other}, subscribe to that strategy and leave this one. TradersPost does not switch you.`,
        `Para pasarte a ${other}, suscríbete a esa estrategia y deja esta. TradersPost no te cambia.`,
        `Para mudar para ${other}, assine essa estratégia e saia desta. A TradersPost não troca você.`,
      ),
    };
  }
  if (OFFSHORE_COPY_BLOCKED.has(student.country)) return null;
  if (student.market === "crypto" || student.market === "both") {
    return {
      label: `${t("Bitget private portfolio", "Portafolio privado de Bitget", "Portfólio privado da Bitget")} · ${book}`,
      linkKey: source === "bot" ? "bitgetBot" : "bitgetManual",
      switchHint: t(
        `To move to ${other}, unfollow this portfolio and follow the other invite. Bitget does not move copiers for you.`,
        `Para pasarte a ${other}, deja de seguir este portafolio y sigue la otra invitación. Bitget no mueve a los copiadores por ti.`,
        `Para mudar para ${other}, deixe de seguir este portfólio e siga o outro convite. A Bitget não move os copiadores por você.`,
      ),
    };
  }
  return null;
}

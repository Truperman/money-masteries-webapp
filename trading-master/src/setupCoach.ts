/**
 * The AI Setup Coach: the four account paths, their steps and the questions members ask.
 * Every line carries [English, Spanish, Portuguese]. Partner buttons name a key only; the URL
 * comes from assets/revamp/affiliate-links.js through affiliateLinks.ts.
 */
import type { TradingAffiliateKey } from "./affiliateLinks";
import type { Budget, Goal, Market } from "./types";

export type Tri = readonly [en: string, es: string, pt: string];
export type SetupPathId = "futures" | "crypto" | "multi" | "prop";

export type CoachStep = { id: string; title: Tri; detail: Tri; partner?: TradingAffiliateKey };
export type CoachQuestion = { id: string; q: Tri; a: Tri };
export type SetupPath = {
  id: SetupPathId;
  name: Tri;
  tagline: Tri;
  partners: TradingAffiliateKey[];
  /** Whether copying another person's trades may run on this account. */
  copyTrading: boolean;
  steps: CoachStep[];
  questions: CoachQuestion[];
};

export const PARTNER_NAMES: Record<TradingAffiliateKey, string> = {
  tradovate: "Tradovate",
  ninjatrader: "NinjaTrader",
  kraken: "Kraken",
  ibkr: "Interactive Brokers (IBKR)",
  tradeify: "Tradeify Lightning",
};

export const PARTNER_ROLES: Record<TradingAffiliateKey, Tri> = {
  tradovate: ["Futures broker — copy-trading path", "Bróker de futuros — ruta de copia de operaciones", "Corretora de futuros — caminho do cópia de operações"],
  ninjatrader: ["Futures brokerage & platform", "Bróker y plataforma de futuros", "Corretora e plataforma de futuros"],
  kraken: ["Crypto exchange", "Exchange de cripto", "Exchange de cripto"],
  ibkr: ["Multi-asset global brokerage", "Bróker global multiactivo", "Corretora global multiativos"],
  tradeify: ["Lightning Instant Funding — 90% profit split, EOD drawdown", "Lightning Instant Funding — 90% de reparto de ganancias, pérdida máxima al cierre del día", "Lightning Instant Funding — 90% de divisão de lucro, pérdida máxima al cierre del día"],
};

/** The compliance line shown next to every prop-firm button and on the coach. */
export const PROP_COPY_RULE: Tri = [
  "Tradeify and other prop firms are for trading your own funded account. They do not allow copying another person's trades or feed. Tradovate is the broker path for copy trading.",
  "Tradeify y las demás firmas de fondeo son para operar tu propia cuenta fondeada. No permiten copiar las operaciones ni la señal de otra persona. Tradovate es la ruta de bróker para copia de operaciones.",
  "A Tradeify e as outras mesas proprietárias são para operar a sua própria conta financiada. Elas não permitem copiar as operações nem o sinal de outra pessoa. A Tradovate é o caminho de corretora para a cópia de operações.",
];

const PARTNER_LINK_QA: CoachQuestion[] = [
  {
    id: "why-link",
    q: ["Why the partner link?", "¿Por qué el enlace de socio?", "Por que o link de parceiro?"],
    a: [
      "It is the official Money Masteries way in, so your account lines up with these setup steps. Money Masteries may earn a commission at no extra cost to you.",
      "Es la entrada oficial de Money Masteries, así tu cuenta coincide con estos pasos. Money Masteries puede ganar una comisión sin costo extra para ti.",
      "É a entrada oficial da Money Masteries, assim sua conta segue estes passos. A Money Masteries pode ganhar uma comissão sem custo extra para você.",
    ],
  },
  {
    id: "link-live",
    q: ["The button says activating", "El botón dice que se activa", "O botão diz que está ativando"],
    a: [
      "The official partner link is being switched on. Please come back shortly instead of signing up on another page, so your account is set up through Money Masteries.",
      "El enlace oficial de socio se está activando. Vuelve en un rato en lugar de registrarte en otra página, así tu cuenta queda configurada con Money Masteries.",
      "O link oficial de parceiro está sendo ativado. Volte daqui a pouco em vez de se cadastrar em outra página, assim sua conta fica configurada pela Money Masteries.",
    ],
  },
];

export const SETUP_PATHS: SetupPath[] = [
  {
    id: "futures",
    name: ["Personal Futures Broker", "Bróker de futuros personal", "Corretora de futuros pessoal"],
    tagline: ["Tradovate or NinjaTrader, in your own name", "Tradovate o NinjaTrader, a tu nombre", "Tradovate ou NinjaTrader, no seu nome"],
    partners: ["tradovate", "ninjatrader"],
    copyTrading: true,
    steps: [
      {
        id: "fut-pick",
        title: ["Pick Tradovate or NinjaTrader", "Elige Tradovate o NinjaTrader", "Escolha Tradovate ou NinjaTrader"],
        detail: [
          "Tradovate is the broker path for copy trading. NinjaTrader adds its desktop charts and order tools. Both are futures accounts in your own name.",
          "Tradovate es la ruta de bróker para copia de operaciones. NinjaTrader suma sus gráficos y herramientas de órdenes de escritorio. Ambas son cuentas de futuros a tu nombre.",
          "A Tradovate é o caminho de corretora para a cópia de operações. A NinjaTrader acrescenta gráficos e ferramentas de ordens no desktop. As duas são contas de futuros no seu nome.",
        ],
      },
      {
        id: "fut-open",
        title: ["Open Tradovate with the Money Masteries partner link", "Abre Tradovate con el enlace de socio de Money Masteries", "Abra a Tradovate pelo link de parceiro da Money Masteries"],
        detail: [
          "Use the partner button. Complete the identity check yourself. Your login and password stay yours.",
          "Usa el botón de socio. Completa tú la verificación de identidad. Tu usuario y contraseña siguen siendo tuyos.",
          "Use o botão de parceiro. Faça você mesmo a verificação de identidade. Seu login e sua senha continuam seus.",
        ],
        partner: "tradovate",
      },
      {
        id: "fut-ninja",
        title: ["Optional: add NinjaTrader", "Opcional: agrega NinjaTrader", "Opcional: adicione a NinjaTrader"],
        detail: [
          "If you want NinjaTrader's desktop platform, open it with its own partner button.",
          "Si quieres la plataforma de escritorio de NinjaTrader, ábrela con su propio botón de socio.",
          "Se você quiser a plataforma desktop da NinjaTrader, abra pelo botão de parceiro dela.",
        ],
        partner: "ninjatrader",
      },
      {
        id: "fut-sim",
        title: ["Practice in the simulator first", "Practica primero en el simulador", "Pratique primeiro no simulador"],
        detail: [
          "Place practice trades before you fund. Check margins and fees for micro contracts.",
          "Haz operaciones de práctica antes de fondear. Revisa márgenes y comisiones de los micro contratos.",
          "Faça operações de treino antes de depositar. Confira margens e taxas dos micro contratos.",
        ],
      },
      {
        id: "fut-fund",
        title: ["Fund only what you can afford to lose", "Fondea solo lo que puedes permitirte perder", "Deposite só o que você pode perder"],
        detail: [
          "Futures use leverage, and losses can be larger than you planned. Copy trading is optional, and you can stop it at any time.",
          "Los futuros usan apalancamiento y las pérdidas pueden ser mayores de lo planeado. La copia de operaciones es opcional y puedes detenerlo cuando quieras.",
          "Futuros usam alavancagem e as perdas podem ser maiores do que o planejado. A cópia de operações é opcional e você pode parar quando quiser.",
        ],
      },
    ],
    questions: [
      {
        id: "fut-copy",
        q: ["Can I copy trades here?", "¿Puedo copiar operaciones aquí?", "Posso copiar operações aqui?"],
        a: [
          "Yes. Your own Tradovate account is the broker path for copy trading in Trading Mastery. You choose the size and you can stop at any time.",
          "Sí. Tu propia cuenta de Tradovate es la ruta de bróker para copia de operaciones en Trading Mastery. Tú eliges el tamaño y puedes detenerlo cuando quieras.",
          "Sim. Sua própria conta na Tradovate é o caminho de corretora para a cópia de operações no Trading Mastery. Você escolhe o tamanho e pode parar quando quiser.",
        ],
      },
      {
        id: "fut-country",
        q: ["Do they accept my country?", "¿Aceptan mi país?", "Eles aceitam meu país?"],
        a: [
          "Many non-US residents can open accounts, but not everyone. Ask the broker before you apply.",
          "Muchos residentes fuera de EE. UU. pueden abrir cuentas, pero no todos. Pregunta al bróker antes de aplicar.",
          "Muitos residentes fora dos EUA podem abrir conta, mas não todos. Pergunte à corretora antes de se cadastrar.",
        ],
      },
    ],
  },
  {
    id: "crypto",
    name: ["Crypto", "Cripto", "Cripto"],
    tagline: ["Kraken spot account", "Cuenta al contado en Kraken", "Conta à vista na Kraken"],
    partners: ["kraken"],
    copyTrading: true,
    steps: [
      {
        id: "cry-open",
        title: ["Open Kraken with the Money Masteries partner link", "Abre Kraken con el enlace de socio de Money Masteries", "Abra a Kraken pelo link de parceiro da Money Masteries"],
        detail: [
          "Use the partner button and create the account in your own name.",
          "Usa el botón de socio y crea la cuenta a tu nombre.",
          "Use o botão de parceiro e crie a conta no seu nome.",
        ],
        partner: "kraken",
      },
      {
        id: "cry-verify",
        title: ["Verify your identity", "Verifica tu identidad", "Verifique sua identidade"],
        detail: [
          "Finish Kraken's identity check. Funding and trading open after it.",
          "Completa la verificación de identidad de Kraken. Después se habilitan los depósitos y el comercio bursátil.",
          "Conclua a verificação de identidade da Kraken. Depósitos e comércio no mercado liberam depois disso.",
        ],
      },
      {
        id: "cry-secure",
        title: ["Lock the account down", "Protege la cuenta", "Proteja a conta"],
        detail: [
          "Turn on two-factor sign-in and a withdrawal address list. Never share your password or a key that can withdraw.",
          "Activa el inicio de sesión en dos pasos y una lista de direcciones de retiro. Nunca compartas tu contraseña ni una clave que pueda retirar.",
          "Ative o login em duas etapas e uma lista de endereços de saque. Nunca compartilhe sua senha nem uma chave que possa sacar.",
        ],
      },
      {
        id: "cry-start",
        title: ["Start small, spot only", "Empieza en pequeño, solo al contado", "Comece pequeno, só à vista"],
        detail: [
          "This path is spot crypto. Skip margin and futures prompts while you learn.",
          "Esta ruta es cripto al contado. Omite las opciones de margen y futuros mientras aprendes.",
          "Este caminho é cripto à vista. Ignore opções de margem e futuros enquanto aprende.",
        ],
      },
    ],
    questions: [
      {
        id: "cry-country",
        q: ["Is Kraken available where I live?", "¿Kraken está disponible donde vivo?", "A Kraken está disponível onde eu moro?"],
        a: [
          "Kraken serves many countries and US states, but not all. Check its supported list before you sign up.",
          "Kraken atiende muchos países y estados de EE. UU., pero no todos. Revisa su lista antes de registrarte.",
          "A Kraken atende muitos países e estados dos EUA, mas não todos. Confira a lista antes de se cadastrar.",
        ],
      },
      {
        id: "cry-login",
        q: ["Does anyone need my login?", "¿Alguien necesita mi usuario?", "Alguém precisa do meu login?"],
        a: [
          "No. David and Money Masteries never need your password or a withdrawal key.",
          "No. David y Money Masteries nunca necesitan tu contraseña ni una clave de retiro.",
          "Não. O David e a Money Masteries nunca precisam da sua senha nem de uma chave de saque.",
        ],
      },
    ],
  },
  {
    id: "multi",
    name: ["Multi-Asset Global Broker", "Bróker global multiactivo", "Corretora global multiativos"],
    tagline: ["Interactive Brokers (IBKR): stocks, options, futures, forex", "Interactive Brokers (IBKR): acciones, opciones, futuros, divisas", "Interactive Brokers (IBKR): ações, opções, futuros, câmbio"],
    partners: ["ibkr"],
    copyTrading: false,
    steps: [
      {
        id: "ibkr-open",
        title: ["Open Interactive Brokers with the Money Masteries partner link", "Abre Interactive Brokers con el enlace de socio de Money Masteries", "Abra a Interactive Brokers pelo link de parceiro da Money Masteries"],
        detail: [
          "Use the partner button and choose an individual account in your own name.",
          "Usa el botón de socio y elige una cuenta individual a tu nombre.",
          "Use o botão de parceiro e escolha uma conta individual no seu nome.",
        ],
        partner: "ibkr",
      },
      {
        id: "ibkr-markets",
        title: ["Pick your markets", "Elige tus mercados", "Escolha seus mercados"],
        detail: [
          "Ask only for the permissions you will use: stocks, options, futures or forex. You can add more later.",
          "Pide solo los permisos que usarás: acciones, opciones, futuros o divisas. Puedes agregar más después.",
          "Peça só as permissões que vai usar: ações, opções, futuros ou câmbio. Dá para adicionar mais depois.",
        ],
      },
      {
        id: "ibkr-honest",
        title: ["Answer the profile questions honestly", "Responde con honestidad el perfil", "Responda o perfil com honestidade"],
        detail: [
          "Experience, income and goals decide which products you can trade. Do not overstate them.",
          "La experiencia, los ingresos y las metas deciden qué productos puedes operar. No los exageres.",
          "Experiência, renda e objetivos decidem quais produtos você pode operar. Não exagere.",
        ],
      },
      {
        id: "ibkr-paper",
        title: ["Use the paper account first", "Usa primero la cuenta demo", "Use primeiro a conta demo"],
        detail: [
          "Interactive Brokers offers a paper trading account. Practice there before you fund the live one.",
          "Interactive Brokers ofrece una cuenta de práctica. Practica ahí antes de fondear la real.",
          "A Interactive Brokers oferece uma conta de simulação. Pratique nela antes de depositar na real.",
        ],
      },
    ],
    questions: [
      {
        id: "ibkr-why",
        q: ["Why Interactive Brokers?", "¿Por qué Interactive Brokers?", "Por que a Interactive Brokers?"],
        a: [
          "One account for stocks, options, futures and forex, open to residents of many countries.",
          "Una sola cuenta para acciones, opciones, futuros y divisas, abierta a residentes de muchos países.",
          "Uma só conta para ações, opções, futuros e câmbio, aberta a residentes de muitos países.",
        ],
      },
      {
        id: "ibkr-min",
        q: ["Is there a minimum?", "¿Hay un mínimo?", "Existe um mínimo?"],
        a: [
          "Minimums and fees change. Check the current ones on Interactive Brokers' page before you fund.",
          "Los mínimos y las comisiones cambian. Revisa los actuales en la página de Interactive Brokers antes de fondear.",
          "Mínimos e taxas mudam. Confira os atuais na página da Interactive Brokers antes de depositar.",
        ],
      },
    ],
  },
  {
    id: "prop",
    name: ["Instant-Funding Prop Account", "Cuenta de fondeo instantáneo", "Conta de financiamento instantâneo"],
    tagline: ["Tradeify Lightning — 90% split, EOD drawdown", "Tradeify Lightning — 90% de reparto, pérdida máxima al cierre del día", "Tradeify Lightning — 90% de divisão, pérdida máxima al cierre del día"],
    partners: ["tradeify"],
    copyTrading: false,
    steps: [
      {
        id: "prop-rules",
        title: ["Read the Lightning rules", "Lee las reglas de Lightning", "Leia as regras do Lightning"],
        detail: [
          "Lightning Instant Funding gives you a funded account without an evaluation, a 90% profit split and an end-of-day (EOD) drawdown. Confirm the current terms on Tradeify's site.",
          "Lightning Instant Funding te da una cuenta fondeada sin evaluación, un 90% de reparto de ganancias y un drawdown de fin de día (EOD). Confirma los términos actuales en el sitio de Tradeify.",
          "O Lightning Instant Funding dá uma conta financiada sem avaliação, 90% de divisão de lucro e drawdown de fim de dia (EOD). Confirme os termos atuais no site da Tradeify.",
        ],
      },
      {
        id: "prop-open",
        title: ["Get Tradeify Lightning with the Money Masteries partner link", "Obtén Tradeify Lightning con el enlace de socio de Money Masteries", "Pegue o Tradeify Lightning pelo link de parceiro da Money Masteries"],
        detail: [
          "Use the partner button. You pay Tradeify's posted price.",
          "Usa el botón de socio. Pagas el precio publicado por Tradeify.",
          "Use o botão de parceiro. Você paga o preço publicado pela Tradeify.",
        ],
        partner: "tradeify",
      },
      {
        id: "prop-eod",
        title: ["Plan around the EOD drawdown", "Planifica según el pérdida máxima al cierre del día", "Planeje em torno do pérdida máxima al cierre del día"],
        detail: [
          "The loss limit follows your end-of-day balance. Set a daily stop well inside it.",
          "El límite de pérdida sigue tu saldo al cierre del día. Fija un stop diario muy por dentro de él.",
          "O limite de perda segue o seu saldo no fim do dia. Defina um stop diário bem dentro dele.",
        ],
      },
      {
        id: "prop-self",
        title: ["Trade it yourself — no copy feed", "Opérala tú — sin señal copiada", "Opere você mesmo — sem sinal copiado"],
        detail: PROP_COPY_RULE,
      },
    ],
    questions: [
      {
        id: "prop-copy",
        q: ["Can I copy David's trades on Tradeify?", "¿Puedo copiar las operaciones de David en Tradeify?", "Posso copiar as operações do David na Tradeify?"],
        a: [
          "No. Tradeify, like other prop firms, is for trading your own funded account, and copying another person's trades or feed is not allowed. For copy trading, use the Tradovate broker path.",
          "No. Tradeify, como las demás firmas de fondeo, es para operar tu propia cuenta fondeada, y no se permite copiar las operaciones ni la señal de otra persona. Para copia de operaciones, usa la ruta de bróker con Tradovate.",
          "Não. A Tradeify, como as outras mesas proprietárias, é para operar a sua própria conta financiada, e não é permitido copiar operações nem o sinal de outra pessoa. Para cópia de operações, use o caminho de corretora com a Tradovate.",
        ],
      },
      {
        id: "prop-split",
        q: ["What does a 90% split mean?", "¿Qué significa un reparto del 90%?", "O que significa uma divisão de 90%?"],
        a: [
          "You keep 90% of the profit you withdraw under Tradeify's payout rules, and the firm keeps 10%. Payout rules and limits apply.",
          "Te quedas con el 90% de la ganancia que retiras según las reglas de pago de Tradeify, y la firma se queda con el 10%. Aplican reglas y límites de pago.",
          "Você fica com 90% do lucro que saca pelas regras de pagamento da Tradeify, e a mesa fica com 10%. Valem as regras e os limites de saque.",
        ],
      },
      {
        id: "prop-eod-q",
        q: ["What is an EOD drawdown?", "¿Qué es un pérdida máxima al cierre del día?", "O que é um pérdida máxima al cierre del día?"],
        a: [
          "Your maximum loss level is updated from your balance at the end of each trading day, not during the day. Closing a day in profit can move it up.",
          "Tu nivel máximo de pérdida se actualiza con tu saldo al final de cada día de comercio bursátil, no durante el día. Cerrar el día en ganancia puede subirlo.",
          "Seu nível máximo de perda é atualizado pelo saldo no fim de cada dia de comércio no mercado, não durante o dia. Fechar o dia no lucro pode subi-lo.",
        ],
      },
    ],
  },
];

export function pathById(id: SetupPathId): SetupPath {
  return SETUP_PATHS.find((path) => path.id === id) ?? SETUP_PATHS[0]!;
}

/** Every question the coach can answer on a path: its own, then the partner-link ones. */
export function questionsFor(id: SetupPathId): CoachQuestion[] {
  return [...pathById(id).questions, ...PARTNER_LINK_QA];
}

export function coachAnswer(id: SetupPathId, questionId: string): Tri | null {
  return questionsFor(id).find((question) => question.id === questionId)?.a ?? null;
}

/** The order the coach suggests the paths in. The first one is the recommendation. */
export function recommendPaths(input: { market?: Market | null; goal?: Goal | null; budget?: Budget | null }): SetupPathId[] {
  const order: SetupPathId[] = [];
  const add = (id: SetupPathId) => {
    if (!order.includes(id)) order.push(id);
  };
  if (input.goal === "independent") add("prop");
  if (input.market === "futures" || input.market === "both") add("futures");
  if (input.market === "crypto" || input.market === "both") add("crypto");
  if (input.budget === "10k-plus" || input.budget === "2k-10k") add("multi");
  for (const path of SETUP_PATHS) add(path.id);
  return order;
}

export function pick(line: Tri, lang: "en" | "es" | "pt"): string {
  return lang === "es" ? line[1] : lang === "pt" ? line[2] : line[0];
}

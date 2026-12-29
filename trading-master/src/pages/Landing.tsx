import { Link } from "react-router-dom";
import { EquityChart, Orb, Ticker } from "../components";
import { ControlCenter } from "../ControlCenter";
import { seedStudents } from "../data";
import { Earth } from "../Earth";
import { FloorEnergy } from "../floor";
import { equityCurve, hashString, money, programPaid } from "../format";
import { GenioSection, OutLink } from "../Genio";
import { GENIO, PRODUCT_NAME } from "../genioConfig";
import { ALL_ACCESS_OFFER, USAGE_BILLING, useLang, useT } from "../lang";
import { PARTNER_NAMES, PROP_COPY_RULE, SETUP_PATHS, pick } from "../setupCoach";
import { LiveCandles } from "../liveCandles";
import { useStageNames } from "../Stages";
import { useTitle } from "../useTitle";

const maya = seedStudents().find((student) => student.id === "maya")!;

export function Landing() {
  useTitle(PRODUCT_NAME);
  const t = useT();
  const lang = useLang();
  const stages = useStageNames();
  const series = equityCurve(hashString(maya.id), maya.pnl);
  const sharePaid = programPaid(maya.payments);

  return (
    <div className="landing">
      <section className="hero hero-quiet">
        <div className="hero-wash" aria-hidden="true" />
        <LiveCandles />
        <Earth />
        <FloorEnergy />
        <div className="wrap hero-center">
          <div className="greet">
            <div className="greet-orb">
              <Orb level={0.22} />
            </div>
            <p className="greet-bubble">{t("Hi. I'll walk the desk with you.", "Hola. Te acompaño en la mesa.", "Oi. Eu acompanho você na mesa.")}</p>
          </div>
          <h1>{t("Follow the trade.", "Sigue la operación.", "Siga a operação.")}</h1>
          <p className="lede hero-lede">
            {t("Keep the account. A guided desk for crypto and futures: you enroll, the route matches your country, and the login stays yours.", "La cuenta es tuya. Una mesa guiada para cripto y futuros: te inscribes, la ruta se ajusta a tu país y el acceso siempre es tuyo.", "A conta é sua. Uma mesa guiada para cripto e futuros: você se inscreve, a rota segue o seu país e o acesso continua sendo seu.")}
          </p>
          <p className="goal-hero">{t("Our goal is to help you reach $10,000,000 with copy trading and bots.", "Nuestra meta es ayudarte a llegar a $10,000,000 con copia de operaciones y bots.", "Nossa meta é ajudar você a chegar a $10,000,000 com cópia de operações e robôs.")}</p>
          <p className="goal-note">{t("A goal, not a promise. Trading involves risk of loss; past or sample results don't guarantee future results.", "Una meta, no una promesa. El comercio bursátil implica riesgo de pérdida; los resultados pasados o de muestra no garantizan resultados futuros.", "Uma meta, não uma promessa. O comércio no mercado envolve risco de perda; resultados passados ou de amostra não garantem resultados futuros.")}</p>
          <div className="hero-actions">
            <Link to="/guide" className="btn btn-primary btn-lg cta-celebrate">
              {t("Get started", "Empezar", "Começar")}
            </Link>
            <Link to="/dashboard?sample=maya" className="text-link">
              {t("Preview a sample desk", "Ver una mesa de muestra", "Ver uma mesa de amostra")}
            </Link>
          </div>
        </div>
      </section>

      <section className="section" id="setup">
        <div className="wrap">
          <p className="kicker">{t("AI-guided setup", "Configuración guiada con IA", "Configuração guiada com IA")}</p>
          <h2>{t("Choose your path. The AI Setup Coach walks you through it.", "Elige tu ruta. El asesor de configuración con IA te guía.", "Escolha seu caminho. O orientador de configuração com IA guia você.")}</h2>
          <div className="coach-preview">
            {SETUP_PATHS.map((path) => (
              <Link key={path.id} className="coach-preview-card glass lift" to="/setup">
                <strong>{pick(path.name, lang)}</strong>
                <span>{path.partners.map((key) => PARTNER_NAMES[key]).join(" · ")}</span>
              </Link>
            ))}
          </div>
          <p className="coach-rule">{pick(PROP_COPY_RULE, lang)}</p>
          <div className="row-actions">
            <Link to="/setup" className="btn btn-primary btn-lg">
              {t("Start the AI Setup Coach", "Empezar con el asesor de configuración", "Começar com o orientador de configuração")}
            </Link>
          </div>
        </div>
      </section>

      <section className="section" id="method">
        <div className="wrap">
          <div className="initiation-head">
            <Orb level={0.3} />
            <div className="section-head">
              <h2>{t("Your initiation", "Tu iniciación", "Sua iniciação")}</h2>
              <p className="lede">{t("Three stages, one question at a time. The guide talks you through each one, and you can mute it.", "Tres etapas, una pregunta a la vez. La guía te habla en cada una y puedes silenciarla.", "Três etapas, uma pergunta por vez. O guia fala com você em cada uma, e você pode silenciar.")}</p>
            </div>
          </div>
          <ol className="steps">
            <li>
              <StepIcon name="voice" />
              <span>{t("Stage 1", "Etapa 1", "Etapa 1")}</span>
              <h3>{stages.setup}</h3>
              <p>{t("Your country, your experience, what you trade and your budget. Then you open your own account at the venue that fits, with “I did it” and “I'm stuck” buttons on every step.", "Tu país, tu experiencia, qué operas y tu presupuesto. Luego abres tu propia cuenta en la plataforma que te corresponde, con botones de “Listo” y “Me atoré” en cada paso.", "Seu país, sua experiência, o que você opera e seu orçamento. Depois você abre sua própria conta na plataforma certa, com botões de “Pronto” e “Travei” em cada passo.")}</p>
              <a className="text-link" href="https://www.skool.com/moneymasteries" target="_blank" rel="noopener noreferrer">{t("Learn the basics in the Academy", "Aprende lo básico en la Academia", "Aprenda o básico na Academia")}</a>
            </li>
            <li>
              <StepIcon name="enroll" />
              <span>{t("Stage 2", "Etapa 2", "Etapa 2")}</span>
              <h3>{stages.bot}</h3>
              <p>{t("Trading Mastery v.1.0 (Genio) is an order-flow and Auction Market Theory (AMT) scalper for CME Micro Futures (MNQ / MES). It uses profundidad del mercado de nivel 2 (DOM) data and dynamic runners. You connect with a key that cannot withdraw money, and you start on paper.", "Trading Mastery v.1.0 (Genio) es un operador de movimientos cortos de flujo de órdenes y teoría de subasta del mercado (AMT) para CME Micro Futures (MNQ / MES). Usa datos de profundidad del mercado de nivel 2 (DOM) y posiciones restantes dinámicas. Te conectas con una clave que no puede retirar dinero y empiezas en modo práctica.", "Trading Mastery v.1.0 (Genio) é um scalper de fluxo de ordens e teoria do leilão de mercado (AMT) para CME Micro Futures (MNQ / MES). Usa dados de profundidad del mercado de nivel 2 (DOM) e posições restantes dinâmicas. Você conecta com uma chave que não pode sacar dinheiro e começa no simulado.")}</p>
              <p className="step-status">{t("Demo / paper-validation mode: completing 40+ live paper/Demo trades before any live capital.", "Modo Demo / validación en simulado: completando más de 40 operaciones en vivo en simulado/Demo antes de usar capital real.", "Modo Demo / validação em simulado: completando mais de 40 operações ao vivo em simulado/Demo antes de usar capital real.")}</p>
              <p className="fine">{t("Connecting is simulated in this preview.", "La conexión es simulada en esta vista previa.", "A conexão é simulada nesta prévia.")}</p>
              <OutLink className="text-link" href={GENIO.funnelUrl}>{t("Start the onboarding funnel", "Empezar el proceso de inicio", "Começar o processo de entrada")}</OutLink>
            </li>
            <li>
              <StepIcon name="desk" />
              <span>{t("Stage 3", "Etapa 3", "Etapa 3")}</span>
              <h3>{stages.master}</h3>
              <p>{t("This is the member workspace for Genio. You set the risk per trade from 0.5% to 2.0%, stop it with an instant kill switch, and choose Demo or Live. Your desk on this site keeps the book David assigns you, your checklist, your journal and a $10,000,000 goal gauge that starts at zero.", "Es el espacio de miembro para Genio. Ajustas el riesgo por operación del 0.5% al 2.0%, lo detienes con un botón de apagado instantáneo y eliges entre Demo y Real. Tu mesa en este sitio guarda el libro que David te asigna, tu lista de pasos, tu diario y un medidor de la meta de $10,000,000 que empieza en cero.", "É o espaço de membro do Genio. Você ajusta o risco por operação de 0.5% a 2.0%, para tudo com um botão de desligamento instantâneo e escolhe entre Demo e Real. Sua mesa neste site guarda o livro que David define para você, sua lista de passos, seu diário e um medidor da meta de $10,000,000 que começa em zero.")}</p>
              <p className="step-status">{t("Genio is in Demo / paper-validation mode today.", "Genio está hoy en modo Demo / validación en simulado.", "O Genio está hoje em modo Demo / validação em simulado.")}</p>
              <p className="fine">{t("The journal is still being built.", "El diario todavía está en construcción.", "O diário ainda está em construção.")}</p>
              <OutLink className="text-link" href={GENIO.dashboardUrl}>{t("Open the Master Control Center", "Abrir el Centro de Control Maestro", "Abrir a Central de Controle Mestre")}</OutLink>
            </li>
          </ol>
          <p className="flow-note">
            {t("Country comes first, so a US account never sees an offshore copy book. Prop firms sit beside that path, never under a copy feed. Venue links may be affiliate links, and they say so where they appear.", "El país va primero, así una cuenta de EE. UU. nunca ve un libro de copia extranjero. Las firmas de fondeo van aparte y nunca reciben copias. Los enlaces a plataformas pueden ser de afiliado, y se indica donde aparecen.", "O país vem primeiro, então uma conta dos EUA nunca vê um livro de cópia estrangeiro. As mesas proprietárias ficam à parte e nunca recebem cópias. Os links das plataformas podem ser de afiliado, e isso é indicado onde aparecem.")}
          </p>
        </div>
      </section>

      <GenioSection />

      <section className="section" id="meet">
        <div className="wrap">
          <div className="section-head">
            <h2>{t("What Genio does, and what is still planned", "Qué hace Genio y qué falta por construir", "O que o Genio faz e o que ainda está planejado")}</h2>
            <p className="lede">{t("It watches the tape, follows written rules and stops when you say stop. The engine is being tested on demo accounts and has not been proven.", "Observa el mercado, sigue reglas escritas y se detiene cuando tú lo dices. El motor se está probando en cuentas demo y todavía no está comprobado.", "Ele observa o mercado, segue regras escritas e para quando você manda. O motor está em testes em contas demo e ainda não foi comprovado.")}</p>
          </div>
          <div className="caps">
            <article>
              <p className="cap-tag">{t("In testing", "En pruebas", "Em testes")}</p>
              <h3>{t("Order-flow reading", "Lectura del flujo de órdenes", "Leitura do fluxo de ordens")}</h3>
              <p>{t("Reads where volume traded, who is pressing, and where large orders sit, then marks the levels that matter.", "Lee dónde se negoció volumen, quién presiona y dónde están las órdenes grandes, y marca los niveles que importan.", "Lê onde houve volume, quem está pressionando e onde estão as ordens grandes, e marca os níveis que importam.")}</p>
            </article>
            <article>
              <p className="cap-tag">{t("In testing", "En pruebas", "Em testes")}</p>
              <h3>{t("Multi-confirmation entries", "Entradas con varias confirmaciones", "Entradas com várias confirmações")}</h3>
              <p>{t("One signal is never enough. Trend, level and order flow have to agree, or it stays out.", "Una sola señal nunca basta. La tendencia, el nivel y el flujo tienen que coincidir, o no entra.", "Um sinal só nunca basta. Tendência, nível e fluxo precisam concordar, ou ele fica de fora.")}</p>
            </article>
            <article>
              <p className="cap-tag">{t("In testing", "En pruebas", "Em testes")}</p>
              <h3>{t("Risk controls and kill switch", "Control de riesgo y botón de apagado", "Controle de risco e botão de desligar")}</h3>
              <p>{t("A hard stop on every entry, a loss limit per trade and per day, and no adding to a losing trade. One button closes everything.", "Una orden fija de límite de pérdida en cada entrada, un límite de pérdida por operación y por día, y nunca se suma a una operación perdedora. Un botón cierra todo.", "Um stop fixo em cada entrada, um limite de perda por operação e por dia, e nunca aumenta uma operação perdedora. Um botão fecha tudo.")}</p>
            </article>
            <article>
              <p className="cap-tag">{t("In testing", "En pruebas", "Em testes")}</p>
              <h3>{t("Paper-first testing", "Primero en modo práctica", "Primeiro no simulado")}</h3>
              <p>{t("Every setup runs on paper or a demo account before real money is an option.", "Cada estrategia corre en práctica o en una cuenta demo antes de considerar dinero real.", "Cada estratégia roda no simulado ou em conta demo antes de considerar dinheiro real.")}</p>
            </article>
            <article>
              <p className="cap-tag">{t("Planned", "Planeado", "Planejado")}</p>
              <h3>{t("Trade journal and learning loop", "Diario y ciclo de aprendizaje", "Diário e ciclo de aprendizado")}</h3>
              <p>{t("Each trade is saved with what the market looked like. Rule changes are tested on paper, and setups that stop working are retired.", "Cada operación se guarda con lo que mostraba el mercado. Los cambios se prueban en práctica y lo que deja de funcionar se retira.", "Cada operação é salva com o que o mercado mostrava. As mudanças são testadas no simulado e o que para de funcionar é retirado.")}</p>
            </article>
            <article>
              <p className="cap-tag">{t("Planned", "Planeado", "Planejado")}</p>
              <h3>{t("Chart-screenshot review", "Revisión de capturas de gráficos", "Análise de capturas de gráficos")}</h3>
              <p>{t("Send a chart. It marks key levels and lays out a case for up and a case for down. It never promises a direction.", "Envía un gráfico. Marca los niveles clave y explica un caso de subida y uno de bajada. Nunca promete una dirección.", "Envie um gráfico. Ele marca os níveis-chave e mostra um cenário de alta e um de baixa. Nunca promete uma direção.")}</p>
            </article>
          </div>
          <p className="today">
            <b>{t("What works today:", "Lo que funciona hoy:", "O que funciona hoje:")}</b> {t("the guided setup, the route for your country, the checklist and a sample desk. No live trades are placed from this site.", "la configuración guiada, la ruta para tu país, la lista de pasos y una mesa de muestra. Este sitio no hace operaciones reales.", "a configuração guiada, a rota para o seu país, a lista de passos e uma mesa de amostra. Este site não faz operações reais.")}
          </p>
        </div>
      </section>

      <section className="section" id="control">
        <div className="wrap">
          <div className="section-head">
            <h2>{stages.master}</h2>
            <p className="lede">{t("Chart, bot, journal and broker on one screen. Expand any pane.", "Gráfico, bot, diario y bróker en una sola pantalla. Amplía cualquier panel.", "Gráfico, robô, diário e corretora em uma só tela. Amplie qualquer painel.")}</p>
          </div>
          <ControlCenter />
        </div>
      </section>

      <section className="section" id="sample">
        <div className="wrap desk-showcase">
          <div>
            <h2>{t("A picture of the book. Not a live result.", "Una imagen del libro. No es un resultado real.", "Uma imagem do livro. Não é um resultado real.")}</h2>
            <p className="lede">
              {t("Maya Chen is a fictional student. The curve, the profit, and our share are made up so you can see the desk before you enroll.", "Maya Chen es una estudiante ficticia. La curva, la ganancia y nuestra parte son inventadas para que veas la mesa antes de inscribirte.", "Maya Chen é uma aluna fictícia. A curva, o lucro e a nossa parte são inventados para você ver a mesa antes de se inscrever.")}
            </p>
            <Link to="/dashboard?sample=maya" className="text-link">
              {t("Open Maya's desk", "Abrir la mesa de Maya", "Abrir a mesa da Maya")}
            </Link>
          </div>
          <aside className="desk glass lift" aria-label={t("Sample desk", "Mesa de muestra", "Mesa de amostra")}>
            <div className="desk-top">
              <div>
                <p className="eyebrow">{t("Sample desk", "Mesa de muestra", "Mesa de amostra")}</p>
                <p className="desk-title">{t("David's bot", "El bot de David", "O robô do David")}</p>
              </div>
              <span className="pill">{t("Fictional", "Ficticio", "Fictício")}</span>
            </div>
            <EquityChart values={series} tone="up" />
            <div className="desk-meta">
              <div>
                <p className="eyebrow">{t("Sample profit · $10M goal", "Ganancia de muestra · meta $10M", "Lucro de amostra · meta $10M")}</p>
                <p className="desk-num good">{money(maya.pnl)}</p>
              </div>
              <div>
                <p className="eyebrow">{t("Our share paid", "Nuestra parte pagada", "Nossa parte paga")}</p>
                <p className="desk-num">{money(sharePaid)}</p>
                <p className="fine">{t("of the $1M cap · sample", "del tope de $1M · muestra", "do teto de $1M · amostra")}</p>
              </div>
            </div>
            <p className="fine">{t("Maya Chen · Singapore · not a real student and not a live result.", "Maya Chen · Singapur · no es una estudiante real ni un resultado real.", "Maya Chen · Singapura · não é uma aluna real nem um resultado real.")}</p>
          </aside>
        </div>
        <Ticker />
      </section>

      <section className="section" id="pricing">
        <div className="wrap">
          <div className="section-head">
            <h2>{t("A $10,000,000 goal. A share with a cap.", "Una meta de $10,000,000. Una parte con tope.", "Uma meta de $10,000,000. Uma parte com teto.")}</h2>
          </div>
          <div className="price-grid">
            <article className="price-card glass lift">
              <p className="eyebrow">{t("All-Access", "All-Access", "All-Access")}</p>
              <p className="price-figure">$17</p>
              <p className="price-unit">{t("/month + usage", "al mes + uso", "/mês + uso")}</p>
              <ul>
                <li>{t(ALL_ACCESS_OFFER.en, ALL_ACCESS_OFFER.es, ALL_ACCESS_OFFER.pt)}</li>
                <li>{t("Opens the intake and your desk", "Abre la configuración y tu mesa", "Abre a configuração e a sua mesa")}</li>
                <li>{t("Full access to all three masteries (Real Estate, Ecommerce and Trading) and every AI tool", "Acceso completo a las tres maestrías (Bienes Raíces, Comercio electrónico y Comercio bursátil) y a todas las herramientas de IA", "Acesso completo aos três masteries (Imóveis, E-commerce e Comércio no mercado) e a todas as ferramentas de IA")}</li>
                <li>{t("In this preview, the button records you and charges $0", "En esta vista previa, el botón te registra y cobra $0", "Nesta prévia, o botão registra você e cobra $0")}</li>
              </ul>
              <p className="fine fine-usage">{t(USAGE_BILLING.en, USAGE_BILLING.es, USAGE_BILLING.pt)}</p>
            </article>
            <article className="price-card feature glass lift">
              <p className="eyebrow">{t("Goal", "Meta", "Meta")}</p>
              <p className="price-figure">$10,000,000</p>
              <p className="price-unit">{t("a goal", "una meta", "uma meta")}</p>
              <ul>
                <li>{t("Our goal is to help you reach $10,000,000 with copy trading and bots", "Nuestra meta es ayudarte a llegar a $10,000,000 con copia de operaciones y bots", "Nossa meta é ajudar você a chegar a $10,000,000 com cópia de operações e robôs")}</li>
                <li>{t("Copy-trading program payment, each month: the higher of $17 or 30% of that month's copy-trading profit. It is separate from the $17/month All-Access membership", "Pago del programa de copia de operaciones, cada mes: lo que sea mayor, $17 o el 30% de la ganancia de copia de operaciones de ese mes. Es aparte de la membresía All-Access de $17 al mes", "Pagamento do programa de cópia de operações, cada mês: o que for maior, $17 ou 30% do lucro de cópia de operações daquele mês. É separado da assinatura All-Access de $17/mês")}</li>
                <li>{t("A month with no profit still bills $17, until the cap", "Un mes sin ganancia igual cobra $17, hasta el tope", "Um mês sem lucro ainda cobra $17, até o teto")}</li>
                <li>{t("Our total share is capped at $1,000,000. After that you keep 100%", "Nuestra parte total tiene un tope de $1,000,000. Después te quedas con el 100%", "Nossa parte total tem teto de $1,000,000. Depois você fica com 100%")}</li>
                <li>{t("Prepay is allowed", "Puedes pagar por adelantado", "Você pode pagar adiantado")}</li>
              </ul>
              <p className="goal-note">{t("A goal, not a promise. Trading involves risk of loss; past or sample results don't guarantee future results.", "Una meta, no una promesa. El comercio bursátil implica riesgo de pérdida; los resultados pasados o de muestra no garantizan resultados futuros.", "Uma meta, não uma promessa. O comércio no mercado envolve risco de perda; resultados passados ou de amostra não garantem resultados futuros.")}</p>
            </article>
            <article className="price-card glass lift">
              <p className="eyebrow">{t("AI usage", "Uso de IA", "Uso de IA")}</p>
              <p className="price-unit">{t("Separate", "Aparte", "À parte")}</p>
              <ul>
                <li>{t("AI usage is billed separately based on what you use.", "El uso de IA se cobra aparte según lo que uses.", "O uso de IA é cobrado à parte conforme o que você usar.")}</li>
                <li>{t("Billed monthly at actual use, with a $30 monthly usage minimum", "Se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes", "Cobrado mensalmente pelo uso real, com um mínimo de uso de $30 por mês")}</li>
                <li>{t("It does not count toward the $1,000,000 cap", "No cuenta para el tope de $1,000,000", "Não conta para o teto de $1,000,000")}</li>
              </ul>
            </article>
          </div>
          <aside className="cross-link">
            <div>
              <h3>All-Access · $17{t("/month + usage", " al mes + uso", "/mês + uso")}</h3>
              <p>{t("Your membership opens all three masteries and every Money Masteries agent and tool, including the Trading Mastery workspace. Cancel anytime. Copy trading keeps its own program payment above.", "Tu membresía abre las tres maestrías y todos los agentes y herramientas de Money Masteries, incluido el espacio de Trading Mastery. Cancela cuando quieras. La copia de operaciones mantiene su propio pago del programa, descrito arriba.", "Sua assinatura abre os três masteries e todos os agentes e ferramentas da Money Masteries, incluindo o espaço do Trading Mastery. Cancele quando quiser. A cópia de operações mantém o seu próprio pagamento do programa, descrito acima.")}</p>
            </div>
            <a className="btn btn-ghost" href="/pricing">{t("See All-Access", "Ver All-Access", "Ver All-Access")}</a>
          </aside>
          <div className="closing">
            <Link to="/guide" className="btn btn-primary btn-lg cta-celebrate">
              {t("Get started", "Empezar", "Começar")}
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}

function StepIcon({ name }: { name: "enroll" | "voice" | "desk" }) {
  if (name === "enroll") {
    return (
      <span className="step-icon" aria-hidden="true">
        <svg viewBox="0 0 48 48">
          <rect x="14" y="8" width="20" height="32" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M14 16h20" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="28" cy="26" r="1.7" fill="#E4C27A" />
        </svg>
      </span>
    );
  }
  if (name === "voice") {
    return (
      <span className="step-icon warm" aria-hidden="true">
        <svg viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="7" fill="currentColor" />
          <circle cx="24" cy="24" r="13" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.7" />
          <circle cx="24" cy="24" r="18" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.35" />
        </svg>
      </span>
    );
  }
  return (
    <span className="step-icon" aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <path d="M8 32c6-2 8-12 14-12s6 8 12 6 6-14 6-14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M34 12h6v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

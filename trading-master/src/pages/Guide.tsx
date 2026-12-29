import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Disclosure, Orb } from "../components";
import { Earth } from "../Earth";
import { FloorEnergy } from "../floor";
import { LiveCandles } from "../liveCandles";
import { budgetOptions, countriesFor, countryName, experienceOptions, marketOptions } from "../data";
import { ENROLL_FEE, goalDisclaimer, money } from "../format";
import { useLang, useT } from "../lang";
import { USAGE_BILLING } from "../lang";
import { PartnerLink } from "../PartnerLink";
import { PROP_COPY_RULE, pick } from "../setupCoach";
import {
  ONBOARDING_SLOTS_THIS_WEEK,
  POPULAR_COUNTRIES,
  US_STATES,
  US_STATE_CHIPS,
  advance,
  buildSteps,
  changeChips,
  copyChips,
  copySourceFrom,
  goalFrom,
  intakeFrom,
  loadJourney,
  neighborKey,
  riskChips,
  saveJourney,
  signupFor,
  signupName,
  spokenFor,
  stageFor,
  stepProgress,
  studentAiLine,
  toolChips,
  type CopyPick,
  type Journey,
  type ToolId,
} from "../journey";
import { ConfettiBurst, GoalRing } from "../motion";
import { OutLink } from "../Genio";
import { GENIO, PRODUCT_NAME } from "../genioConfig";
import { StageBar } from "../Stages";
import { buildPlan, checklistFor, draftReady } from "../recommend";
import { useStore } from "../store";
import { useTitle } from "../useTitle";
import { speak, stopSpeaking } from "../voice";

const MUTE_KEY = "tm-voice-mute";

export function Guide() {
  const t = useT();
  const lang = useLang();
  useTitle(t("Guide", "Guía", "Guia"));
  const { state, enroll, setDraft, setMilestone } = useStore();
  const [journey, setJourney] = useState<Journey>(() => loadJourney());
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === "1");
  const [level, setLevel] = useState(0);
  const [stuck, setStuck] = useState(false);
  const [elsewhere, setElsewhere] = useState(false);
  const [query, setQuery] = useState("");
  const [otherState, setOtherState] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [apiNote, setApiNote] = useState("");
  const [error, setError] = useState("");
  const [exitOpen, setExitOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [exitSaved, setExitSaved] = useState(false);
  const [burst, setBurst] = useState(0);

  const steps = useMemo(() => buildSteps(journey), [journey]);
  const progress = stepProgress(journey, lang);
  const step = steps[progress.index] ?? steps[0];
  const draft = intakeFrom(journey);
  const plan = draftReady(draft) ? buildPlan(draft, lang) : null;
  const checks = plan ? checklistFor(plan, copySourceFrom(journey), lang) : [];
  const check = checks.find((item) => item.id === step?.checkId);
  const signup = check ? signupFor(check.id, copySourceFrom(journey), lang) : null;
  const spoken = spokenFor(step?.kind ?? "welcome", journey, lang);
  const aiLine = studentAiLine(lang);
  const disclaimer = goalDisclaimer(lang);
  const countries = countriesFor(lang);

  useEffect(() => {
    saveJourney(journey);
  }, [journey]);

  useEffect(() => {
    setDraft(intakeFrom(journey));
  }, [journey.experience, journey.market, journey.budget, journey.country, journey.copy, setDraft]);

  useEffect(() => {
    if (muted) {
      stopSpeaking();
      setLevel(0);
      return;
    }
    let stopped = false;
    void speak(
      spoken,
      (next) => {
        if (!stopped) setLevel(Math.round(next * 40) / 40);
      },
      lang,
    ).then(() => {
      if (!stopped) setLevel(0);
    });
    return () => {
      stopped = true;
      stopSpeaking();
    };
  }, [muted, spoken, lang]);

  useEffect(() => {
    if (step?.kind === "celebrate") setBurst((value) => value + 1);
  }, [step?.kind]);

  useEffect(() => {
    const onLeave = (event: MouseEvent) => {
      if (event.relatedTarget || event.clientY > 0) return;
      if (sessionStorage.getItem("tm-exit")) return;
      sessionStorage.setItem("tm-exit", "1");
      setExitOpen(true);
    };
    window.addEventListener("mouseout", onLeave);
    return () => window.removeEventListener("mouseout", onLeave);
  }, []);

  function go(patch: Partial<Journey>) {
    setStuck(false);
    setError("");
    setJourney((prev) => advance(prev, patch));
  }

  function back() {
    setStuck(false);
    setError("");
    setJourney((prev) => ({ ...prev, stepKey: neighborKey(prev, -1) }));
  }

  function toggleMute() {
    setMuted((value) => {
      localStorage.setItem(MUTE_KEY, value ? "0" : "1");
      return !value;
    });
  }

  function testConnection() {
    if (apiKey.trim().length < 8 || apiSecret.trim().length < 8) {
      setApiNote(t("Paste both fields. This preview does not send them anywhere.", "Pega ambos campos. Esta vista previa no los envía a ningún lado.", "Cole os dois campos. Esta prévia não os envia para lugar nenhum."));
      setJourney((prev) => ({ ...prev, apiTested: false }));
      return;
    }
    setApiNote(
      t(
        "Connected to a sample read-only view. Balance $0. Trades none. This key cannot withdraw, and it never left this browser.",
        "Conectado a una vista de muestra de solo lectura. Saldo $0. Sin operaciones. Esta clave no puede retirar dinero y nunca salió de este navegador.",
        "Conectado a uma visualização de amostra somente leitura. Saldo $0. Nenhuma operação. Esta chave não pode sacar e nunca saiu deste navegador.",
      ),
    );
    setJourney((prev) => ({ ...prev, apiTested: true }));
  }

  function finishEnroll() {
    if (journey.name.trim().length < 2) {
      setError(t("Add the name for the desk.", "Agrega el nombre para la mesa.", "Adicione o nome para a mesa."));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(journey.email.trim())) {
      setError(t("Add an email so the sample checkout has a name on it.", "Agrega un correo para que el pago de muestra tenga un nombre.", "Adicione um e-mail para que o pagamento de amostra tenha um nome."));
      return;
    }
    if (!draftReady(draft)) {
      setError(t("Go back and finish the route questions first.", "Regresa y termina primero las preguntas de la ruta.", "Volte e termine primeiro as perguntas da rota."));
      return;
    }
    enroll(journey.name.trim(), journey.email.trim(), {
      experience: draft.experience,
      market: draft.market,
      budget: draft.budget,
      country: draft.country,
      goal: goalFrom(journey),
      copySource: copySourceFrom(journey),
      connected: journey.apiTested,
    });
    go({});
  }

  useEffect(() => {
    if (!journey.apiTested || !state.youId) return;
    setMilestone(state.youId, "connected");
  }, [journey.apiTested, setMilestone, state.youId]);

  const atStart = progress.index === 0;

  return (
    <div className="journey-scene">
      <div className="journey-stage">
        <div className="hero-wash" />
        <LiveCandles />
        <Earth />
        <FloorEnergy />
      </div>
    <div className="wrap page guide journey-foreground">
      <ConfettiBurst burst={burst} />
      <StageBar current={stageFor(step?.kind ?? "welcome")} />
      <div className="journey-bar">
        <p className="progress">
          {progress.label}
          <span> · {progress.time}</span>
        </p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={toggleMute} aria-pressed={muted}>
          {muted ? t("Voice off", "Voz apagada", "Voz desligada") : t("Voice on", "Voz encendida", "Voz ligada")}
        </button>
      </div>
      <div className="progress-track fat" aria-hidden="true">
        <span style={{ width: `${progress.percent}%` }} />
      </div>
      {ONBOARDING_SLOTS_THIS_WEEK != null ? (
        <p className="fine">
          {ONBOARDING_SLOTS_THIS_WEEK}{" "}
          {t("onboarding slots this week.", "lugares de incorporación esta semana.", "vagas de integração esta semana.")}
        </p>
      ) : null}

      <div className="stage-in" key={step?.key}>
        <div className="orb-block">
          <Orb level={level} mode={muted ? "idle" : level > 0 ? "speak" : "idle"} />
          <p className="greet-bubble journey-bubble">{spoken}</p>
        </div>

        {step?.kind === "welcome" ? (
          <section className="panel glass">
            <p className="kicker">{t("Welcome", "Bienvenida", "Boas-vindas")}</p>
            <h1>{t("I'll walk the desk with you.", "Recorro la mesa contigo.", "Vou percorrer a mesa com você.")}</h1>
            <p className="lede">
              {t(
                "One question at a time. Buttons only, unless a step truly needs something you type.",
                "Una pregunta a la vez. Solo botones, salvo que un paso de verdad necesite que escribas algo.",
                "Uma pergunta de cada vez. Só botões, a menos que um passo realmente precise que você digite algo.",
              )}
            </p>
            <div className="row-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => go({})}>
                {t("Start", "Empezar", "Começar")}
              </button>
              <Link className="text-link" to="/dashboard?sample=maya">
                {t("Preview a sample desk", "Ver una mesa de muestra", "Ver uma mesa de amostra")}
              </Link>
            </div>
          </section>
        ) : null}

        {step?.kind === "change" ? (
          <Question
            title={t("What would hitting your $10M goal change for you?", "¿Qué cambiaría para ti llegar a tu meta de $10M?", "O que mudaria para você ao chegar à sua meta de $10M?")}
            kicker={t("Goal", "Meta", "Meta")}
          >
            {changeChips(lang).map((chip) => (
              <button type="button" key={chip.id} className="choice" onClick={() => go({ change: chip.id })}>
                <strong>{chip.title}</strong>
                <span>{chip.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "experience" ? (
          <Question title={t("Where are you with markets?", "¿Cómo vas con los mercados?", "Como você está com os mercados?")} kicker={t("Experience", "Experiencia", "Experiência")}>
            {experienceOptions(lang).map((option) => (
              <button type="button" key={option.id} className="choice" onClick={() => go({ experience: option.id })}>
                <strong>{option.title}</strong>
                <span>{option.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "market" ? (
          <Question title={t("Crypto, futures, or both?", "¿Cripto, futuros o ambos?", "Cripto, futuros ou os dois?")} kicker={t("Markets", "Mercados", "Mercados")}>
            {marketOptions(lang).map((option) => (
              <button type="button" key={option.id} className="choice" onClick={() => go({ market: option.id })}>
                <strong>{option.title}</strong>
                <span>{option.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "country" ? (
          <Question title={t("Which country is the account in?", "¿En qué país está la cuenta?", "Em que país fica a conta?")} kicker={t("Country", "País", "País")}>
            {POPULAR_COUNTRIES.map((code) => (
              <button type="button" key={code} className="choice" onClick={() => go({ country: code, state: code === "US" ? journey.state : null })}>
                <strong>{countryName(code, lang)}</strong>
              </button>
            ))}
            <button type="button" className="choice" onClick={() => setElsewhere((value) => !value)}>
              <strong>{t("Somewhere else", "Otro lugar", "Outro lugar")}</strong>
              <span>{t("Search the list. The route still follows the country.", "Busca en la lista. La ruta sigue al país.", "Pesquise na lista. A rota continua seguindo o país.")}</span>
            </button>
            {elsewhere ? (
              <>
                <label className="field">
                  <span>{t("Search countries", "Buscar países", "Pesquisar países")}</span>
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t("Type a country", "Escribe un país", "Digite um país")}
                  />
                </label>
                <div className="choices">
                  {countries.filter((country) => country.name.toLowerCase().includes(query.trim().toLowerCase()))
                    .slice(0, 8)
                    .map((country) => (
                      <button type="button" key={country.code} className="choice" onClick={() => go({ country: country.code, state: null })}>
                        <strong>{country.name}</strong>
                      </button>
                    ))}
                </div>
              </>
            ) : null}
          </Question>
        ) : null}

        {step?.kind === "state" ? (
          <Question title={t("Which state?", "¿Qué estado?", "Qual estado?")} kicker={t("State", "Estado", "Estado")}>
            {US_STATE_CHIPS.map(([code, name]) => (
              <button type="button" key={code} className="choice" onClick={() => go({ state: code })}>
                <strong>{name}</strong>
              </button>
            ))}
            <button type="button" className="choice" onClick={() => setOtherState(true)}>
              <strong>{t("Another state", "Otro estado", "Outro estado")}</strong>
            </button>
            {otherState ? (
              <label className="field">
                <span>{t("State", "Estado", "Estado")}</span>
                <select
                  value={journey.state ?? ""}
                  onChange={(event) => {
                    if (event.target.value) go({ state: event.target.value });
                  }}
                >
                  <option value="">{t("Choose", "Elige", "Escolha")}</option>
                  {US_STATES.map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </Question>
        ) : null}

        {step?.kind === "size" ? (
          <Question
            title={t("What account size feels honest?", "¿Qué tamaño de cuenta te parece realista?", "Que tamanho de conta parece realista para você?")}
            kicker={t("Account size", "Tamaño de la cuenta", "Tamanho da conta")}
          >
            {budgetOptions(lang).map((option) => (
              <button type="button" key={option.id} className="choice" onClick={() => go({ budget: option.id })}>
                <strong>{option.title}</strong>
                <span>{option.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "risk" ? (
          <Question title={t("How should risk feel?", "¿Cómo debe sentirse el riesgo?", "Como o risco deve parecer?")} kicker={t("Risk", "Riesgo", "Risco")}>
            {riskChips(lang).map((chip) => (
              <button type="button" key={chip.id} className="choice" onClick={() => go({ risk: chip.id })}>
                <strong>{chip.title}</strong>
                <span>{chip.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "copy" ? (
          <Question title={t("How do you want to follow?", "¿Cómo quieres seguir?", "Como você quer seguir?")} kicker={t("Copy mode", "Modo de copia", "Modo de cópia")}>
            {copyChips(lang).map((chip) => (
              <button type="button" key={chip.id} className="choice" onClick={() => go({ copy: chip.id as CopyPick })}>
                <strong>{chip.title}</strong>
                <span>{chip.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "route" && plan ? (
          <section className="panel glass">
            <p className="kicker">{t("Your route", "Tu ruta", "Sua rota")}</p>
            <h1>{plan.headline}</h1>
            <p className="lede">{plan.lede}</p>
            {plan.caution ? <p className="goal-note">{plan.caution}</p> : null}
            <ol className="choices">
              {plan.sections.map((section) => (
                <li key={section.id} className={section.separate ? "choice static separate" : "choice static"}>
                  <strong>{section.title}</strong>
                  <span>{section.body}</span>
                </li>
              ))}
            </ol>
            <p className="fine">
              {t(
                "Affiliate links may pay Money Masteries a commission.",
                "Los enlaces de afiliado pueden pagarle una comisión a Money Masteries.",
                "Os links de afiliado podem pagar uma comissão à Money Masteries.",
              )}
            </p>
            <div className="row-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => go({})}>
                {t("Walk me through setup", "Guíame en la configuración", "Me guie na configuração")}
              </button>
            </div>
          </section>
        ) : null}

        {step?.kind === "setup" && check ? (
          <section className="panel glass">
            <p className="kicker">{t("Account setup", "Configuración de la cuenta", "Configuração da conta")}</p>
            <h1>{check.title}</h1>
            <ul className="plain-list">
              <li>{check.detail}</li>
              <li>{t("You open the account. The login stays yours.", "Tú abres la cuenta. El acceso sigue siendo tuyo.", "Você abre a conta. O login continua sendo seu.")}</li>
              <li>
                {t("New to this? Start with the", "¿Eres nuevo en esto? Empieza con la", "É novo nisso? Comece pela")}{" "}
                <a href="https://www.skool.com/moneymasteries" target="_blank" rel="noopener noreferrer">
                  {t("Academy", "Academia", "Academia")}
                </a>
                .
              </li>
            </ul>
            <div className="row-actions">
              {signup ? (
                <PartnerLink linkKey={signup.linkKey} className="btn btn-ghost btn-lg">
                  {t(
                    `Open ${signupName(signup.label, lang)} with the partner link`,
                    `Abrir ${signupName(signup.label, lang)} con el enlace de socio`,
                    `Abrir ${signupName(signup.label, lang)} pelo link de parceiro`,
                  )}
                </PartnerLink>
              ) : (
                <p className="fine">
                  {t(
                    "No signup link on this step. It is a rule, not a venue.",
                    "Este paso no tiene enlace de registro. Es una regla, no una plataforma.",
                    "Este passo não tem link de cadastro. É uma regra, não uma plataforma.",
                  )}
                </p>
              )}
              <button type="button" className="btn btn-primary btn-lg" onClick={() => go({})}>
                {t("I did it", "Ya lo hice", "Já fiz")}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setStuck(true)}>
                {t("I'm stuck", "Me atoré", "Travei")}
              </button>
            </div>
            {check.id.startsWith("prop") ? <p className="coach-rule">{pick(PROP_COPY_RULE, lang)}</p> : null}
            {signup ? <Disclosure compact /> : null}
            <p className="fine">
              {t("Questions about this account?", "¿Dudas sobre esta cuenta?", "Dúvidas sobre esta conta?")}{" "}
              <Link to="/setup">{t("Ask the AI Setup Coach", "Pregúntale al asesor de configuración con IA", "Pergunte ao orientador de configuração com IA")}</Link>.
            </p>
            {stuck ? (
              <div className="stuck">
                <p>
                  {t("Stay on this step.", "Quédate en este paso.", "Fique neste passo.")} {check.detail}{" "}
                  {t(
                    "If the page asks for a password to send to someone else, stop. David never needs your login.",
                    "Si la página te pide una contraseña para enviarla a otra persona, detente. David nunca necesita tu acceso.",
                    "Se a página pedir uma senha para enviar a outra pessoa, pare. O David nunca precisa do seu login.",
                  )}
                </p>
              </div>
            ) : null}
          </section>
        ) : null}

        {step?.kind === "api" ? (
          <section className="panel glass">
            <p className="kicker">{t("Your trading bot", "Tu bot de comercio bursátil", "Seu robô de comércio no mercado")}</p>
            <h1>{t("Let the desk see. Not move.", "Que la mesa vea. Que no mueva.", "A mesa vê. Não mexe.")}</h1>
            <p>
              {t(
                "A read-only key lets us see your balance and trades. It cannot withdraw, transfer, or place an order. This preview simulates the test and does not send the key anywhere.",
                "Una clave de solo lectura nos deja ver tu saldo y tus operaciones. No puede retirar, transferir ni colocar órdenes. Esta vista previa simula la prueba y no envía la clave a ningún lado.",
                "Uma chave somente leitura nos deixa ver seu saldo e suas operações. Ela não pode sacar, transferir nem enviar ordens. Esta prévia simula o teste e não envia a chave para lugar nenhum.",
              )}
            </p>
            <p>
              {t(
                "Start with a paper or demo account. Real money is a later decision, and it is yours.",
                "Empieza con una cuenta simulada o demo. El dinero real es una decisión para después, y es tuya.",
                "Comece com uma conta simulada ou demo. Dinheiro real é uma decisão para depois, e ela é sua.",
              )}
            </p>
            <p>
              {t(
                `${PRODUCT_NAME} is the CME Micro Futures (MNQ / MES) bot: an order-flow and Auction Market Theory (AMT) scalper that uses profundidad del mercado de nivel 2 (DOM) data and dynamic runners.`,
                `${PRODUCT_NAME} es el bot para CME Micro Futures (MNQ / MES): un operador de movimientos cortos de flujo de órdenes y teoría de subasta del mercado (AMT) que usa datos de profundidad del mercado de nivel 2 (DOM) y posiciones restantes dinámicas.`,
                `${PRODUCT_NAME} é o robô para CME Micro Futures (MNQ / MES): um scalper de fluxo de ordens e teoria do leilão de mercado (AMT) que usa dados de profundidad del mercado de nivel 2 (DOM) e posições restantes dinâmicas.`,
              )}
            </p>
            <p className="step-status">
              {t(
                "Demo / paper-validation mode: completing 40+ live paper/Demo trades before any live capital.",
                "Modo Demo / validación en simulado: completando más de 40 operaciones en vivo en simulado/Demo antes de usar capital real.",
                "Modo Demo / validação no simulado: completando mais de 40 operações ao vivo no simulado/Demo antes de usar capital real.",
              )}
            </p>
            <label className="field">
              <span>{t("API key", "Clave de API", "Chave de API")}</span>
              <input value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} />
            </label>
            <label className="field">
              <span>{t("API secret", "Secreto de API", "Segredo de API")}</span>
              <input value={apiSecret} onChange={(event) => setApiSecret(event.target.value)} type="password" autoComplete="off" />
            </label>
            <div className="row-actions">
              <button type="button" className="btn btn-ghost" onClick={testConnection}>
                {t("Test connection", "Probar la conexión", "Testar a conexão")}
              </button>
              <button type="button" className="btn btn-primary btn-lg" disabled={!journey.apiTested} onClick={() => go({})}>
                {t("Connection works, continue", "La conexión funciona, continuar", "A conexão funciona, continuar")}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => go({ apiTested: false })}>
                {t("I'll add this later", "Lo agrego después", "Adiciono depois")}
              </button>
            </div>
            {apiNote ? <p className="fine">{apiNote}</p> : null}
          </section>
        ) : null}

        {step?.kind === "tool" ? (
          <Question title={t("Which tool will you use?", "¿Qué herramienta vas a usar?", "Qual ferramenta você vai usar?")} kicker={t("Tools", "Herramientas", "Ferramentas")}>
            {toolChips(lang).map((chip) => (
              <button type="button" key={chip.id} className="choice" onClick={() => go({ tool: chip.id as ToolId })}>
                <strong>{chip.title}</strong>
                <span>{chip.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "offer" ? (
          <section className="panel glass">
            <p className="kicker">{t("What you get", "Lo que obtienes", "O que você recebe")}</p>
            <h1>{t("The desk, then the $17 door.", "La mesa, y luego la puerta de $17.", "A mesa, e depois a porta de $17.")}</h1>
            <ul className="plain-list">
              <li>
                {t(
                  "Copy trading of David's bot or his manual book, on an account you open",
                  "Copia de operaciones del bot de David o de su libro manual, en una cuenta que tú abres",
                  "Cópia de operações do robô do David ou da carteira manual dele, em uma conta que você abre",
                )}
              </li>
              <li>{t("Guided setup, one step at a time", "Configuración guiada, un paso a la vez", "Configuração guiada, um passo de cada vez")}</li>
              <li>{t("An AI coach on this desk", "Un asesor con IA en esta mesa", "Um orientador com IA nesta mesa")}</li>
              <li>
                {t(
                  "A P&L dashboard and the $10,000,000 goal gauge",
                  "Un panel de ganancias y pérdidas y el indicador de la meta de $10,000,000",
                  "Um painel de lucros e perdas e o indicador da meta de $10,000,000",
                )}
              </li>
              <li>
                {t(
                  "A community seat, when that room is actually open",
                  "Un lugar en la comunidad, cuando ese espacio de verdad esté abierto",
                  "Um lugar na comunidade, quando esse espaço estiver realmente aberto",
                )}
              </li>
            </ul>
            <p>
              {t(
                `You pay ${money(ENROLL_FEE)}/month + usage for All-Access. That opens full access to all three masteries and every AI tool. Cancel anytime. Copy trading has its own program payment, separate from the membership: each month, 30% of the copy-trading profit with a ${money(ENROLL_FEE)} minimum, until our share reaches $1,000,000. Then you keep 100%.`,
                `Pagas ${money(ENROLL_FEE)} al mes + uso por All-Access. Eso abre el acceso completo a las tres maestrías y a todas las herramientas de IA. Cancela cuando quieras. La copia de operaciones tiene su propio pago del programa, aparte de la membresía: cada mes, el 30% de la ganancia de copia de operaciones con un mínimo de ${money(ENROLL_FEE)}, hasta que nuestra parte llegue a $1,000,000. Después te quedas con el 100%.`,
                `Você paga ${money(ENROLL_FEE)}/mês + uso pelo All-Access. Isso abre o acesso completo aos três masteries e a todas as ferramentas de IA. Cancele quando quiser. A cópia de operações tem o seu próprio pagamento do programa, separado da assinatura: todo mês, 30% do lucro de cópia de operações com mínimo de ${money(ENROLL_FEE)}, até a nossa parte chegar a $1,000,000. Depois você fica com 100%.`,
              )}
            </p>
            <p>{aiLine}</p>
            <p className="fine fine-usage">{USAGE_BILLING[lang]}</p>
            <p className="goal-note">{disclaimer}</p>
            <div className="fake-card" aria-hidden="true">
              <div className="fake-card-top">
                <span>Stripe</span>
                <span>{t("Sample", "Muestra", "Amostra")}</span>
              </div>
              <p className="fake-pan">4242 ···· ···· 4242</p>
              <div className="fake-card-foot">
                <span>{t("Preview", "Vista previa", "Prévia")}</span>
                <span>{t("$0 charged", "$0 cobrados", "$0 cobrados")}</span>
              </div>
            </div>
            <p className="fine">
              {t(
                "4242 is Stripe's public test number, printed so this reads as checkout. It is not an input, and this button does not charge a card.",
                "4242 es el número de prueba público de Stripe, impreso para que esto parezca un pago. No es un campo, y este botón no le cobra a ninguna tarjeta.",
                "4242 é o número de teste público da Stripe, impresso para que isto pareça um pagamento. Não é um campo, e este botão não cobra nenhum cartão.",
              )}
            </p>
            <label className="field">
              <span>{t("Name", "Nombre", "Nome")}</span>
              <input value={journey.name} onChange={(event) => setJourney((prev) => ({ ...prev, name: event.target.value }))} />
            </label>
            <label className="field">
              <span>{t("Email", "Correo", "E-mail")}</span>
              <input value={journey.email} onChange={(event) => setJourney((prev) => ({ ...prev, email: event.target.value }))} inputMode="email" />
            </label>
            {error ? <p className="error">{error}</p> : null}
            <div className="row-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={finishEnroll}>
                {t("Enroll", "Inscribirme", "Inscrever-me")} · {money(ENROLL_FEE)}{t("/month", " al mes", "/mês")}
              </button>
              <Link className="text-link" to="/dashboard?sample=maya">
                {t("Preview a sample desk", "Ver una mesa de muestra", "Ver uma mesa de amostra")}
              </Link>
            </div>
          </section>
        ) : null}

        {step?.kind === "celebrate" ? (
          <section className="panel glass goal-card">
            <p className="kicker">{t("You're in", "Ya estás dentro", "Você está dentro")}</p>
            <h1>{t("The goal starts at zero.", "La meta empieza en cero.", "A meta começa do zero.")}</h1>
            <GoalRing percent={0} />
            <p className="goal-line">
              {t("Your profit:", "Tu ganancia:", "Seu lucro:")} <span className="goal-figure">{money(0)}</span>{" "}
              {t("of your $10M goal", "de tu meta de $10M", "da sua meta de $10M")}
            </p>
            <p className="goal-note">{disclaimer}</p>
            <ol className="plain-list">
              <li>{t("Open the desk and keep the checklist where you left it.", "Abre la mesa y retoma la lista donde la dejaste.", "Abra a mesa e retome a lista de onde parou.")}</li>
              <li>
                {t(
                  "The route does not move money. You still open the venue yourself.",
                  "La ruta no mueve dinero. Tú sigues abriendo la plataforma.",
                  "A rota não movimenta dinheiro. Você mesmo abre a plataforma.",
                )}
              </li>
              <li>{aiLine}</li>
            </ol>
            <p>
              {t(
                `The Master Control Center is the workspace for ${PRODUCT_NAME}. You set the risk per trade from 0.5% to 2.0%, and you have an instant kill switch and a Demo / Live toggle. It opens in a new tab on a separate site, which may ask you to sign in.`,
                `El Centro de Control Maestro es el espacio de trabajo de ${PRODUCT_NAME}. Ajustas el riesgo por operación del 0.5% al 2.0%, y tienes un botón de apagado instantáneo y un selector Demo / Real. Se abre en una pestaña nueva, en un sitio aparte que puede pedirte iniciar sesión.`,
                `A Central de Controle Mestre é o espaço de trabalho do ${PRODUCT_NAME}. Você define o risco por operação de 0,5% a 2,0%, e tem um botão de desligamento instantâneo e um seletor Demo / Real. Ela abre em uma nova aba, em um site separado que pode pedir que você faça login.`,
              )}
            </p>
            <div className="row-actions">
              <Link className="btn btn-primary btn-lg" to="/dashboard">
                {t("Open your desk", "Abrir tu mesa", "Abrir sua mesa")}
              </Link>
              <OutLink className="btn btn-ghost btn-lg" href={GENIO.dashboardUrl}>
                {t("Open the Master Control Center", "Abrir el Centro de Control Maestro", "Abrir a Central de Controle Mestre")}
              </OutLink>
            </div>
          </section>
        ) : null}
      </div>

      <div className="journey-foot">
        <button type="button" className="btn btn-ghost" onClick={back} disabled={atStart}>
          {t("Back", "Atrás", "Voltar")}
        </button>
        <button type="button" className="text-link quiet-link" onClick={() => setExitOpen(true)}>
          {t("Text me the next step", "Envíame el siguiente paso por mensaje", "Me mande o próximo passo por mensagem")}
        </button>
      </div>

      {exitOpen ? (
        <div className="exit-sheet glass" role="dialog" aria-label={t("Save the next step", "Guardar el siguiente paso", "Salvar o próximo passo")}>
          <p>{t("Want me to text you the next step?", "¿Quieres que te envíe el siguiente paso por mensaje?", "Quer que eu mande o próximo passo por mensagem?")}</p>
          <p className="fine">
            {t(
              "This preview does not send a text. Your place is already saved in this browser.",
              "Esta vista previa no envía mensajes. Tu avance ya está guardado en este navegador.",
              "Esta prévia não envia mensagens. Seu progresso já está salvo neste navegador.",
            )}
          </p>
          <label className="field">
            <span>{t("Mobile number", "Número de celular", "Número de celular")}</span>
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
              placeholder={t("Not sent", "No se envía", "Não é enviado")}
            />
          </label>
          {exitSaved ? (
            <p className="fine">{t("Saved here only. No text went out.", "Guardado solo aquí. No se envió ningún mensaje.", "Salvo só aqui. Nenhuma mensagem foi enviada.")}</p>
          ) : null}
          <div className="row-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setExitSaved(true);
              }}
            >
              {t("Save", "Guardar", "Salvar")}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setExitOpen(false)}>
              {t("Keep going", "Seguir", "Continuar")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
    </div>
  );
}

function Question({ title, kicker, children }: { title: string; kicker: string; children: ReactNode }) {
  return (
    <section className="panel glass">
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      <div className="choices">{children}</div>
    </section>
  );
}

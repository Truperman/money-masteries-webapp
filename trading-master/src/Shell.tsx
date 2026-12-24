import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Mark } from "./components";
import { CftcNotice } from "./Genio";
import { PRODUCT_NAME } from "./genioConfig";
import { LANGS, setLang, useLang, useT } from "./lang";
import { useStore } from "./store";

const CONTACT = "drgainz@moneymasteries.com";

export function Shell({ children }: { children: React.ReactNode }) {
  const { you } = useStore();
  const location = useLocation();
  const t = useT();
  const lang = useLang();
  const desk = you?.intakeComplete ? "/dashboard" : "/guide";

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useLayoutEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const go = () => {
      if (location.hash) {
        try {
          const target = document.querySelector(location.hash);
          if (target) {
            target.scrollIntoView({ behavior: "instant", block: "start" });
            return;
          }
        } catch {
          /* A bad hash just starts at the top. */
        }
      }
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    };
    go();
    const frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);

  return (
    <>
      <div className="topline" aria-hidden="true" />
      <a className="skip" href="#content">
        {t("Skip to content", "Ir al contenido", "Ir para o conteúdo")}
      </a>
      <header className="nav">
        <SiteNav key={location.pathname + location.hash} />
        <div className="desk-bar">
          <div className="wrap desk-bar-inner">
            <Link to="/" className="desk-bar-title">
              <Mark />
              {PRODUCT_NAME}
            </Link>
            <nav className="desk-bar-links" aria-label={PRODUCT_NAME}>
              <Link to="/#method">{t("How it works", "Cómo funciona", "Como funciona")}</Link>
              <Link to="/#pricing">{t("Trading terms", "Términos de trading", "Termos de trading")}</Link>
              <NavLink to="/dashboard">{t("Desk", "Mesa", "Mesa")}</NavLink>
            </nav>
            <Link to={desk} className="desk-bar-go">
              {you?.intakeComplete
                ? t("Your desk", "Tu mesa", "Sua mesa")
                : you
                  ? t("Continue", "Continuar", "Continuar")
                  : t("Get started", "Empezar", "Começar")}
            </Link>
          </div>
        </div>
      </header>
      {/* The landing page follows the language switch. The guided setup and desk are English only. */}
      <main id="content" className="page-enter" key={location.pathname} lang={location.pathname === "/" ? undefined : "en"}>
        {children}
      </main>
      <footer className="footer">
        <div className="wrap foot-top">
          <div>
            <p className="brand-lockup">{PRODUCT_NAME}</p>
            <p className="fine">
              {t(
                "A student desk from Money Masteries. This preview runs on fictional sample data in your browser.",
                "Una mesa para estudiantes de Money Masteries. Esta vista previa usa datos de muestra ficticios en tu navegador.",
                "Uma mesa para alunos da Money Masteries. Esta prévia usa dados fictícios de amostra no seu navegador.",
              )}
            </p>
          </div>
          <nav className="foot-links" aria-label={t("Footer", "Pie de página", "Rodapé")}>
            <Link to="/terms">{t("Risk and trading terms", "Riesgo y términos de trading", "Risco e termos de trading")}</Link>
            <a href="/legal#terms">{t("Terms", "Términos", "Termos")}</a>
            <a href="/legal#refund">{t("Refund Policy", "Política de reembolso", "Política de reembolso")}</a>
            <a href="/legal#earnings">{t("Earnings Disclaimer", "Aviso sobre ingresos", "Aviso sobre ganhos")}</a>
            <a href="/legal#disclaimer">{t("Disclaimer", "Aviso legal", "Aviso legal")}</a>
            <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
          </nav>
        </div>
        <div className="wrap">
          <p className="disclaimer">
            {t(
              "Results are not guaranteed. Money Masteries provides education and tools; your results depend on your effort, skills, costs and market conditions.",
              "Los resultados no están garantizados. Money Masteries ofrece educación y herramientas; tus resultados dependen de tu esfuerzo, tus habilidades, tus costos y las condiciones del mercado.",
              "Os resultados não são garantidos. A Money Masteries oferece educação e ferramentas; seus resultados dependem do seu esforço, das suas habilidades, dos seus custos e das condições do mercado.",
            )}
          </p>
          <p className="disclaimer">
            {t(
              "Trading crypto, futures, and leveraged products can wipe out everything you deposit. Nothing in Trading Mastery is financial, investment, legal, or trading advice, and nothing here is an offer to manage your account. Sample prices, sample students, and sample P&L are fictional. Money Masteries may earn affiliate commissions on venue links. The $10,000,000 figure is a goal, not a promise. Trading involves risk of loss; past or sample results don't guarantee future results. Our share of copy-trading profit is capped at $1,000,000.",
              "Operar cripto, futuros y productos apalancados puede hacerte perder todo lo que deposites. Nada en Trading Mastery es asesoría financiera, de inversión, legal ni de trading, ni una oferta para administrar tu cuenta. Los precios, estudiantes y resultados de muestra son ficticios. Money Masteries puede ganar comisiones de afiliado por los enlaces a plataformas. La cifra de $10,000,000 es una meta, no una promesa. El trading implica riesgo de pérdida; los resultados pasados o de muestra no garantizan resultados futuros. Nuestra parte de la ganancia de copy trading tiene un tope de $1,000,000.",
              "Operar cripto, futuros e produtos alavancados pode fazer você perder tudo o que depositar. Nada no Trading Mastery é consultoria financeira, de investimento, jurídica ou de trading, nem uma oferta para administrar sua conta. Preços, alunos e resultados de amostra são fictícios. A Money Masteries pode ganhar comissões de afiliado pelos links das plataformas. O valor de $10,000,000 é uma meta, não uma promessa. O trading envolve risco de perda; resultados passados ou de amostra não garantem resultados futuros. Nossa parte do lucro de copy trading tem teto de $1,000,000.",
            )}
          </p>
          {/* The landing page already shows this notice beside the Genio section. */}
          {location.pathname === "/" ? null : <CftcNotice />}
          <p className="fine foot-meta">© {new Date().getFullYear()} Money Masteries</p>
        </div>
      </footer>
    </>
  );
}

/** The same six places as the header on every other Money Masteries page. */
function SiteNav() {
  const t = useT();
  const lang = useLang();
  const [menu, setMenu] = useState(false);
  const [agents, setAgents] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outside = (event: MouseEvent) => {
      if (!root.current?.querySelector(".agents")?.contains(event.target as Node)) setAgents(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setAgents(false);
      setMenu(false);
    };
    document.addEventListener("click", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("click", outside);
      document.removeEventListener("keydown", key);
    };
  }, []);

  return (
    <div className={menu ? "nav-inner is-open" : "nav-inner"} ref={root}>
      <a className="site-logo" href="/">
        <img src="/assets/revamp/logo.png" width="34" height="34" alt="" />
        <span>Money Masteries</span>
      </a>
      <nav className="nav-links" id="siteNav" aria-label={t("Main", "Principal", "Principal")}>
        <a href="https://www.skool.com/moneymasteries" target="_blank" rel="noopener noreferrer">{t("Academy", "Academia", "Academia")}</a>
        <div className="agents">
          <button type="button" aria-expanded={agents} aria-controls="siteAgents" onClick={() => setAgents((open) => !open)}>
            {t("AI Agents", "Agentes de IA", "Agentes de IA")} <span aria-hidden="true">▾</span>
          </button>
          <div className={agents ? "agents-panel is-open" : "agents-panel"} id="siteAgents">
            <Link to="/" aria-current="page">
              Trading Mastery
            </Link>
            <a href="/agents/commerce">{t("Ecommerce Mastery", "Ecommerce Mastery", "Ecommerce Mastery")}</a>
            <a href="/agents/rei">REAL ESTATE MASTERY</a>
          </div>
        </div>
        <a href="/pricing">{t("Pricing", "Precios", "Preços")}</a>
        <a href="/community">{t("Community", "Comunidad", "Comunidade")}</a>
        <a href="/?login=1">{t("Log in", "Iniciar sesión", "Entrar")}</a>
      </nav>
      <div className="lang-switch" role="group" aria-label={t("Language", "Idioma", "Idioma")}>
        {LANGS.map((code) => (
          <button type="button" key={code} aria-pressed={lang === code} onClick={() => setLang(code)}>
            {code.toUpperCase()}
          </button>
        ))}
      </div>
      <a className="btn btn-primary btn-sm site-join" href="/?join=1">
        {t("Join Free", "Únete gratis", "Entrar grátis")}
      </a>
      <button
        type="button"
        className="burger"
        aria-expanded={menu}
        aria-controls="siteNav"
        aria-label={t("Open menu", "Abrir menú", "Abrir menu")}
        onClick={() => setMenu((open) => !open)}
      >
        <i aria-hidden="true" />
      </button>
    </div>
  );
}

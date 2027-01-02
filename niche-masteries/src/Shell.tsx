import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Mark } from "./components";
import { LANGS, pick, setLang, syncLang, useLang, useT } from "./lang";
import { NICHE } from "./niche";

const CONTACT = "drgainz@moneymasteries.com";

export function Shell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const t = useT();
  const lang = useLang();

  useEffect(() => {
    syncLang(lang);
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
    <div className="app" data-niche={NICHE.id}>
      <a className="skip" href="#content">
        {t("Skip to content", "Ir al contenido", "Ir para o conteúdo")}
      </a>
      <header className="nav">
        <SiteNav key={location.pathname + location.hash} />
        <div className="desk-bar">
          <div className="wrap desk-bar-inner">
            <Link to="/" className="desk-bar-title">
              <Mark />
              <span>{NICHE.productName}</span>
            </Link>
            <nav className="desk-bar-links" aria-label={t("Mastery menu", "Menú de la maestría", "Menu do mastery")}>
              <Link to="/#method">{t("How it works", "Cómo funciona", "Como funciona")}</Link>
              <NavLink to="/setup">{t("Setup Coach", "Asesor de configuración", "Orientador de configuração")}</NavLink>
              <NavLink to="/terms">{t("Terms", "Términos", "Termos")}</NavLink>
              <NavLink to="/dashboard">{t("Desk", "Mesa", "Mesa")}</NavLink>
            </nav>
            <Link to="/guide" className="desk-bar-go">
              {t("Get started", "Empezar", "Começar")}
            </Link>
          </div>
        </div>
      </header>
      <main id="content" className="page-enter" key={location.pathname} lang={lang}>
        {children}
      </main>
      <footer className="footer">
        <div className="wrap foot-top">
          <div>
            <p className="brand-lockup">{NICHE.productName}</p>
            <p className="fine">{pick(NICHE.footNote, lang)}</p>
          </div>
          <nav className="foot-links" aria-label={t("Footer", "Pie de página", "Rodapé")}>
            <Link to="/terms">{t("Risk and terms", "Riesgos y términos", "Riscos e termos")}</Link>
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
          <p className="disclaimer">{pick(NICHE.disclaimer, lang)}</p>
          <p className="fine foot-meta">© {new Date().getFullYear()} Money Masteries</p>
        </div>
      </footer>
    </div>
  );
}

/** The same places as the header on every other Money Masteries page. */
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

  const here = (id: string) => (NICHE.id === id ? "page" : undefined);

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
            <a href="/trading-master/">Trading Mastery</a>
            <a href="/agents/commerce" aria-current={here("commerce")}>
              Ecommerce Mastery
            </a>
            <a href="/agents/rei" aria-current={here("rei")}>
              REAL ESTATE MASTERY
            </a>
          </div>
        </div>
        <a href="/pricing">{t("Pricing", "Precios", "Preços")}</a>
        <a href="/community">{t("Community", "Comunidad", "Comunidade")}</a>
        <a href="/?login=1">{t("Log in", "Iniciar sesión", "Entrar")}</a>
      </nav>
      <div className="lang-switch rv-lang" role="group" aria-label={t("Language", "Idioma", "Idioma")}>
        {LANGS.map((code) => (
          <button type="button" key={code} data-l={code} aria-pressed={lang === code} onClick={() => setLang(code)}>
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
        aria-label={menu ? t("Close menu", "Cerrar menú", "Fechar menu") : t("Open menu", "Abrir menú", "Abrir menu")}
        onClick={() => setMenu((open) => !open)}
      >
        <i aria-hidden="true" />
      </button>
    </div>
  );
}

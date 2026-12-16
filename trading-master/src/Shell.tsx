import { useLayoutEffect } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Mark } from "./components";
import { useStore } from "./store";

export function Shell({ children }: { children: React.ReactNode }) {
  const { you } = useStore();
  const location = useLocation();
  const desk = you?.intakeComplete ? "/dashboard" : "/guide";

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
        Skip to content
      </a>
      <header className="nav">
        <div className="nav-inner">
          <div className="brand">
            <Link to="/" className="brand-home" aria-label="Trading Master home">
              <Mark />
            </Link>
            <span className="brand-copy">
              <Link to="/" className="brand-title">
                Trading Master
              </Link>
              <small>
                by{" "}
                <a href="/" title="Back to Money Masteries">
                  Money Masteries
                </a>
              </small>
            </span>
          </div>
          <nav className="nav-links" aria-label="Primary">
            <Link to="/#method">How it works</Link>
            <Link to="/#pricing">Pricing</Link>
            <NavLink to="/dashboard">Desk</NavLink>
          </nav>
          <Link to={desk} className="btn btn-primary btn-sm">
            {you?.intakeComplete ? "Your desk" : you ? "Continue" : "Get started"}
          </Link>
        </div>
      </header>
      <main id="content" className="page-enter" key={location.pathname}>
        {children}
      </main>
      <footer className="footer">
        <div className="wrap foot-top">
          <div>
            <p className="brand-lockup">Trading Master</p>
            <p className="fine">A student desk from Money Masteries. This preview runs on fictional sample data in your browser.</p>
          </div>
          <nav className="foot-links" aria-label="Footer">
            <Link to="/guide">Get started</Link>
            <Link to="/dashboard?sample=maya">Sample desk</Link>
            <Link to="/admin">Admin preview</Link>
            <Link to="/terms">Risk and terms</Link>
          </nav>
        </div>
        <div className="wrap">
          <p className="disclaimer">
            Trading crypto, futures, and leveraged products can wipe out everything you deposit. Nothing in Trading Master is financial, investment, legal, or trading advice, and nothing here is an offer to manage your account. Sample prices, sample students, and sample P&amp;L are fictional. Money Masteries may earn affiliate commissions on venue links. The $10,000,000 figure is a goal, not a promise. Trading involves risk of loss; past or sample results don&apos;t guarantee future results. Our share of copy-trading profit is capped at $1,000,000.
          </p>
          <p className="fine foot-meta">© {new Date().getFullYear()} Money Masteries · Trading Master preview</p>
        </div>
      </footer>
    </>
  );
}

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { affiliateDisclosure } from "./affiliateLinks";
import { ALL_ACCESS_OFFER, MONTHLY_TAG, USAGE_BILLING, useLang, useT } from "./lang";

/** Genio's animated orb. `mode` changes the rhythm: idle breathes, speak pulses; `level` (0..1) follows the voice. */
export function Orb({ mode = "idle", size = "md", level = 0 }: { mode?: "idle" | "speak" | "listen"; size?: "sm" | "md" | "lg"; level?: number }) {
  return (
    <span className={`orb orb-${size}`} data-mode={mode} style={{ ["--level" as string]: level }} aria-hidden="true">
      <span className="orb-core" />
      <span className="orb-ring" />
      <span className="orb-ring orb-ring-2" />
    </span>
  );
}

/** The orb with a speech bubble. The bubble is a live region so screen readers hear Genio too. */
export function Genio({ children, mode = "idle", size = "md" }: { children: ReactNode; mode?: "idle" | "speak" | "listen"; size?: "sm" | "md" | "lg" }) {
  return (
    <div className="genio">
      <Orb mode={mode} size={size} />
      <p className="genio-bubble" aria-live="polite">
        {children}
      </p>
    </div>
  );
}

export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="currentColor" opacity=".14" />
      <circle cx="16" cy="16" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="16" cy="16" r="2.4" fill="currentColor" />
    </svg>
  );
}

export function SampleBanner({ children }: { children: ReactNode }) {
  return (
    <p className="sample-banner" role="note">
      {children}
    </p>
  );
}

/** FTC affiliate disclosure, beside every partner link. */
export function Disclosure() {
  const lang = useLang();
  return (
    <p className="disclosure" data-affiliate-disclosure="">
      {affiliateDisclosure(lang)}
    </p>
  );
}

/** $17/month + usage, with the $30 monthly usage minimum in readable fine print. No timer, no other tiers. */
export function OfferBand({ id = "pricing" }: { id?: string }) {
  const t = useT();
  const lang = useLang();
  return (
    <section className="section of-band" id={id} aria-labelledby={`${id}-title`}>
      <div className="wrap of-inner">
        <div>
          <p className="kicker">{t("All-Access", "All-Access", "All-Access")}</p>
          <h2 id={`${id}-title`}>{t("One membership. Every mastery.", "Una membresía. Todas las maestrías.", "Uma assinatura. Todos os masteries.")}</h2>
          <p className="of-price">
            <b>$17</b>
            <span>{MONTHLY_TAG[lang]}</span> <em>{t("+ usage", "+ uso", "+ uso")}</em>
          </p>
          <p className="of-line">{ALL_ACCESS_OFFER[lang]}</p>
          <p className="of-fine">{USAGE_BILLING[lang]}</p>
        </div>
        <div className="of-side">
          <ul className="plain-list">
            <li>{t("Real Estate Mastery, Ecommerce Mastery and Trading Mastery", "Real Estate Mastery, Ecommerce Mastery y Trading Mastery", "Real Estate Mastery, Ecommerce Mastery e Trading Mastery")}</li>
            <li>{t("Every AI agent and tool, with usage billed monthly at actual use", "Todos los agentes y herramientas de IA, con el uso cobrado cada mes según el uso real", "Todos os agentes e ferramentas de IA, com o uso cobrado mensalmente pelo uso real")}</li>
            <li>{t("Cancel anytime in Billing & Usage", "Cancela cuando quieras en Facturación y Uso", "Cancele quando quiser em Faturamento e Uso")}</li>
          </ul>
          <div className="row-actions">
            <Link className="btn btn-primary btn-lg" to="/checkout">
              {t("Start for $17/month", "Empezar por $17 al mes", "Comece por $17 por mês")}
            </Link>
            <a className="btn btn-ghost btn-lg" href="/pricing">
              {t("See pricing", "Ver precios", "Ver preços")}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

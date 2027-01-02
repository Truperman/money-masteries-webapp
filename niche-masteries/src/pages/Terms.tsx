import { Link } from "react-router-dom";
import { ALL_ACCESS_OFFER, USAGE_BILLING, pick, useLang, useT } from "../lang";
import { NICHE } from "../niche";
import { useTitle } from "../useTitle";

export function Terms() {
  const t = useT();
  const lang = useLang();
  useTitle(t("Terms and disclosures", "Términos y avisos", "Termos e avisos"));
  return (
    <div className="wrap page narrow-page">
      <header className="page-head">
        <p className="kicker">{NICHE.productName}</p>
        <h1>{t("Terms and disclosures", "Términos y avisos", "Termos e avisos")}</h1>
        <p className="lede">{t("Plain words on what this is, what it is not, and what you pay.", "Palabras claras sobre qué es esto, qué no es y cuánto pagas.", "Palavras claras sobre o que é isto, o que não é e quanto você paga.")}</p>
      </header>
      <div className="terms">
        {NICHE.terms.map((section, index) => (
          <section key={index}>
            <h2>{pick(section.title, lang)}</h2>
            <p>{pick(section.body, lang)}</p>
          </section>
        ))}
        <section>
          <h2>{t("What you pay", "Lo que pagas", "O que você paga")}</h2>
          <p>{ALL_ACCESS_OFFER[lang]}</p>
          <p>
            {t(
              "The monthly membership gives you full access to Real Estate Mastery, Ecommerce Mastery and Trading Mastery, plus every AI agent and tool. Tool and AI usage is billed monthly at actual use and charged to your saved card with each membership renewal. If a month's usage is under $30, the difference shows as a \"Usage minimum adjustment\" line. Any usage not yet billed is charged when the membership ends. Cancel anytime in Billing & Usage. This preview charges nothing.",
              "La membresía mensual te da acceso completo a Real Estate Mastery, Ecommerce Mastery y Trading Mastery, además de todos los agentes y herramientas de IA. El uso de herramientas y de IA se cobra cada mes según el uso real a tu tarjeta guardada en cada renovación. Si el uso de un mes es menor de $30, la diferencia aparece como una línea de \"Ajuste por mínimo de uso\". El uso que aún no se haya cobrado se cobra cuando termina la membresía. Cancela cuando quieras en Facturación y Uso. Esta vista previa no cobra nada.",
              "A assinatura mensal dá acesso completo a Real Estate Mastery, Ecommerce Mastery e Trading Mastery, além de todos os agentes e ferramentas de IA. O uso de ferramentas e de IA é cobrado mensalmente pelo uso real no seu cartão salvo a cada renovação. Se o uso de um mês for menor que $30, a diferença aparece como uma linha de \"Ajuste pelo mínimo de uso\". O uso ainda não cobrado é cobrado quando a assinatura termina. Cancele quando quiser em Faturamento e Uso. Esta prévia não cobra nada.",
            )}
          </p>
          <p className="of-fine">{USAGE_BILLING[lang]}</p>
        </section>
        <section>
          <h2>{t("Results are not guaranteed", "Los resultados no están garantizados", "Os resultados não são garantidos")}</h2>
          <p>{pick(NICHE.disclaimer, lang)}</p>
          <p>
            {t("Full policies:", "Políticas completas:", "Políticas completas:")} <a href="/legal#terms">{t("Terms", "Términos", "Termos")}</a> · <a href="/legal#refund">{t("Refund Policy", "Política de reembolso", "Política de reembolso")}</a> ·{" "}
            <a href="/legal#earnings">{t("Earnings Disclaimer", "Aviso sobre ingresos", "Aviso sobre ganhos")}</a> · <a href="/legal#disclaimer">{t("Disclaimer", "Aviso legal", "Aviso legal")}</a>
          </p>
        </section>
      </div>
      <div className="row-actions">
        <Link className="btn btn-primary btn-lg" to="/guide">
          {t("Get started", "Empezar", "Começar")}
        </Link>
      </div>
    </div>
  );
}

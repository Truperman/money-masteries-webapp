import type { ReactNode } from "react";
import { CFTC_LABEL, CFTC_NOTICE, GENIO, PRODUCT_NAME } from "./genioConfig";
import { useT } from "./lang";

/** A link to another site. It opens in a new tab. */
export function OutLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return (
    <a className={className} href={href} target="_blank" rel="noopener noreferrer">
      {children} <span aria-hidden="true">↗</span>
    </a>
  );
}

function BrandAddress() {
  const name = GENIO.brandUrl.replace("https://", "");
  return GENIO.brandUrlLive ? <a href={GENIO.brandUrl} target="_blank" rel="noopener noreferrer">{name}</a> : <span>{name}</span>;
}

export function CftcNotice() {
  const t = useT();
  const label = t(CFTC_LABEL, "REGLA 4.41 DE LA CFTC", "REGRA 4.41 DA CFTC");
  return (
    <aside className="cftc" aria-label={label}>
      <p>
        <b>{label}</b> – {t(CFTC_NOTICE.en, CFTC_NOTICE.es, CFTC_NOTICE.pt)}
      </p>
    </aside>
  );
}

export function GenioSection() {
  const t = useT();
  return (
    <section className="section" id="genio">
      <div className="wrap">
        <div className="section-head">
          <h2>{PRODUCT_NAME}</h2>
          <p className="genio-by">
            Genio · <BrandAddress /> · {t("from Money Masteries", "de Money Masteries", "da Money Masteries")}
          </p>
          <p className="lede">
            {t(
              "A scalper for CME Micro Futures (MNQ / MES). It reads order flow and Auction Market Theory (AMT) with profundidad del mercado de nivel 2 (DOM) data, and manages exits with dynamic runners.",
              "Un operador de movimientos cortos para CME Micro Futures (MNQ / MES). Lee el flujo de órdenes y la teoría de subasta del mercado (AMT) con datos de profundidad del mercado de nivel 2 (DOM), y gestiona las salidas con posiciones restantes dinámicas.",
              "Um scalper para CME Micro Futures (MNQ / MES). Ele lê o fluxo de ordens e a teoria do leilão de mercado (AMT) com dados de profundidad del mercado de nivel 2 (DOM), e gerencia as saídas com posições restantes dinâmicas.",
            )}
          </p>
        </div>

        <div className="genio-status">
          <p className="genio-mode">
            <span>{t("Current status", "Estado actual", "Status atual")}</span>
            <b>{t("Demo / paper-validation mode", "Modo Demo / validación en simulado", "Modo Demo / validação em simulado")}</b>
          </p>
          <p>
            {t(
              "Genio is completing its gate of 40+ live paper/Demo trades before any live-capital promotion. Completing the gate does not guarantee future results.",
              "Genio está completando su requisito de más de 40 operaciones en vivo en simulado/Demo antes de pasar a capital real. Completarlo no garantiza resultados futuros.",
              "O Genio está completando a exigência de mais de 40 operações ao vivo em simulado/Demo antes de passar para capital real. Completá-la não garante resultados futuros.",
            )}
          </p>
        </div>

        <div className="genio-doors">
          <article>
            <h3>{t("Start the setup", "Empieza la configuración", "Comece a configuração")}</h3>
            <p>
              {t(
                "The onboarding funnel takes you through the Genio setup in the Master Control Center, one step at a time.",
                "El proceso de inicio te guía por la configuración de Genio en el Centro de Control Maestro, paso a paso.",
                "O processo de entrada guia você pela configuração do Genio na Central de Controle Mestre, passo a passo.",
              )}
            </p>
            <OutLink className="btn btn-primary btn-lg" href={GENIO.funnelUrl}>
              {t("Start the onboarding funnel", "Empezar el proceso de inicio", "Começar o processo de entrada")}
            </OutLink>
          </article>
          <article>
            <h3>{t("Your client workspace", "Tu espacio de cliente", "Seu espaço de cliente")}</h3>
            <ul>
              <li>{t("A risk-per-trade slider you control, from 0.5% to 2.0%", "Un control de riesgo por operación que tú ajustas, del 0.5% al 2.0%", "Um controle de risco por operação que você ajusta, de 0.5% a 2.0%")}</li>
              <li>{t("An instant kill switch", "Un botón de apagado instantáneo", "Um botão de desligamento instantâneo")}</li>
              <li>{t("A Demo / Live toggle", "Un selector Demo / Real", "Um seletor Demo / Real")}</li>
            </ul>
            <p className="fine">{t("These controls limit risk. They do not prevent losses.", "Estos controles limitan el riesgo. No evitan las pérdidas.", "Esses controles limitam o risco. Eles não evitam perdas.")}</p>
            <OutLink className="btn btn-ghost btn-lg" href={GENIO.dashboardUrl}>
              {t("Open the Master Control Center", "Abrir el Centro de Control Maestro", "Abrir a Central de Controle Mestre")}
            </OutLink>
          </article>
        </div>
        <p className="fine">
          {t(
            "Both open in a new tab on a separate site, which may ask you to sign in.",
            "Ambos se abren en una pestaña nueva, en un sitio aparte que puede pedirte iniciar sesión.",
            "Os dois abrem em uma nova aba, em um site separado que pode pedir login.",
          )}
        </p>
        <CftcNotice />
      </div>
    </section>
  );
}

import { Link, useSearchParams } from "react-router-dom";
import { SampleBanner } from "../components";
import { pickCell, type DeskPanel } from "../content/types";
import { useEnrollment } from "../enrollment";
import { pick, useLang, useT } from "../lang";
import { NICHE } from "../niche";
import { useTitle } from "../useTitle";

/** The niche desk: `?sample=1` shows the sample preview; an enrolled member sees the same preview data, labeled. */
export function Dashboard() {
  const t = useT();
  const lang = useLang();
  useTitle(t("Desk", "Mesa", "Mesa"));
  const [params] = useSearchParams();
  const [enrolled] = useEnrollment();
  const sample = params.get("sample") === "1" || params.has("sample");

  if (!sample && !enrolled) {
    return (
      <div className="wrap page">
        <header className="page-head">
          <p className="kicker">{pick(NICHE.desk.title, lang)}</p>
          <h1>{t("Your desk opens after enrollment.", "Tu mesa se abre después de inscribirte.", "Sua mesa abre depois da inscrição.")}</h1>
          <p className="lede">{t("Enroll in the preview to save your desk on this device, or look at a sample desk first.", "Inscríbete en la vista previa para guardar tu mesa en este dispositivo, o mira primero una mesa de muestra.", "Inscreva-se na prévia para salvar sua mesa neste dispositivo, ou veja primeiro uma mesa de amostra.")}</p>
        </header>
        <div className="row-actions">
          <Link className="btn btn-primary btn-lg" to="/checkout">
            {t("Enroll for $17/month + usage", "Inscribirme por $17 al mes + uso", "Inscrever-me por $17/mês + uso")}
          </Link>
          <Link className="btn btn-ghost btn-lg" to="/dashboard?sample=1">
            {t("Preview a sample desk", "Ver una mesa de muestra", "Ver uma mesa de amostra")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap page desk" data-desk={sample ? "sample" : "enrolled"}>
      <SampleBanner>
        {sample
          ? t("Sample preview: every deal, name and number on this desk is fictional sample data.", "Vista previa de muestra: cada negocio, nombre y número en esta mesa son datos de muestra ficticios.", "Prévia de amostra: cada negócio, nome e número nesta mesa são dados fictícios de amostra.")
          : t("Preview data: your desk shows fictional sample data until you connect your own accounts.", "Datos de vista previa: tu mesa muestra datos de muestra ficticios hasta que conectes tus propias cuentas.", "Dados de prévia: sua mesa mostra dados fictícios de amostra até você conectar suas próprias contas.")}
      </SampleBanner>
      <header className="page-head">
        <p className="kicker">{sample ? t("Sample desk", "Mesa de muestra", "Mesa de amostra") : `${t("Welcome", "Hola", "Olá")}, ${enrolled!.name}`}</p>
        <h1>{pick(NICHE.desk.title, lang)}</h1>
        <p className="lede">{pick(NICHE.desk.lede, lang)}</p>
        <div className="row-actions">
          <Link className="btn btn-primary" to="/setup">
            {t("Open the AI Setup Coach", "Abrir el asesor de configuración con IA", "Abrir o orientador de configuração com IA")}
          </Link>
          <Link className="btn btn-ghost" to={sample ? "/checklist?sample=1" : "/checklist"}>
            {t("Setup checklist", "Lista de configuración", "Lista de configuração")}
          </Link>
        </div>
      </header>
      <div className="desk-grid">
        {NICHE.desk.panels.map((panel) => (
          <Panel key={panel.id} panel={panel} />
        ))}
      </div>
    </div>
  );
}

function Panel({ panel }: { panel: DeskPanel }) {
  const lang = useLang();
  return (
    <section className={`panel desk-panel desk-${panel.kind}`} data-panel={panel.id} aria-label={pick(panel.title, lang)}>
      <h2>{pick(panel.title, lang)}</h2>
      {panel.kind === "table" ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {panel.columns.map((column, index) => (
                  <th key={index} scope="col">
                    {pick(column, lang)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {panel.rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, column) => (
                    <td key={column} data-label={pick(panel.columns[column]!, lang)}>
                      {pickCell(cell, lang)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : panel.kind === "stats" ? (
        <dl className="stats">
          {panel.stats.map((stat, index) => (
            <div key={index} className={stat.tone ? `tone-${stat.tone}` : undefined}>
              <dt>{pick(stat.label, lang)}</dt>
              <dd>{pickCell(stat.value, lang)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <ul className="desk-list">
          {panel.items.map((item, index) => (
            <li key={index}>
              <div>
                <strong>{pickCell(item.title, lang)}</strong>
                <span>{pick(item.meta, lang)}</span>
              </div>
              <span className={`status-pill${item.tone ? ` tone-${item.tone}` : ""}`}>{pick(item.status, lang)}</span>
            </li>
          ))}
        </ul>
      )}
      {panel.note ? <p className="fine">{pick(panel.note, lang)}</p> : null}
    </section>
  );
}

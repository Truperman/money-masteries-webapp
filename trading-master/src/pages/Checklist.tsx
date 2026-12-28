import { Link, Navigate } from "react-router-dom";
import { Disclosure, SampleBanner } from "../components";
import { useLang, useT } from "../lang";
import { answersFromStudent, buildPlan, checklistFor } from "../recommend";
import { useStore } from "../store";
import { useSubject, withSample } from "../subject";
import { useTitle } from "../useTitle";

export function Checklist() {
  const t = useT();
  const lang = useLang();
  useTitle(t("Setup", "Configuración", "Configuração"));
  const { state, toggleCheck } = useStore();
  const { student, sample, preview } = useSubject();

  if (!student || !student.intakeComplete) {
    return <Navigate to={state.youId ? "/onboarding" : "/checkout"} replace />;
  }

  const plan = buildPlan(answersFromStudent(student), lang);
  const items = checklistFor(plan, student.copySource, lang);
  const done = items.filter((item) => student.checklist[item.id]).length;

  return (
    <div className="wrap page">
      {preview ? <SampleBanner>
          {t(
            `Fictional sample checklist for ${student.name}. Checks stay in this browser.`,
            `Lista de muestra ficticia de ${student.name}. Las marcas se quedan en este navegador.`,
            `Lista de amostra fictícia de ${student.name}. As marcações ficam neste navegador.`,
          )}
        </SampleBanner> : null}
      <header className="page-head">
        <p className="kicker">
          {t(`Setup · ${done} of ${items.length}`, `Configuración · ${done} de ${items.length}`, `Configuração · ${done} de ${items.length}`)}
        </p>
        <h1>{t("Do these in order.", "Hazlos en orden.", "Faça na ordem.")}</h1>
        <p className="lede narrow">
          {t(
            `The list follows ${plan.routeLabel.toLowerCase()}. Checking a box only marks it here. It does not open an account or place a trade.`,
            `La lista sigue la ruta ${plan.routeLabel}. Marcar una casilla solo la marca aquí. No abre una cuenta ni hace una operación.`,
            `A lista segue a rota ${plan.routeLabel}. Marcar uma caixa só marca aqui. Não abre conta nem faz uma operação.`,
          )}
        </p>
      </header>
      <div className="progress-track fat" aria-hidden="true">
        <span style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} />
      </div>
      <Disclosure compact />
      <ol className="check-list">
        {items.map((item, index) => {
          const on = Boolean(student.checklist[item.id]);
          return (
            <li key={item.id}>
              <button type="button" className={on ? "check done" : "check"} aria-pressed={on} onClick={() => toggleCheck(student.id, item.id)}>
                <span className="check-index">{on ? "✓" : String(index + 1).padStart(2, "0")}</span>
                <span>
                  <strong>{item.title}</strong>
                  <span className="hint">{item.detail}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="closing left">
        <Link className="btn btn-primary btn-lg" to={withSample("/dashboard", sample)}>
          {t("Go to the desk", "Ir a la mesa", "Ir para a mesa")}
        </Link>
        <Link className="btn btn-ghost btn-lg" to={withSample("/setup", sample)}>
          {t("Open the AI Setup Coach", "Abrir el asesor de configuración con IA", "Abrir o orientador de configuração com IA")}
        </Link>
        <Link className="text-link" to={withSample("/recommendation", sample)}>
          {t("Back to the route", "Volver a la ruta", "Voltar para a rota")}
        </Link>
      </div>
    </div>
  );
}

import { Link } from "react-router-dom";
import { useT } from "../lang";
import { recommendPaths } from "../setupCoach";
import { SetupCoach } from "../SetupCoach";
import { useStore } from "../store";
import { useSubject, withSample } from "../subject";
import { useTitle } from "../useTitle";

/** /setup: the AI-guided account setup walkthrough, open to everyone. */
export function Setup() {
  const t = useT();
  useTitle(t("AI Setup Coach", "Asesor de configuración con IA", "Orientador de configuração com IA"));
  const { state } = useStore();
  const { student, sample } = useSubject();
  const answers = student?.intakeComplete ? student : state.draft;
  const order = recommendPaths({ market: answers.market, goal: answers.goal, budget: answers.budget });

  return (
    <div className="wrap page">
      <SetupCoach order={order} />
      <div className="closing left">
        {student?.intakeComplete ? (
          <Link className="btn btn-primary btn-lg" to={withSample("/checklist", sample)}>
            {t("Open the setup checklist", "Abrir la lista de configuración", "Abrir a lista de configuração")}
          </Link>
        ) : (
          <Link className="btn btn-primary btn-lg" to="/guide">
            {t("Get my full route from the guide", "Obtener mi ruta completa con la guía", "Receber minha rota completa com o guia")}
          </Link>
        )}
        <a className="text-link" href="https://www.skool.com/moneymasteries" target="_blank" rel="noopener noreferrer">
          {t("Ask in the Academy", "Preguntar en la Academia", "Perguntar na Academia")}
        </a>
      </div>
    </div>
  );
}

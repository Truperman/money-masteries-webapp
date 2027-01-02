import { Link, useSearchParams } from "react-router-dom";
import { Disclosure, SampleBanner } from "../components";
import { pick, useLang, useT } from "../lang";
import { NICHE, pathById } from "../niche";
import { isSetupPosition, isStringArray, isStringRecord, load, storageKey, useStored } from "../storage";
import { useTitle } from "../useTitle";
import { GUIDE_KEY } from "./Guide";
import { DONE_KEY, POSITION_KEY } from "./Setup";

const EXTRA_KEY = storageKey(NICHE.id, "checklist");

/** The setup checklist: the five steps of your path (shared with the Setup Coach) plus a few basics. */
export function Checklist() {
  const t = useT();
  const lang = useLang();
  useTitle(t("Setup checklist", "Lista de configuración", "Lista de configuração"));
  const [params] = useSearchParams();
  const sample = params.has("sample");
  const guided = Object.keys(load(GUIDE_KEY, {}, isStringRecord)).length ? NICHE.recommend(load(GUIDE_KEY, {}, isStringRecord)) : null;
  const position = load(POSITION_KEY, { pathId: guided ?? NICHE.paths[0]!.id, stepIndex: 0 }, isSetupPosition);
  const path = pathById(NICHE, position.pathId) ?? NICHE.paths[0]!;
  const [done, setDone] = useStored<string[]>(DONE_KEY, [], isStringArray);
  const [extra, setExtra] = useStored<string[]>(EXTRA_KEY, [], isStringArray);

  const items = [
    ...path.steps.map((step) => ({ id: step.id, title: step.title, detail: step.action, list: "path" as const })),
    ...NICHE.checklist.map((item) => ({ id: item.id, title: item.title, detail: item.detail, list: "extra" as const })),
  ];
  const isOn = (item: (typeof items)[number]) => (item.list === "path" ? done : extra).includes(item.id);
  const toggle = (item: (typeof items)[number]) => {
    const set = item.list === "path" ? setDone : setExtra;
    set((prev) => (prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]));
  };
  const count = items.filter(isOn).length;

  return (
    <div className="wrap page">
      {sample ? <SampleBanner>{t("Sample checklist. Checks stay in this browser.", "Lista de muestra. Las marcas se quedan en este navegador.", "Lista de amostra. As marcações ficam neste navegador.")}</SampleBanner> : null}
      <header className="page-head">
        <p className="kicker">
          {t("Setup", "Configuración", "Configuração")} · {count} {t("of", "de", "de")} {items.length}
        </p>
        <h1>{t("Do these in order.", "Hazlos en orden.", "Faça na ordem.")}</h1>
        <p className="lede">
          {t("The list follows your path:", "La lista sigue tu ruta:", "A lista segue seu caminho:")} <b>{pick(path.name, lang)}</b>.{" "}
          {t("Checking a box only marks it here. It does not send, sign or buy anything.", "Marcar una casilla solo la marca aquí. No envía, firma ni compra nada.", "Marcar uma caixa só marca aqui. Não envia, assina nem compra nada.")}
        </p>
      </header>
      <div className="progress-track fat" aria-hidden="true">
        <span style={{ width: `${(count / items.length) * 100}%` }} />
      </div>
      <ol className="check-list">
        {items.map((item, index) => {
          const on = isOn(item);
          return (
            <li key={item.id}>
              <button type="button" className={on ? "check done" : "check"} aria-pressed={on} data-check={item.id} onClick={() => toggle(item)}>
                <span className="check-index">{on ? "✓" : String(index + 1).padStart(2, "0")}</span>
                <span>
                  <strong>{pick(item.title, lang)}</strong>
                  <span className="hint">{pick(item.detail, lang)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <Disclosure />
      <div className="row-actions">
        <Link className="btn btn-primary btn-lg" to={sample ? "/dashboard?sample=1" : "/dashboard"}>
          {t("Go to the desk", "Ir a la mesa", "Ir para a mesa")}
        </Link>
        <Link className="btn btn-ghost btn-lg" to="/setup">
          {t("Open the AI Setup Coach", "Abrir el asesor de configuración con IA", "Abrir o orientador de configuração com IA")}
        </Link>
      </div>
    </div>
  );
}

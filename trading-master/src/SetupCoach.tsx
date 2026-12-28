import { useEffect, useId, useState } from "react";
import { Disclosure } from "./components";
import { useLang, useT } from "./lang";
import { PartnerLink } from "./PartnerLink";
import { PARTNER_NAMES, PARTNER_ROLES, PROP_COPY_RULE, SETUP_PATHS, coachAnswer, pathById, pick, questionsFor, type SetupPathId } from "./setupCoach";

const DONE_KEY = "tm-setup-coach-done";

function loadDone(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(DONE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/**
 * The AI Setup Coach: pick a path, walk its steps, ask the common questions, and open the
 * partner link for that platform. Partner buttons come only from the central config.
 */
export function SetupCoach({ order, heading = true }: { order?: SetupPathId[]; heading?: boolean }) {
  const t = useT();
  const lang = useLang();
  const id = useId();
  const paths = order ? order.map(pathById) : SETUP_PATHS;
  const recommended = order?.[0] ?? null;
  const [pathId, setPathId] = useState<SetupPathId>(recommended ?? "futures");
  const [stepIndex, setStepIndex] = useState(0);
  const [asked, setAsked] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>(() => loadDone());

  useEffect(() => {
    localStorage.setItem(DONE_KEY, JSON.stringify(done));
  }, [done]);

  const path = pathById(pathId);
  const step = path.steps[Math.min(stepIndex, path.steps.length - 1)]!;
  const finished = path.steps.filter((item) => done.includes(item.id)).length;
  const answer = asked ? coachAnswer(pathId, asked) : null;

  function choosePath(next: SetupPathId) {
    setPathId(next);
    setStepIndex(0);
    setAsked(null);
  }

  function toggleDone(stepId: string) {
    setDone((prev) => (prev.includes(stepId) ? prev.filter((item) => item !== stepId) : [...prev, stepId]));
  }

  return (
    <section className="coach" aria-labelledby={`${id}-title`} data-setup-coach="">
      {heading ? (
        <header className="coach-intro">
          <p className="kicker">{t("AI Setup Coach", "Asesor de configuración con IA", "Orientador de configuração com IA")}</p>
          <h2 id={`${id}-title`}>{t("Set up your trading accounts, one step at a time.", "Configura tus cuentas de comercio bursátil, paso a paso.", "Configure suas contas de comércio no mercado, passo a passo.")}</h2>
          <p className="lede narrow">
            {t(
              "Choose a path. The coach walks you through the account setup, answers the usual questions, and gives you the official Money Masteries partner link for that platform.",
              "Elige una ruta. El asesor te guía en la apertura de la cuenta, responde las dudas comunes y te da el enlace oficial de socio de Money Masteries para esa plataforma.",
              "Escolha um caminho. O orientador guia você na abertura da conta, responde as dúvidas comuns e entrega o link oficial de parceiro da Money Masteries para essa plataforma.",
            )}
          </p>
        </header>
      ) : (
        <h2 className="sr-only" id={`${id}-title`}>
          {t("AI Setup Coach", "Asesor de configuración con IA", "Orientador de configuração com IA")}
        </h2>
      )}

      <div className="coach-paths" role="group" aria-label={t("Choose your path", "Elige tu ruta", "Escolha seu caminho")}>
        {paths.map((item) => (
          <button type="button" key={item.id} className="coach-path" aria-pressed={item.id === pathId} data-path={item.id} onClick={() => choosePath(item.id)}>
            {item.id === recommended ? <span className="coach-badge">{t("Recommended for you", "Recomendado para ti", "Recomendado para você")}</span> : null}
            <strong>{pick(item.name, lang)}</strong>
            <span>{pick(item.tagline, lang)}</span>
          </button>
        ))}
      </div>

      <div className="coach-body">
        <div className="coach-panel glass">
          <div className="coach-head">
            <span className="coach-orb" aria-hidden="true" />
            <div>
              <strong>{t("AI Setup Coach", "Asesor de configuración con IA", "Orientador de configuração com IA")}</strong>
              <span>
                {pick(path.name, lang)} · {finished}/{path.steps.length} {t("done", "listos", "prontos")}
              </span>
            </div>
          </div>

          <ol className="coach-steps" aria-label={t("Setup steps", "Pasos de configuración", "Passos de configuração")}>
            {path.steps.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={index === stepIndex ? "step" : undefined}
                  className={done.includes(item.id) ? "done" : undefined}
                  onClick={() => {
                    setStepIndex(index);
                    setAsked(null);
                  }}
                >
                  <span className="coach-step-n">{done.includes(item.id) ? "✓" : index + 1}</span>
                  <span>{pick(item.title, lang)}</span>
                </button>
              </li>
            ))}
          </ol>

          <div className="coach-bubble" aria-live="polite" data-step={step.id}>
            <p className="eyebrow">
              {t("Step", "Paso", "Passo")} {stepIndex + 1} / {path.steps.length}
            </p>
            <h3>{pick(step.title, lang)}</h3>
            <p>{pick(step.detail, lang)}</p>
            {step.partner ? (
              <div className="coach-partner">
                <PartnerLink linkKey={step.partner} className="btn btn-primary btn-lg">
                  {t("Open", "Abrir", "Abrir")} {PARTNER_NAMES[step.partner]}
                </PartnerLink>
                <p className="fine">{t("Official Money Masteries partner link. Opens in a new tab.", "Enlace oficial de socio de Money Masteries. Se abre en una pestaña nueva.", "Link oficial de parceiro da Money Masteries. Abre em uma nova aba.")}</p>
              </div>
            ) : null}
            <label className="coach-done">
              <input type="checkbox" checked={done.includes(step.id)} onChange={() => toggleDone(step.id)} />
              <span>{t("I finished this step", "Terminé este paso", "Terminei este passo")}</span>
            </label>
          </div>

          <div className="row-actions">
            <button type="button" className="btn btn-ghost" disabled={stepIndex === 0} onClick={() => setStepIndex((value) => Math.max(0, value - 1))}>
              {t("Back", "Atrás", "Voltar")}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={stepIndex >= path.steps.length - 1}
              onClick={() => {
                setStepIndex((value) => Math.min(path.steps.length - 1, value + 1));
                setAsked(null);
              }}
            >
              {t("Next step", "Siguiente paso", "Próximo passo")}
            </button>
          </div>

          <p className="coach-ask-label">{t("Ask the coach", "Pregúntale al asesor", "Pergunte ao orientador")}</p>
          <div className="coach-chips">
            {questionsFor(pathId).map((question) => (
              <button type="button" key={question.id} className="chip" aria-expanded={asked === question.id} data-question={question.id} onClick={() => setAsked(asked === question.id ? null : question.id)}>
                {pick(question.q, lang)}
              </button>
            ))}
          </div>
          {answer ? (
            <p className="coach-answer" role="status">
              {pick(answer, lang)}
            </p>
          ) : null}
        </div>

        <aside className="coach-side glass">
          <h3>{t("Your partner links", "Tus enlaces de socio", "Seus links de parceiro")}</h3>
          <ul className="coach-partners">
            {path.partners.map((key) => (
              <li key={key}>
                <PartnerLink linkKey={key}>{PARTNER_NAMES[key]}</PartnerLink>
                <span className="fine">{pick(PARTNER_ROLES[key], lang)}</span>
              </li>
            ))}
          </ul>
          <p className="coach-rule" data-copy-rule="">
            <strong>{t("Copy-trading rule", "Regla de copia de operaciones", "Regra de cópia de operações")}</strong>
            {pick(PROP_COPY_RULE, lang)}
          </p>
          <Disclosure compact />
        </aside>
      </div>
    </section>
  );
}

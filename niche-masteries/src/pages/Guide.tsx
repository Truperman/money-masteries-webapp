import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Orb } from "../components";
import { pick, useLang, useT } from "../lang";
import { NICHE, pathById } from "../niche";
import { isStringRecord, storageKey, useStored } from "../storage";
import { useTitle } from "../useTitle";
import { loadMuted, saveMuted, speak, stopSpeaking, voiceSupported } from "../voice";

export const GUIDE_KEY = storageKey(NICHE.id, "guide");

/**
 * The interactive AI guide: Genio asks five niche questions, one at a time, reads them out loud
 * (unless muted), updates its advice with each tap, then hands off to the Setup Coach or checkout.
 */
export function Guide() {
  const t = useT();
  const lang = useLang();
  useTitle(t("AI guide", "Guía con IA", "Guia com IA"));
  const id = useId();
  const questions = NICHE.guide.questions;
  const [answers, setAnswers] = useStored<Record<string, string>>(GUIDE_KEY, {}, isStringRecord);
  const [stage, setStage] = useState(() => {
    const first = questions.findIndex((q) => !answers[q.id]);
    return first === -1 ? questions.length : first;
  });
  const [muted, setMuted] = useState(loadMuted);
  const [speaking, setSpeaking] = useState(false);
  const [level, setLevel] = useState(0);
  const interacted = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const total = questions.length + 1;
  const open = questions.findIndex((q) => !answers[q.id]);
  const reachable = open === -1 ? total - 1 : open;
  const question = stage < questions.length ? questions[stage]! : null;
  const chosen = question ? question.options.find((option) => option.id === answers[question.id]) : null;
  const recommended = pathById(NICHE, NICHE.recommend(answers)) ?? NICHE.paths[0]!;

  const say = question
    ? chosen
      ? pick(chosen.hint, lang)
      : `${stage === 0 ? pick(NICHE.guide.intro, lang) + " " : ""}${pick(question.ask, lang)}`
    : `${pick(NICHE.guide.finish, lang)} ${t("Recommended path:", "Ruta recomendada:", "Caminho recomendado:")} ${pick(recommended.name, lang)}.`;

  /*
   * Genio reads each new line in the lifelike Money Masteries voice (browser voice only if that fails),
   * only after the member has tapped something (browsers block audio before that).
   */
  useEffect(() => {
    if (muted || !interacted.current) return;
    let live = true;
    setSpeaking(true);
    void speak(say, lang, (next) => {
      if (live) setLevel(next);
    }).finally(() => {
      if (!live) return;
      setSpeaking(false);
      setLevel(0);
    });
    return () => {
      live = false;
    };
  }, [say, lang, muted]);

  useEffect(() => () => stopSpeaking(), []);

  function go(next: number) {
    interacted.current = true;
    setStage(Math.max(0, Math.min(total - 1, next)));
    window.requestAnimationFrame(() => stageRef.current?.focus({ preventScroll: true }));
  }

  function choose(questionId: string, optionId: string) {
    interacted.current = true;
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  }

  function toggleVoice() {
    interacted.current = true;
    const next = !muted;
    setMuted(next);
    saveMuted(next);
    if (next) {
      stopSpeaking();
      setSpeaking(false);
      setLevel(0);
    }
  }

  return (
    <div className="wrap page guide" data-guide="">
      <header className="page-head guide-head">
        <p className="kicker">{t("Interactive AI guide", "Guía interactiva con IA", "Guia interativo com IA")}</p>
        <h1>{t("Let's build your plan together.", "Armemos tu plan juntos.", "Vamos montar seu plano juntos.")}</h1>
      </header>

      <ol className="stage-bar" aria-label={t("Guide progress", "Avance de la guía", "Progresso do guia")}>
        {[...questions.map((q) => q.stage), ["Your plan", "Tu plan", "Seu plano"] as const].map((label, index) => (
          <li key={index} className={index === stage ? "now" : index < stage ? "done" : undefined} aria-current={index === stage ? "step" : undefined}>
            <button type="button" onClick={() => go(index)} disabled={index > reachable}>
              <b>{index < stage ? "✓" : index + 1}</b>
              <span>{pick(label, lang)}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="progress-track" aria-hidden="true">
        <span style={{ width: `${(stage / (total - 1)) * 100}%` }} />
      </div>

      <div className="guide-body">
        <aside className="guide-genio panel">
          <Orb size="lg" mode={speaking ? "speak" : "idle"} level={level} />
          <p className="guide-say" aria-live="polite" data-genio-say="">
            {say}
          </p>
          {voiceSupported() ? (
            <button type="button" className="btn btn-ghost btn-sm voice-toggle" aria-pressed={!muted} onClick={toggleVoice} data-voice-toggle="">
              <span aria-hidden="true">{muted ? "🔇" : "🔊"}</span> {muted ? t("Voice off", "Voz apagada", "Voz desligada") : t("Voice on", "Voz encendida", "Voz ligada")}
            </button>
          ) : (
            <p className="fine">{t("Voice narration is not available in this browser.", "La narración por voz no está disponible en este navegador.", "A narração por voz não está disponível neste navegador.")}</p>
          )}
        </aside>

        <div className="guide-stage panel" ref={stageRef} tabIndex={-1} aria-labelledby={`${id}-q`} data-stage={stage + 1}>
          {question ? (
            <>
              <p className="eyebrow">
                {t("Step", "Paso", "Passo")} {stage + 1} / {total}
              </p>
              <h2 id={`${id}-q`}>{pick(question.ask, lang)}</h2>
              <div className="chips" role="group" aria-label={pick(question.stage, lang)}>
                {question.options.map((option) => (
                  <button
                    type="button"
                    key={option.id}
                    className="chip chip-lg"
                    aria-pressed={answers[question.id] === option.id}
                    data-key={question.id}
                    data-value={option.id}
                    onClick={() => choose(question.id, option.id)}
                  >
                    {pick(option.label, lang)}
                  </button>
                ))}
              </div>
              {question.input ? (
                <label className="field">
                  <span>{pick(question.input.label, lang)}</span>
                  <input
                    value={answers[`${question.id}-text`] ?? ""}
                    maxLength={80}
                    placeholder={pick(question.input.placeholder, lang)}
                    data-guide-input={question.id}
                    onChange={(event) => setAnswers((prev) => ({ ...prev, [`${question.id}-text`]: event.target.value }))}
                  />
                </label>
              ) : null}
              <div className="row-actions">
                <button type="button" className="btn btn-ghost" disabled={stage === 0} onClick={() => go(stage - 1)}>
                  {t("Back", "Atrás", "Voltar")}
                </button>
                <button type="button" className="btn btn-primary" disabled={!chosen} onClick={() => go(stage + 1)} data-guide-next="">
                  {stage === questions.length - 1 ? t("See my plan", "Ver mi plan", "Ver meu plano") : t("Next", "Siguiente", "Próximo")}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="eyebrow">{t("Your plan", "Tu plan", "Seu plano")}</p>
              <h2 id={`${id}-q`}>
                {t("Recommended path:", "Ruta recomendada:", "Caminho recomendado:")} {pick(recommended.name, lang)}
              </h2>
              <p>{pick(recommended.tagline, lang)}</p>
              <dl className="plan-summary">
                {questions.map((q) => {
                  const option = q.options.find((item) => item.id === answers[q.id]);
                  const typed = answers[`${q.id}-text`]?.trim();
                  return (
                    <div key={q.id}>
                      <dt>{pick(q.stage, lang)}</dt>
                      <dd data-summary={q.id}>
                        {option ? pick(option.label, lang) : "—"}
                        {typed ? ` · ${typed}` : ""}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <ol className="plan-steps">
                {recommended.steps.map((step) => (
                  <li key={step.id}>{pick(step.title, lang)}</li>
                ))}
              </ol>
              <div className="row-actions">
                <Link className="btn btn-primary btn-lg" to={`/setup?path=${recommended.id}`} data-handoff="setup">
                  {t("Open the AI Setup Coach", "Abrir el asesor de configuración con IA", "Abrir o orientador de configuração com IA")}
                </Link>
                <Link className="btn btn-ghost btn-lg" to="/checkout" data-handoff="checkout">
                  {t("Enroll for $17/month + usage", "Inscribirme por $17 al mes + uso", "Inscrever-me por $17/mês + uso")}
                </Link>
              </div>
              <button type="button" className="text-link as-button" onClick={() => go(0)}>
                {t("Change my answers", "Cambiar mis respuestas", "Mudar minhas respostas")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

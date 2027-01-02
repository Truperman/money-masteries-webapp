import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Disclosure, Orb } from "../components";
import { coachReply, quickQuestions, voiceStep, type Intent } from "../coach";
import { pick, useLang, useT } from "../lang";
import { NICHE, pathById } from "../niche";
import { PartnerLink } from "../PartnerLink";
import { isSetupPosition, isStringArray, isStringRecord, load, storageKey, useStored } from "../storage";
import { useTitle } from "../useTitle";
import { GUIDE_KEY } from "./Guide";

export const DONE_KEY = storageKey(NICHE.id, "setup-done");
export const POSITION_KEY = storageKey(NICHE.id, "setup-position");

type Line = { who: "you" | "coach"; text: string };
type VoiceBubble = { setStep?: (step: unknown) => unknown };
type VoiceWindow = Window & { MMGrokVoiceBubble?: VoiceBubble; MM_ENROLLMENT_STEP?: unknown };

export function Setup() {
  const t = useT();
  useTitle(t("AI Setup Coach", "Asesor de configuración con IA", "Orientador de configuração com IA"));
  return (
    <div className="wrap page">
      <SetupCoach />
    </div>
  );
}

/**
 * The AI Setup Coach: four paths, five numbered steps each, progress saved in this browser,
 * step-aware quick questions and a coach chat that can move you to the next step.
 */
export function SetupCoach() {
  const t = useT();
  const lang = useLang();
  const id = useId();
  const [params] = useSearchParams();
  const guided = pathById(NICHE, NICHE.recommend(load(GUIDE_KEY, {}, isStringRecord)));
  const fromUrl = pathById(NICHE, params.get("path"));
  const hasGuide = Object.keys(load(GUIDE_KEY, {}, isStringRecord)).length > 0;
  const recommended = fromUrl ?? (hasGuide ? guided : null);

  const [position, setPosition] = useStored(POSITION_KEY, { pathId: NICHE.paths[0]!.id, stepIndex: 0 }, isSetupPosition);
  const [done, setDone] = useStored<string[]>(DONE_KEY, [], isStringArray);
  const [log, setLog] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const logRef = useRef<HTMLOListElement>(null);

  /* A path picked in the guide (or a link with ?path=) opens pre-selected. */
  useEffect(() => {
    if (fromUrl && fromUrl.id !== position.pathId) setPosition({ pathId: fromUrl.id, stepIndex: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromUrl?.id]);

  const path = pathById(NICHE, position.pathId) ?? NICHE.paths[0]!;
  const stepIndex = Math.max(0, Math.min(position.stepIndex, path.steps.length - 1));
  const step = path.steps[stepIndex]!;
  const finished = path.steps.filter((item) => done.includes(item.id)).length;
  const isDone = done.includes(step.id);

  /* The live voice/chat Agent hears which step the member is on. */
  useEffect(() => {
    const w = window as VoiceWindow;
    const context = voiceStep(NICHE, path, stepIndex, lang);
    w.MM_ENROLLMENT_STEP = context;
    w.MMGrokVoiceBubble?.setStep?.(context);
  }, [path, stepIndex, lang]);
  useEffect(
    () => () => {
      const w = window as VoiceWindow;
      delete w.MM_ENROLLMENT_STEP;
      w.MMGrokVoiceBubble?.setStep?.(null);
    },
    [],
  );

  useEffect(() => {
    const list = logRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [log]);

  function choosePath(pathId: string) {
    setPosition({ pathId, stepIndex: 0 });
    setLog([]);
  }
  function goTo(index: number) {
    setPosition({ pathId: path.id, stepIndex: Math.max(0, Math.min(path.steps.length - 1, index)) });
  }
  function toggleDone(stepId: string, value?: boolean) {
    setDone((prev) => {
      const on = value ?? !prev.includes(stepId);
      return on ? [...new Set([...prev, stepId])] : prev.filter((item) => item !== stepId);
    });
  }

  function ask(question: string, intent?: Intent) {
    const reply = coachReply({ niche: NICHE, path, stepIndex, text: question, intent, lang });
    setLog((prev) => [...prev, { who: "you" as const, text: question }, { who: "coach" as const, text: reply.text }].slice(-12));
    if (reply.markDone) toggleDone(step.id, true);
    if (reply.move === "next") goTo(stepIndex + 1);
    if (reply.move === "back") goTo(stepIndex - 1);
  }

  function send(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim().slice(0, 300);
    if (!text) return;
    ask(text);
    setDraft("");
  }

  return (
    <section className="coach" aria-labelledby={`${id}-title`} data-setup-coach="">
      <header className="coach-intro">
        <p className="kicker">{t("AI Setup Coach", "Asesor de configuración con IA", "Orientador de configuração com IA")}</p>
        <h1 id={`${id}-title`}>{t("Set it up one step at a time.", "Configúralo paso a paso.", "Configure passo a passo.")}</h1>
        <p className="lede">
          {t(
            "Choose a path. The coach walks you through five numbered steps, answers questions about the step you are on, and moves on when you say so.",
            "Elige una ruta. El asesor te guía en cinco pasos numerados, responde preguntas sobre tu paso actual y avanza cuando se lo pidas.",
            "Escolha um caminho. O orientador guia você em cinco passos numerados, responde perguntas sobre o passo atual e avança quando você pedir.",
          )}
        </p>
      </header>

      <div className="coach-paths" role="group" aria-label={t("Choose your path", "Elige tu ruta", "Escolha seu caminho")}>
        {NICHE.paths.map((item) => (
          <button type="button" key={item.id} className="coach-path" aria-pressed={item.id === path.id} data-path={item.id} onClick={() => choosePath(item.id)}>
            {item.id === recommended?.id ? <span className="coach-badge">{t("Recommended for you", "Recomendado para ti", "Recomendado para você")}</span> : null}
            <strong>{pick(item.name, lang)}</strong>
            <span>{pick(item.tagline, lang)}</span>
          </button>
        ))}
      </div>

      <div className="coach-body">
        <div className="coach-panel panel">
          <div className="coach-head">
            <Orb size="sm" />
            <div>
              <strong>{t("AI Setup Coach", "Asesor de configuración con IA", "Orientador de configuração com IA")}</strong>
              <span data-coach-progress="">
                {pick(path.name, lang)} · {finished}/{path.steps.length} {t("done", "listos", "prontos")}
              </span>
            </div>
          </div>
          <div className="progress-track" aria-hidden="true">
            <span style={{ width: `${(finished / path.steps.length) * 100}%` }} />
          </div>

          <ol className="coach-steps" aria-label={t("Setup steps", "Pasos de configuración", "Passos de configuração")}>
            {path.steps.map((item, index) => (
              <li key={item.id}>
                <button type="button" aria-current={index === stepIndex ? "step" : undefined} className={done.includes(item.id) ? "done" : undefined} data-step={item.id} onClick={() => goTo(index)}>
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
            <h2>{pick(step.title, lang)}</h2>
            <p>{pick(step.detail, lang)}</p>
            <p className="coach-action">
              <b>{t("Do this now:", "Haz esto ahora:", "Faça isto agora:")}</b> {pick(step.action, lang)}
            </p>
            {step.partner ? (
              <div className="coach-partner">
                <PartnerLink linkKey={step.partner} className="btn btn-primary btn-lg">
                  {t("Open", "Abrir", "Abrir")} {pick(NICHE.partners.cards.find((card) => card.key === step.partner)?.name ?? [step.partner, step.partner, step.partner], lang)}
                </PartnerLink>
                <p className="fine">{t("Official Money Masteries partner link. Opens in a new tab.", "Enlace oficial de socio de Money Masteries. Se abre en una pestaña nueva.", "Link oficial de parceiro da Money Masteries. Abre em uma nova aba.")}</p>
              </div>
            ) : null}
          </div>

          <div className="row-actions coach-actions">
            <button type="button" className="btn btn-ghost" disabled={stepIndex === 0} onClick={() => goTo(stepIndex - 1)} data-coach="back">
              {t("Back", "Atrás", "Voltar")}
            </button>
            <button type="button" className={isDone ? "btn btn-done" : "btn btn-ghost"} aria-pressed={isDone} onClick={() => toggleDone(step.id)} data-coach="done">
              {isDone ? t("Step done ✓", "Paso listo ✓", "Passo pronto ✓") : t("Mark step done", "Marcar paso como listo", "Marcar passo como pronto")}
            </button>
            <button type="button" className="btn btn-primary" disabled={stepIndex >= path.steps.length - 1} onClick={() => goTo(stepIndex + 1)} data-coach="next">
              {t("Next step", "Siguiente paso", "Próximo passo")}
            </button>
          </div>

          <p className="coach-ask-label">{t("Quick questions about this step", "Preguntas rápidas sobre este paso", "Perguntas rápidas sobre este passo")}</p>
          <div className="coach-chips">
            {quickQuestions(path, stepIndex).map((question) => (
              <button type="button" key={question.id} className="chip" data-question={question.intent} onClick={() => ask(pick(question.q, lang), question.intent)}>
                {pick(question.q, lang)}
              </button>
            ))}
          </div>

          <div className="coach-chat">
            <p className="coach-ask-label">{t("Ask the AI Coach", "Pregúntale al asesor de IA", "Pergunte ao orientador de IA")}</p>
            {log.length ? (
              <ol className="coach-log" ref={logRef} aria-live="polite" data-coach-log="">
                {log.map((line, index) => (
                  <li key={index} className={line.who === "you" ? "from-you" : "from-coach"}>
                    <span className="sr-only">{line.who === "you" ? t("You:", "Tú:", "Você:") : t("Coach:", "Asesor:", "Orientador:")}</span>
                    {line.text}
                  </li>
                ))}
              </ol>
            ) : null}
            <form className="coach-form" onSubmit={send}>
              <label className="sr-only" htmlFor={`${id}-ask`}>
                {t("Your question for the coach", "Tu pregunta para el asesor", "Sua pergunta para o orientador")}
              </label>
              <input
                id={`${id}-ask`}
                value={draft}
                maxLength={300}
                autoComplete="off"
                placeholder={t("Ask about this step, or type “next step”", "Pregunta sobre este paso o escribe “siguiente paso”", "Pergunte sobre este passo ou digite “próximo passo”")}
                onChange={(event) => setDraft(event.target.value)}
                data-coach-input=""
              />
              <button type="submit" className="btn btn-primary" data-coach-send="">
                {t("Send", "Enviar", "Enviar")}
              </button>
            </form>
          </div>
        </div>

        <aside className="coach-side panel" aria-labelledby={`${id}-partners`}>
          <h2 id={`${id}-partners`}>{t("Your partner links", "Tus enlaces de socio", "Seus links de parceiro")}</h2>
          <p className="fine">{pick(NICHE.partners.intro, lang)}</p>
          <ul className="coach-partners">
            {NICHE.partners.cards.map((card) => (
              <li key={card.key}>
                <PartnerLink linkKey={card.key}>{pick(card.name, lang)}</PartnerLink>
                <span className="fine">{pick(card.role, lang)}</span>
              </li>
            ))}
          </ul>
          {NICHE.partners.channels.length ? (
            <>
              <h3>{t("Other sales channels", "Otros canales de venta", "Outros canais de venda")}</h3>
              <ul className="coach-channels">
                {NICHE.partners.channels.map((channel) => (
                  <li key={channel.name} data-channel={channel.name}>
                    <strong>{channel.name}</strong>
                    <span>{pick(channel.note, lang)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="coach-rule" data-niche-notice="">
            {pick(NICHE.partners.notice, lang)}
          </p>
          <Disclosure />
          <Link className="text-link" to="/checklist">
            {t("Open the setup checklist", "Abrir la lista de configuración", "Abrir a lista de configuração")}
          </Link>
        </aside>
      </div>
    </section>
  );
}

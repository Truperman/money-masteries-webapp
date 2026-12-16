import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import { voiceCost } from "../billing";
import { Disclosure, Orb } from "../components";
import { BUDGET_OPTIONS, COUNTRIES, EXPERIENCE_OPTIONS, GOAL_OPTIONS, MARKET_OPTIONS, countryName } from "../data";
import { ENROLL_FEE, firstName, money, safeUrl } from "../format";
import { GUIDE_STAGES, hear, type GuideStage } from "../hear";
import { ConfettiBurst, SpringFill, tiltLeave, tiltMove, useReducedMotion } from "../motion";
import { buildPlan, checklistFor, draftReady, portfolioLink } from "../recommend";
import { useStore } from "../store";
import type { Budget, Experience, Goal, IntakeDraft, Market, UsageKind } from "../types";
import { useTitle } from "../useTitle";
import { listenOnce, speak, speechRecognitionAvailable, stopSpeaking, voiceBackendLabel, type SpeakResult } from "../voice";

const RANKS: Record<GuideStage, { level: number; name: string }> = {
  welcome: { level: 1, name: "Arrival" },
  enroll: { level: 2, name: "Enrolled" },
  experience: { level: 3, name: "Listening" },
  market: { level: 3, name: "Listening" },
  budget: { level: 3, name: "Listening" },
  country: { level: 4, name: "Placed" },
  goal: { level: 4, name: "Placed" },
  route: { level: 5, name: "Routed" },
  checklist: { level: 6, name: "Setting up" },
  connect: { level: 7, name: "Connected" },
  feed: { level: 8, name: "On the feed" },
  trade: { level: 9, name: "First trade" },
  desk: { level: 9, name: "On the desk" },
};

function startStage(enrolled: boolean, intakeComplete: boolean, connected: boolean, firstTrade: boolean): GuideStage {
  if (!enrolled) return "welcome";
  if (!intakeComplete) return "experience";
  if (!connected) return "checklist";
  if (!firstTrade) return "feed";
  return "desk";
}

export function Guide() {
  useTitle("Guide");
  const reduced = useReducedMotion();
  const { you, state, enroll, setDraft, commitAnswers, addUsage, setMilestone, toggleCheck } = useStore();
  const [stage, setStage] = useState<GuideStage>(() =>
    startStage(Boolean(you), Boolean(you?.intakeComplete), Boolean(you?.connected), Boolean(you?.firstTrade)),
  );
  const [answers, setAnswers] = useState<IntakeDraft>(() =>
    you?.intakeComplete
      ? { experience: you.experience, market: you.market, budget: you.budget, country: you.country, goal: you.goal }
      : state.draft,
  );
  const [name, setName] = useState(you?.name ?? "");
  const [email, setEmail] = useState(you && !you.email.endsWith(".test") ? you.email : "");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [checkIndex, setCheckIndex] = useState(0);
  const [heard, setHeard] = useState("");
  const [hint, setHint] = useState("");
  const [level, setLevel] = useState(0);
  const [voiceState, setVoiceState] = useState<"idle" | "speak" | "listen">("idle");
  const [burst, setBurst] = useState(0);
  const [celebration, setCelebration] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const youRef = useRef(you);
  const addRef = useRef(addUsage);
  const queue = useRef<{ kind: UsageKind; detail: string; cost: number }[]>([]);
  const gen = useRef(0);
  const wait = useRef(0);
  const listenRef = useRef<{ cancel: () => void } | null>(null);
  youRef.current = you;
  addRef.current = addUsage;

  const plan = draftReady(answers) ? buildPlan(answers) : null;
  const items = plan ? checklistFor(plan, you?.copySource ?? "bot") : [];
  const portfolio =
    you && draftReady(answers) ? portfolioLink({ country: answers.country, market: answers.market, copySource: you.copySource }) : null;
  const rank = RANKS[stage];
  const stageIndex = GUIDE_STAGES.indexOf(stage);
  const stepBoost = stage === "checklist" && items.length ? checkIndex / items.length : 0;
  const progress = ((stageIndex + stepBoost) / (GUIDE_STAGES.length - 1)) * 100;
  const canListen = speechRecognitionAvailable();

  const spoken = useMemo(() => {
    const person = firstName(name || you?.name || "there");
    if (stage === "welcome") {
      const hello = person === "there" ? "Welcome to Trading Master." : `Welcome to Trading Master, ${person}.`;
      return `${hello} I'm the desk guide. I'll stay with you from enrollment through a sample first trade. You can talk, or tap a card. This preview charges nothing, and nothing here is financial advice.`;
    }
    if (stage === "enroll") {
      return `Enrollment is seventeen dollars, once. In this preview the card is only a picture and nothing is charged. Tell me your name, then your email, or type them.`;
    }
    if (stage === "experience") return "How long have you been around the markets? New, some experience, or active.";
    if (stage === "market") return "What should the desk cover? Crypto, futures, or both.";
    if (stage === "budget") return "What can you put at risk without it hurting? Under five hundred, five hundred to two thousand, two to ten thousand, or more than ten thousand. This only changes the setup.";
    if (stage === "country") return "Which country is the account in? Say it, or search the list. The route follows that answer.";
    if (stage === "goal") return "What do you want from this? To learn, to copy the feed, to trade on your own, or a mix.";
    if (stage === "route" && plan) return `${plan.headline} ${plan.lede} The rules for your country picked this.`;
    if (stage === "checklist") {
      const item = items[checkIndex];
      return item ? `Step ${checkIndex + 1} of ${items.length}. ${item.title}. ${item.detail}` : "The checklist is clear. Next we connect a sample exchange.";
    }
    if (stage === "connect") return "Connect a sample exchange so the desk can mark the milestone. No API key is stored, and no account is opened.";
    if (stage === "feed") {
      return portfolio
        ? `Your copy feed is ${portfolio.label}. Open it when you are ready. If the assignment switches, you re-follow yourself. The exchange will not move you.`
        : "There is no copy feed on this route. That is the rule for this country or market.";
    }
    if (stage === "trade") return "Here is a sample first trade. It is a picture, not an order, and not a result.";
    return "Your desk is open. Our goal is to help you reach ten million dollars with copy trading and bots. That is a goal, not a promise. Each month the program payment is the higher of seventeen dollars and thirty percent of that month's copy-trading profit. Our total share is capped at one million dollars, and after that you keep one hundred percent. A month with no profit is still seventeen dollars until that cap. Prepay is allowed. AI usage is billed separately.";
  }, [checkIndex, items, name, plan, portfolio, stage, you?.name]);

  useEffect(() => {
    const id = window.setTimeout(() => setBanner(null), 1500);
    setBanner(`Level ${rank.level} · ${rank.name}`);
    return () => window.clearTimeout(id);
  }, [rank.level, rank.name]);

  useEffect(() => {
    const hot = document.querySelector(".is-hot");
    if (hot instanceof HTMLElement) hot.scrollIntoView({ behavior: "instant", block: "center" });
    else document.getElementById("guide-stage")?.scrollIntoView({ behavior: "instant", block: "start" });
  }, [stage, checkIndex]);

  useEffect(() => {
    if (!you || queue.current.length === 0) return;
    const pending = queue.current.splice(0);
    for (const item of pending) addUsage(you.id, item);
  }, [addUsage, you]);

  useEffect(() => {
    const mine = ++gen.current;
    let stopped = false;
    setVoiceState("speak");
    void speak(spoken, (next) => {
      if (stopped) return;
      const rounded = Math.round(next * 40) / 40;
      setLevel((prev) => (prev === rounded ? prev : rounded));
    }).then((result) => {
      if (stopped || mine !== gen.current) return;
      setVoiceState("idle");
      setLevel(0);
      if (!result.cancelled) record(result);
    });
    return () => {
      stopped = true;
      gen.current += 1;
      stopSpeaking();
      setVoiceState("idle");
    };
  }, [spoken]);

  function record(result: SpeakResult) {
    const item = {
      kind: "voice" as const,
      detail: result.via === "money-masteries" ? "Voice · Money Masteries funnel-speak · sample rate" : "Voice · browser demo · sample $0.08/min",
      cost: voiceCost(result.seconds),
    };
    const id = youRef.current?.id;
    if (id) addRef.current(id, item);
    else queue.current.push(item);
  }

  function soon(next: GuideStage) {
    window.clearTimeout(wait.current);
    wait.current = window.setTimeout(() => setStage(next), 220);
  }

  function choose(patch: Partial<IntakeDraft>, next: GuideStage) {
    const merged = { ...answers, ...patch };
    setAnswers(merged);
    setDraft(patch);
    setHint("");
    if (next === "route" && draftReady(merged)) commitAnswers(merged);
    soon(next);
  }

  function celebrate(label: string) {
    setCelebration(label);
    setBurst((value) => value + 1);
  }

  function submitEnroll() {
    const nextName = name.trim();
    const nextEmail = email.trim();
    if (nextName.length < 2) {
      setError("Add the name you want on the desk.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setError("Add an email. It stays in this browser.");
      return;
    }
    setError("");
    flushSync(() => enroll(nextName, nextEmail));
    celebrate("Enrolled");
    setStage("experience");
  }

  function advanceChecklist() {
    const item = items[checkIndex];
    if (item && you && !you.checklist[item.id]) toggleCheck(you.id, item.id);
    if (checkIndex < items.length - 1) setCheckIndex((value) => value + 1);
    else setStage("connect");
  }

  function connectExchange() {
    if (you) setMilestone(you.id, "connected");
    celebrate("Exchange connected");
  }

  function markTrade() {
    if (you) setMilestone(you.id, "firstTrade");
    celebrate("First trade");
  }

  async function onListen() {
    listenRef.current?.cancel();
    setHint("");
    setVoiceState("listen");
    const session = listenOnce((next) => setLevel(Math.min(1, next)));
    listenRef.current = session;
    try {
      const text = await session.done;
      setHeard(text);
      const result = hear(stage, text);
      if (result.kind === "miss") setHint("Try a card, or say it a little more plainly.");
      if (result.kind === "name") setName(result.value);
      if (result.kind === "email") setEmail(result.value);
      if (result.kind === "experience") choose({ experience: result.value }, "market");
      if (result.kind === "market") choose({ market: result.value }, "budget");
      if (result.kind === "budget") choose({ budget: result.value }, "country");
      if (result.kind === "country") {
        setQuery(countryName(result.value));
        choose({ country: result.value }, "goal");
      }
      if (result.kind === "goal") choose({ goal: result.value }, "route");
      if (result.kind === "advance") {
        if (stage === "welcome") setStage(you ? "experience" : "enroll");
        if (stage === "enroll" && you) setStage("experience");
        if (stage === "route") setStage("checklist");
        if (stage === "checklist") advanceChecklist();
        if (stage === "connect") {
          if (!you?.connected) connectExchange();
          else setStage("feed");
        }
        if (stage === "feed") setStage("trade");
        if (stage === "trade") {
          if (!you?.firstTrade) markTrade();
          else setStage("desk");
        }
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      setHint(message === "unsupported" ? "This browser has no speech recognition. Tap a card or type." : "I didn't catch that. Tap a card, or type the answer.");
    } finally {
      setVoiceState("idle");
      setLevel(0);
      if (listenRef.current === session) listenRef.current = null;
    }
  }

  const countries = COUNTRIES.filter((country) => country.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, query.trim() ? 12 : 8);

  return (
    <div className="wrap page guide-page">
      <ConfettiBurst burst={burst} />
      <div className="guide-layout">
        <aside className="guide-rail glass">
          <Orb level={level} mode={voiceState} />
          <p className="voice-chip">{voiceBackendLabel()}</p>
          <div className="level" aria-label={`Level ${rank.level}, ${rank.name}`}>
            <div className="level-top">
              <span>Level {rank.level}</span>
              <strong>{rank.name}</strong>
            </div>
            <div className="progress-track fat" aria-hidden="true">
              <SpringFill value={progress} />
            </div>
          </div>
          {banner ? <p className="level-banner">{banner}</p> : null}
          <p className="guide-line" aria-live="polite">
            {spoken}
          </p>
          <div className="guide-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void speak(spoken, (next) => setLevel(next)).then(record)}>
              Hear it again
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void onListen()} disabled={!canListen || voiceState === "listen"} aria-pressed={voiceState === "listen"}>
              {voiceState === "listen" ? "Listening…" : "Answer out loud"}
            </button>
          </div>
          {!canListen ? <p className="fine">This browser has no speech recognition. Every answer is still a card or a field.</p> : null}
          {heard ? <p className="fine">Heard: {heard}</p> : null}
          {hint ? <p className="fine">{hint}</p> : null}
          {reduced ? <p className="fine">Reduced motion is on. The guide still reads each step.</p> : null}
          {celebration ? (
            <p className="celebrate" role="status">
              {celebration}
            </p>
          ) : null}
        </aside>

        <div key={stage} id="guide-stage" className="guide-stage stage-in">
          {stage === "welcome" ? (
            <section className="panel glass">
              <p className="kicker">Initiation</p>
              <h1>I'll walk the desk with you.</h1>
              <p className="lede">Five questions, a route from the rules, a sample exchange, the copy feed, and a picture of a first trade.</p>
              <button type="button" className="btn btn-primary btn-lg" data-guide-target="begin" onClick={() => setStage(you ? "experience" : "enroll")}>
                Begin
              </button>
            </section>
          ) : null}

          {stage === "enroll" ? (
            <section className="panel glass">
              <p className="kicker">Enrollment · {money(ENROLL_FEE)} in the live product</p>
              <h1>Put your name on the desk.</h1>
              <p className="sample-banner">No payment is sent. The card below is a picture of Stripe's public test number.</p>
              <label className="field">
                <span>Name</span>
                <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder="Your name" />
              </label>
              <label className="field">
                <span>Email</span>
                <input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" inputMode="email" placeholder="you@email.com" />
              </label>
              <div className="fake-card" aria-hidden="true">
                <div className="fake-card-top">
                  <span>Sample card</span>
                  <span>Preview</span>
                </div>
                <p className="fake-pan">4242 ···· ···· 4242</p>
                <div className="fake-card-foot">
                  <span>12 / 30</span>
                  <span>CVC ···</span>
                </div>
              </div>
              {error ? <p className="error">{error}</p> : null}
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={submitEnroll}>
                {you ? "Save and continue" : `Enroll in the preview · ${money(ENROLL_FEE)} · $0 due`}
              </button>
            </section>
          ) : null}

          {stage === "experience" ? <Choices title="Where are you starting?" options={EXPERIENCE_OPTIONS} selected={answers.experience} onPick={(value) => choose({ experience: value }, "market")} /> : null}
          {stage === "market" ? <Choices title="What should we route?" options={MARKET_OPTIONS} selected={answers.market} onPick={(value) => choose({ market: value }, "budget")} /> : null}
          {stage === "budget" ? <Choices title="What size are you planning?" options={BUDGET_OPTIONS} selected={answers.budget} onPick={(value) => choose({ budget: value }, "country")} /> : null}

          {stage === "country" ? (
            <section>
              <p className="kicker">Country</p>
              <h1>Where is the account?</h1>
              <label className="field">
                <span>Search</span>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="United States, Singapore, Germany…" />
              </label>
              <div className="choice-grid">
                {countries.map((country) => (
                  <button
                    type="button"
                    key={country.code}
                    className={answers.country === country.code ? "choice on" : "choice"}
                    aria-pressed={answers.country === country.code}
                    onPointerMove={tiltMove}
                    onPointerLeave={tiltLeave}
                    onClick={() => choose({ country: country.code }, "goal")}
                  >
                    <strong>{country.name}</strong>
                    <span>{country.code}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {stage === "goal" ? <Choices title="What do you want from the desk?" options={GOAL_OPTIONS} selected={answers.goal} onPick={(value) => choose({ goal: value }, "route")} /> : null}

          {stage === "route" && plan ? (
            <section>
              <p className="kicker">{plan.routeLabel}</p>
              <h1>{plan.headline}</h1>
              <p className="lede">{plan.lede}</p>
              <div className="choice-grid">
                {plan.sections.map((section) => (
                  <article key={section.id} className={section.separate ? "choice static separate" : "choice static"}>
                    <strong>{section.title}</strong>
                    <span>{section.body}</span>
                  </article>
                ))}
              </div>
              {plan.caution ? <p className="fine">{plan.caution}</p> : null}
              <Disclosure compact />
              <button type="button" className="btn btn-primary btn-lg" onClick={() => setStage("checklist")}>
                Walk the checklist
              </button>
            </section>
          ) : null}

          {stage === "checklist" ? (
            <section>
              <p className="kicker">Setup</p>
              <h1>One step at a time.</h1>
              <ol className="guide-steps">
                {items.map((item, index) => (
                  <li key={item.id} className={index === checkIndex ? "is-hot" : index < checkIndex ? "is-done" : ""} data-guide-target={index === checkIndex ? "step" : undefined}>
                    <strong>{item.title}</strong>
                    <span>{item.detail}</span>
                  </li>
                ))}
              </ol>
              <button type="button" className="btn btn-primary btn-lg" onClick={advanceChecklist}>
                {checkIndex < items.length - 1 ? "Next step" : "Connect a sample exchange"}
              </button>
            </section>
          ) : null}

          {stage === "connect" ? (
            <section className="panel glass is-hot" data-guide-target="connect">
              <p className="kicker">Sample connection</p>
              <h1>{you?.connected ? "The sample exchange is marked connected." : "Connect the sample exchange."}</h1>
              <p>This button stores a milestone on this device. It does not open an account and it does not take a key.</p>
              <button type="button" className="btn btn-primary btn-lg" onClick={connectExchange} disabled={Boolean(you?.connected)}>
                {you?.connected ? "Connected" : "Connect sample exchange"}
              </button>
              {you?.connected ? (
                <button type="button" className="btn btn-ghost btn-lg" onClick={() => setStage("feed")}>
                  Pick up the copy feed
                </button>
              ) : null}
            </section>
          ) : null}

          {stage === "feed" ? (
            <section className="panel glass is-hot" data-guide-target="feed">
              <p className="kicker">Copy feed</p>
              <h1>{portfolio ? portfolio.label : "No copy feed on this route."}</h1>
              {portfolio ? (
                <>
                  <a className="btn btn-ghost" href={safeUrl(state.links[portfolio.linkKey])} target="_blank" rel="noreferrer">
                    {portfolio.label}
                  </a>
                  <p>{portfolio.switchHint}</p>
                  <p className="fine">Affiliate link. Money Masteries may earn a commission. This URL is a placeholder.</p>
                </>
              ) : (
                <p>Crypto copy stays off for this country, or this desk is futures-only. A prop account still gets no feed.</p>
              )}
              <Disclosure compact />
              <button type="button" className="btn btn-primary btn-lg" onClick={() => setStage("trade")}>
                Show a sample first trade
              </button>
            </section>
          ) : null}

          {stage === "trade" ? (
            <section className="panel glass fill-card" data-guide-target="trade">
              <p className="kicker">Sample fill · not a live order</p>
              <h1>First trade</h1>
              <p className="desk-num good">Picture only</p>
              <p>The desk marks the moment. No order is sent, and the number is not a result.</p>
              <button type="button" className="btn btn-primary btn-lg" onClick={markTrade} disabled={Boolean(you?.firstTrade)}>
                {you?.firstTrade ? "Marked" : "Mark the sample first trade"}
              </button>
              {you?.firstTrade ? (
                <button type="button" className="btn btn-ghost btn-lg" onClick={() => setStage("desk")}>
                  Open the desk
                </button>
              ) : null}
            </section>
          ) : null}

          {stage === "desk" ? (
            <section className="panel glass">
              <p className="kicker">Desk open</p>
              <h1>{you ? `${firstName(you.name)}, the desk is yours.` : "The desk is open."}</h1>
              <p>The program payment and the AI usage line are separate. The ten million is a goal. Our share stops at one million dollars, and after that you keep everything the copy trading makes.</p>
              <Link className="btn btn-primary btn-lg" to="/dashboard">
                Go to the desk
              </Link>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Choices<T extends Experience | Market | Budget | Goal>({
  title,
  options,
  selected,
  onPick,
}: {
  title: string;
  options: { id: T; title: string; detail: string }[];
  selected: T | null;
  onPick: (id: T) => void;
}) {
  return (
    <section>
      <p className="kicker">Choose one</p>
      <h1>{title}</h1>
      <div className="choice-grid">
        {options.map((option) => (
          <button
            type="button"
            key={option.id}
            className={selected === option.id ? "choice on" : "choice"}
            aria-pressed={selected === option.id}
            onPointerMove={tiltMove}
            onPointerLeave={tiltLeave}
            onClick={() => onPick(option.id)}
          >
            <strong>{option.title}</strong>
            <span>{option.detail}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

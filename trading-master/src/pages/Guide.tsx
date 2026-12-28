import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Disclosure, Orb } from "../components";
import { Earth } from "../Earth";
import { FloorEnergy } from "../floor";
import { LiveCandles } from "../liveCandles";
import { BUDGET_OPTIONS, COUNTRIES, EXPERIENCE_OPTIONS, MARKET_OPTIONS, countryName } from "../data";
import { ENROLL_FEE, GOAL_DISCLAIMER, money } from "../format";
import { PartnerLink } from "../PartnerLink";
import { PROP_COPY_RULE } from "../setupCoach";
import {
  CHANGE_CHIPS,
  COPY_CHIPS,
  ONBOARDING_SLOTS_THIS_WEEK,
  POPULAR_COUNTRIES,
  RISK_CHIPS,
  STUDENT_AI_LINE,
  TOOL_CHIPS,
  US_STATES,
  US_STATE_CHIPS,
  advance,
  buildSteps,
  copySourceFrom,
  goalFrom,
  intakeFrom,
  loadJourney,
  neighborKey,
  saveJourney,
  signupFor,
  signupName,
  spokenFor,
  stageFor,
  stepProgress,
  type CopyPick,
  type Journey,
  type ToolId,
} from "../journey";
import { ConfettiBurst, GoalRing } from "../motion";
import { OutLink } from "../Genio";
import { GENIO, PRODUCT_NAME } from "../genioConfig";
import { StageBar } from "../Stages";
import { buildPlan, checklistFor, draftReady } from "../recommend";
import { useStore } from "../store";
import { useTitle } from "../useTitle";
import { speak, stopSpeaking } from "../voice";

const MUTE_KEY = "tm-voice-mute";

export function Guide() {
  useTitle("Guide");
  const { state, enroll, setDraft, setMilestone } = useStore();
  const [journey, setJourney] = useState<Journey>(() => loadJourney());
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === "1");
  const [level, setLevel] = useState(0);
  const [stuck, setStuck] = useState(false);
  const [elsewhere, setElsewhere] = useState(false);
  const [query, setQuery] = useState("");
  const [otherState, setOtherState] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [apiNote, setApiNote] = useState("");
  const [error, setError] = useState("");
  const [exitOpen, setExitOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [exitSaved, setExitSaved] = useState(false);
  const [burst, setBurst] = useState(0);

  const steps = useMemo(() => buildSteps(journey), [journey]);
  const progress = stepProgress(journey);
  const step = steps[progress.index] ?? steps[0];
  const draft = intakeFrom(journey);
  const plan = draftReady(draft) ? buildPlan(draft) : null;
  const checks = plan ? checklistFor(plan, copySourceFrom(journey)) : [];
  const check = checks.find((item) => item.id === step?.checkId);
  const signup = check ? signupFor(check.id, copySourceFrom(journey)) : null;
  const spoken = spokenFor(step?.kind ?? "welcome", journey);

  useEffect(() => {
    saveJourney(journey);
  }, [journey]);

  useEffect(() => {
    setDraft(intakeFrom(journey));
  }, [journey.experience, journey.market, journey.budget, journey.country, journey.copy, setDraft]);

  useEffect(() => {
    if (muted) {
      stopSpeaking();
      setLevel(0);
      return;
    }
    let stopped = false;
    void speak(spoken, (next) => {
      if (!stopped) setLevel(Math.round(next * 40) / 40);
    }).then(() => {
      if (!stopped) setLevel(0);
    });
    return () => {
      stopped = true;
      stopSpeaking();
    };
  }, [muted, spoken]);

  useEffect(() => {
    if (step?.kind === "celebrate") setBurst((value) => value + 1);
  }, [step?.kind]);

  useEffect(() => {
    const onLeave = (event: MouseEvent) => {
      if (event.relatedTarget || event.clientY > 0) return;
      if (sessionStorage.getItem("tm-exit")) return;
      sessionStorage.setItem("tm-exit", "1");
      setExitOpen(true);
    };
    window.addEventListener("mouseout", onLeave);
    return () => window.removeEventListener("mouseout", onLeave);
  }, []);

  function go(patch: Partial<Journey>) {
    setStuck(false);
    setError("");
    setJourney((prev) => advance(prev, patch));
  }

  function back() {
    setStuck(false);
    setError("");
    setJourney((prev) => ({ ...prev, stepKey: neighborKey(prev, -1) }));
  }

  function toggleMute() {
    setMuted((value) => {
      localStorage.setItem(MUTE_KEY, value ? "0" : "1");
      return !value;
    });
  }

  function testConnection() {
    if (apiKey.trim().length < 8 || apiSecret.trim().length < 8) {
      setApiNote("Paste both fields. This preview does not send them anywhere.");
      setJourney((prev) => ({ ...prev, apiTested: false }));
      return;
    }
    setApiNote("Connected to a sample read-only view. Balance $0. Trades none. This key cannot withdraw, and it never left this browser.");
    setJourney((prev) => ({ ...prev, apiTested: true }));
  }

  function finishEnroll() {
    if (journey.name.trim().length < 2) {
      setError("Add the name for the desk.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(journey.email.trim())) {
      setError("Add an email so the sample checkout has a name on it.");
      return;
    }
    if (!draftReady(draft)) {
      setError("Go back and finish the route questions first.");
      return;
    }
    enroll(journey.name.trim(), journey.email.trim(), {
      experience: draft.experience,
      market: draft.market,
      budget: draft.budget,
      country: draft.country,
      goal: goalFrom(journey),
      copySource: copySourceFrom(journey),
      connected: journey.apiTested,
    });
    go({});
  }

  useEffect(() => {
    if (!journey.apiTested || !state.youId) return;
    setMilestone(state.youId, "connected");
  }, [journey.apiTested, setMilestone, state.youId]);

  const atStart = progress.index === 0;

  return (
    <div className="journey-scene">
      <div className="journey-stage">
        <div className="hero-wash" />
        <LiveCandles />
        <Earth />
        <FloorEnergy />
      </div>
    <div className="wrap page guide journey-foreground">
      <ConfettiBurst burst={burst} />
      <StageBar current={stageFor(step?.kind ?? "welcome")} />
      <div className="journey-bar">
        <p className="progress">
          {progress.label}
          <span> · {progress.time}</span>
        </p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={toggleMute} aria-pressed={muted}>
          {muted ? "Voice off" : "Voice on"}
        </button>
      </div>
      <div className="progress-track fat" aria-hidden="true">
        <span style={{ width: `${progress.percent}%` }} />
      </div>
      {ONBOARDING_SLOTS_THIS_WEEK != null ? (
        <p className="fine">{ONBOARDING_SLOTS_THIS_WEEK} onboarding slots this week.</p>
      ) : null}

      <div className="stage-in" key={step?.key}>
        <div className="orb-block">
          <Orb level={level} mode={muted ? "idle" : level > 0 ? "speak" : "idle"} />
          <p className="greet-bubble journey-bubble">{spoken}</p>
        </div>

        {step?.kind === "welcome" ? (
          <section className="panel glass">
            <p className="kicker">Welcome</p>
            <h1>I'll walk the desk with you.</h1>
            <p className="lede">One question at a time. Buttons only, unless a step truly needs something you type.</p>
            <div className="row-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => go({})}>
                Start
              </button>
              <Link className="text-link" to="/dashboard?sample=maya">
                Preview a sample desk
              </Link>
            </div>
          </section>
        ) : null}

        {step?.kind === "change" ? (
          <Question title="What would hitting your $10M goal change for you?" kicker="Goal">
            {CHANGE_CHIPS.map((chip) => (
              <button type="button" key={chip.id} className="choice" onClick={() => go({ change: chip.id })}>
                <strong>{chip.title}</strong>
                <span>{chip.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "experience" ? (
          <Question title="Where are you with markets?" kicker="Experience">
            {EXPERIENCE_OPTIONS.map((option) => (
              <button type="button" key={option.id} className="choice" onClick={() => go({ experience: option.id })}>
                <strong>{option.title}</strong>
                <span>{option.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "market" ? (
          <Question title="Crypto, futures, or both?" kicker="Markets">
            {MARKET_OPTIONS.map((option) => (
              <button type="button" key={option.id} className="choice" onClick={() => go({ market: option.id })}>
                <strong>{option.title}</strong>
                <span>{option.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "country" ? (
          <Question title="Which country is the account in?" kicker="Country">
            {POPULAR_COUNTRIES.map((code) => (
              <button type="button" key={code} className="choice" onClick={() => go({ country: code, state: code === "US" ? journey.state : null })}>
                <strong>{countryName(code)}</strong>
              </button>
            ))}
            <button type="button" className="choice" onClick={() => setElsewhere((value) => !value)}>
              <strong>Somewhere else</strong>
              <span>Search the list. The route still follows the country.</span>
            </button>
            {elsewhere ? (
              <>
                <label className="field">
                  <span>Search countries</span>
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Type a country" />
                </label>
                <div className="choices">
                  {COUNTRIES.filter((country) => country.name.toLowerCase().includes(query.trim().toLowerCase()))
                    .slice(0, 8)
                    .map((country) => (
                      <button type="button" key={country.code} className="choice" onClick={() => go({ country: country.code, state: null })}>
                        <strong>{country.name}</strong>
                      </button>
                    ))}
                </div>
              </>
            ) : null}
          </Question>
        ) : null}

        {step?.kind === "state" ? (
          <Question title="Which state?" kicker="State">
            {US_STATE_CHIPS.map(([code, name]) => (
              <button type="button" key={code} className="choice" onClick={() => go({ state: code })}>
                <strong>{name}</strong>
              </button>
            ))}
            <button type="button" className="choice" onClick={() => setOtherState(true)}>
              <strong>Another state</strong>
            </button>
            {otherState ? (
              <label className="field">
                <span>State</span>
                <select
                  value={journey.state ?? ""}
                  onChange={(event) => {
                    if (event.target.value) go({ state: event.target.value });
                  }}
                >
                  <option value="">Choose</option>
                  {US_STATES.map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </Question>
        ) : null}

        {step?.kind === "size" ? (
          <Question title="What account size feels honest?" kicker="Account size">
            {BUDGET_OPTIONS.map((option) => (
              <button type="button" key={option.id} className="choice" onClick={() => go({ budget: option.id })}>
                <strong>{option.title}</strong>
                <span>{option.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "risk" ? (
          <Question title="How should risk feel?" kicker="Risk">
            {RISK_CHIPS.map((chip) => (
              <button type="button" key={chip.id} className="choice" onClick={() => go({ risk: chip.id })}>
                <strong>{chip.title}</strong>
                <span>{chip.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "copy" ? (
          <Question title="How do you want to follow?" kicker="Copy mode">
            {COPY_CHIPS.map((chip) => (
              <button type="button" key={chip.id} className="choice" onClick={() => go({ copy: chip.id as CopyPick })}>
                <strong>{chip.title}</strong>
                <span>{chip.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "route" && plan ? (
          <section className="panel glass">
            <p className="kicker">Your route</p>
            <h1>{plan.headline}</h1>
            <p className="lede">{plan.lede}</p>
            {plan.caution ? <p className="goal-note">{plan.caution}</p> : null}
            <ol className="choices">
              {plan.sections.map((section) => (
                <li key={section.id} className={section.separate ? "choice static separate" : "choice static"}>
                  <strong>{section.title}</strong>
                  <span>{section.body}</span>
                </li>
              ))}
            </ol>
            <p className="fine">Affiliate links may pay Money Masteries a commission.</p>
            <div className="row-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => go({})}>
                Walk me through setup
              </button>
            </div>
          </section>
        ) : null}

        {step?.kind === "setup" && check ? (
          <section className="panel glass">
            <p className="kicker">Account setup</p>
            <h1>{check.title}</h1>
            <ul className="plain-list">
              <li>{check.detail}</li>
              <li>You open the account. The login stays yours.</li>
              <li>
                New to this? Start with the <a href="https://www.skool.com/moneymasteries" target="_blank" rel="noopener noreferrer">Academy</a>.
              </li>
            </ul>
            <div className="row-actions">
              {signup ? (
                <PartnerLink linkKey={signup.linkKey} className="btn btn-ghost btn-lg">
                  Open {signupName(signup.label)} with the partner link
                </PartnerLink>
              ) : (
                <p className="fine">No signup link on this step. It is a rule, not a venue.</p>
              )}
              <button type="button" className="btn btn-primary btn-lg" onClick={() => go({})}>
                I did it
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setStuck(true)}>
                I'm stuck
              </button>
            </div>
            {check.id.startsWith("prop") ? <p className="coach-rule">{PROP_COPY_RULE[0]}</p> : null}
            {signup ? <Disclosure compact /> : null}
            <p className="fine">
              Questions about this account? <Link to="/setup">Ask the AI Setup Coach</Link>.
            </p>
            {stuck ? (
              <div className="stuck">
                <p>
                  Stay on this step. {check.detail} If the page asks for a password to send to someone else, stop. David never needs your login.
                </p>
              </div>
            ) : null}
          </section>
        ) : null}

        {step?.kind === "api" ? (
          <section className="panel glass">
            <p className="kicker">Your trading bot</p>
            <h1>Let the desk see. Not move.</h1>
            <p>A read-only key lets us see your balance and trades. It cannot withdraw, transfer, or place an order. This preview simulates the test and does not send the key anywhere.</p>
            <p>Start with a paper or demo account. Real money is a later decision, and it is yours.</p>
            <p>
              {PRODUCT_NAME} is the CME Micro Futures (MNQ / MES) bot: an order-flow and Auction Market Theory (AMT) scalper that uses Level 2 DOM data and dynamic runners.
            </p>
            <p className="step-status">Demo / paper-validation mode: completing 40+ live paper/Demo trades before any live capital.</p>
            <label className="field">
              <span>API key</span>
              <input value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} />
            </label>
            <label className="field">
              <span>API secret</span>
              <input value={apiSecret} onChange={(event) => setApiSecret(event.target.value)} type="password" autoComplete="off" />
            </label>
            <div className="row-actions">
              <button type="button" className="btn btn-ghost" onClick={testConnection}>
                Test connection
              </button>
              <button type="button" className="btn btn-primary btn-lg" disabled={!journey.apiTested} onClick={() => go({})}>
                Connection works, continue
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => go({ apiTested: false })}>
                I'll add this later
              </button>
            </div>
            {apiNote ? <p className="fine">{apiNote}</p> : null}
          </section>
        ) : null}

        {step?.kind === "tool" ? (
          <Question title="Which tool will you use?" kicker="Tools">
            {TOOL_CHIPS.map((chip) => (
              <button type="button" key={chip.id} className="choice" onClick={() => go({ tool: chip.id as ToolId })}>
                <strong>{chip.title}</strong>
                <span>{chip.detail}</span>
              </button>
            ))}
          </Question>
        ) : null}

        {step?.kind === "offer" ? (
          <section className="panel glass">
            <p className="kicker">What you get</p>
            <h1>The desk, then the $17 door.</h1>
            <ul className="plain-list">
              <li>Copy trading of David's bot or his manual book, on an account you open</li>
              <li>Guided setup, one step at a time</li>
              <li>An AI coach on this desk</li>
              <li>A P&amp;L dashboard and the $10,000,000 goal gauge</li>
              <li>A community seat, when that room is actually open</li>
            </ul>
            <p>
              You pay {money(ENROLL_FEE)} to enroll. After that you only pay 30% when the copy trading profits, with a {money(ENROLL_FEE)} minimum, until our share reaches $1,000,000. Then you keep 100%.
            </p>
            <p>{STUDENT_AI_LINE}</p>
            <p className="goal-note">{GOAL_DISCLAIMER}</p>
            <div className="fake-card" aria-hidden="true">
              <div className="fake-card-top">
                <span>Stripe</span>
                <span>Sample</span>
              </div>
              <p className="fake-pan">4242 ···· ···· 4242</p>
              <div className="fake-card-foot">
                <span>Preview</span>
                <span>$0 charged</span>
              </div>
            </div>
            <p className="fine">4242 is Stripe's public test number, printed so this reads as checkout. It is not an input, and this button does not charge a card.</p>
            <label className="field">
              <span>Name</span>
              <input value={journey.name} onChange={(event) => setJourney((prev) => ({ ...prev, name: event.target.value }))} />
            </label>
            <label className="field">
              <span>Email</span>
              <input value={journey.email} onChange={(event) => setJourney((prev) => ({ ...prev, email: event.target.value }))} inputMode="email" />
            </label>
            {error ? <p className="error">{error}</p> : null}
            <div className="row-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={finishEnroll}>
                Enroll · {money(ENROLL_FEE)}
              </button>
              <Link className="text-link" to="/dashboard?sample=maya">
                Preview a sample desk
              </Link>
            </div>
          </section>
        ) : null}

        {step?.kind === "celebrate" ? (
          <section className="panel glass goal-card">
            <p className="kicker">You're in</p>
            <h1>The goal starts at zero.</h1>
            <GoalRing percent={0} />
            <p className="goal-line">
              Your profit: <span className="goal-figure">{money(0)}</span> of your $10M goal
            </p>
            <p className="goal-note">{GOAL_DISCLAIMER}</p>
            <ol className="plain-list">
              <li>Open the desk and keep the checklist where you left it.</li>
              <li>The route does not move money. You still open the venue yourself.</li>
              <li>{STUDENT_AI_LINE}</li>
            </ol>
            <p>
              The Master Control Center is the workspace for {PRODUCT_NAME}. You set the risk per trade from 0.5% to 2.0%, and you have an instant kill switch and a Demo / Live toggle. It opens in a new tab on a separate site, which may ask you to sign in.
            </p>
            <div className="row-actions">
              <Link className="btn btn-primary btn-lg" to="/dashboard">
                Open your desk
              </Link>
              <OutLink className="btn btn-ghost btn-lg" href={GENIO.dashboardUrl}>
                Open the Master Control Center
              </OutLink>
            </div>
          </section>
        ) : null}
      </div>

      <div className="journey-foot">
        <button type="button" className="btn btn-ghost" onClick={back} disabled={atStart}>
          Back
        </button>
        <button type="button" className="text-link quiet-link" onClick={() => setExitOpen(true)}>
          Text me the next step
        </button>
      </div>

      {exitOpen ? (
        <div className="exit-sheet glass" role="dialog" aria-label="Save the next step">
          <p>Want me to text you the next step?</p>
          <p className="fine">This preview does not send a text. Your place is already saved in this browser.</p>
          <label className="field">
            <span>Mobile number</span>
            <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" placeholder="Not sent" />
          </label>
          {exitSaved ? <p className="fine">Saved here only. No text went out.</p> : null}
          <div className="row-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setExitSaved(true);
              }}
            >
              Save
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setExitOpen(false)}>
              Keep going
            </button>
          </div>
        </div>
      ) : null}
    </div>
    </div>
  );
}

function Question({ title, kicker, children }: { title: string; kicker: string; children: ReactNode }) {
  return (
    <section className="panel glass">
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      <div className="choices">{children}</div>
    </section>
  );
}

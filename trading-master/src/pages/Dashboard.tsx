import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { programBill, usageTotals } from "../billing";
import { EquityChart, SampleBanner, sourceName } from "../components";
import { countryName, seedStudents } from "../data";
import { equityCurve, formatDate, GOAL_DISCLAIMER, hashString, money, moneyExact, PROFIT_GOAL, programBillCopy, safeUrl, signedMoney } from "../format";
import { CandleField, CountUp, GoalRing } from "../motion";
import { answersFromStudent, buildPlan, portfolioLink } from "../recommend";
import { paidSummary, useStore } from "../store";
import { useSubject } from "../subject";
import { useTitle } from "../useTitle";

const QUICK = [50, 100, 500, 1000];

export function Dashboard() {
  useTitle("Desk");
  const { state, you, addPayment, recordProgramBill, loadDraftFromYou } = useStore();
  const { student, preview } = useSubject();
  const [amount, setAmount] = useState("100");
  const [message, setMessage] = useState("");

  if (!student) {
    return (
      <div className="wrap page">
        <header className="page-head">
          <p className="kicker">Desk</p>
          <h1>Your desk opens after enrollment.</h1>
          <p className="lede narrow">Or look at a fictional student. Their numbers are invented so the layout can be judged before any account is connected.</p>
        </header>
        <div className="closing left">
          <Link className="btn btn-primary btn-lg" to="/guide">
            Get started
          </Link>
        </div>
        <div className="slot-grid">
          {seedStudents().slice(0, 3).map((sample) => (
            <Link key={sample.id} className="slot link-slot lift" to={`/dashboard?sample=${sample.id}`}>
              <p className="eyebrow">Sample</p>
              <h3>{sample.name}</h3>
              <p>
                {countryName(sample.country)} · {sourceName(sample.copySource)}
              </p>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const summary = paidSummary(student);
  const book = sourceName(student.copySource);
  const plan = student.intakeComplete ? buildPlan(answersFromStudent(student)) : null;
  const portfolio = student.intakeComplete ? portfolioLink(student) : null;
  const tone = !student.sample || student.pnl === 0 ? "idle" : student.pnl < 0 ? "down" : "up";
  const series = equityCurve(hashString(student.id), student.sample ? student.pnl : 0);
  const goalPercent = student.pnl > 0 ? Math.min(100, (student.pnl / PROFIT_GOAL) * 100) : 0;
  const due = programBill(student.monthlyProfit, summary.left);
  const usage = usageTotals(
    student.usage.map((event) => event.cost),
    state.aiMarkup,
  );

  function pay(event: FormEvent) {
    event.preventDefault();
    if (!student) return;
    const error = addPayment(student.id, Number(amount));
    setMessage(error ?? `Recorded ${money(Math.round(Number(amount)))} as extra prepay toward our share cap on this device. Nothing was charged.`);
  }

  function applyMonth() {
    if (!student) return;
    const error = recordProgramBill(student.id);
    setMessage(error ?? `Recorded this month's program payment of ${money(due)}. Nothing was charged.`);
  }

  return (
    <div className="wrap page">
      {preview || student.sample ? (
        <SampleBanner>
          {student.sample
            ? `${student.name} is a fictional sample. P&L, payments, and the curve are made up.`
            : "Your enrollment is stored in this browser only."}
        </SampleBanner>
      ) : (
        <SampleBanner>Saved on this device. No live broker is connected, so the curve below is not your P&amp;L.</SampleBanner>
      )}
      <header className="page-head dash-head">
        <div>
          <p className="kicker">{student.sample ? "Sample student" : "Your desk"}</p>
          <h1>{student.intakeComplete ? book : student.name}</h1>
          <p className="lede">
            {student.name} · {student.intakeComplete ? countryName(student.country) : "Intake still open"}
            {plan ? ` · ${plan.routeLabel}` : ""}
          </p>
        </div>
        <span className={student.copySource === "bot" ? "pill" : "pill manual"}>{book}</span>
      </header>

      {!student.intakeComplete ? (
        <div className="panel glass pending-intake">
          <h2>Finish the five questions.</h2>
          <p>The route, the checklist, and the right invite wait on country and market. Enrollment is already recorded in this preview.</p>
          <Link className="btn btn-primary" to="/guide">
            Continue with the guide
          </Link>
        </div>
      ) : null}

      <section className="panel glass bill-explainer">
        <p className="eyebrow">This month's program payment</p>
        <p className="desk-num">
          <CountUp value={due} format={money} />
        </p>
        <p>{programBillCopy(student.monthlyProfit, summary.left, student.sample)}</p>
        <p className="fine">Enrollment is a separate $17 and does not count toward the $1,000,000 share cap. AI usage is billed on its own line.</p>
        <button type="button" className="btn btn-primary" onClick={applyMonth}>
          Record {money(due)} program payment
        </button>
      </section>

      <div className="dash-grid">
        <section className="panel glass chart-card">
          <div className="desk-top">
            <div>
              <p className="eyebrow">{student.sample ? "Fictional performance" : "No live P&L yet"}</p>
              <p className={student.pnl < 0 ? "desk-num bad" : student.sample && student.pnl > 0 ? "desk-num good" : "desk-num"}>
                {student.sample ? <CountUp value={student.pnl} format={(value) => signedMoney(Math.round(value))} /> : "$0"}
              </p>
            </div>
            <p className="fine chart-note">
              {student.sample
                ? "Illustrative curve shaped toward that sample total. Not a market series."
                : "A later daily pull can draw this from a read-only key. The adapter is not built."}
            </p>
          </div>
          <CandleField compact />
          <EquityChart values={series} tone={tone} />
        </section>

        <section className="panel glass goal-card">
          <p className="eyebrow">{student.sample ? "Sample goal" : "Goal"}</p>
          <GoalRing percent={goalPercent} />
          <p className="goal-line">
            Your profit:{" "}
            <span className="goal-figure">
              <CountUp value={student.pnl} format={(value) => money(Math.round(value))} />
            </span>{" "}
            of your $10M goal
          </p>
          {student.sample ? <p className="fine">Sample numbers. This profit is fictional.</p> : null}
          <p className="goal-share">
            Our share paid: <CountUp value={summary.paid} format={(value) => money(Math.round(value))} /> of $1M cap
          </p>
          <p className="goal-note">{GOAL_DISCLAIMER}</p>
          <form className="pay-form" onSubmit={pay}>
            <div className="chips">
              {QUICK.map((value) => (
                <button type="button" key={value} className={amount === String(value) ? "chip on" : "chip"} onClick={() => setAmount(String(value))}>
                  {money(value)}
                </button>
              ))}
            </div>
            <label className="field">
              <span>Extra prepay</span>
              <input inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ""))} />
            </label>
            <button className="btn btn-primary btn-block" type="submit">
              Record sample prepay
            </button>
            {message ? <p className="fine">{message}</p> : null}
          </form>
        </section>

        <section className="panel glass assign-card">
          <p className="eyebrow">Assignment</p>
          <h2>{book}</h2>
          {portfolio ? (
            <>
              <a className="btn btn-ghost" href={safeUrl(state.links[portfolio.linkKey])} target="_blank" rel="noreferrer">
                {portfolio.label}
              </a>
              <p>{portfolio.switchHint}</p>
              <p className="fine">Affiliate link. Money Masteries may earn a commission. This URL is a placeholder.</p>
            </>
          ) : (
            <p>
              {student.market === "futures"
                ? "Futures on this desk do not follow a copy portfolio. The assignment is stored for a later connector you would own. No order is sent."
                : student.market === "both"
                  ? "Crypto copy is withheld for this country. Futures stay on your own broker, and a prop account still gets no feed."
                  : "No copy invite for this country. Use the education notes on your route, and keep any prop account free of a feed."}
            </p>
          )}
          {plan ? (
            <div className="row-actions">
              <Link className="text-link" to={preview ? `/recommendation?sample=${student.id}` : "/recommendation"}>
                View route
              </Link>
              <Link className="text-link" to={preview ? `/checklist?sample=${student.id}` : "/checklist"}>
                Checklist
              </Link>
              {you && !preview ? (
                <Link className="text-link" to="/guide" onClick={() => loadDraftFromYou()}>
                  Edit answers
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>

        <section className="panel glass usage-card">
          <p className="eyebrow">AI usage · separate from the program</p>
          <p className="desk-num">
            <CountUp value={usage.billed} format={moneyExact} />
          </p>
          <p>
            Sample cost {moneyExact(usage.cost)} times a {state.aiMarkup}× markup. Your margin on this student is {moneyExact(usage.margin)}. This line is billed separately and does not count toward the $1,000,000 cap.
          </p>
          <ul className="history">
            {student.usage.map((event) => (
              <li key={event.id}>
                <span>
                  <strong>{event.detail}</strong>
                  <span className="fine">
                    {event.kind} · {formatDate(event.at)}
                  </span>
                </span>
                <span>{moneyExact(event.cost * state.aiMarkup)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel glass payments-card">
          <p className="eyebrow">Payments on this device</p>
          <ul className="history">
            {[...student.payments].reverse().map((payment) => (
              <li key={payment.id}>
                <span>
                  <strong>{payment.note}</strong>
                  <span className="fine">{formatDate(payment.at)}</span>
                </span>
                <span>{money(payment.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="fine">Enrollment stays off the share cap. Program months and prepays count toward the $1,000,000 cap. AI usage does not. Nothing here changes a real bill.</p>
        </section>
      </div>
    </div>
  );
}

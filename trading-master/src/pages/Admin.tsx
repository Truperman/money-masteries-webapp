import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { programBill, shareAmount, usageTotals } from "../billing";
import { SampleBanner, SourceToggle, sourceName } from "../components";
import { DEFAULT_LINKS, LINK_FIELDS, countryName } from "../data";
import { money, moneyExact, PROFIT_GOAL, SHARE_CAP, signedMoney } from "../format";
import { CountUp, useReducedMotion } from "../motion";
import { answersFromStudent, buildPlan } from "../recommend";
import { paidSummary, useStore } from "../store";
import type { CopySource } from "../types";
import { useTitle } from "../useTitle";

export function Admin() {
  useTitle("Admin preview");
  const { state, setCopySource, setLink, setAiMarkup, reset } = useStore();
  const [toast, setToast] = useState<string | null>(null);

  const ranked = [...state.students].sort((a, b) => b.pnl - a.pnl);
  const scale = Math.max(...ranked.map((student) => Math.abs(student.pnl)), 1);
  const usageRows = state.students.map((student) => ({
    student,
    totals: usageTotals(student.usage.map((event) => event.cost), state.aiMarkup),
  }));
  const usageProfit = usageRows.reduce((sum, row) => sum + row.totals.margin, 0);
  const usageBilled = usageRows.reduce((sum, row) => sum + row.totals.billed, 0);
  const usageCost = usageRows.reduce((sum, row) => sum + row.totals.cost, 0);

  function onToggle(id: string, name: string, source: CopySource) {
    setCopySource(id, source);
    setToast(`${name} is now on ${sourceName(source)}. They need to re-follow: unfollow one portfolio and follow the other. Their bill was not touched.`);
  }

  const groups = [...new Set(LINK_FIELDS.map((field) => field.group))];

  return (
    <div className="wrap page">
      <SampleBanner>Admin preview for David. Every student on this screen is fictional, including anyone you enrolled in this browser. Sample bills are not charges.</SampleBanner>
      <header className="page-head">
        <p className="kicker">Admin</p>
        <h1>The desk, from your side.</h1>
        <p className="lede">Assign the bot or the manual book, read each student's program month, and see AI usage billed at cost times your markup.</p>
      </header>

      <div className="toolbar glass">
        <label className="field inline">
          <span>AI markup multiplier</span>
          <input
            type="number"
            min={1}
            max={10}
            step={0.1}
            value={state.aiMarkup}
            onChange={(event) => setAiMarkup(Number(event.target.value))}
          />
        </label>
        <p className="fine">
          Students are billed sample AI cost times this multiplier. The default is 2×. That line is separate and does not count toward the $1,000,000 share cap.
        </p>
      </div>
      <dl className="stat-row usage-totals">
        <div>
          <dt>Your cost</dt>
          <dd>
            <CountUp value={usageCost} format={moneyExact} />
          </dd>
        </div>
        <div>
          <dt>Billed to students</dt>
          <dd>
            <CountUp value={usageBilled} format={moneyExact} />
          </dd>
        </div>
        <div>
          <dt>Usage profit</dt>
          <dd>
            <CountUp value={usageProfit} format={moneyExact} />
          </dd>
        </div>
      </dl>
      <p className="note">Switching a book updates this preview only. The student has to re-follow on the exchange. Nothing here changes what they pay.</p>

      <section className="section tight">
        <div className="section-head">
          <p className="kicker">Program month</p>
          <h2>The higher of $17 and 30%.</h2>
        </div>
        <div className="student-list">
          <div className="bill-row head-row">
            <span>Student</span>
            <span>Bot profit</span>
            <span>30%</span>
            <span>Billed</span>
            <span>Cap room</span>
          </div>
          {state.students.map((student) => {
            const summary = paidSummary(student);
            const share = shareAmount(student.monthlyProfit);
            const billed = programBill(student.monthlyProfit, summary.left);
            return (
              <article className="bill-row" key={student.id}>
                <div className="who">
                  <span className="cell-label">Student</span>
                  <strong>{student.name}</strong>
                </div>
                <div>
                  <span className="cell-label">Bot profit</span>
                  {signedMoney(student.monthlyProfit)}
                </div>
                <div>
                  <span className="cell-label">30%</span>
                  {money(share)}
                </div>
                <div>
                  <span className="cell-label">Billed</span>
                  {money(billed)}
                </div>
                <div>
                  <span className="cell-label">Cap room</span>
                  {money(summary.left)}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section tight">
        <div className="section-head">
          <p className="kicker">AI usage</p>
          <h2>Cost, billed amount, and margin.</h2>
        </div>
        <div className="student-list">
          <div className="usage-row head-row">
            <span>Student</span>
            <span>Cost</span>
            <span>Billed</span>
            <span>Margin</span>
          </div>
          {usageRows.map(({ student, totals }) => (
            <article className="usage-row" key={student.id}>
              <div>
                <span className="cell-label">Student</span>
                <strong>{student.name}</strong>
              </div>
              <div>
                <span className="cell-label">Cost</span>
                {moneyExact(totals.cost)}
              </div>
              <div>
                <span className="cell-label">Billed</span>
                {moneyExact(totals.billed)}
              </div>
              <div>
                <span className="cell-label">Margin</span>
                {moneyExact(totals.margin)}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section tight">
        <div className="section-head">
          <p className="kicker">All-clients P&amp;L</p>
          <h2>Ranked by fictional profit.</h2>
        </div>
        <ol className="bar-list">
          {ranked.map((student, index) => {
            const width = Math.max(4, (Math.abs(student.pnl) / scale) * 100);
            const summary = paidSummary(student);
            const month = programBill(student.monthlyProfit, summary.left);
            const goal = Math.max(0, Math.round((student.pnl / PROFIT_GOAL) * 1000) / 10);
            return (
              <li key={student.id}>
                <div className="bar-label">
                  <span>
                    {index + 1}. {student.name}
                    {student.sample ? " · sample" : " · you"}
                  </span>
                  <span className={student.pnl < 0 ? "bad" : "good"}>{signedMoney(student.pnl)}</span>
                </div>
                <div className="bar-track">
                  <GrowBar width={width} down={student.pnl < 0} />
                </div>
                <div className="bar-meta">
                  <span>{student.intakeComplete ? buildPlan(answersFromStudent(student)).routeLabel : "Intake open"}</span>
                  <span>{sourceName(student.copySource)}</span>
                  <span>
                    Goal {money(student.pnl)} of $10M{student.sample ? " · sample" : ""} ({goal}%)
                  </span>
                  <span>Share paid {money(summary.paid)} of $1M cap</span>
                  <span>{money(month)} this month</span>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="section tight">
        <div className="section-head">
          <p className="kicker">Students</p>
          <h2>Route, book, goal, and share.</h2>
        </div>
        <div className="student-list">
          <div className="student-row head-row">
            <span>Student</span>
            <span>Route</span>
            <span>Book</span>
            <span>Goal</span>
            <span>Share paid</span>
            <span>This month</span>
          </div>
          {state.students.map((student) => {
            const summary = paidSummary(student);
            return (
              <article className="student-row" key={student.id}>
                <div className="who">
                  <span className="cell-label">Student</span>
                  <strong>{student.name}</strong>
                  <span className="fine">
                    {student.sample ? "Sample" : "This browser"} · {student.country ? countryName(student.country) : "No country yet"}
                  </span>
                  <Link className="text-link" to={student.sample || student.id !== state.youId ? `/dashboard?sample=${student.id}` : "/dashboard"}>
                    Open desk
                  </Link>
                </div>
                <div>
                  <span className="cell-label">Route</span>
                  {student.intakeComplete ? buildPlan(answersFromStudent(student)).routeLabel : "Intake open"}
                </div>
                <div>
                  <span className="cell-label">Book</span>
                  <SourceToggle
                    value={student.copySource}
                    label={`Copy source for ${student.name}`}
                    onChange={(source) => onToggle(student.id, student.name, source)}
                  />
                </div>
                <div>
                  <span className="cell-label">Goal</span>
                  {money(student.pnl)} of {money(PROFIT_GOAL)}
                  {student.sample ? <span className="fine">Sample</span> : null}
                </div>
                <div>
                  <span className="cell-label">Share paid</span>
                  {money(summary.paid)} of {money(SHARE_CAP)}
                </div>
                <div>
                  <span className="cell-label">This month</span>
                  {money(programBill(student.monthlyProfit, summary.left))}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section tight">
        <div className="section-head">
          <p className="kicker">Affiliate links</p>
          <h2>Placeholders you can edit here.</h2>
          <p className="lede narrow">These URLs are what the route and the desk open. They start on example.com. Edits stay in this browser until a real admin save exists.</p>
        </div>
        <div className="link-groups">
          {groups.map((group) => (
            <div key={group}>
              <h3>{group}</h3>
              <div className="link-grid">
                {LINK_FIELDS.filter((field) => field.group === group).map((field) => (
                  <label className="field" key={field.key}>
                    <span>{field.label}</span>
                    <input
                      value={state.links[field.key] ?? ""}
                      onChange={(event) => setLink(field.key, event.target.value)}
                      onBlur={(event) => {
                        if (!event.target.value.trim()) setLink(field.key, DEFAULT_LINKS[field.key] ?? "");
                      }}
                      spellCheck={false}
                      inputMode="url"
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {toast ? (
        <p className="toast" role="status">
          {toast}
        </p>
      ) : null}
      <div className="closing left">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            reset();
            setToast("Preview reset. Fictional students are back, and any enrollment on this device is gone.");
          }}
        >
          Reset this browser
        </button>
        <p className="fine">Clears your enrollment, checklist marks, payment experiments, usage experiments, and link edits.</p>
      </div>
    </div>
  );
}

function GrowBar({ width, down }: { width: number; down: boolean }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? width : 0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(width));
    return () => cancelAnimationFrame(id);
  }, [width]);
  return <span className={down ? "bar down" : "bar"} style={{ width: `${shown}%` }} />;
}

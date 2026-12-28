import { Link, Navigate } from "react-router-dom";
import { Disclosure, SampleBanner } from "../components";
import { answersFromStudent, buildPlan, checklistFor } from "../recommend";
import { useStore } from "../store";
import { useSubject, withSample } from "../subject";
import { useTitle } from "../useTitle";

export function Checklist() {
  useTitle("Setup");
  const { state, toggleCheck } = useStore();
  const { student, sample, preview } = useSubject();

  if (!student || !student.intakeComplete) {
    return <Navigate to={state.youId ? "/onboarding" : "/checkout"} replace />;
  }

  const plan = buildPlan(answersFromStudent(student));
  const items = checklistFor(plan, student.copySource);
  const done = items.filter((item) => student.checklist[item.id]).length;

  return (
    <div className="wrap page">
      {preview ? <SampleBanner>Fictional sample checklist for {student.name}. Checks stay in this browser.</SampleBanner> : null}
      <header className="page-head">
        <p className="kicker">
          Setup · {done} of {items.length}
        </p>
        <h1>Do these in order.</h1>
        <p className="lede narrow">The list follows {plan.routeLabel.toLowerCase()}. Checking a box only marks it here. It does not open an account or place a trade.</p>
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
          Go to the desk
        </Link>
        <Link className="btn btn-ghost btn-lg" to={withSample("/setup", sample)}>
          Open the AI Setup Coach
        </Link>
        <Link className="text-link" to={withSample("/recommendation", sample)}>
          Back to the route
        </Link>
      </div>
    </div>
  );
}

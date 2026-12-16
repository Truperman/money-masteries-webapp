import { Link, Navigate } from "react-router-dom";
import { Disclosure, SampleBanner, sourceName } from "../components";
import { countryName } from "../data";
import { safeUrl } from "../format";
import { answersFromStudent, buildPlan, sourceLinks } from "../recommend";
import { useStore } from "../store";
import { useSubject, withSample } from "../subject";
import { useTitle } from "../useTitle";

export function Recommend() {
  useTitle("Your route");
  const { state } = useStore();
  const { student, sample, preview } = useSubject();

  if (!student || !student.intakeComplete) {
    return <Navigate to={state.youId ? "/onboarding" : "/checkout"} replace />;
  }

  const plan = buildPlan(answersFromStudent(student));

  return (
    <div className="wrap page">
      {preview ? <SampleBanner>Fictional sample · {student.name}. Not a client and not a result.</SampleBanner> : null}
      <header className="page-head reveal">
        <p className="kicker">{plan.routeLabel}</p>
        <h1>{plan.headline}</h1>
        <p className="lede">{plan.lede}</p>
        <p className="assignment">
          Assigned book: <strong>{sourceName(student.copySource)}</strong>
          <span> · {countryName(student.country)}</span>
        </p>
      </header>
      {plan.caution ? <p className="caution">{plan.caution}</p> : null}
      <Disclosure />
      <div className="venue-grid">
        {plan.sections.map((section, index) => {
          const links = sourceLinks(section.id, student.copySource);
          return (
            <article className={section.separate ? "venue separate" : "venue glass"} key={section.id} style={{ animationDelay: `${index * 70}ms` }}>
              <p className="eyebrow">{section.eyebrow}</p>
              <h2>{section.title}</h2>
              <p>{section.body}</p>
              {section.notes.length > 0 ? (
                <ul>
                  {section.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              ) : null}
              {links.length > 0 ? (
                <>
                  <div className="link-row">
                    {links.map((link) => (
                      <a key={link.linkKey} className="btn btn-ghost" href={safeUrl(state.links[link.linkKey])} target="_blank" rel="noreferrer">
                        {link.label}
                      </a>
                    ))}
                  </div>
                  <p className="fine">Affiliate link. Money Masteries may earn a commission. Placeholder until David pastes his own URL in the admin preview.</p>
                </>
              ) : null}
            </article>
          );
        })}
      </div>
      <div className="closing left">
        <Link className="btn btn-primary btn-lg" to={withSample("/checklist", sample)}>
          Open the setup checklist
        </Link>
        <Link className="text-link" to={withSample("/dashboard", sample)}>
          Skip to the desk
        </Link>
      </div>
    </div>
  );
}

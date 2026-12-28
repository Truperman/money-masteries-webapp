import { Link, Navigate } from "react-router-dom";
import { Disclosure, SampleBanner, sourceName } from "../components";
import { countryName } from "../data";
import { useLang } from "../lang";
import { PartnerLink } from "../PartnerLink";
import { answersFromStudent, buildPlan, sourceLinks } from "../recommend";
import { PROP_COPY_RULE, pick, recommendPaths } from "../setupCoach";
import { SetupCoach } from "../SetupCoach";
import { useStore } from "../store";
import { useSubject, withSample } from "../subject";
import { useTitle } from "../useTitle";

export function Recommend() {
  useTitle("Your route");
  const { state } = useStore();
  const { student, sample, preview } = useSubject();
  const lang = useLang();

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
                      <PartnerLink key={link.linkKey} linkKey={link.linkKey}>
                        {link.label}
                      </PartnerLink>
                    ))}
                  </div>
                  {section.id === "prop" ? <p className="coach-rule">{pick(PROP_COPY_RULE, lang)}</p> : null}
                  <p className="fine">Partner links. Money Masteries may earn a commission. See the affiliate disclosure above.</p>
                </>
              ) : null}
            </article>
          );
        })}
      </div>
      <SetupCoach order={recommendPaths(student)} />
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

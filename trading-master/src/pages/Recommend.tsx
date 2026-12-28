import { Link, Navigate } from "react-router-dom";
import { Disclosure, SampleBanner, sourceName } from "../components";
import { countryName } from "../data";
import { useLang, useT } from "../lang";
import { PartnerLink } from "../PartnerLink";
import { answersFromStudent, buildPlan, sourceLinks } from "../recommend";
import { PROP_COPY_RULE, pick, recommendPaths } from "../setupCoach";
import { SetupCoach } from "../SetupCoach";
import { useStore } from "../store";
import { useSubject, withSample } from "../subject";
import { useTitle } from "../useTitle";

export function Recommend() {
  const t = useT();
  const lang = useLang();
  useTitle(t("Your route", "Tu ruta", "Sua rota"));
  const { state } = useStore();
  const { student, sample, preview } = useSubject();

  if (!student || !student.intakeComplete) {
    return <Navigate to={state.youId ? "/onboarding" : "/checkout"} replace />;
  }

  const plan = buildPlan(answersFromStudent(student), lang);

  return (
    <div className="wrap page">
      {preview ? <SampleBanner>
          {t("Fictional sample", "Muestra ficticia", "Amostra fictícia")} · {student.name}.{" "}
          {t("Not a client and not a result.", "No es un cliente ni un resultado.", "Não é um cliente nem um resultado.")}
        </SampleBanner> : null}
      <header className="page-head reveal">
        <p className="kicker">{plan.routeLabel}</p>
        <h1>{plan.headline}</h1>
        <p className="lede">{plan.lede}</p>
        <p className="assignment">
          {t("Assigned book:", "Libro asignado:", "Livro atribuído:")} <strong>{sourceName(student.copySource, lang)}</strong>
          <span> · {countryName(student.country, lang)}</span>
        </p>
      </header>
      {plan.caution ? <p className="caution">{plan.caution}</p> : null}
      <Disclosure />
      <div className="venue-grid">
        {plan.sections.map((section, index) => {
          const links = sourceLinks(section.id, student.copySource, lang);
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
                  <p className="fine">
                    {t(
                      "Partner links. Money Masteries may earn a commission. See the affiliate disclosure above.",
                      "Enlaces de socio. Money Masteries puede ganar una comisión. Mira el aviso de afiliados arriba.",
                      "Links de parceiro. A Money Masteries pode ganhar uma comissão. Veja o aviso de afiliados acima.",
                    )}
                  </p>
                </>
              ) : null}
            </article>
          );
        })}
      </div>
      <SetupCoach order={recommendPaths(student)} />
      <div className="closing left">
        <Link className="btn btn-primary btn-lg" to={withSample("/checklist", sample)}>
          {t("Open the setup checklist", "Abrir la lista de configuración", "Abrir a lista de configuração")}
        </Link>
        <Link className="text-link" to={withSample("/dashboard", sample)}>
          {t("Skip to the desk", "Ir directo a la mesa", "Pular para a mesa")}
        </Link>
      </div>
    </div>
  );
}

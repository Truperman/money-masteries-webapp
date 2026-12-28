import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { programBill, shareAmount, usageTotals } from "../billing";
import { SampleBanner, SourceToggle, sourceName } from "../components";
import { DEFAULT_LINKS, countryName, linkFieldsFor } from "../data";
import { money, moneyExact, PROFIT_GOAL, SHARE_CAP, signedMoney } from "../format";
import { useLang, useT } from "../lang";
import { useReducedMotion } from "../motion";
import { answersFromStudent, buildPlan } from "../recommend";
import { paidSummary, useStore } from "../store";
import type { CopySource } from "../types";
import { useTitle } from "../useTitle";

export function Admin() {
  const t = useT();
  const lang = useLang();
  useTitle(t("Admin preview", "Vista previa de administración", "Prévia do administrador"));
  const L = {
    student: t("Student", "Estudiante", "Aluno"),
    billed: t("Billed", "Cobrado", "Cobrado"),
    capRoom: t("Cap room", "Margen hasta el tope", "Espaço até o teto"),
    botProfit: t("Bot profit", "Ganancia del bot", "Lucro do robô"),
    cost: t("Cost", "Costo", "Custo"),
    margin: t("Margin", "Margen", "Margem"),
    route: t("Route", "Ruta", "Rota"),
    book: t("Book", "Libro", "Livro"),
    goal: t("Goal", "Meta", "Meta"),
    sharePaid: t("Share paid", "Parte pagada", "Parte paga"),
    thisMonth: t("This month", "Este mes", "Este mês"),
    sample: t("Sample", "Muestra", "Amostra"),
    intakeOpen: t("Intake open", "Cuestionario abierto", "Questionário aberto"),
  };
  const linkFields = linkFieldsFor(lang);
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
    const book = sourceName(source, lang);
    setToast(
      t(
        `${name} is now on ${book}. They need to re-follow: unfollow one portfolio and follow the other. Their bill was not touched.`,
        `${name} ahora está en ${book}. Tiene que volver a seguir: dejar de seguir un portafolio y seguir el otro. Su cobro no se tocó.`,
        `${name} agora está em ${book}. É preciso seguir de novo: deixar de seguir um portfólio e seguir o outro. A cobrança não foi alterada.`,
      ),
    );
  }

  const groups = [...new Set(linkFields.map((field) => field.group))];

  return (
    <div className="wrap page">
      <SampleBanner>
        {t(
          "Admin preview for David. Every student on this screen is fictional, including anyone you enrolled in this browser. Sample bills are not charges.",
          "Vista previa de administración para David. Todos los estudiantes de esta pantalla son ficticios, incluido cualquiera que hayas inscrito en este navegador. Los cobros de muestra no son cargos.",
          "Prévia do administrador para o David. Todos os alunos desta tela são fictícios, inclusive quem você inscreveu neste navegador. As cobranças de amostra não são cobranças reais.",
        )}
      </SampleBanner>
      <header className="page-head">
        <p className="kicker">{t("Admin", "Administración", "Administração")}</p>
        <h1>{t("The desk, from your side.", "La mesa, desde tu lado.", "A mesa, do seu lado.")}</h1>
        <p className="lede">
          {t(
            "Assign the bot or the manual book, read each student's program month, and see AI usage billed at cost times your markup.",
            "Asigna el bot o el libro manual, revisa el mes del programa de cada estudiante y ve el uso de IA cobrado al costo por tu margen.",
            "Atribua o robô ou o livro manual, veja o mês do programa de cada aluno e acompanhe o uso de IA cobrado pelo custo vezes a sua margem.",
          )}
        </p>
      </header>

      <div className="toolbar glass">
        <label className="field inline">
          <span>{t("AI markup multiplier", "Multiplicador de margen de IA", "Multiplicador de margem de IA")}</span>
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
          {t(
            "Students are billed sample AI cost times this multiplier. The default is 2×. That line is separate and does not count toward the $1,000,000 share cap.",
            "A los estudiantes se les cobra el costo de IA de muestra por este multiplicador. El valor predeterminado es 2×. Esa línea va aparte y no cuenta para el tope de $1,000,000 de nuestra parte.",
            "Os alunos pagam o custo de IA de amostra vezes este multiplicador. O padrão é 2×. Essa linha é separada e não conta para o teto de $1,000,000 da nossa parte.",
          )}
        </p>
      </div>
      <dl className="stat-row usage-totals">
        <div>
          <dt>{t("Your cost", "Tu costo", "Seu custo")}</dt>
          <dd>{moneyExact(usageCost)}</dd>
        </div>
        <div>
          <dt>{t("Billed to students", "Cobrado a estudiantes", "Cobrado dos alunos")}</dt>
          <dd>{moneyExact(usageBilled)}</dd>
        </div>
        <div>
          <dt>{t("Usage profit", "Ganancia por uso", "Lucro de uso")}</dt>
          <dd>{moneyExact(usageProfit)}</dd>
        </div>
      </dl>
      <p className="note">
        {t(
          "Switching a book updates this preview only. The student has to re-follow on the exchange. Nothing here changes what they pay.",
          "Cambiar un libro solo actualiza esta vista previa. El estudiante tiene que volver a seguir en el exchange. Nada aquí cambia lo que paga.",
          "Trocar um livro só atualiza esta prévia. O aluno precisa seguir de novo na exchange. Nada aqui muda o que ele paga.",
        )}
      </p>

      <section className="section tight">
        <div className="section-head">
          <p className="kicker">{t("Program month", "Mes del programa", "Mês do programa")}</p>
          <h2>{t("The higher of $17 and 30%.", "Lo que sea mayor: $17 o el 30%.", "O maior valor entre $17 e 30%.")}</h2>
        </div>
        <div className="student-list">
          <div className="bill-row head-row">
            <span>{L.student}</span>
            <span>{L.botProfit}</span>
            <span>30%</span>
            <span>{L.billed}</span>
            <span>{L.capRoom}</span>
          </div>
          {state.students.map((student) => {
            const summary = paidSummary(student);
            const share = shareAmount(student.monthlyProfit);
            const billed = programBill(student.monthlyProfit, summary.left);
            return (
              <article className="bill-row" key={student.id}>
                <div className="who">
                  <span className="cell-label">{L.student}</span>
                  <strong>{student.name}</strong>
                </div>
                <div>
                  <span className="cell-label">{L.botProfit}</span>
                  {signedMoney(student.monthlyProfit)}
                </div>
                <div>
                  <span className="cell-label">30%</span>
                  {money(share)}
                </div>
                <div>
                  <span className="cell-label">{L.billed}</span>
                  {money(billed)}
                </div>
                <div>
                  <span className="cell-label">{L.capRoom}</span>
                  {money(summary.left)}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section tight">
        <div className="section-head">
          <p className="kicker">{t("AI usage", "Uso de IA", "Uso de IA")}</p>
          <h2>{t("Cost, billed amount, and margin.", "Costo, monto cobrado y margen.", "Custo, valor cobrado e margem.")}</h2>
        </div>
        <div className="student-list">
          <div className="usage-row head-row">
            <span>{L.student}</span>
            <span>{L.cost}</span>
            <span>{L.billed}</span>
            <span>{L.margin}</span>
          </div>
          {usageRows.map(({ student, totals }) => (
            <article className="usage-row" key={student.id}>
              <div>
                <span className="cell-label">{L.student}</span>
                <strong>{student.name}</strong>
              </div>
              <div>
                <span className="cell-label">{L.cost}</span>
                {moneyExact(totals.cost)}
              </div>
              <div>
                <span className="cell-label">{L.billed}</span>
                {moneyExact(totals.billed)}
              </div>
              <div>
                <span className="cell-label">{L.margin}</span>
                {moneyExact(totals.margin)}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section tight">
        <div className="section-head">
          <p className="kicker">{t("All-clients P&L", "Resultados de todos los clientes", "Resultado de todos os clientes")}</p>
          <h2>{t("Ranked by fictional profit.", "Ordenados por ganancia ficticia.", "Ordenados por lucro fictício.")}</h2>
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
                    {student.sample ? t(" · sample", " · muestra", " · amostra") : t(" · you", " · tú", " · você")}
                  </span>
                  <span className={student.pnl < 0 ? "bad" : "good"}>{signedMoney(student.pnl)}</span>
                </div>
                <div className="bar-track">
                  <GrowBar width={width} down={student.pnl < 0} />
                </div>
                <div className="bar-meta">
                  <span>{student.intakeComplete ? buildPlan(answersFromStudent(student), lang).routeLabel : L.intakeOpen}</span>
                  <span>{sourceName(student.copySource, lang)}</span>
                  <span>
                    {t(`Goal ${money(student.pnl)} of $10M`, `Meta ${money(student.pnl)} de $10M`, `Meta ${money(student.pnl)} de $10M`)}
                    {student.sample ? t(" · sample", " · muestra", " · amostra") : ""} ({goal}%)
                  </span>
                  <span>
                    {t(`Share paid ${money(summary.paid)} of $1M cap`, `Parte pagada ${money(summary.paid)} del tope de $1M`, `Parte paga ${money(summary.paid)} do teto de $1M`)}
                  </span>
                  <span>{t(`${money(month)} this month`, `${money(month)} este mes`, `${money(month)} este mês`)}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="section tight">
        <div className="section-head">
          <p className="kicker">{t("Students", "Estudiantes", "Alunos")}</p>
          <h2>{t("Route, book, goal, and share.", "Ruta, libro, meta y parte.", "Rota, livro, meta e parte.")}</h2>
        </div>
        <div className="student-list">
          <div className="student-row head-row">
            <span>{L.student}</span>
            <span>{L.route}</span>
            <span>{L.book}</span>
            <span>{L.goal}</span>
            <span>{L.sharePaid}</span>
            <span>{L.thisMonth}</span>
          </div>
          {state.students.map((student) => {
            const summary = paidSummary(student);
            return (
              <article className="student-row" key={student.id}>
                <div className="who">
                  <span className="cell-label">{L.student}</span>
                  <strong>{student.name}</strong>
                  <span className="fine">
                    {student.sample ? L.sample : t("This browser", "Este navegador", "Este navegador")} ·{" "}
                    {student.country ? countryName(student.country, lang) : t("No country yet", "Sin país todavía", "Sem país ainda")}
                  </span>
                  <Link className="text-link" to={student.sample || student.id !== state.youId ? `/dashboard?sample=${student.id}` : "/dashboard"}>
                    {t("Open desk", "Abrir mesa", "Abrir mesa")}
                  </Link>
                </div>
                <div>
                  <span className="cell-label">{L.route}</span>
                  {student.intakeComplete ? buildPlan(answersFromStudent(student), lang).routeLabel : L.intakeOpen}
                </div>
                <div>
                  <span className="cell-label">{L.book}</span>
                  <SourceToggle
                    value={student.copySource}
                    label={t(`Copy source for ${student.name}`, `Fuente de copia de ${student.name}`, `Fonte de cópia de ${student.name}`)}
                    onChange={(source) => onToggle(student.id, student.name, source)}
                  />
                </div>
                <div>
                  <span className="cell-label">{L.goal}</span>
                  {money(student.pnl)} {t("of", "de", "de")} {money(PROFIT_GOAL)}
                  {student.sample ? <span className="fine">{L.sample}</span> : null}
                </div>
                <div>
                  <span className="cell-label">{L.sharePaid}</span>
                  {money(summary.paid)} {t("of", "de", "de")} {money(SHARE_CAP)}
                </div>
                <div>
                  <span className="cell-label">{L.thisMonth}</span>
                  {money(programBill(student.monthlyProfit, summary.left))}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section tight">
        <div className="section-head">
          <p className="kicker">{t("Affiliate links", "Enlaces de afiliado", "Links de afiliado")}</p>
          <h2>{t("Other venue links you can edit here.", "Otros enlaces de plataformas que puedes editar aquí.", "Outros links de plataformas que você pode editar aqui.")}</h2>
          <p className="lede narrow">
            {t(
              "Tradovate, NinjaTrader, Kraken, Interactive Brokers and Tradeify are set only in assets/revamp/affiliate-links.js. The venues below start empty and show a pending partner state until a real https link is entered. Edits stay in this browser until a real admin save exists.",
              "Tradovate, NinjaTrader, Kraken, Interactive Brokers y Tradeify se configuran solo en assets/revamp/affiliate-links.js. Las plataformas de abajo empiezan vacías y muestran el enlace de socio como pendiente hasta que se ingresa un enlace https real. Los cambios se quedan en este navegador hasta que exista un guardado de administración real.",
              "Tradovate, NinjaTrader, Kraken, Interactive Brokers e Tradeify são configuradas apenas em assets/revamp/affiliate-links.js. As plataformas abaixo começam vazias e mostram o link de parceiro como pendente até que um link https real seja inserido. As edições ficam neste navegador até existir um salvamento de administrador real.",
            )}
          </p>
        </div>
        <div className="link-groups">
          {groups.map((group) => (
            <div key={group}>
              <h3>{group}</h3>
              <div className="link-grid">
                {linkFields.filter((field) => field.group === group).map((field) => (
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
            setToast(
              t(
                "Preview reset. Fictional students are back, and any enrollment on this device is gone.",
                "Vista previa reiniciada. Volvieron los estudiantes ficticios y se borró cualquier inscripción en este dispositivo.",
                "Prévia reiniciada. Os alunos fictícios voltaram e qualquer inscrição neste dispositivo foi apagada.",
              ),
            );
          }}
        >
          {t("Reset this browser", "Reiniciar este navegador", "Reiniciar este navegador")}
        </button>
        <p className="fine">
          {t(
            "Clears your enrollment, checklist marks, payment experiments, usage experiments, and link edits.",
            "Borra tu inscripción, las marcas de la lista, las pruebas de pagos, las pruebas de uso y los cambios de enlaces.",
            "Apaga sua inscrição, as marcações da lista, os testes de pagamento, os testes de uso e as edições de links.",
          )}
        </p>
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

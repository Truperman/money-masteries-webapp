import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { programBill } from "../billing";
import { EquityChart, SampleBanner, sourceName } from "../components";
import { countryName, paymentNoteFor, seedStudents, usageDetailFor } from "../data";
import { equityCurve, formatDate, goalDisclaimer, hashString, money, PROFIT_GOAL, programBillCopy, signedMoney } from "../format";
import { studentAiLine } from "../journey";
import { useLang, useT } from "../lang";
import { CandleField, CountUp, GoalRing } from "../motion";
import { answersFromStudent, buildPlan, portfolioLink } from "../recommend";
import { PartnerLink } from "../PartnerLink";
import { paidSummary, useStore } from "../store";
import { useSubject } from "../subject";
import { useTitle } from "../useTitle";

const QUICK = [50, 100, 500, 1000];

export function Dashboard() {
  const t = useT();
  const lang = useLang();
  useTitle(t("Desk", "Mesa", "Mesa"));
  const { you, addPayment, recordProgramBill, loadDraftFromYou } = useStore();
  const { student, preview } = useSubject();
  const [amount, setAmount] = useState("100");
  const [message, setMessage] = useState("");

  if (!student) {
    return (
      <div className="wrap page">
        <header className="page-head">
          <p className="kicker">{t("Desk", "Mesa", "Mesa")}</p>
          <h1>{t("Your desk opens after enrollment.", "Tu mesa se abre después de inscribirte.", "Sua mesa abre depois da inscrição.")}</h1>
          <p className="lede narrow">
            {t(
              "Or look at a fictional student. Their numbers are invented so the layout can be judged before any account is connected.",
              "O mira a un estudiante ficticio. Sus números son inventados para que puedas juzgar el diseño antes de conectar cualquier cuenta.",
              "Ou veja um aluno fictício. Os números são inventados para você avaliar o layout antes de conectar qualquer conta.",
            )}
          </p>
        </header>
        <div className="closing left">
          <Link className="btn btn-primary btn-lg" to="/guide">
            {t("Get started", "Empezar", "Começar")}
          </Link>
        </div>
        <div className="slot-grid">
          {seedStudents().slice(0, 3).map((sample) => (
            <Link key={sample.id} className="slot link-slot lift" to={`/dashboard?sample=${sample.id}`}>
              <p className="eyebrow">{t("Sample", "Muestra", "Amostra")}</p>
              <h3>{sample.name}</h3>
              <p>
                {countryName(sample.country, lang)} · {sourceName(sample.copySource, lang)}
              </p>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const summary = paidSummary(student);
  const book = sourceName(student.copySource, lang);
  const plan = student.intakeComplete ? buildPlan(answersFromStudent(student), lang) : null;
  const portfolio = student.intakeComplete ? portfolioLink(student, lang) : null;
  const tone = !student.sample || student.pnl === 0 ? "idle" : student.pnl < 0 ? "down" : "up";
  const series = equityCurve(hashString(student.id), student.sample ? student.pnl : 0);
  const goalPercent = student.pnl > 0 ? Math.min(100, (student.pnl / PROFIT_GOAL) * 100) : 0;
  const due = programBill(student.monthlyProfit, summary.left);

  function pay(event: FormEvent) {
    event.preventDefault();
    if (!student) return;
    const error = addPayment(student.id, Number(amount));
    const sum = money(Math.round(Number(amount)));
    setMessage(
      error ??
        t(
          `Recorded ${sum} as extra prepay toward our share cap on this device. Nothing was charged.`,
          `Se registraron ${sum} como pago adelantado extra hacia el tope de nuestra parte en este dispositivo. No se cobró nada.`,
          `Foram registrados ${sum} como pagamento antecipado extra para o teto da nossa parte neste dispositivo. Nada foi cobrado.`,
        ),
    );
  }

  function applyMonth() {
    if (!student) return;
    const error = recordProgramBill(student.id);
    setMessage(
      error ??
        t(
          `Recorded this month's program payment of ${money(due)}. Nothing was charged.`,
          `Se registró el pago del programa de este mes por ${money(due)}. No se cobró nada.`,
          `Foi registrado o pagamento do programa deste mês de ${money(due)}. Nada foi cobrado.`,
        ),
    );
  }

  return (
    <div className="wrap page">
      {preview || student.sample ? (
        <SampleBanner>
          {student.sample
            ? t(
                `${student.name} is a fictional sample. P&L, payments, and the curve are made up.`,
                `${student.name} es una muestra ficticia. Los resultados, los pagos y la curva son inventados.`,
                `${student.name} é uma amostra fictícia. Resultados, pagamentos e a curva são inventados.`,
              )
            : t("Your enrollment is stored in this browser only.", "Tu inscripción se guarda solo en este navegador.", "Sua inscrição fica salva só neste navegador.")}
        </SampleBanner>
      ) : (
        <SampleBanner>
          {t(
            "Saved on this device. No live broker is connected, so the curve below is not your P&L.",
            "Guardado en este dispositivo. No hay un bróker real conectado, así que la curva de abajo no son tus resultados.",
            "Salvo neste dispositivo. Nenhuma corretora real está conectada, então a curva abaixo não é o seu resultado.",
          )}
        </SampleBanner>
      )}
      <header className="page-head dash-head">
        <div>
          <p className="kicker">{student.sample ? t("Sample student", "Estudiante de muestra", "Aluno de amostra") : t("Your desk", "Tu mesa", "Sua mesa")}</p>
          <h1>{student.intakeComplete ? book : student.name}</h1>
          <p className="lede">
            {student.name} · {student.intakeComplete ? countryName(student.country, lang) : t("Intake still open", "Cuestionario aún abierto", "Questionário ainda aberto")}
            {plan ? ` · ${plan.routeLabel}` : ""}
          </p>
        </div>
        <span className={student.copySource === "bot" ? "pill" : "pill manual"}>{book}</span>
      </header>

      {!student.intakeComplete ? (
        <div className="panel glass pending-intake">
          <h2>{t("Finish the five questions.", "Termina las cinco preguntas.", "Termine as cinco perguntas.")}</h2>
          <p>
            {t(
              "The route, the checklist, and the right invite wait on country and market. Enrollment is already recorded in this preview.",
              "La ruta, la lista y la invitación correcta dependen de tu país y tu mercado. La inscripción ya quedó registrada en esta vista previa.",
              "A rota, a lista e o convite certo dependem do seu país e do seu mercado. A inscrição já está registrada nesta prévia.",
            )}
          </p>
          <Link className="btn btn-primary" to="/guide">
            {t("Continue with the guide", "Continuar con la guía", "Continuar com o guia")}
          </Link>
        </div>
      ) : null}

      <section className="panel glass bill-explainer">
        <p className="eyebrow">{t("This month's program payment", "Pago del programa de este mes", "Pagamento do programa deste mês")}</p>
        <p className="desk-num">{money(due)}</p>
        <p>{programBillCopy(student.monthlyProfit, summary.left, student.sample, lang)}</p>
        <p className="fine">
          {t(
            "The $17 floor is the copy-trading program payment. It is separate from your $17/month All-Access membership. AI usage is billed monthly at actual use on its own line, with a $30 monthly usage minimum.",
            "El mínimo de $17 es el pago del programa de copia de operaciones. Es aparte de tu membresía All-Access de $17 al mes. El uso de IA se cobra cada mes según el uso real en su propia línea, con un mínimo de uso de $30 al mes.",
            "O mínimo de $17 é o pagamento do programa de cópia de operações. É separado da sua assinatura All-Access de $17/mês. O uso de IA é cobrado mensalmente pelo uso real em uma linha separada, com um mínimo de uso de $30 por mês.",
          )}
        </p>
        <button type="button" className="btn btn-primary" onClick={applyMonth}>
          {t(`Record ${money(due)} program payment`, `Registrar pago del programa de ${money(due)}`, `Registrar pagamento do programa de ${money(due)}`)}
        </button>
      </section>

      <div className="dash-grid">
        <section className="panel glass chart-card">
          <div className="desk-top">
            <div>
              <p className="eyebrow">{student.sample ? t("Fictional performance", "Rendimiento ficticio", "Desempenho fictício") : t("No live P&L yet", "Aún sin resultados reales", "Ainda sem resultado real")}</p>
              <p className={student.pnl < 0 ? "desk-num bad" : student.sample && student.pnl > 0 ? "desk-num good" : "desk-num"}>
                {student.sample ? signedMoney(student.pnl) : "$0"}
              </p>
            </div>
            <p className="fine chart-note">
              {student.sample
                ? t(
                    "Illustrative curve shaped toward that sample total. Not a market series.",
                    "Curva ilustrativa trazada hacia ese total de muestra. No es una serie de mercado.",
                    "Curva ilustrativa traçada em direção a esse total de amostra. Não é uma série de mercado.",
                  )
                : t(
                    "A later daily pull can draw this from a read-only key. The adapter is not built.",
                    "Más adelante, una consulta diaria podrá dibujarla con una clave de solo lectura. El adaptador todavía no existe.",
                    "Mais adiante, uma consulta diária poderá desenhá-la com uma chave somente leitura. O adaptador ainda não existe.",
                  )}
            </p>
          </div>
          <CandleField compact />
          <EquityChart values={series} tone={tone} />
        </section>

        <section className="panel glass goal-card">
          <p className="eyebrow">{student.sample ? t("Sample goal", "Meta de muestra", "Meta de amostra") : t("Goal", "Meta", "Meta")}</p>
          <GoalRing percent={goalPercent} />
          <p className="goal-line">
            {t("Your profit:", "Tu ganancia:", "Seu lucro:")}{" "}
            <span className="goal-figure">
              <CountUp value={student.pnl} format={(value) => money(Math.round(value))} />
            </span>{" "}
            {t("of your $10M goal", "de tu meta de $10M", "da sua meta de $10M")}
          </p>
          {student.sample ? <p className="fine">{t("Sample numbers. This profit is fictional.", "Números de muestra. Esta ganancia es ficticia.", "Números de amostra. Este lucro é fictício.")}</p> : null}
          <p className="goal-share">
            {t("Our share paid:", "Nuestra parte pagada:", "Nossa parte paga:")} <CountUp value={summary.paid} format={(value) => money(Math.round(value))} />{" "}
            {t("of $1M cap", "del tope de $1M", "do teto de $1M")}
          </p>
          <p className="goal-note">{goalDisclaimer(lang)}</p>
          <form className="pay-form" onSubmit={pay}>
            <div className="chips">
              {QUICK.map((value) => (
                <button type="button" key={value} className={amount === String(value) ? "chip on" : "chip"} onClick={() => setAmount(String(value))}>
                  {money(value)}
                </button>
              ))}
            </div>
            <label className="field">
              <span>{t("Extra prepay", "Pago adelantado extra", "Pagamento antecipado extra")}</span>
              <input inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ""))} />
            </label>
            <button className="btn btn-primary btn-block" type="submit">
              {t("Record sample prepay", "Registrar pago adelantado de muestra", "Registrar pagamento antecipado de amostra")}
            </button>
            {message ? <p className="fine">{message}</p> : null}
          </form>
        </section>

        <section className="panel glass assign-card">
          <p className="eyebrow">{t("Assignment", "Asignación", "Atribuição")}</p>
          <h2>{book}</h2>
          <p className="fine">
            {t("Setting up an account?", "¿Vas a abrir una cuenta?", "Vai abrir uma conta?")}{" "}
            <Link to={preview ? `/setup?sample=${encodeURIComponent(student.id)}` : "/setup"}>
              {t("Open the AI Setup Coach", "Abre el asesor de configuración con IA", "Abra o orientador de configuração com IA")}
            </Link>{" "}
            {t(
              "for Tradovate, NinjaTrader, Kraken, Interactive Brokers or Tradeify Lightning.",
              "para Tradovate, NinjaTrader, Kraken, Interactive Brokers o Tradeify Lightning.",
              "para Tradovate, NinjaTrader, Kraken, Interactive Brokers ou Tradeify Lightning.",
            )}
          </p>
          {portfolio ? (
            <>
              <PartnerLink linkKey={portfolio.linkKey}>{portfolio.label}</PartnerLink>
              <p>{portfolio.switchHint}</p>
              <p className="fine">
                {t(
                  "Partner link. Money Masteries may earn a commission at no extra cost to you. Not financial advice.",
                  "Enlace de socio. Money Masteries puede ganar una comisión sin costo extra para ti. No es asesoría financiera.",
                  "Link de parceiro. A Money Masteries pode ganhar uma comissão sem custo extra para você. Não é consultoria financeira.",
                )}
              </p>
            </>
          ) : (
            <p>
              {student.market === "futures"
                ? t(
                    "Futures on this desk do not follow a copy portfolio. The assignment is stored for a later connector you would own. No order is sent.",
                    "Los futuros en esta mesa no siguen un portafolio de copia. La asignación se guarda para un conector futuro que sería tuyo. No se envía ninguna orden.",
                    "Os futuros nesta mesa não seguem um portfólio de cópia. A atribuição fica salva para um conector futuro que seria seu. Nenhuma ordem é enviada.",
                  )
                : student.market === "both"
                  ? t(
                      "Crypto copy is withheld for this country. Futures stay on your own broker, and a prop account still gets no feed.",
                      "La copia de cripto no está disponible para este país. Los futuros siguen en tu propio bróker, y una cuenta de fondeo sigue sin recibir señal.",
                      "A cópia de cripto não está disponível para este país. Os futuros continuam na sua própria corretora, e uma conta de mesa proprietária continua sem receber sinal.",
                    )
                  : t(
                      "No copy invite for this country. Use the education notes on your route, and keep any prop account free of a feed.",
                      "No hay invitación de copia para este país. Usa las notas educativas de tu ruta y mantén cualquier cuenta de fondeo sin señal.",
                      "Não há convite de cópia para este país. Use as notas educativas da sua rota e mantenha qualquer conta de mesa proprietária sem sinal.",
                    )}
            </p>
          )}
          {plan ? (
            <div className="row-actions">
              <Link className="text-link" to={preview ? `/recommendation?sample=${student.id}` : "/recommendation"}>
                {t("View route", "Ver ruta", "Ver rota")}
              </Link>
              <Link className="text-link" to={preview ? `/checklist?sample=${student.id}` : "/checklist"}>
                {t("Checklist", "Lista de pasos", "Lista de passos")}
              </Link>
              {you && !preview ? (
                <Link className="text-link" to="/guide" onClick={() => loadDraftFromYou()}>
                  {t("Edit answers", "Editar respuestas", "Editar respostas")}
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>

        <section className="panel glass usage-card">
          <p className="eyebrow">{t("AI usage", "Uso de IA", "Uso de IA")}</p>
          <p>{studentAiLine(lang)}</p>
          <ul className="history">
            {student.usage.map((event) => (
              <li key={event.id}>
                <span>
                  <strong>{usageDetailFor(event, lang)}</strong>
                  <span className="fine">
                    {event.kind === "voice" ? t("voice", "voz", "voz") : event.kind === "chat" ? t("chat", "chat", "chat") : t("tool", "herramienta", "ferramenta")} ·{" "}
                    {formatDate(event.at, lang)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel glass payments-card">
          <p className="eyebrow">{t("Payments on this device", "Pagos en este dispositivo", "Pagamentos neste dispositivo")}</p>
          <ul className="history">
            {[...student.payments].reverse().map((payment) => (
              <li key={payment.id}>
                <span>
                  <strong>{paymentNoteFor(payment, lang)}</strong>
                  <span className="fine">{formatDate(payment.at, lang)}</span>
                </span>
                <span>{money(payment.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="fine">
            {t(
              "Enrollment stays off the share cap. Program months and prepays count toward the $1,000,000 cap. AI usage does not. Nothing here changes a real bill.",
              "La inscripción no cuenta para el tope de nuestra parte. Los meses del programa y los pagos adelantados cuentan para el tope de $1,000,000. El uso de IA no. Nada aquí cambia una factura real.",
              "A inscrição não conta para o teto da nossa parte. Os meses do programa e os pagamentos antecipados contam para o teto de $1,000,000. O uso de IA não. Nada aqui altera uma cobrança real.",
            )}
          </p>
        </section>
      </div>
    </div>
  );
}

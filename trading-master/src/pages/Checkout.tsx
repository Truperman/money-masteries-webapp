import { FormEvent, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { ENROLL_FEE, money } from "../format";
import { USAGE_BILLING, useLang, useT } from "../lang";
import { ConfettiBurst } from "../motion";
import { useStore } from "../store";
import { useTitle } from "../useTitle";

export function Checkout() {
  const t = useT();
  const lang = useLang();
  useTitle(t("Checkout", "Pago", "Pagamento"));
  const { enroll, you } = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState(you?.name ?? "");
  const [email, setEmail] = useState(you?.email && !you.email.endsWith(".test") ? you.email : "");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [burst, setBurst] = useState(0);

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextName = name.trim();
    const nextEmail = email.trim();
    if (nextName.length < 2) {
      setError(t("Add the name you want on the desk.", "Agrega el nombre que quieres en la mesa.", "Adicione o nome que você quer na mesa."));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setError(t("Add a real-looking email. It stays in this browser.", "Agrega un correo que parezca real. Se queda en este navegador.", "Adicione um e-mail que pareça real. Ele fica neste navegador."));
      return;
    }
    setError("");
    setPending(true);
    setBurst((value) => value + 1);
    window.setTimeout(() => {
      flushSync(() => enroll(nextName, nextEmail));
      navigate("/guide");
    }, 700);
  }

  return (
    <div className="wrap page">
      <ConfettiBurst burst={burst} />
      <header className="page-head">
        <p className="kicker">{t("Checkout · preview", "Pago · vista previa", "Pagamento · prévia")}</p>
        <h1>{t(`Enroll for ${money(ENROLL_FEE)}/month + usage.`, `Inscríbete por ${money(ENROLL_FEE)} al mes + uso.`, `Inscreva-se por ${money(ENROLL_FEE)}/mês + uso.`)}</h1>
        <p className="lede narrow">
          {t(
            "The live product takes this fee in Stripe. Here the card is a picture, the button charges nothing, and your name is saved only on this device.",
            "El producto real cobra esta tarifa con Stripe. Aquí la tarjeta es solo una imagen, el botón no cobra nada y tu nombre se guarda solo en este dispositivo.",
            "O produto real cobra esta taxa pelo Stripe. Aqui o cartão é só uma imagem, o botão não cobra nada e o seu nome fica salvo só neste dispositivo.",
          )}
        </p>
      </header>
      <div className="split">
        <form className="panel glass" onSubmit={submit} noValidate>
          <p className="sample-banner">
            {t(
              "No payment is sent. Do not type a real card number — there is nowhere to put one.",
              "No se envía ningún pago. No escribas un número de tarjeta real: no hay dónde ponerlo.",
              "Nenhum pagamento é enviado. Não digite um número de cartão real: não há onde colocar.",
            )}
          </p>
          <label className="field">
            <span>{t("Name", "Nombre", "Nome")}</span>
            <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder={t("Your name", "Tu nombre", "Seu nome")} />
          </label>
          <label className="field">
            <span>{t("Email", "Correo", "E-mail")}</span>
            <input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" inputMode="email" placeholder={t("you@email.com", "tu@correo.com", "voce@email.com")} />
          </label>
          <div className="fake-card" aria-hidden="true">
            <div className="fake-card-top">
              <span>{t("Sample card", "Tarjeta de muestra", "Cartão de amostra")}</span>
              <span>{t("Preview", "Vista previa", "Prévia")}</span>
            </div>
            <p className="fake-pan">4242 ···· ···· 4242</p>
            <div className="fake-card-foot">
              <span>12 / 30</span>
              <span>CVC ···</span>
            </div>
          </div>
          <p className="fine">
            {t(
              "4242 is Stripe's public test number, printed here so the layout reads as checkout. It is not an input.",
              "4242 es el número de prueba público de Stripe, impreso aquí para que el diseño se lea como un pago. No es un campo.",
              "4242 é o número de teste público do Stripe, impresso aqui para que o layout pareça um pagamento. Não é um campo.",
            )}
          </p>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={pending}>
            {pending
              ? t("Recording enrollment…", "Registrando inscripción…", "Registrando inscrição…")
              : `${t("Complete preview enrollment", "Completar inscripción de prueba", "Concluir inscrição de prévia")} · ${money(ENROLL_FEE)}${t("/month", " al mes", "/mês")}`}
          </button>
        </form>
        <aside className="panel summary glass">
          <p className="eyebrow">{t("Due in the live product", "A pagar en el producto real", "A pagar no produto real")}</p>
          <p className="price-figure small">{money(ENROLL_FEE)}</p>
          <p className="fine">{t("$17/month + usage. Cancel anytime. Due in this preview: $0", "$17 al mes + uso. Cancela cuando quieras. A pagar en esta vista previa: $0", "$17/mês + uso. Cancele quando quiser. A pagar nesta prévia: $0")}</p>
          <ul className="plain-list">
            <li>{t("Full access to all three masteries: Real Estate, Ecommerce and Trading", "Acceso completo a las tres maestrías: Bienes Raíces, Comercio electrónico y Comercio bursátil", "Acesso completo aos três masteries: Imóveis, E-commerce e Comércio no mercado")}</li>
            <li>{t("Every AI tool, with usage billed monthly at actual use", "Todas las herramientas de IA, con el uso cobrado cada mes según el uso real", "Todas as ferramentas de IA, com o uso cobrado mensalmente pelo uso real")}</li>
            <li>{t("Student desk on this device", "Mesa de estudiante en este dispositivo", "Mesa de aluno neste dispositivo")}</li>
            <li>{t("Intake and a rules-based route", "Cuestionario inicial y una ruta basada en reglas", "Questionário inicial e uma rota baseada em regras")}</li>
            <li>{t("Setup checklist for that route", "Lista de configuración para esa ruta", "Lista de configuração para essa rota")}</li>
            <li>{t("$10,000,000 goal, labeled as a goal", "Meta de $10,000,000, indicada como meta", "Meta de $10,000,000, indicada como meta")}</li>
          </ul>
          <p className="fine fine-usage">
            {USAGE_BILLING[lang]}
          </p>
          <p className="fine">
            {t(
              "Copy trading has its own program payment, separate from your $17/month All-Access membership: each month, the higher of $17 and 30% of that month's copy-trading profit. Our total share is capped at $1,000,000, and after that you keep 100%. The All-Access membership does not count toward the cap.",
              "La copia de operaciones tiene su propio pago del programa, aparte de tu membresía All-Access de $17 al mes: cada mes, lo mayor entre $17 y el 30% de la ganancia de copia de operaciones de ese mes. Nuestra parte total tiene un tope de $1,000,000 y después te quedas con el 100%. La membresía All-Access no cuenta para el tope.",
              "A cópia de operações tem o seu próprio pagamento do programa, separado da sua assinatura All-Access de $17/mês: todo mês, o maior valor entre $17 e 30% do lucro de cópia de operações daquele mês. Nossa parte total tem teto de $1,000,000 e depois você fica com 100%. A assinatura All-Access não conta para o teto.",
            )}{" "}
            <Link to="/terms">{t("Read the risk note", "Lee el aviso de riesgo", "Leia o aviso de risco")}</Link>.
          </p>
        </aside>
      </div>
    </div>
  );
}

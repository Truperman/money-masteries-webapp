import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ENROLL_KEY, useEnrollment } from "../enrollment";
import { ALL_ACCESS_OFFER, MONTHLY_TAG, USAGE_BILLING, useLang, useT } from "../lang";
import { save } from "../storage";
import { useTitle } from "../useTitle";

/** Guided enrollment, in preview: $17/month + usage, the $30 monthly usage minimum, a required agreement, no live charge. */
export function Checkout() {
  const t = useT();
  const lang = useLang();
  useTitle(t("Enrollment", "Inscripción", "Inscrição"));
  const [enrolled] = useEnrollment();
  const navigate = useNavigate();
  const [name, setName] = useState(enrolled?.name ?? "");
  const [email, setEmail] = useState(enrolled?.email ?? "");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextName = name.trim();
    const nextEmail = email.trim();
    if (nextName.length < 2) return setError(t("Add the name you want on the desk.", "Agrega el nombre que quieres en la mesa.", "Adicione o nome que você quer na mesa."));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) return setError(t("Add a real-looking email. It stays in this browser.", "Agrega un correo que parezca real. Se queda en este navegador.", "Adicione um e-mail que pareça real. Ele fica neste navegador."));
    if (!agree) return setError(t("Please check the box to agree to the membership and usage terms.", "Marca la casilla para aceptar los términos de la membresía y del uso.", "Marque a caixa para aceitar os termos da assinatura e do uso."));
    setError("");
    setPending(true);
    save(ENROLL_KEY, { name: nextName.slice(0, 80), email: nextEmail.slice(0, 120), at: new Date().toISOString() });
    window.setTimeout(() => navigate("/dashboard"), 400);
  }

  return (
    <div className="wrap page">
      <header className="page-head">
        <p className="kicker">{t("Guided enrollment · preview", "Inscripción guiada · vista previa", "Inscrição guiada · prévia")}</p>
        <h1>{t("Enroll for $17/month + usage.", "Inscríbete por $17 al mes + uso.", "Inscreva-se por $17/mês + uso.")}</h1>
        <p className="lede">
          {t(
            "The live product takes this membership through Stripe on the pricing page. Here nothing is charged: your name is saved only on this device and opens your desk.",
            "El producto real cobra esta membresía con Stripe en la página de precios. Aquí no se cobra nada: tu nombre se guarda solo en este dispositivo y abre tu mesa.",
            "O produto real cobra esta assinatura pelo Stripe na página de preços. Aqui nada é cobrado: seu nome fica salvo só neste dispositivo e abre sua mesa.",
          )}
        </p>
      </header>
      <div className="split">
        <form className="panel" onSubmit={submit} noValidate data-checkout="">
          <p className="sample-banner" role="note">
            {t(
              "Preview: no payment is sent and there is no card field. Do not type card details anywhere on this page.",
              "Vista previa: no se envía ningún pago y no hay campo de tarjeta. No escribas datos de tarjeta en esta página.",
              "Prévia: nenhum pagamento é enviado e não há campo de cartão. Não digite dados de cartão nesta página.",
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
          <label className="agree">
            <input type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} required data-agree="" />
            <span>
              {t(
                "I understand All-Access is $17/month + usage, that usage is billed monthly at actual use with a $30 monthly usage minimum, and that I can cancel anytime.",
                "Entiendo que All-Access cuesta $17 al mes + uso, que el uso se cobra cada mes según el uso real con un mínimo de uso de $30 al mes, y que puedo cancelar cuando quiera.",
                "Entendo que o All-Access custa $17/mês + uso, que o uso é cobrado mensalmente pelo uso real com um mínimo de uso de $30 por mês, e que posso cancelar quando quiser.",
              )}{" "}
              <Link to="/terms">{t("Read the terms", "Leer los términos", "Ler os termos")}</Link>
            </span>
          </label>
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={pending}>
            {pending
              ? t("Opening your desk…", "Abriendo tu mesa…", "Abrindo sua mesa…")
              : t("Complete preview enrollment · $17/month", "Completar inscripción de prueba · $17 al mes", "Concluir inscrição de prévia · $17/mês")}
          </button>
        </form>
        <aside className="panel summary">
          <p className="eyebrow">{t("Due in the live product", "A pagar en el producto real", "A pagar no produto real")}</p>
          <p className="of-price">
            <b>$17</b>
            <span>{MONTHLY_TAG[lang]}</span> <em>{t("+ usage", "+ uso", "+ uso")}</em>
          </p>
          <p>{ALL_ACCESS_OFFER[lang]}</p>
          <p className="fine">{t("Due in this preview: $0", "A pagar en esta vista previa: $0", "A pagar nesta prévia: $0")}</p>
          <ul className="plain-list">
            <li>{t("Full access to all three masteries: Real Estate, Ecommerce and Trading", "Acceso completo a las tres maestrías: Bienes Raíces, Comercio electrónico y Comercio bursátil", "Acesso completo aos três masteries: Imóveis, E-commerce e Comércio no mercado")}</li>
            <li>{t("Every AI agent and tool", "Todos los agentes y herramientas de IA", "Todos os agentes e ferramentas de IA")}</li>
            <li>{t("AI guide, Setup Coach and desk for this mastery", "Guía con IA, asesor de configuración y mesa de esta maestría", "Guia com IA, orientador de configuração e mesa deste mastery")}</li>
          </ul>
          <p className="of-fine">{USAGE_BILLING[lang]}</p>
        </aside>
      </div>
    </div>
  );
}

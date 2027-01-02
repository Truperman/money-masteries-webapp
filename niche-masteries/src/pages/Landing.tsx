import { useState } from "react";
import { Link } from "react-router-dom";
import { Genio, OfferBand } from "../components";
import { PARCELS } from "../content/rei";
import { STORYBOARD } from "../content/commerce";
import { pick, useLang, useT } from "../lang";
import { marginCheck } from "../margin";
import { NICHE } from "../niche";
import { useTitle } from "../useTitle";

export function Landing() {
  useTitle();
  const t = useT();
  const lang = useLang();

  return (
    <div className="landing">
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <Genio size="lg">{pick(NICHE.greeting, lang)}</Genio>
            <p className="kicker">{pick(NICHE.heroKicker, lang)}</p>
            <h1>{pick(NICHE.heroTitle, lang)}</h1>
            <p className="lede">{pick(NICHE.heroLede, lang)}</p>
            <div className="hero-actions">
              <Link to="/guide" className="btn btn-primary btn-lg">
                {t("Get started", "Empezar", "Começar")}
              </Link>
              <Link to="/setup" className="btn btn-ghost btn-lg">
                {t("Open AI Setup Coach", "Abrir el asesor de configuración con IA", "Abrir o orientador de configuração com IA")}
              </Link>
            </div>
            <Link to="/dashboard?sample=1" className="text-link">
              {t("Preview a sample desk", "Ver una mesa de muestra", "Ver uma mesa de amostra")}
            </Link>
          </div>
          <div className="hero-visual">{NICHE.id === "rei" ? <ParcelMap /> : <Storyboard />}</div>
        </div>
      </section>

      <section className="section" id="method">
        <div className="wrap">
          <p className="kicker">{t("How it works", "Cómo funciona", "Como funciona")}</p>
          <h2>{t("Six steps, one at a time.", "Seis pasos, uno a la vez.", "Seis passos, um de cada vez.")}</h2>
          <ol className="method">
            {NICHE.method.map((item, index) => (
              <li key={index}>
                <span className="method-n">{String(index + 1).padStart(2, "0")}</span>
                <h3>{pick(item.title, lang)}</h3>
                <p>{pick(item.body, lang)}</p>
              </li>
            ))}
          </ol>
          <div className="row-actions">
            <Link to="/guide" className="btn btn-primary btn-lg">
              {t("Start the AI guide", "Empezar la guía con IA", "Começar o guia com IA")}
            </Link>
            <Link to="/setup" className="btn btn-ghost btn-lg">
              {t("Open AI Setup Coach", "Abrir el asesor de configuración con IA", "Abrir o orientador de configuração com IA")}
            </Link>
          </div>
        </div>
      </section>

      {NICHE.id === "commerce" ? <MarginValidator /> : null}

      <section className="section section-alt" id="status">
        <div className="wrap">
          <p className="kicker">{t("Honest status", "Estado honesto", "Status honesto")}</p>
          <h2>{t("What works today, and what is still planned.", "Lo que funciona hoy y lo que aún está planeado.", "O que funciona hoje e o que ainda está planejado.")}</h2>
          <div className="status-grid">
            <div className="status-card status-today">
              <h3>{t("Works today", "Funciona hoy", "Funciona hoje")}</h3>
              <ul>
                {NICHE.today.map((item, index) => (
                  <li key={index}>{pick(item, lang)}</li>
                ))}
              </ul>
            </div>
            <div className="status-card status-planned">
              <h3>{t("Planned, not live yet", "Planeado, todavía no disponible", "Planejado, ainda não disponível")}</h3>
              <ul>
                {NICHE.planned.map((item, index) => (
                  <li key={index}>{pick(item, lang)}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <OfferBand />
    </div>
  );
}

/** REAL ESTATE MASTERY hero: four clickable parcels on a site plan. */
function ParcelMap() {
  const t = useT();
  const lang = useLang();
  const [active, setActive] = useState<(typeof PARCELS)[number]["id"]>("A");
  const parcel = PARCELS.find((item) => item.id === active)!;
  return (
    <figure className="parcel-map">
      <svg viewBox="0 0 580 410" role="group" aria-label={t("Parcel map with four deal types", "Mapa de parcelas con cuatro tipos de negocio", "Mapa de parcelas com quatro tipos de negócio")}>
        <defs>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" fill="none" className="pm-grid" />
          </pattern>
        </defs>
        <rect width="580" height="410" fill="url(#grid)" />
        <path className="pm-road" d="M0 205H580M290 0V410" />
        {PARCELS.map((item) => (
          <g
            key={item.id}
            className="pm-parcel"
            role="button"
            tabIndex={0}
            aria-pressed={item.id === active}
            aria-label={`${t("Parcel", "Parcela", "Parcela")} ${item.id}: ${pick(item.name, lang)}`}
            data-parcel={item.id}
            onClick={() => setActive(item.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setActive(item.id);
              }
            }}
          >
            <polygon points={item.points} />
            <text x={item.label[0]} y={item.label[1]}>
              {item.id}
            </text>
          </g>
        ))}
      </svg>
      <div className="pm-legend" role="group" aria-label={t("Deal types", "Tipos de negocio", "Tipos de negócio")}>
        {PARCELS.map((item) => (
          <button type="button" key={item.id} aria-pressed={item.id === active} onClick={() => setActive(item.id)}>
            <b>{item.id}</b> {pick(item.name, lang)}
          </button>
        ))}
      </div>
      <figcaption className="pm-detail" aria-live="polite">
        <strong>
          {t("Parcel", "Parcela", "Parcela")} {parcel.id} · {pick(parcel.name, lang)}
        </strong>
        <span>{pick(parcel.body, lang)}</span>
        <Link className="text-link" to={`/setup?path=${parcel.path}`}>
          {t("Open this path in the Setup Coach", "Abrir esta ruta en el asesor", "Abrir este caminho no orientador")}
        </Link>
      </figcaption>
    </figure>
  );
}

/** Ecommerce Mastery hero: a three-card storyboard for one short clip. */
function Storyboard() {
  const t = useT();
  const lang = useLang();
  const [active, setActive] = useState<(typeof STORYBOARD)[number]["id"]>("hook");
  const card = STORYBOARD.find((item) => item.id === active)!;
  return (
    <figure className="storyboard">
      <div className="sb-cards" role="group" aria-label={t("Clip storyboard", "Guion gráfico del video", "Roteiro visual do vídeo")}>
        {STORYBOARD.map((item, index) => (
          <button type="button" key={item.id} className={`sb-card sb-${item.id}`} aria-pressed={item.id === active} data-card={item.id} onClick={() => setActive(item.id)}>
            <span className="sb-n">{index + 1}</span>
            <span className="sb-name">{pick(item.name, lang)}</span>
            <span className="sb-time">{item.time}</span>
            <span className="sb-line">{pick(item.line, lang)}</span>
          </button>
        ))}
      </div>
      <figcaption className="sb-detail" aria-live="polite">
        <strong>
          {pick(card.name, lang)} · {card.time}
        </strong>
        <span>{pick(card.tip, lang)}</span>
        <Link className="text-link" to="/setup?path=ads">
          {t("Plan your clips in the Setup Coach", "Planea tus videos con el asesor", "Planeje seus vídeos com o orientador")}
        </Link>
      </figcaption>
    </figure>
  );
}

/** Ecommerce Mastery: a margin validator that works right now, in the browser. */
function MarginValidator() {
  const t = useT();
  const [values, setValues] = useState({ price: 24, cost: 6, shipping: 4.5, fees: 8, returns: 3, ads: 5.6 });
  const result = marginCheck(values);
  const field = (key: keyof typeof values, label: string, unit: "$" | "%") => (
    <label className="field field-inline">
      <span>{label}</span>
      <span className="field-unit">
        {unit === "$" ? <i aria-hidden="true">$</i> : null}
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={unit === "%" ? 1 : 0.1}
          value={values[key]}
          data-margin={key}
          onChange={(event) => setValues((prev) => ({ ...prev, [key]: Number(event.target.value) }))}
        />
        {unit === "%" ? <i aria-hidden="true">%</i> : null}
      </span>
    </label>
  );
  const verdict =
    result.verdict === "go"
      ? t("Healthy: at least 20% net margin after ads.", "Sano: al menos 20% de margen neto después de anuncios.", "Saudável: pelo menos 20% de margem líquida depois dos anúncios.")
      : result.verdict === "thin"
        ? t("Thin: raise the price or cut a cost before you spend on ads.", "Justo: sube el precio o baja un costo antes de gastar en anuncios.", "Apertado: suba o preço ou corte um custo antes de gastar com anúncios.")
        : t("Losing money: this product does not work at this price.", "Pierde dinero: este producto no funciona a este precio.", "Perde dinheiro: este produto não funciona a este preço.");
  return (
    <section className="section" id="margin">
      <div className="wrap">
        <p className="kicker">{t("Margin validator", "Validador de margen", "Validador de margem")}</p>
        <h2>{t("Check the margin before you buy inventory.", "Revisa el margen antes de comprar inventario.", "Confira a margem antes de comprar estoque.")}</h2>
        <div className="margin-grid">
          <form className="panel margin-form" onSubmit={(event) => event.preventDefault()}>
            {field("price", t("Selling price", "Precio de venta", "Preço de venda"), "$")}
            {field("cost", t("Product cost", "Costo del producto", "Custo do produto"), "$")}
            {field("shipping", t("Shipping (to you and the buyer)", "Envío (hasta ti y al comprador)", "Frete (até você e ao comprador)"), "$")}
            {field("fees", t("Platform and payment fees", "Comisiones de plataforma y pago", "Taxas de plataforma e pagamento"), "%")}
            {field("returns", t("Returns and refunds", "Devoluciones y reembolsos", "Devoluções e reembolsos"), "%")}
            {field("ads", t("Ad cost per sale", "Costo de anuncio por venta", "Custo de anúncio por venda"), "$")}
          </form>
          <div className={`panel margin-result margin-${result.verdict}`} aria-live="polite" data-verdict={result.verdict}>
            <p className="eyebrow">{t("Net profit per sale", "Ganancia neta por venta", "Lucro líquido por venda")}</p>
            <p className="margin-figure">{result.profitText}</p>
            <p className="margin-pct">
              {t("Net margin", "Margen neto", "Margem líquida")}: <b>{result.marginText}</b>
            </p>
            <p>{verdict}</p>
            <p className="fine">{t("Estimates only. Sales are not guaranteed.", "Solo estimaciones. Las ventas no están garantizadas.", "Só estimativas. As vendas não são garantidas.")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

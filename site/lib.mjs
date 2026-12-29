/* Shared pieces for the public pages. `t(en, es, pt)` records the translation and
   returns the English text, so a page cannot contain a string without a translation. */
import offer from '../assets/revamp/offer-timer.js';

export const rows = new Map();

const escapeHtml = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function record(en, es, pt) {
  if (!en || !es || !pt) throw new Error('Missing translation: ' + en);
  if (en !== en.trim()) throw new Error('Trim this string: ' + en);
  const previous = rows.get(en);
  if (previous && (previous[0] !== es || previous[1] !== pt)) throw new Error('Two translations for: ' + en);
  rows.set(en, [es, pt]);
  return en;
}
export const t = (en, es, pt) => escapeHtml(record(en, es, pt));

export const CONTACT = 'drgainz@moneymasteries.com';
export const ORIGIN = 'https://www.moneymasteries.com';
/* The Academy lives on Skool. Every Academy link goes there; /academy still opens by its address. */
export const ACADEMY = 'https://www.skool.com/moneymasteries';
export const academyLink = (cls, text) => `<a class="${cls}" href="${ACADEMY}" target="_blank" rel="noopener noreferrer">${text}</a>`;

const join = () => t('Join Free', 'Únete gratis', 'Entrar grátis');

export const AGENTS = [
  { id: 'trading', href: '/trading-master/', name: () => t('Trading Mastery', 'Trading Mastery', 'Trading Mastery'), line: () => t('Setup, bot and trading desk', "Configuración, bot y mesa de comercio bursátil", "Configuração, robô e mesa de comércio no mercado") },
  { id: 'commerce', href: '/agents/commerce', name: () => t('Ecommerce Mastery', 'Ecommerce Mastery', 'Ecommerce Mastery'), line: () => t('Products, numbers and content', 'Productos, números y contenido', 'Produtos, números e conteúdo') },
  { id: 'rei', href: '/agents/rei', name: () => t('REAL ESTATE MASTERY', 'REAL ESTATE MASTERY', 'REAL ESTATE MASTERY'), line: () => t('Land, deals and investor packages', 'Terrenos, negocios y paquetes para inversionistas', 'Terrenos, negócios e pacotes para investidores') },
];

/* The switch offers English and Spanish. Portuguese stays in the tables, so an `mmlang=pt` cookie still works. */
export function header(active = '') {
  const on = (id) => (active === id ? ' aria-current="page"' : '');
  return `<header class="rv-head" data-rv-head>
<a class="rv-logo" href="/" aria-label="Money Masteries"><img src="/assets/revamp/logo.png" width="40" height="40" alt=""><span class="notranslate">Money <b class="notranslate">Masteries</b></span></a>
<nav class="rv-nav" id="rvNav" aria-label="${t('Main', 'Principal', 'Principal')}">
${academyLink('rv-link', t('Academy', 'Academia', 'Academia'))}
<div class="rv-dd"><button type="button" class="rv-link rv-dd-btn" aria-expanded="false" aria-controls="rvAgents"><span>${t('AI Agents', 'Agentes de IA', 'Agentes de IA')}</span><svg viewBox="0 0 12 8" width="11" height="8" aria-hidden="true"><path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
<div class="rv-dd-panel" id="rvAgents">
${AGENTS.map((a) => `<a href="${a.href}"${on(a.id)}><i class="rv-dot rv-dot-${a.id}" aria-hidden="true"></i><span><b>${a.name()}</b><small>${a.line()}</small></span></a>`).join('\n')}
</div></div>
<a class="rv-link" href="/pricing"${on('pricing')}>${t('Pricing', 'Precios', 'Preços')}</a>
<a class="rv-link" href="/community"${on('community')}>${t('Community', 'Comunidad', 'Comunidade')}</a>
<a class="rv-link rv-login" href="/?login=1" data-rv-auth="login">${t('Log in', 'Iniciar sesión', 'Entrar')}</a>
</nav>
<div class="rv-lang" role="group" aria-label="${t('Language', 'Idioma', 'Idioma')}"><button type="button" class="site-lang-btn active" data-l="en" lang="en" aria-label="English" aria-pressed="true"><span class="rv-lang-long notranslate">English</span><span class="rv-lang-short notranslate">EN</span></button><button type="button" class="site-lang-btn" data-l="es" lang="es" aria-label="Español" aria-pressed="false"><span class="rv-lang-long notranslate">Español</span><span class="rv-lang-short notranslate">ES</span></button></div>
<a class="rv-join" href="/?join=1" data-rv-auth="signup">${join()}</a>
<button type="button" class="rv-burger" aria-expanded="false" aria-controls="rvNav" aria-label="${t('Open menu', 'Abrir menú', 'Abrir menu')}"><i aria-hidden="true"></i></button>
</header>`;
}

export const resultsLine = () => t(
  'Results are not guaranteed. Money Masteries provides education and tools; your results depend on your effort, skills, costs and market conditions.',
  'Los resultados no están garantizados. Money Masteries ofrece educación y herramientas; tus resultados dependen de tu esfuerzo, tus habilidades, tus costos y las condiciones del mercado.',
  'Os resultados não são garantidos. A Money Masteries oferece educação e ferramentas; seus resultados dependem do seu esforço, das suas habilidades, dos seus custos e das condições do mercado.');

export function footer(extra = '') {
  return `<footer class="rv-foot">
${extra ? `<p class="rv-foot-note">${extra}</p>\n` : ''}<p>${resultsLine()}</p>
<nav aria-label="${t('Legal', 'Legal', 'Jurídico')}"><a href="/legal#terms">${t('Terms', 'Términos', 'Termos')}</a><a href="/legal#refund">${t('Refund Policy', 'Política de reembolso', 'Política de reembolso')}</a><a href="/legal#earnings">${t('Earnings Disclaimer', 'Aviso sobre ingresos', 'Aviso sobre ganhos')}</a><a href="/legal#disclaimer">${t('Disclaimer', 'Aviso legal', 'Aviso legal')}</a><a class="notranslate" href="mailto:${CONTACT}">${CONTACT}</a></nav>
<p class="rv-copy notranslate">© 2026 Money Masteries</p>
</footer>`;
}

export const chip = (kind = 'preview') => `<span class="rv-chip rv-chip-${kind}">${kind === 'live' ? t('Live', 'Activo', 'Ativo') : kind === 'soon' ? t('Coming soon', 'Próximamente', 'Em breve') : t('Preview', 'Vista previa', 'Prévia')}</span>`;

export function page({ id, path, title, desc, theme, css, body, scheme = 'dark', foot = '', scripts = [], styles = [] }) {
  const [en, es, pt] = title; record(en, es, pt);
  const [d, des, dpt] = desc; record(d, des, dpt);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(en)}</title>
<meta name="description" content="${escapeHtml(d)}">
<link rel="canonical" href="${ORIGIN}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Money Masteries">
<meta property="og:title" content="${escapeHtml(en)}">
<meta property="og:description" content="${escapeHtml(d)}">
<meta property="og:url" content="${ORIGIN}${path}">
<meta name="theme-color" content="${theme}">
<meta name="color-scheme" content="${scheme}">
<link rel="icon" href="/assets/revamp/logo.png">
<link rel="stylesheet" href="/assets/revamp/fonts.css">
<link rel="stylesheet" href="/assets/revamp/site.css">
<link rel="stylesheet" href="/assets/revamp/${css}.css">
${styles.map((href) => `<link rel="stylesheet" href="${href}">\n`).join('')}<link rel="stylesheet" href="/assets/revamp/grok-voice-bubble.css">
</head>
<body class="rv-page pg-${id}">
<a class="rv-skip" href="#main">${t('Skip to content', 'Ir al contenido', 'Ir para o conteúdo')}</a>
${header(id)}
<main id="main">
${body.trim()}
</main>
${footer(foot)}
<script src="/assets/revamp/translate.js"></script>
<script src="/assets/revamp/i18n.js"></script>
${scripts.map((src) => `<script src="${src}"></script>\n`).join('')}<script src="/assets/revamp/grok-voice-bubble.js"></script>
<script src="/assets/revamp/site.js"></script>
</body>
</html>
`;
}

export const OFFER_SCRIPT = '/assets/revamp/offer-timer.js';
export const ENROLL_SCRIPT = '/assets/revamp/guided-enrollment.js';
export const BILLING_PANEL_SCRIPT = '/assets/revamp/usage-billing-panel.js';

/* The one sentence that sells All-Access, everywhere. */
export const offerLine = () => t(
  '$17/month + usage — full access to everything. Cancel anytime.',
  '$17 al mes + uso — acceso completo a todo. Cancela cuando quieras.',
  '$17/mês + uso — acesso completo a tudo. Cancele quando quiser.');

/* The terms of the $17/month All-Access membership, worded once for every page that sells it. */
export const offerTerms = {
  niches: () => t('Full access to all three masteries: Real Estate Mastery, Ecommerce Mastery and Trading Mastery, plus every AI agent and tool', 'Acceso completo a las tres maestrías: Real Estate Mastery, Ecommerce Mastery y Trading Mastery, más todos los agentes y herramientas de IA', 'Acesso completo às três maestrias: Real Estate Mastery, Ecommerce Mastery e Trading Mastery, mais todos os agentes e ferramentas de IA'),
  monthly: () => t('The membership is $17/month, billed to your saved card. Cancel anytime in Billing & Usage; access stays on until the end of the month you paid for.', 'La membresía cuesta $17 al mes y se cobra a tu tarjeta guardada. Cancela cuando quieras en Facturación y Uso; el acceso sigue activo hasta el final del mes que pagaste.', 'A assinatura custa $17/mês, cobrada no seu cartão salvo. Cancele quando quiser em Cobrança e Uso; o acesso continua até o fim do mês que você pagou.'),
  usage: () => t('Tool and AI usage is billed monthly at actual use and charged to your saved card with each membership renewal. A $30 monthly usage minimum applies: if your usage is lower, the difference appears as a "Usage minimum adjustment" line.', 'El uso de herramientas y de IA se cobra cada mes según el uso real, a tu tarjeta guardada con cada renovación de la membresía. Hay un mínimo de uso de $30 al mes: si tu uso es menor, la diferencia aparece como una línea de "Ajuste por mínimo de uso".', 'O uso de ferramentas e de IA é cobrado mensalmente pelo uso real, no seu cartão salvo a cada renovação da assinatura. Há um mínimo de uso de $30 por mês: se o seu uso for menor, a diferença aparece como uma linha de "Ajuste pelo mínimo de uso".'),
  bot: () => t('Trading Bot: billed for usage only during the first 30 days. Starting 30 days after activation, an additional monthly custom charge applies, based on the terms you agreed to', 'Bot de comercio bursátil: solo se cobra el uso durante los primeros 30 días. A partir de los 30 días de la activación, se suma un cargo mensual personalizado según los términos que acordaste', 'Robô de comércio no mercado: só o uso é cobrado nos primeiros 30 dias. A partir de 30 dias após a ativação, soma-se uma cobrança mensal personalizada conforme os termos que você aceitou'),
};
const startAllAccess = () => t('Start for $17/month', 'Empezar por $17 al mes', 'Comece por $17 por mês');
/* The $30 usage minimum, as readable fine print under every $17/month buy button. */
export const usageFinePrint = () => t(
  'Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime.',
  'El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes. Cancela cuando quieras.',
  'O uso é cobrado mensalmente pelo uso real, com um mínimo de uso de $30 por mês. Cancele quando quiser.');
const price = (amount) => `<b class="notranslate">$${amount}</b>`;
const monthTag = () => `<span>${t('/month', '/mes', '/mês')}</span>`;

/* The offer on the agent pages. */
export const offerBand = () => `<section class="of-band" aria-labelledby="ofBand">
<div><h2 id="ofBand">${t('One membership opens all three masteries', 'Una sola membresía abre las tres maestrías', 'Uma única assinatura abre as três maestrias')}</h2>
<ul><li>${offerTerms.niches()}</li><li>${offerTerms.usage()}</li><li>${offerTerms.bot()}</li></ul></div>
<div class="of-buy"><p class="pc-price">${price(offer.ALL_ACCESS_PRICE_USD)}${monthTag()} <em>${t('+ usage', '+ uso', '+ uso')}</em></p>
<p class="of-line">${offerLine()}</p>
<a class="pc-btn" href="/pricing?enrollStep=1">${startAllAccess()}</a>
<p class="pc-fine">${usageFinePrint()}</p></div>
</section>`;

/* All-Access is the only paid plan on sale. Tests pin the amounts. */
export function pricingCards() {
  return `<div class="pc-grid pc-grid-2" id="rvPricing">
<article class="pc pc-aa" data-plan="allaccess">
<h3>${t('All-Access', 'All-Access', 'All-Access')} <span class="pc-rec">${t('Recommended', 'Recomendado', 'Recomendado')}</span></h3>
<p class="pc-price">${price(offer.ALL_ACCESS_PRICE_USD)}${monthTag()} <em>${t('+ usage', '+ uso', '+ uso')}</em></p>
<p class="of-line">${offerLine()}</p>
<ul>
<li>${offerTerms.niches()}</li>
<li>${offerTerms.monthly()}</li>
<li>${offerTerms.usage()}</li>
<li>${offerTerms.bot()}</li>
</ul>
<a class="pc-btn" href="/pricing?enrollStep=1" data-rv-checkout>${startAllAccess()}</a>
<p class="pc-fine">${usageFinePrint()}</p>
</article>
<article class="pc pc-free" data-plan="free">
<h3>${t('Free', 'Gratis', 'Grátis')}</h3>
<p class="pc-price">${price(0)}</p>
<p class="pc-tag">${t('Always free', 'Siempre gratis', 'Sempre grátis')}</p>
<ul>
<li>${t('All lessons and courses', 'Todas las lecciones y cursos', 'Todas as aulas e cursos')}</li>
<li>${t('Community and live sessions', 'Comunidad y sesiones en vivo', 'Comunidade e sessões ao vivo')}</li>
<li>${t('Coaching from the Dr. Gainz AI Coach', "Asesoría del asistente de IA Dr. Gainz", "Orientação do assistente de IA Dr. Gainz")}</li>
</ul>
<a class="pc-btn" href="/?join=1" data-rv-auth="signup">${join()}</a>
</article>
</div>`;
}

export const copyTradingTerms = () => `<p>${t(
  'Copy trading with Trading Mastery costs the higher of $17 or 30% of that month’s copy-trading profit. Money Masteries’ share stops at $1,000,000 per student. The $10,000,000 figure is your own goal, not a promise. Trading can lose money, and results are not guaranteed.',
  "La copia de operaciones con Trading Mastery cuesta lo que sea mayor: $17 o el 30% de la ganancia de copia de operaciones de ese mes. La parte de Money Masteries se detiene en $1,000,000 por estudiante. La cifra de $10,000,000 es tu propia meta, no una promesa. El comercio bursátil puede perder dinero y los resultados no están garantizados.",
  "A cópia de operações com o Trading Mastery custa o que for maior: $17 ou 30% do lucro de cópia de operações daquele mês. A parte da Money Masteries para em $1,000,000 por aluno. O valor de $10,000,000 é a sua própria meta, não uma promessa. O comércio no mercado pode dar prejuízo e os resultados não são garantidos.")}</p>`;

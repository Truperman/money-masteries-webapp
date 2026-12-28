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

export function page({ id, path, title, desc, theme, css, body, scheme = 'dark', foot = '', scripts = [] }) {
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
<link rel="stylesheet" href="/assets/revamp/grok-voice-bubble.css">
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

/* The numbers stay blank here and are filled in by offer-timer.js, so the page never ships an old count. */
export function offerTimer() {
  const { units } = offer.timerText({});
  return `<div class="of-timer" data-offer-timer role="timer" aria-label="${t('Time left to join at $17 a month', 'Tiempo que queda para unirte por $17 al mes', 'Tempo restante para entrar por $17 por mês')}">
<p class="of-lead notranslate" data-offer-lead>Ends February 28, 2027</p>
<div class="of-parts">${offer.UNITS.map((unit) => `<span><b class="notranslate" data-offer-value="${unit}">--</b><small class="notranslate" data-offer-unit="${unit}">${units[unit]}</small></span>`).join('')}</div>
</div>`;
}

/* The terms of the $17 membership, worded once for every page that sells it. */
export const offerTerms = {
  niches: () => t('Unlocks all three niches and their tools: Real Estate, Ecommerce and Trading', "Desbloquea los tres nichos y sus herramientas: Bienes Raíces, Comercio electrónico y Comercio bursátil", "Libera os três nichos e suas ferramentas: Imóveis, Comércio eletrônico e Comércio no mercado"),
  usage: () => t('Tool and AI usage in every niche is billed separately and live', 'El uso de herramientas y de IA en todos los nichos se cobra aparte y en vivo', 'O uso de ferramentas e de IA em todos os nichos é cobrado à parte e em tempo real'),
  bot: () => t('Trading Bot: billed for usage only during the first 30 days. Starting 30 days after activation, an additional monthly custom charge applies, based on the terms you agreed to', "Bot de comercio bursátil: solo se cobra el uso durante los primeros 30 días. A partir de los 30 días de la activación, se suma un cargo mensual personalizado según los términos que acordaste", "Robô de comércio no mercado: só o uso é cobrado nos primeiros 30 dias. A partir de 30 dias após a ativação, soma-se uma cobrança mensal personalizada conforme os termos que você aceitou"),
  after: () => t('After February 28, 2027, new memberships return to $50/month and $100/month. Existing $17/month members keep their $17/month rate.', 'Después del 28 de febrero de 2027, las membresías nuevas vuelven a $50/mes y $100/mes. Los miembros que ya pagan $17/mes conservan su tarifa de $17/mes.', 'Depois de 28 de fevereiro de 2027, as novas assinaturas voltam a $50/mês e $100/mês. Quem já paga $17/mês mantém a tarifa de $17/mês.'),
};
const startAllAccess = () => t('Start All-Access', 'Empezar All-Access', 'Começar All-Access');
const ended = () => t('The $17 offer has ended. Existing $17/month members keep their rate.', 'La oferta de $17 terminó. Los miembros que ya pagan $17/mes conservan su tarifa.', 'A oferta de $17 terminou. Quem já paga $17/mês mantém a tarifa.');
const price = (amount) => `<b class="notranslate">$${amount}</b>`;

/* The offer on the agent pages. */
export const offerBand = () => `<section class="of-band" aria-labelledby="ofBand">
<div><h2 id="ofBand">${t('One membership opens all three niches', 'Una sola membresía abre los tres nichos', 'Uma única assinatura abre os três nichos')}</h2>
<ul><li>${offerTerms.niches()}</li><li>${offerTerms.usage()}</li><li>${offerTerms.bot()}</li></ul></div>
<div class="of-buy"><p class="pc-price">${price(offer.ALL_ACCESS_PRICE_USD)}<span>${t('/mo', '/mes', '/mês')}</span> <em>${t('+ usage', '+ uso', '+ uso')}</em></p>
${offerTimer()}
<p class="of-after">${offerTerms.after()}</p>
<a class="pc-btn of-live" href="/?checkout=allaccess">${startAllAccess()}</a>
<a class="pc-btn of-ended" href="/pricing">${t('See pricing', 'Ver precios', 'Ver preços')}</a></div>
</section>`;

/* All-Access is the only paid plan on sale until the offer ends. offer-timer.js marks the page
   when that happens: .of-live parts go away and .of-ended parts appear. Tests pin the amounts. */
export function pricingCards() {
  const enroll = () => t('Create account to enroll', 'Crea tu cuenta para inscribirte', 'Crie sua conta para assinar');
  const mo = () => t('/mo', '/mes', '/mês');
  const later = () => `<p class="pc-later of-live">${t('New memberships after February 28, 2027', 'Membresías nuevas después del 28 de febrero de 2027', 'Novas assinaturas depois de 28 de fevereiro de 2027')}</p>`;
  return `<div class="pc-grid" id="rvPricing">
<article class="pc pc-aa" data-plan="allaccess">
<div class="pc-limited">${t('Limited time only', 'Solo por tiempo limitado', 'Só por tempo limitado')}</div>
<h3>${t('All-Access', 'All-Access', 'All-Access')} <span class="pc-rec">${t('Recommended', 'Recomendado', 'Recomendado')}</span></h3>
<p class="pc-price">${price(offer.ALL_ACCESS_PRICE_USD)}<span>${mo()}</span> <em>${t('+ usage', '+ uso', '+ uso')}</em></p>
${offerTimer()}
<ul>
<li>${offerTerms.niches()}</li>
<li>${offerTerms.usage()}</li>
<li>${offerTerms.bot()}</li>
</ul>
<p class="of-after">${offerTerms.after()}</p>
<a class="pc-btn of-live" href="/?checkout=allaccess" data-rv-checkout>${startAllAccess()}</a>
<p class="pc-later of-ended">${ended()}</p>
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
<article class="pc pc-pro" data-plan="pro">
<h3>${t('Pro', 'Pro', 'Pro')}</h3>
<p class="pc-price">${price(offer.POST_TIMER_PLANS.pro)}<span>${mo()}</span></p>
${later()}
<ul>
<li>${t('Tools for one niche you choose: Real Estate, Trading or Ecommerce', "Herramientas para un nicho que tú eliges: Bienes Raíces, Comercio bursátil o Comercio electrónico", "Ferramentas para um nicho que você escolhe: Imóveis, Comércio no mercado ou Comércio eletrônico")}</li>
<li>${t('30% direct membership commissions', '30% de comisión directa por membresías', '30% de comissão direta por assinaturas')}</li>
<li>${t('Usage billed separately', 'El uso se cobra aparte', 'O uso é cobrado à parte')}</li>
</ul>
<a class="pc-btn of-ended" href="/?join=1" data-rv-auth="signup">${enroll()}</a>
</article>
<article class="pc pc-elite" data-plan="elite">
<h3>${t('Elite', 'Elite', 'Elite')}</h3>
<p class="pc-price">${price(offer.POST_TIMER_PLANS.elite)}<span>${mo()}</span></p>
${later()}
<ul>
<li>${t('Tools for all 3 niches, plus Business Automation', "Herramientas para los 3 nichos, más Automatización de negocios", "Ferramentas para os 3 nichos, mais Automação de negócios")}</li>
<li>${t('50% direct membership commissions', '50% de comisión directa por membresías', '50% de comissão direta por assinaturas')}</li>
<li>${t('Usage billed separately', 'El uso se cobra aparte', 'O uso é cobrado à parte')}</li>
</ul>
<a class="pc-btn of-ended" href="/?join=1" data-rv-auth="signup">${enroll()}</a>
</article>
</div>`;
}

export const copyTradingTerms = () => `<p>${t(
  'Copy trading with Trading Mastery costs the higher of $17 or 30% of that month’s copy-trading profit. Money Masteries’ share stops at $1,000,000 per student. The $10,000,000 figure is your own goal, not a promise. Trading can lose money, and results are not guaranteed.',
  "La copia de operaciones con Trading Mastery cuesta lo que sea mayor: $17 o el 30% de la ganancia de copia de operaciones de ese mes. La parte de Money Masteries se detiene en $1,000,000 por estudiante. La cifra de $10,000,000 es tu propia meta, no una promesa. El comercio bursátil puede perder dinero y los resultados no están garantizados.",
  "A cópia de operações com o Trading Mastery custa o que for maior: $17 ou 30% do lucro de cópia de operações daquele mês. A parte da Money Masteries para em $1,000,000 por aluno. O valor de $10,000,000 é a sua própria meta, não uma promessa. O comércio no mercado pode dar prejuízo e os resultados não são garantidos.")}</p>`;

/* Shared pieces for the public pages. `t(en, es, pt)` records the translation and
   returns the English text, so a page cannot contain a string without a translation. */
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

const join = () => t('Join Free', 'Únete gratis', 'Entrar grátis');

export const AGENTS = [
  { id: 'trading', href: '/trading-master/', name: () => t('Trading Master', 'Trading Master', 'Trading Master'), line: () => t('Setup, bot and trading desk', 'Configuración, bot y mesa de trading', 'Configuração, robô e mesa de trading') },
  { id: 'commerce', href: '/agents/commerce', name: () => t('Commerce Agent', 'Agente de Comercio', 'Agente de Comércio'), line: () => t('Products, numbers and content', 'Productos, números y contenido', 'Produtos, números e conteúdo') },
  { id: 'rei', href: '/agents/rei', name: () => t('REI Master', 'REI Master', 'REI Master'), line: () => t('Land, deals and investor packages', 'Terrenos, negocios y paquetes para inversionistas', 'Terrenos, negócios e pacotes para investidores') },
];

export function header(active = '') {
  const on = (id) => (active === id ? ' aria-current="page"' : '');
  return `<header class="rv-head" data-rv-head>
<a class="rv-logo" href="/" aria-label="Money Masteries"><img src="/assets/revamp/logo.png" width="40" height="40" alt=""><span class="notranslate">Money <b class="notranslate">Masteries</b></span></a>
<nav class="rv-nav" id="rvNav" aria-label="${t('Main', 'Principal', 'Principal')}">
<a class="rv-link" href="/academy"${on('academy')}>${t('Free Academy', 'Academia gratis', 'Academia grátis')}</a>
<div class="rv-dd"><button type="button" class="rv-link rv-dd-btn" aria-expanded="false" aria-controls="rvAgents"><span>${t('AI Agents', 'Agentes de IA', 'Agentes de IA')}</span><svg viewBox="0 0 12 8" width="11" height="8" aria-hidden="true"><path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
<div class="rv-dd-panel" id="rvAgents">
${AGENTS.map((a) => `<a href="${a.href}"${on(a.id)}><i class="rv-dot rv-dot-${a.id}" aria-hidden="true"></i><span><b>${a.name()}</b><small>${a.line()}</small></span></a>`).join('\n')}
</div></div>
<a class="rv-link" href="/pricing"${on('pricing')}>${t('Pricing', 'Precios', 'Preços')}</a>
<a class="rv-link" href="/community"${on('community')}>${t('Community', 'Comunidad', 'Comunidade')}</a>
<a class="rv-link rv-login" href="/?login=1" data-rv-auth="login">${t('Log in', 'Iniciar sesión', 'Entrar')}</a>
</nav>
<div class="rv-lang" role="group" aria-label="${t('Language', 'Idioma', 'Idioma')}"><button type="button" class="site-lang-btn active" data-l="en" aria-label="English">EN</button><button type="button" class="site-lang-btn" data-l="es" aria-label="Español">ES</button><button type="button" class="site-lang-btn" data-l="pt" aria-label="Português">PT</button></div>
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

export function page({ id, path, title, desc, theme, css, body, scheme = 'dark', foot = '', scripts = '' }) {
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
</head>
<body class="rv-page pg-${id}">
<a class="rv-skip" href="#main">${t('Skip to content', 'Ir al contenido', 'Ir para o conteúdo')}</a>
${header(id)}
<main id="main">
${body.trim()}
</main>
${footer(foot)}
<script src="/assets/revamp/i18n.js"></script>
<script src="/assets/revamp/site.js"></script>
${scripts ? scripts.trim() + '\n' : ''}</body>
</html>
`;
}

/* The four offers. Amounts and terms are fixed; tests compare them with the member billing page. */
export function pricingCards() {
  const enroll = () => t('Create account to enroll', 'Crea tu cuenta para inscribirte', 'Crie sua conta para assinar');
  const mo = () => t('/mo', '/mes', '/mês');
  return `<div class="pc-grid" id="rvPricing">
<article class="pc pc-aa" data-plan="allaccess">
<div class="pc-limited">${t('Limited time only', 'Solo por tiempo limitado', 'Só por tempo limitado')}</div>
<h3>${t('All-Access', 'All-Access', 'All-Access')} <span class="pc-rec">${t('Recommended', 'Recomendado', 'Recomendado')}</span></h3>
<p class="pc-price"><b class="notranslate">$17</b><span>${mo()}</span> <em>${t('+ usage', '+ uso', '+ uso')}</em></p>
<ul>
<li>${t('Every AI agent, tool and workspace', 'Todos los agentes de IA, herramientas y espacios de trabajo', 'Todos os agentes de IA, ferramentas e espaços de trabalho')}</li>
<li>${t('Trading Master, Commerce Agent and REI Master', 'Trading Master, Agente de Comercio y REI Master', 'Trading Master, Agente de Comércio e REI Master')}</li>
<li>${t('AI usage is billed separately based on what you use', 'El uso de IA se cobra aparte según lo que uses', 'O uso de IA é cobrado à parte conforme o que você usar')}</li>
</ul>
<a class="pc-btn" href="/?checkout=allaccess" data-rv-checkout>${t('Start All-Access', 'Empezar All-Access', 'Começar All-Access')}</a>
</article>
<article class="pc pc-free" data-plan="free">
<h3>${t('Free', 'Gratis', 'Grátis')}</h3>
<p class="pc-price"><b class="notranslate">$0</b></p>
<p class="pc-tag">${t('Always free', 'Siempre gratis', 'Sempre grátis')}</p>
<ul>
<li>${t('All lessons and courses', 'Todas las lecciones y cursos', 'Todas as aulas e cursos')}</li>
<li>${t('Community and live sessions', 'Comunidad y sesiones en vivo', 'Comunidade e sessões ao vivo')}</li>
<li>${t('Coaching from the Dr. Gainz AI Coach', 'Asesoría del Coach de IA Dr. Gainz', 'Orientação do Coach de IA Dr. Gainz')}</li>
</ul>
<a class="pc-btn" href="/?join=1" data-rv-auth="signup">${join()}</a>
</article>
<article class="pc pc-pro" data-plan="pro">
<h3>${t('Pro', 'Pro', 'Pro')}</h3>
<p class="pc-price"><b class="notranslate">$50</b><span>${mo()}</span></p>
<ul>
<li>${t('Tools for one niche you choose: Real Estate, Trading or Ecommerce', 'Herramientas para un nicho que tú eliges: Bienes Raíces, Trading o Ecommerce', 'Ferramentas para um nicho que você escolhe: Imóveis, Trading ou E-commerce')}</li>
<li>${t('30% direct membership commissions', '30% de comisión directa por membresías', '30% de comissão direta por assinaturas')}</li>
<li>${t('Usage billed separately', 'El uso se cobra aparte', 'O uso é cobrado à parte')}</li>
</ul>
<a class="pc-btn" href="/?join=1" data-rv-auth="signup">${enroll()}</a>
</article>
<article class="pc pc-elite" data-plan="elite">
<h3>${t('Elite', 'Elite', 'Elite')}</h3>
<p class="pc-price"><b class="notranslate">$97</b><span>${mo()}</span></p>
<ul>
<li>${t('Tools for all 3 niches, plus Business Automation', 'Herramientas para los 3 nichos, más Business Automation', 'Ferramentas para os 3 nichos, mais Business Automation')}</li>
<li>${t('50% direct membership commissions', '50% de comisión directa por membresías', '50% de comissão direta por assinaturas')}</li>
<li>${t('Usage billed separately', 'El uso se cobra aparte', 'O uso é cobrado à parte')}</li>
</ul>
<a class="pc-btn" href="/?join=1" data-rv-auth="signup">${enroll()}</a>
</article>
</div>`;
}

export const copyTradingTerms = () => `<p>${t(
  'Copy trading with Trading Master costs the higher of $17 or 30% of that month’s copy-trading profit. Money Masteries’ share stops at $1,000,000 per student. The $10,000,000 figure is your own goal, not a promise. Trading can lose money, and results are not guaranteed.',
  'El copy trading con Trading Master cuesta lo que sea mayor: $17 o el 30% de la ganancia de copy trading de ese mes. La parte de Money Masteries se detiene en $1,000,000 por estudiante. La cifra de $10,000,000 es tu propia meta, no una promesa. El trading puede perder dinero y los resultados no están garantizados.',
  'O copy trading com o Trading Master custa o que for maior: $17 ou 30% do lucro de copy trading daquele mês. A parte da Money Masteries para em $1,000,000 por aluno. O valor de $10,000,000 é a sua própria meta, não uma promessa. O trading pode dar prejuízo e os resultados não são garantidos.')}</p>`;

import { t, chip, header, footer, pricingCards, copyTradingTerms, academyLink } from '../lib.mjs';

const check = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const list = (items) => `<ul>${items.map((i) => `<li>${check}<span>${i}</span></li>`).join('')}</ul>`;

/* Each door previews the look of the page behind it. */
const art = {
  trading: '<svg viewBox="0 0 320 200" aria-hidden="true"><g stroke-width="2"><g stroke="#22c58b" fill="#22c58b"><path d="M34 92v66M82 70v62M154 52v58M226 34v60M274 18v56"/><path d="M27 108h14v36H27zM75 84h14v34H75zM147 66h14v30h-14zM219 48h14v30h-14zM267 30h14v28h-14z"/></g><g stroke="#f05263" fill="#f05263"><path d="M58 78v58M118 60v62M190 50v54"/><path d="M51 92h14v28H51zM111 76h14v30h-14zM183 62h14v28h-14z"/></g></g><path d="M20 160C80 130 130 120 180 96s90-46 130-70" fill="none" stroke="#6ea6ff" stroke-width="2" stroke-dasharray="4 6"/></svg>',
  commerce: '<svg viewBox="0 0 320 200" aria-hidden="true"><rect x="24" y="22" width="84" height="150" rx="14" fill="#ff2e7e"/><rect x="118" y="38" width="84" height="150" rx="14" fill="#c8f31d"/><rect x="212" y="22" width="84" height="150" rx="14" fill="#ff7a59"/><path d="m56 82 26 15-26 15z" fill="#fff"/><path d="m150 98 26 15-26 15z" fill="#1d1216"/><path d="m244 82 26 15-26 15z" fill="#fff"/><g fill="#fff" opacity=".85"><rect x="36" y="146" width="44" height="6" rx="3"/><rect x="224" y="146" width="44" height="6" rx="3"/></g><rect x="130" y="164" width="44" height="6" rx="3" fill="#1d1216"/></svg>',
  rei: '<svg viewBox="0 0 320 200" aria-hidden="true"><g fill="none" stroke="#2c5f8a" stroke-width="1.6"><path d="M18 40 120 22l34 60-28 54-94 14zM120 22l104-6 10 70-80-4M234 86l62 12-6 78-96 8-68-48M154 82l80 4M224 16l78 12-6 70"/><path d="M32 150 18 40M126 136l68 48" stroke-dasharray="5 5"/></g><path d="M154 82l80 4 4 46-44 18-68-14z" fill="#2f6b46" opacity=".85"/><path d="M196 92c-10 0-17 7-17 16 0 12 17 28 17 28s17-16 17-28c0-9-7-16-17-16z" fill="#f3e6cc"/><circle cx="196" cy="108" r="6" fill="#2f6b46"/></svg>',
};

/* A door name is two unbreakable parts, "REAL ESTATE" + "MASTERY", so a narrow door
   wraps it onto two even lines instead of splitting a word. */
const doorName = (name) => { const i = name.lastIndexOf(' '); return `<span class="hm-door-name notranslate"><span>${name.slice(0, i)}</span> <span>${name.slice(i + 1)}</span></span>`; };

const agents = [
  { id: 'trading', href: '/trading-master/', name: () => t('Trading Mastery', 'Trading Mastery', 'Trading Mastery'),
    text: () => t('Trading Mastery v.1.0 (Genio) is an order-flow trading bot in Demo / paper-validation mode. A guided setup takes you from sign-up to your own account, your trading bot and the Master Control Center.', "Trading Mastery v.1.0 (Genio) es un bot de comercio bursátil de flujo de órdenes en modo Demo / validación en simulado. Una configuración guiada te lleva del registro a tu propia cuenta, tu bot de comercio bursátil y el Centro de Control Maestro.", "Trading Mastery v.1.0 (Genio) é um robô de comércio no mercado de fluxo de ordens em modo Demo / validação em simulado. Uma configuração guiada leva você do cadastro à sua própria conta, ao seu robô de comércio no mercado e à Central de Controle Mestre."),
    bullets: () => [
      t('Guided setup, one question at a time', 'Configuración guiada, una pregunta a la vez', 'Configuração guiada, uma pergunta por vez'),
      t('Reviews chart and order-flow screenshots', 'Revisa capturas de gráficos y flujo de órdenes', 'Analisa capturas de gráficos e fluxo de ordens'),
      t('Paper trading comes before live trading', 'Primero se practica en simulado, después en real', 'Primeiro a simulação, depois a conta real'),
      t('Risk limits and a stop-everything switch', 'Límites de riesgo y un botón para detener todo', 'Limites de risco e um botão para parar tudo')],
    go: () => t('Open Trading Mastery', 'Abrir Trading Mastery', 'Abrir Trading Mastery') },
  { id: 'commerce', href: '/agents/commerce', name: () => t('Ecommerce Mastery', 'Ecommerce Mastery', 'Ecommerce Mastery'),
    text: () => t('Finds products people are buying, checks the numbers, drafts product videos and listings, and tracks what’s working.', 'Encuentra productos que la gente está comprando, revisa los números, prepara borradores de videos y publicaciones, y mide lo que funciona.', 'Encontra produtos que as pessoas estão comprando, confere os números, prepara rascunhos de vídeos e anúncios e acompanha o que funciona.'),
    bullets: () => [
      t('Store, listing and launch drafts', 'Borradores de tienda, publicaciones y lanzamiento', 'Rascunhos de loja, anúncios e lançamento'),
      t('Margin and landed-cost checks', 'Revisión de margen y costo total', 'Checagem de margem e custo total'),
      t('Experiment log for hooks and offers', 'Registro de pruebas de ganchos y ofertas', 'Registro de testes de ganchos e ofertas'),
      t('You approve before anything is published', 'Tú apruebas antes de publicar algo', 'Você aprova antes de publicar qualquer coisa')],
    go: () => t('See Ecommerce Mastery', 'Ver Ecommerce Mastery', 'Ver Ecommerce Mastery') },
  { id: 'rei', href: '/agents/rei', name: () => t('REAL ESTATE MASTERY', 'REAL ESTATE MASTERY', 'REAL ESTATE MASTERY'),
    text: () => t('Finds land and property opportunities, runs the deal numbers, builds investor-ready project packages and organizes investor outreach for your review.', 'Encuentra oportunidades de terrenos y propiedades, calcula los números del negocio, arma paquetes de proyecto para inversionistas y organiza los contactos para que tú los revises.', 'Encontra oportunidades de terrenos e imóveis, calcula os números do negócio, monta pacotes de projeto para investidores e organiza os contatos para a sua revisão.'),
    bullets: () => [
      t('Deal analyzer and public records', 'Analizador de negocios y registros públicos', 'Analisador de negócios e registros públicos'),
      t('Surplus funds program finder', 'Buscador de programas de fondos excedentes', 'Buscador de programas de fundos excedentes'),
      t('Project concepts and pitch books', 'Conceptos de proyecto y presentaciones', 'Conceitos de projeto e apresentações'),
      t('Outreach drafts wait for your approval', 'Los mensajes esperan tu aprobación', 'As mensagens esperam a sua aprovação')],
    go: () => t('See REAL ESTATE MASTERY', 'Ver REAL ESTATE MASTERY', 'Ver o REAL ESTATE MASTERY') },
];

export const top = () => `${header('home')}
<div id="main" role="main" class="hm">
<section class="hm-hero">
<h1><span>${t('Learn for free.', 'Aprende gratis.', 'Aprenda de graça.')}</span> <em>${t('Let AI agents do the work.', 'Deja que los agentes de IA hagan el trabajo.', 'Deixe os agentes de IA fazerem o trabalho.')}</em></h1>
<p class="hm-sub">${t('Free lessons, free community, free coaching from Dr. Gainz. When you’re ready, switch on AI agents that research, prepare and run the work with you.', 'Lecciones gratis, comunidad gratis y asesoría gratis de Dr. Gainz. Cuando estés listo, activa agentes de IA que investigan, preparan y llevan el trabajo contigo.', 'Aulas grátis, comunidade grátis e orientação grátis do Dr. Gainz. Quando estiver pronto, ative agentes de IA que pesquisam, preparam e tocam o trabalho com você.')}</p>
<p class="hm-cta"><a class="hm-btn hm-btn-gold" href="/?join=1" data-rv-auth="signup">${t('Join Free', 'Únete gratis', 'Entrar grátis')}</a><a class="hm-btn" href="#agents">${t('Meet the AI Agents', 'Conoce a los agentes de IA', 'Conheça os agentes de IA')}</a></p>
<p class="hm-fine">${t('Results are not guaranteed.', 'Los resultados no están garantizados.', 'Os resultados não são garantidos.')}</p>
<div class="hm-doors">
${agents.map((a) => `<a class="hm-door hm-door-${a.id}" href="${a.href}"><span class="hm-door-art">${art[a.id]}</span>${doorName(a.name())}</a>`).join('\n')}
</div>
<div class="hm-motion" data-motion-slot></div>
</section>

<section class="hm-split" id="free">
<h2>${t('Free education. Paid AI agents.', 'Educación gratis. Agentes de IA de pago.', 'Educação grátis. Agentes de IA pagos.')}</h2>
<div class="hm-split-grid">
<div class="hm-free"><h3>${t('Always free', 'Siempre gratis', 'Sempre grátis')}</h3>
${list([
    t('Courses: Day Trading, Real Estate Wholesaling, E-Commerce, Affiliate Fast Track', "Cursos: Operaciones intradía, Cesión de contratos inmobiliarios, Comercio electrónico, Ruta Rápida de Afiliados", "Cursos: Operações intradiárias, Cessão de contratos imobiliários, Comércio eletrônico, Trilha Rápida de Afiliados"),
    t('Community and live sessions', 'Comunidad y sesiones en vivo', 'Comunidade e sessões ao vivo'),
    t('Dr. Gainz AI Coach, any time', "Asesor de IA Dr. Gainz, a cualquier hora", "Orientador de IA Dr. Gainz, a qualquer hora"),
    t('Genie, your setup guide', 'Genio, tu guía para empezar', 'Genie, seu guia para começar')])}
${academyLink('hm-more', t('Open the Academy', 'Abrir la Academia', 'Abrir a Academia'))}</div>
<div class="hm-paid"><h3>${t('Paid: AI agents and tools', 'De pago: agentes de IA y herramientas', 'Pago: agentes de IA e ferramentas')}</h3>
${list([
    t('Trading Mastery, Ecommerce Mastery and REAL ESTATE MASTERY', 'Trading Mastery, Ecommerce Mastery y REAL ESTATE MASTERY', 'Trading Mastery, Ecommerce Mastery e REAL ESTATE MASTERY'),
    t('Creative Studio and the other tools', "Estudio creativo y las demás herramientas", "Estúdio criativo e as outras ferramentas"),
    t('$17 a month plus usage with All-Access', '$17 al mes más uso con All-Access', '$17 por mês mais uso com All-Access'),
    t('AI usage is billed separately based on what you use', 'El uso de IA se cobra aparte según lo que uses', 'O uso de IA é cobrado à parte conforme o que você usar')])}
<a class="hm-more" href="/pricing">${t('See pricing', 'Ver precios', 'Ver preços')}</a></div>
</div>
</section>

<section class="hm-agents" id="agents">
<h2>${t('Meet the AI agents', 'Conoce a los agentes de IA', 'Conheça os agentes de IA')}</h2>
<p class="hm-lead">${t('Each one is in preview. Their pages say what works today and what is still planned.', 'Cada uno está en vista previa. Sus páginas dicen qué funciona hoy y qué sigue planeado.', 'Cada um está em prévia. As páginas dizem o que funciona hoje e o que ainda está planejado.')}</p>
${agents.map((a) => `<article class="hm-agent hm-agent-${a.id}">
<div class="hm-agent-art">${art[a.id]}</div>
<div class="hm-agent-copy">${chip('preview')}<h3>${a.name()}</h3><p>${a.text()}</p>
${list(a.bullets())}
<a class="hm-agent-go" href="${a.href}">${a.go()}</a></div>
</article>`).join('\n')}
</section>

<section class="hm-how" id="how">
<h2>${t('How it works', 'Cómo funciona', 'Como funciona')}</h2>
<ol>
<li><b>${t('Join free', 'Únete gratis', 'Entre grátis')}</b><span>${t('An account costs nothing and needs no card.', 'La cuenta no cuesta nada y no pide tarjeta.', 'A conta não custa nada e não pede cartão.')}</span></li>
<li><b>${t('Learn the free lessons', 'Toma las lecciones gratis', 'Faça as aulas grátis')}</b><span>${t('Short chapters, each with one action to finish.', 'Capítulos cortos, cada uno con una acción para completar.', 'Capítulos curtos, cada um com uma ação para concluir.')}</span></li>
<li><b>${t('Turn on an AI agent when you want help', 'Activa un agente de IA cuando quieras ayuda', 'Ative um agente de IA quando quiser ajuda')}</b><span>${t('Pick one agent or open them all with All-Access.', 'Elige un agente o ábrelos todos con All-Access.', 'Escolha um agente ou abra todos com All-Access.')}</span></li>
<li><b>${t('You approve what the agent does', 'Tú apruebas lo que hace el agente', 'Você aprova o que o agente faz')}</b><span>${t('Drafts wait for you. You stay in control.', 'Los borradores te esperan. Tú tienes el control.', 'Os rascunhos esperam por você. O controle é seu.')}</span></li>
</ol>
</section>

<section class="hm-pricing" id="secPricing">
<h2>${t('Every course is free. Memberships unlock the AI agents.', 'Todos los cursos son gratis. Las membresías desbloquean los agentes de IA.', 'Todos os cursos são grátis. As assinaturas liberam os agentes de IA.')}</h2>
${pricingCards()}
<div class="hm-terms">${copyTradingTerms()}</div>
</section>

<section class="hm-genie" id="genie">
<h2>${t('Not sure where to start? Ask Genie.', '¿No sabes por dónde empezar? Pregúntale a Genio.', 'Não sabe por onde começar? Pergunte ao Genie.')}</h2>
<p class="hm-lead">${t('Genie is a free guide. Answer four quick questions and get a first step.', 'Genio es una guía gratis. Responde cuatro preguntas rápidas y recibe un primer paso.', 'Genie é um guia grátis. Responda a quatro perguntas rápidas e receba um primeiro passo.')}</p>
</section>
</div>`;

export const bottom = (authBox) => `<div class="hm">
<section class="hm-community" id="community">
<div><h2>${t('Learn next to other people', 'Aprende junto a otras personas', 'Aprenda junto com outras pessoas')}</h2>
<p class="hm-lead">${t('The community is free, and so are the live sessions. Discord and WhatsApp groups open here as soon as their invite links are ready.', 'La comunidad es gratis, y las sesiones en vivo también. Los grupos de Discord y WhatsApp se abren aquí en cuanto estén listos los enlaces de invitación.', 'A comunidade é grátis, e as sessões ao vivo também. Os grupos de Discord e WhatsApp abrem aqui assim que os links de convite estiverem prontos.')}</p>
<p class="hm-soon"><span><b class="notranslate">Discord</b> ${chip('soon')}</span><span><b class="notranslate">WhatsApp</b> ${chip('soon')}</span></p>
<a class="hm-more" href="/community">${t('See the community', 'Ver la comunidad', 'Ver a comunidade')}</a></div>
<div class="hm-join" id="join">
<h2>${t('Create your free account', 'Crea tu cuenta gratis', 'Crie sua conta grátis')}</h2>
<p class="hm-auth-note" id="rvAuthNote" role="status" hidden></p>
${authBox}
</div>
</section>
</div>
${footer()}`;

/* Signed-in home: the same three doors, inside the member app. Commerce and REI open
   their member screens; the address still works when opened in a new tab. */
const memberDoors = { trading: { href: '/trading-master/' }, commerce: { href: '/dashboard?view=mystoremaster', screen: 'mystoremaster' }, rei: { href: '/dashboard?view=reimaster', screen: 'reimaster' } };
export const member = () => `<section class="hm mm-niches" id="mmNiches" aria-labelledby="mmNichesTitle">
<div class="hm-hero mm-niches-hero">
<h1 id="mmNichesTitle"><span>${t('Choose your niche.', 'Elige tu nicho.', 'Escolha seu nicho.')}</span> <em>${t('Let AI agents do the work.', 'Deja que los agentes de IA hagan el trabajo.', 'Deixe os agentes de IA fazerem o trabalho.')}</em></h1>
<p class="hm-sub">${t('Trading, ecommerce or real estate. Open one to get started.', "Comercio bursátil, comercio electrónico o bienes raíces. Abre uno para empezar.", "Comércio no mercado, comércio eletrônico ou imóveis. Abra um para começar.")}</p>
<div class="hm-doors">
${agents.map((a) => { const d = memberDoors[a.id]; return `<a class="hm-door hm-door-${a.id}" href="${d.href}"${d.screen ? ` data-mm-action="navigate" data-route="${d.screen}"` : ''}><span class="hm-door-art">${art[a.id]}</span>${doorName(a.name())}</a>`; }).join('\n')}
</div>
</div>
</section>`;

import { LEGAL_I18N, LEGAL_NOTE } from '../legal-i18n.mjs';
import { t, chip, page, pricingCards, offerTerms, offerLine, usageFinePrint, copyTradingTerms, CONTACT, OFFER_SCRIPT, ENROLL_SCRIPT, BILLING_PANEL_SCRIPT } from '../lib.mjs';

const join = () => t('Join Free', 'Únete gratis', 'Entrar grátis');

/* ── Academy (/academy): notebook, yellow and ink ─────────────────────────────── */
const courses = [
  { key: 'stocks', tone: 'a', name: () => t('Day Trading', "Operaciones intradía", "Operações intradiárias"), chapters: [
    ['Why Day Trading Works', "Por Qué Funcionan las operaciones intradía", "Por Que as Operações Intradiárias Funcionam"],
    ['Activate Your Broker Accounts', 'Activa Tus Cuentas de Bróker', 'Ative Suas Contas de Corretora'],
    ['TradingView, Charts & Indicators', 'TradingView, Gráficos e Indicadores', 'TradingView, Gráficos e Indicadores'],
    ['Support, Resistance & Volume', 'Soporte, Resistencia y Volumen', 'Suporte, Resistência e Volume'],
    ['Your First Strategy: The Pullback', "Tu Primera Estrategia: El Retroceso", 'Sua Primeira Estratégia: O Pullback'],
    ['Risk Management', 'Gestión de Riesgo', 'Gestão de Risco'],
    ['The Trading Plan & Journal', "El Plan de Comercio bursátil y el Diario", "O Plano de Comércio no mercado e o Diário"],
    ['Going Live, Small & Steady', 'En Vivo, Pequeño y Constante', 'Ao Vivo, Pequeno e Constante'],
    ['Prop Firm Funding', "Fondeo con Firmas de Comercio bursátil", 'Financiamento com Mesas Proprietárias']] },
  { key: 'wholesale', tone: 'b', name: () => t('Real Estate Wholesaling', "Cesión de contratos inmobiliarios", "Cessão de contratos imobiliários"), chapters: [
    ['What Wholesaling Really Is', "Qué Es Realmente la cesión de contratos", "O Que É Realmente a cessão de contratos"],
    ['Learn the MAO Formula', 'Aprende la Fórmula MAO', 'Aprenda a Fórmula MAO'],
    ['Find Your First Motivated Seller', 'Encuentra Tu Primer Vendedor Motivado', 'Encontre Seu Primeiro Vendedor Motivado'],
    ['Contacting Sellers Without Fear', 'Contacta Vendedores Sin Miedo', 'Contate Vendedores Sem Medo'],
    ['Lock It Under Contract', 'Asegúralo Bajo Contrato', 'Garanta Sob Contrato'],
    ['Build Your Cash Buyers List', 'Construye Tu Lista de Compradores', 'Monte Sua Lista de Compradores'],
    ['Assign and Close', 'Asigna y Cierra', 'Ceda e Feche']] },
  { key: 'dropshipping', tone: 'c', name: () => t('E-Commerce', "Comercio electrónico", "Comércio eletrônico"), chapters: [
    ['Start Your Shopify Store', 'Lanza Tu Tienda Shopify', 'Lance Sua Loja Shopify'],
    ['Set Up Your First Product', 'Configura Tu Primer Producto', 'Configure Seu Primeiro Produto'],
    ['Store Design That Converts', 'Diseño Que Convierte', 'Design de Loja Que Converte'],
    ['Your First Organic Traffic', 'Tu Primer Tráfico Orgánico', 'Seu Primeiro Tráfego Orgânico'],
    ['Paid Ads Without Burning Cash', 'Anuncios Pagados Sin Quemar Dinero', 'Anúncios Pagos Sem Queimar Dinheiro'],
    ['Fulfillment, Service & Scaling', 'Cumplimiento, Servicio y Escala', 'Entrega, Atendimento e Escala']] },
  { key: 'affiliate', tone: 'd', name: () => t('Affiliate Fast Track', 'Ruta Rápida de Afiliados', 'Trilha Rápida de Afiliados'), chapters: [
    ['How Sharing Works', 'Cómo Funciona Compartir', 'Como Funciona Compartilhar'],
    ['Know What You Are Sharing', 'Conoce Lo Que Compartes', 'Saiba O Que Você Compartilha'],
    ['Your First Ten Conversations', 'Tus Primeras Diez Conversaciones', 'Suas Primeiras Dez Conversas'],
    ['Honest Content That Helps', 'Contenido Honesto Que Ayuda', 'Conteúdo Honesto Que Ajuda'],
    ['Support the People You Invite', 'Apoya a Quienes Invitas', 'Apoie Quem Você Convida'],
    ['Your 30-Day Practice Plan', 'Tu Plan de Práctica de 30 Días', 'Seu Plano de Prática de 30 Dias']] },
];

const academy = () => page({
  id: 'academy', path: '/academy', css: 'academy', theme: '#ffd84d', scheme: 'light',
  title: ['Academy | Money Masteries', 'Academia | Money Masteries', 'Academia | Money Masteries'],
  desc: ['Every Money Masteries course is free: day trading, real estate wholesaling, e-commerce and the Affiliate Fast Track.', "Todos los cursos de Money Masteries son gratis: operaciones intradía, cesión de contratos inmobiliarios, comercio electrónico y la Ruta Rápida de Afiliados.", "Todos os cursos da Money Masteries são grátis: operações intradiárias, cessão de contratos imobiliários, comércio eletrônico e a Trilha Rápida de Afiliados."],
  body: `<section class="ac-hero"><div>
<h1>${t('Every lesson is free. All of them.', 'Todas las lecciones son gratis. Todas.', 'Todas as aulas são grátis. Todas.')}</h1>
<p>${t('Four courses, 28 short chapters, and a coach who answers in English, Spanish or Portuguese. You need a free account, not a card.', "Cuatro cursos, 28 capítulos cortos y un asesor que responde en inglés, español o portugués. Necesitas una cuenta gratis, no una tarjeta.", "Quatro cursos, 28 capítulos curtos e um orientador que responde em inglês, espanhol ou português. Você precisa de uma conta grátis, não de um cartão.")}</p>
<a class="ac-btn" href="/?join=1">${t('Start learning free', 'Empieza a aprender gratis', 'Comece a aprender grátis')}</a></div>
<div class="ac-card-stack" aria-hidden="true"><i></i><i></i><svg viewBox="0 0 260 180"><path d="M20 140h220" stroke="#14213d" stroke-width="3"/><path d="m20 120 46-32 38 18 52-52 34 20 50-46" fill="none" stroke="#e5484d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="156" cy="54" r="9" fill="#ffd84d" stroke="#14213d" stroke-width="3"/><path d="M150 40c-8-18 12-30 24-20" fill="none" stroke="#14213d" stroke-width="2.5" stroke-linecap="round"/></svg></div>
</section>
<section class="ac-courses">
<h2>${t('Open a course and look inside', 'Abre un curso y mira por dentro', 'Abra um curso e veja por dentro')}</h2>
${courses.map((c, i) => `<details class="ac-course ac-${c.tone}"${i === 0 ? ' open' : ''}><summary><h3>${c.name()}</h3><span class="ac-count"><b class="notranslate">${c.chapters.length}</b> <span>${t('chapters', 'capítulos', 'capítulos')}</span></span></summary>
<ol>${c.chapters.map((x) => `<li>${t(...x)}</li>`).join('')}</ol></details>`).join('\n')}
</section>
<section class="ac-gate">
<div><h2>${t('You unlock a chapter by doing something', 'Desbloqueas un capítulo haciendo algo', 'Você libera um capítulo fazendo algo')}</h2>
<p>${t('Each chapter ends with one action: mark a chart, run a deal formula, write a product page. Finish it and the next chapter opens. Paying never opens a chapter.', 'Cada capítulo termina con una acción: marcar un gráfico, calcular un negocio, escribir una página de producto. Complétala y se abre el siguiente. Pagar nunca abre un capítulo.', 'Cada capítulo termina com uma ação: marcar um gráfico, calcular um negócio, escrever uma página de produto. Conclua e o próximo se abre. Pagar nunca abre um capítulo.')}</p></div>
<div><h2>${t('Stuck? Ask the Dr. Gainz AI Coach', "¿Te trabaste? Pregúntale al Asesor de IA Dr. Gainz", "Travou? Pergunte ao Orientador de IA Dr. Gainz")}</h2>
<p>${t('Coaching is free too. It is an AI coach, so check important facts and speak to a licensed professional before you put money at risk.', "La asesoría también es gratis. Es un asesor de IA, así que verifica los datos importantes y habla con un profesional con licencia antes de arriesgar dinero.", "A orientação também é grátis. É um orientador de IA, então confira os dados importantes e fale com um profissional licenciado antes de arriscar dinheiro.")}</p></div>
</section>
<section class="ac-end"><h2>${t('Want help doing the work?', '¿Quieres ayuda con el trabajo?', 'Quer ajuda com o trabalho?')}</h2>
<p>${t('That is what the paid AI agents are for. The lessons stay free either way.', 'Para eso están los agentes de IA de pago. Las lecciones siguen siendo gratis en cualquier caso.', 'Para isso existem os agentes de IA pagos. As aulas continuam grátis de qualquer forma.')}</p>
<a class="ac-btn" href="/?join=1">${join()}</a><a class="ac-link" href="/#agents">${t('Meet the AI Agents', 'Conoce a los agentes de IA', 'Conheça os agentes de IA')}</a></section>`,
});

/* ── Community: indigo and chat bubbles ─────────────────────────────────── */
/* community-links.js reads the live MM_*_INVITE values and opens a channel once its invite is set.
   It loads before site.js, which then translates the rest of the page. */
const community = (linksScript) => page({
  id: 'community', path: '/community', css: 'community', theme: '#2a1f6b', scripts: [linksScript],
  title: ['Community | Money Masteries', 'Comunidad | Money Masteries', 'Comunidade | Money Masteries'],
  desc: ['The Money Masteries community and live sessions are free. Ask questions, share progress and learn with other members.', 'La comunidad y las sesiones en vivo de Money Masteries son gratis. Haz preguntas, comparte tu avance y aprende con otros miembros.', 'A comunidade e as sessões ao vivo da Money Masteries são grátis. Faça perguntas, compartilhe seu progresso e aprenda com outros membros.'],
  body: `<section class="co-hero">
<h1>${t('You don’t have to learn alone', 'No tienes que aprender a solas', 'Você não precisa aprender sem companhia')}</h1>
<p>${t('Ask a question, post what you finished this week, or just read along. The community is free for every member.', 'Haz una pregunta, publica lo que terminaste esta semana o solo lee. La comunidad es gratis para todos los miembros.', 'Faça uma pergunta, publique o que terminou esta semana ou apenas leia. A comunidade é grátis para todos os membros.')}</p>
<a class="co-btn" href="/?join=1">${join()}</a>
</section>
<section class="co-rooms">
<article class="co-bubble co-feed"><h2>${t('Member feed', 'Muro de miembros', 'Mural dos membros')}</h2>${chip('live')}<p>${t('Open now, inside your free account. Post an update or answer someone else’s question.', 'Abierto ahora, dentro de tu cuenta gratis. Publica un avance o responde la pregunta de alguien más.', 'Aberto agora, dentro da sua conta grátis. Publique uma novidade ou responda à pergunta de alguém.')}</p><a href="/?login=1&amp;view=communitymaster">${t('Open the feed', 'Abrir el muro', 'Abrir o mural')}</a></article>
<article class="co-bubble co-discord" id="discord" data-soon="discord"><h2 class="notranslate">Discord</h2>${chip('soon')}<p>${t('Channels for each subject.', 'Canales para cada tema.', 'Canais para cada assunto.')} <span data-soon-note>${t('The invite link goes here when the server is ready.', 'El enlace de invitación irá aquí cuando el servidor esté listo.', 'O link de convite ficará aqui quando o servidor estiver pronto.')}</span></p></article>
<article class="co-bubble co-telegram" id="telegram" data-soon="telegram"><h2 class="notranslate">Telegram</h2>${chip('soon')}<p>${t('Group chat and news from the team.', 'Chat en grupo y novedades del equipo.', 'Conversa em grupo e novidades da equipe.')} <span data-soon-note>${t('The invite link goes here when the group is ready.', 'El enlace de invitación irá aquí cuando el grupo esté listo.', 'O link de convite ficará aqui quando o grupo estiver pronto.')}</span></p></article>
<article class="co-bubble co-whatsapp" id="whatsapp" data-soon="whatsapp"><h2 class="notranslate">WhatsApp</h2>${chip('soon')}<p>${t('Quick reminders and announcements on your phone.', 'Recordatorios y avisos rápidos en tu teléfono.', 'Lembretes e avisos rápidos no seu celular.')} <span data-soon-note>${t('The invite link goes here when the group is ready.', 'El enlace de invitación irá aquí cuando el grupo esté listo.', 'O link de convite ficará aqui quando o grupo estiver pronto.')}</span></p></article>
<article class="co-bubble co-live"><h2>${t('Live sessions', 'Sesiones en vivo', 'Sessões ao vivo')}</h2><p>${t('Live sessions are free. Dates appear in your account when a session is scheduled. None is listed here until it is real.', 'Las sesiones en vivo son gratis. Las fechas aparecen en tu cuenta cuando hay una sesión programada. Aquí no se anuncia ninguna hasta que sea real.', 'As sessões ao vivo são grátis. As datas aparecem na sua conta quando há uma sessão marcada. Nenhuma é anunciada aqui até ser real.')}</p></article>
</section>
<section class="co-rules"><h2>${t('Three house rules', 'Tres reglas de la casa', 'Três regras da casa')}</h2>
<ul><li>${t('Be kind to beginners. Everyone here was one.', 'Trata bien a quien empieza. Todos empezamos alguna vez.', 'Seja gentil com quem está começando. Todo mundo já começou um dia.')}</li>
<li>${t('No income promises, no “guaranteed” anything.', 'Sin promesas de ingresos ni nada “garantizado”.', 'Sem promessas de renda, sem nada “garantido”.')}</li>
<li>${t('Never share passwords, keys or wallet phrases.', 'Nunca compartas contraseñas, claves ni frases de billetera.', 'Nunca compartilhe senhas, chaves ou frases de carteira.')}</li></ul></section>`,
});

/* ── Pricing: deep teal with the gold card ──────────────────────────────── */
/* The 5-step guided enrollment mounts in #mmGuidedEnrollment (?enrollStep=1..5 opens any step).
   ?view=billing shows the Billing & Usage panel in preview instead. */
const pricing = () => page({
  id: 'pricing', path: '/pricing', css: 'pricing-page', theme: '#071a1c',
  styles: ['/assets/revamp/guided-enrollment.css', '/assets/revamp/usage-billing-panel.css'],
  scripts: [OFFER_SCRIPT, ENROLL_SCRIPT, BILLING_PANEL_SCRIPT],
  title: ['Pricing | Money Masteries', 'Precios | Money Masteries', 'Preços | Money Masteries'],
  desc: ['Every course is free. All-Access is $17/month + usage — full access to everything. Cancel anytime.', 'Todos los cursos son gratis. All-Access cuesta $17 al mes + uso — acceso completo a todo. Cancela cuando quieras.', 'Todos os cursos são grátis. O All-Access custa $17/mês + uso — acesso completo a tudo. Cancele quando quiser.'],
  body: `<section class="pr-hero"><h1>${t('$17/month + usage. Full access to everything.', '$17 al mes + uso. Acceso completo a todo.', '$17/mês + uso. Acesso completo a tudo.')}</h1>
<p class="pr-line">${offerLine()}</p>
<p>${t('Every course, the community and coaching stay free. The $17/month membership opens Real Estate Mastery, Ecommerce Mastery, Trading Mastery and every AI agent. On top of that, you only pay for the AI usage you actually use. Cancel anytime.', 'Todos los cursos, la comunidad y la asesoría siguen siendo gratis. La membresía de $17 al mes abre Real Estate Mastery, Ecommerce Mastery, Trading Mastery y todos los agentes de IA. Además, solo pagas por el uso de IA que realmente usas. Cancela cuando quieras.', 'Todos os cursos, a comunidade e a orientação continuam grátis. A assinatura de $17/mês abre Real Estate Mastery, Ecommerce Mastery, Trading Mastery e todos os agentes de IA. Além disso, você só paga pelo uso de IA que realmente usar. Cancele quando quiser.')}</p>
<p class="pc-fine">${usageFinePrint()}</p></section>
<section class="pr-enroll" id="enroll" aria-label="${t('Guided enrollment', 'Inscripción guiada', 'Inscrição guiada')}"><div id="mmGuidedEnrollment" data-guided-enrollment></div></section>
<section class="pr-billing" id="billing" aria-label="${t('Billing & Usage', 'Facturación y Uso', 'Cobrança e Uso')}" hidden><div id="mmUsageBillingPanel" data-usage-billing-panel></div></section>
<section class="pr-plans">${pricingCards()}</section>
<section class="pr-notes">
<div><h2>${t('How usage billing works', 'Cómo se cobra el uso', 'Como o uso é cobrado')}</h2><p><span>${offerTerms.usage()}</span> <span>${t('Lessons, calculators and course playback are never metered.', 'Las lecciones, calculadoras y videos de los cursos nunca se miden.', 'Aulas, calculadoras e vídeos dos cursos nunca são medidos.')}</span></p></div>
<div><h2>${t('Trading Bot billing', 'Cobro del bot de comercio bursátil', 'Cobrança do robô de comércio no mercado')}</h2><p>${t('For the first 30 days after you activate the Trading Bot, you pay for usage only. Starting 30 days after activation, an additional monthly custom charge applies. The amount follows the terms agreed with you, and it is charged at most once a month.', 'Durante los primeros 30 días después de activar el bot de comercio bursátil, solo pagas el uso. A partir de los 30 días de la activación, se suma un cargo mensual personalizado. El monto sigue los términos acordados contigo y se cobra como máximo una vez al mes.', 'Nos primeiros 30 dias após ativar o robô de comércio no mercado, você paga só o uso. A partir de 30 dias após a ativação, soma-se uma cobrança mensal personalizada. O valor segue os termos combinados com você e é cobrado no máximo uma vez por mês.')}</p></div>
<div><h2>${t('Copy trading', 'Copia de operaciones', 'Cópia de operações')}</h2>${copyTradingTerms()}</div>
<div><h2>${t('Cancel anytime', 'Cancela cuando quieras', 'Cancele quando quiser')}</h2><p>${t('Cancel your $17/month membership anytime in Billing & Usage. It stops renewing, and you keep access until the end of the month you already paid for. Any usage not yet billed is charged when the membership ends.', 'Cancela tu membresía de $17 al mes cuando quieras en Facturación y Uso. Deja de renovarse y conservas el acceso hasta el final del mes que ya pagaste. El uso que aún no se haya cobrado se cobra cuando termina la membresía.', 'Cancele sua assinatura de $17/mês quando quiser em Cobrança e Uso. Ela deixa de renovar e você mantém o acesso até o fim do mês que já pagou. O uso ainda não cobrado é cobrado quando a assinatura termina.')}</p></div>
</section>`,
});

/* ── Legal ──────────────────────────────────────────────────────────────── */
const legal = (policies) => page({
  id: 'legal', path: '/legal', css: 'legal', theme: '#f7f6f3', scheme: 'light',
  title: ['Legal | Money Masteries', 'Legal | Money Masteries', 'Jurídico | Money Masteries'],
  desc: ['Terms, Refund Policy, Earnings Disclaimer and Disclaimer for Money Masteries.', 'Términos, Política de reembolso, Aviso sobre ingresos y Aviso legal de Money Masteries.', 'Termos, Política de reembolso, Aviso sobre ganhos e Aviso legal da Money Masteries.'],
  body: `<section class="lg"><h1>${t('Policies', 'Políticas', 'Políticas')}</h1>
<p>${t('These policies are published in English.', LEGAL_NOTE.es, LEGAL_NOTE.pt)}</p>
${Object.entries(policies).map(([id, p]) => `<article id="${id}">${[['en', p], ['es', LEGAL_I18N.es[id]], ['pt', LEGAL_I18N.pt[id]]].filter(([, v]) => v).map(([code, v]) => `<div class="lg-policy notranslate" lang="${code}"><h2>${v.t}</h2>${v.h.replaceAll(CONTACT, `<a href="mailto:${CONTACT}">${CONTACT}</a>`)}</div>`).join('')}</article>`).join('\n')}</section>`,
});

export default { academy, community, pricing, legal };

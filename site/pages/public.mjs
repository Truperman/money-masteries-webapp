import { LEGAL_I18N, LEGAL_NOTE } from '../legal-i18n.mjs';
import { t, chip, page, pricingCards, offerTerms, copyTradingTerms, CONTACT, OFFER_SCRIPT } from '../lib.mjs';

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
const pricing = () => page({
  id: 'pricing', path: '/pricing', css: 'pricing-page', scripts: [OFFER_SCRIPT], theme: '#071a1c',
  title: ['Pricing | Money Masteries', 'Precios | Money Masteries', 'Preços | Money Masteries'],
  desc: ['Every course is free. All-Access opens all three niches for $17 a month plus usage. After February 28, 2027, new memberships are $50 and $100 a month.', 'Todos los cursos son gratis. All-Access abre los tres nichos por $17 al mes más uso. Después del 28 de febrero de 2027, las membresías nuevas cuestan $50 y $100 al mes.', 'Todos os cursos são grátis. O All-Access abre os três nichos por $17 por mês mais uso. Depois de 28 de fevereiro de 2027, as novas assinaturas custam $50 e $100 por mês.'],
  body: `<section class="pr-hero"><h1>${t('Every course is free. Memberships unlock the AI agents.', 'Todos los cursos son gratis. Las membresías desbloquean los agentes de IA.', 'Todos os cursos são grátis. As assinaturas liberam os agentes de IA.')}</h1>
<p>${t('You never pay for education, community or coaching here. You pay when you want an agent or a tool to help with the work.', 'Aquí nunca pagas por educación, comunidad ni asesoría. Pagas cuando quieres que un agente o una herramienta te ayude con el trabajo.', 'Aqui você nunca paga por educação, comunidade ou orientação. Você paga quando quer que um agente ou uma ferramenta ajude no trabalho.')}</p></section>
<section class="pr-plans">${pricingCards()}</section>
<section class="pr-table"><h2>${t('What each plan opens', 'Qué abre cada plan', 'O que cada plano abre')}</h2>
<div class="pr-scroll" tabindex="0" role="region" aria-label="${t('Plan comparison', 'Comparación de planes', 'Comparação de planos')}"><table>
<thead><tr><td></td><th scope="col">${t('Free', 'Gratis', 'Grátis')}</th><th scope="col">${t('All-Access', 'All-Access', 'All-Access')}</th><th scope="col">${t('Pro', 'Pro', 'Pro')}</th><th scope="col">${t('Elite', 'Elite', 'Elite')}</th></tr></thead>
<tbody>
${[
    [t('Lessons, community and coaching', 'Lecciones, comunidad y asesoría', 'Aulas, comunidade e orientação'), 1, 1, 1, 1],
    [t('AI agent workspaces', 'Espacios de los agentes de IA', 'Espaços dos agentes de IA'), 0, 3, 'one', 3],
    [t('Business Automation', "Automatización de negocios", "Automação de negócios"), 0, 1, 0, 1],
    [t('Creative Studio', "Estudio creativo", "Estúdio criativo"), 0, 1, 1, 1],
  ].map(([name, ...cells]) => `<tr><th scope="row">${name}</th>${cells.map((c) => `<td>${c === 1 ? t('Yes', 'Sí', 'Sim') : c === 3 ? t('All three', 'Los tres', 'Os três') : c === 'one' ? t('One niche', 'Un nicho', 'Um nicho') : `<span class="pr-no">${t('No', 'No', 'Não')}</span>`}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div></section>
<section class="pr-notes">
<div><h2>${t('When the $17 offer ends', 'Cuando termine la oferta de $17', 'Quando a oferta de $17 terminar')}</h2><p>${t('You can join at $17 a month until 11:59 PM Mountain Time on February 28, 2027.', 'Puedes unirte por $17 al mes hasta las 11:59 PM, hora de la Montaña (EE. UU.), del 28 de febrero de 2027.', 'Você pode entrar por $17 por mês até 23h59, horário das Montanhas (EUA), de 28 de fevereiro de 2027.')} <span>${offerTerms.after()}</span></p></div>
<div><h2>${t('Trading Bot billing', "Cobro del bot de comercio bursátil", "Cobrança do robô de comércio no mercado")}</h2><p>${t('For the first 30 days after you activate the Trading Bot, you pay for usage only. Starting 30 days after activation, an additional monthly custom charge applies. The amount follows the terms agreed with you, and it is charged at most once a month.', "Durante los primeros 30 días después de activar el bot de comercio bursátil, solo pagas el uso. A partir de los 30 días de la activación, se suma un cargo mensual personalizado. El monto sigue los términos acordados contigo y se cobra como máximo una vez al mes.", "Nos primeiros 30 dias após ativar o robô de comércio no mercado, você paga só o uso. A partir de 30 dias após a ativação, soma-se uma cobrança mensal personalizada. O valor segue os termos combinados com você e é cobrado no máximo uma vez por mês.")}</p></div>
<div><h2>${t('How usage works', 'Cómo funciona el uso', 'Como funciona o uso')}</h2><p>${t('AI usage is billed separately based on what you use. Lessons, calculators and course playback are never metered.', 'El uso de IA se cobra aparte según lo que uses. Las lecciones, calculadoras y videos de los cursos nunca se miden.', 'O uso de IA é cobrado à parte conforme o que você usar. Aulas, calculadoras e vídeos dos cursos nunca são medidos.')}</p></div>
<div><h2>${t('Copy trading', "Copia de operaciones", "Cópia de operações")}</h2>${copyTradingTerms()}</div>
<div><h2>${t('Cancelling', 'Cancelar', 'Cancelamento')}</h2><p>${t('Cancel any time to stop future billing. You keep paid access until the end of the month you paid for, and free access after that.', 'Cancela cuando quieras para detener cobros futuros. Conservas el acceso de pago hasta el final del mes pagado, y después el acceso gratis.', 'Cancele quando quiser para parar cobranças futuras. Você mantém o acesso pago até o fim do mês pago e o acesso grátis depois disso.')}</p></div>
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

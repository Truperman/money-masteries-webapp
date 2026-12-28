import { t, chip, page, offerBand, OFFER_SCRIPT } from '../lib.mjs';
import { commerceFunnel, reiFunnel } from './funnels.mjs';

const today = () => t('Works today', 'Funciona hoy', 'Funciona hoje');
const planned = () => t('Planned, not live yet', 'Planeado, aún no disponible', 'Planejado, ainda não disponível');
const scripts = [OFFER_SCRIPT, '/assets/revamp/affiliate-links.js', '/assets/revamp/agent-funnels.js'];
const free = () => t('Start free', 'Empieza gratis', 'Comece grátis');

/* ── Ecommerce Mastery: bright studio, light theme ─────────────────────────── */
const steps = [
  ['Discover', 'Descubrir', 'Descobrir', 'Spot products people are already buying.', 'Detecta productos que la gente ya compra.', 'Encontra produtos que as pessoas já compram.'],
  ['Validate economics', 'Validar los números', 'Validar os números', 'Check margin after every cost.', 'Revisa el margen después de cada costo.', 'Confere a margem depois de cada custo.'],
  ['Source samples', 'Pedir muestras', 'Pedir amostras', 'Order samples before you buy stock.', 'Pide muestras antes de comprar inventario.', 'Pede amostras antes de comprar estoque.'],
  ['Create videos & listings', 'Crear videos y publicaciones', 'Criar vídeos e anúncios', 'Draft the clips and the product page.', 'Prepara los clips y la página de producto.', 'Prepara os clipes e a página do produto.'],
  ['Publish', 'Publicar', 'Publicar', 'Nothing goes out until you approve.', 'Nada sale hasta que lo apruebes.', 'Nada sai até você aprovar.'],
  ['Track & decide', 'Medir y decidir', 'Medir e decidir', 'Keep it, refresh it or retire it.', 'Mantenerlo, renovarlo o retirarlo.', 'Manter, renovar ou retirar.'],
];
const frames = [
  ['a', 'Hook', 'Gancho', 'Gancho', 'Show the problem in two seconds', 'Muestra el problema en dos segundos', 'Mostre o problema em dois segundos'],
  ['b', 'Demo', 'Demostración', 'Demonstração', 'One honest use, close up', 'Un uso honesto, de cerca', 'Um uso honesto, de perto'],
  ['c', 'Offer', 'Oferta', 'Oferta', 'Price, shipping and what’s included', 'Precio, envío y qué incluye', 'Preço, frete e o que está incluído'],
];
const product = {
  a: '<svg viewBox="0 0 120 150" aria-hidden="true"><path d="M44 20h32v18H44z" fill="#1d1216"/><path d="M36 38h48c8 8 10 16 10 28v62a10 10 0 0 1-10 10H36a10 10 0 0 1-10-10V66c0-12 2-20 10-28z" fill="#fff"/><path d="M26 78h68v34H26z" fill="#c8f31d"/></svg>',
  b: '<svg viewBox="0 0 120 150" aria-hidden="true"><path d="M60 52v44" stroke="#1d1216" stroke-width="6"/><path d="M22 52a38 32 0 0 1 76 0z" fill="#ff2e7e"/><rect x="34" y="96" width="52" height="40" rx="8" fill="#fff"/><path d="M46 110h28M46 122h18" stroke="#1d1216" stroke-width="4" stroke-linecap="round"/></svg>',
  c: '<svg viewBox="0 0 120 150" aria-hidden="true"><path d="m60 28 42 22v46l-42 24-42-24V50z" fill="#fff"/><path d="m18 50 42 22 42-22M60 72v48" fill="none" stroke="#1d1216" stroke-width="4"/><path d="m39 39 42 22v16" fill="none" stroke="#ff2e7e" stroke-width="7"/></svg>',
};
const slider = (id, label, min, max, value, step, unit) => `<label class="cm-slider"><span>${label}</span><output class="notranslate" data-for="${id}" data-unit="${unit}"></output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;

export const commerce = () => page({
  id: 'commerce', path: '/agents/commerce', css: 'commerce', scripts, theme: '#fffaf3', scheme: 'light',
  title: ['Ecommerce Mastery | Money Masteries', 'Ecommerce Mastery | Money Masteries', 'Ecommerce Mastery | Money Masteries'],
  desc: ['An AI agent in preview that helps you find products, check margins and draft listings and videos. You approve what gets published.', 'Un agente de IA en vista previa que te ayuda a encontrar productos, revisar márgenes y preparar publicaciones y videos. Tú apruebas lo que se publica.', 'Um agente de IA em prévia que ajuda a encontrar produtos, conferir margens e preparar anúncios e vídeos. Você aprova o que é publicado.'],
  foot: t('Sales are not guaranteed. Product data may include estimates, which are labeled. Platform rules and fees change.', 'Las ventas no están garantizadas. Los datos de productos pueden incluir estimaciones, que se indican. Las reglas y tarifas de las plataformas cambian.', 'As vendas não são garantidas. Os dados de produtos podem incluir estimativas, que são indicadas. As regras e taxas das plataformas mudam.'),
  body: `<section class="cm-hero"><div class="cm-hero-copy">${chip('preview')}
<h1>${t('Ecommerce Mastery finds products, checks the numbers, and drafts the content.', 'Ecommerce Mastery encuentra productos, revisa los números y prepara el contenido.', 'Ecommerce Mastery encontra produtos, confere os números e prepara o conteúdo.')}</h1>
<p class="cm-cta"><a class="cm-btn" href="#start">${t('Set up your agent', 'Configura tu agente', 'Configure seu agente')}</a><a class="cm-btn cm-btn-2" href="/?join=1">${free()}</a><a class="cm-text-link" href="/pricing">${t('Unlock Ecommerce Mastery', 'Desbloquear Ecommerce Mastery', 'Liberar Ecommerce Mastery')}</a></p></div>
<div class="cm-reel" aria-label="${t('Example video plan', 'Ejemplo de plan de video', 'Exemplo de plano de vídeo')}" role="group">
${frames.map(([k, a, b, c, d, e, f]) => `<figure class="cm-frame cm-frame-${k}">${product[k]}<figcaption><b>${t(a, b, c)}</b><span>${t(d, e, f)}</span></figcaption></figure>`).join('\n')}
<p class="cm-reel-note">${t('Example storyboard, not a published video', 'Guion de ejemplo, no es un video publicado', 'Roteiro de exemplo, não é um vídeo publicado')}</p></div></section>

${commerceFunnel()}

${offerBand()}

<section class="cm-pipe" aria-labelledby="cmPipe"><h2 id="cmPipe">${t('One product, six steps', 'Un producto, seis pasos', 'Um produto, seis passos')}</h2>
<ol>${steps.map(([a, b, c, d, e, f], i) => `<li${i === 4 ? ' class="cm-approve"' : ''}><b>${t(a, b, c)}</b><span>${t(d, e, f)}</span>${i === 4 ? `<em>${t('You approve', 'Tú apruebas', 'Você aprova')}</em>` : ''}</li>`).join('')}</ol></section>

<section class="cm-margin"><div><h2>${t('Would this product make money?', '¿Este producto dejaría dinero?', 'Este produto daria dinheiro?')}</h2>
<p>${t('Move the sliders to your own numbers. This is the check the agent runs before it recommends a product.', 'Mueve los controles con tus propios números. Es la revisión que hace el agente antes de recomendar un producto.', 'Mova os controles com seus próprios números. É a checagem que o agente faz antes de recomendar um produto.')}</p>
<div class="cm-result" role="status"><span>${t('Left over per sale', 'Queda por venta', 'Sobra por venda')}</span><strong class="notranslate" id="cmProfit">$0.00</strong><span class="notranslate" id="cmPct"></span><p id="cmVerdict"></p></div></div>
<form class="cm-sliders" id="cmForm" onsubmit="return false">
${slider('cmPrice', t('Selling price', 'Precio de venta', 'Preço de venda'), 5, 100, 32, 1, '$')}
${slider('cmCost', t('Product cost', 'Costo del producto', 'Custo do produto'), 1, 60, 8, 0.5, '$')}
${slider('cmShip', t('Shipping and packing', 'Envío y empaque', 'Frete e embalagem'), 0, 30, 5, 0.5, '$')}
${slider('cmFee', t('Platform and payment fees', 'Tarifas de plataforma y pago', 'Taxas da plataforma e do pagamento'), 0, 30, 9, 1, '%')}
${slider('cmAds', t('Ads or creator commission', 'Anuncios o comisión de creador', 'Anúncios ou comissão do criador'), 0, 40, 6, 0.5, '$')}
<p>${t('An estimate. Returns, samples and taxes are not included.', 'Es una estimación. No incluye devoluciones, muestras ni impuestos.', 'É uma estimativa. Não inclui devoluções, amostras nem impostos.')}</p></form></section>

<section class="cm-status"><h2>${t('What it does now, and what comes next', 'Qué hace ahora y qué sigue', 'O que faz agora e o que vem depois')}</h2>
<div class="cm-cols"><div class="cm-now"><h3>${today()}</h3><ul>
<li><b>${t('AI Launch Studio', "Estudio de lanzamiento con IA", "Estúdio de lançamento com IA")}</b> <span>${t('Drafts a brand, a storefront, product copy and a launch kit.', 'Prepara una marca, una tienda, textos de producto y un kit de lanzamiento.', 'Prepara uma marca, uma loja, textos de produto e um kit de lançamento.')}</span></li>
<li><b>${t('Experiment log', 'Registro de pruebas', 'Registro de testes')}</b> <span>${t('Compare hooks, clicks, conversion and margin side by side.', 'Compara ganchos, clics, conversión y margen lado a lado.', 'Compare ganchos, cliques, conversão e margem lado a lado.')}</span></li>
<li><b>${t('My Store', 'Mi tienda', 'Minha loja')}</b> <span>${t('A simple storefront for your own products.', 'Una tienda sencilla para tus propios productos.', 'Uma loja simples para os seus próprios produtos.')}</span></li>
<li><b>${t('Shopify CSV export', 'Exportación CSV para Shopify', 'Exportação CSV para Shopify')}</b> <span>${t('Take your product list with you.', 'Llévate tu lista de productos.', 'Leve sua lista de produtos com você.')}</span></li></ul>
<a class="cm-btn cm-btn-2" href="/?login=1&amp;view=mystoremaster">${t('Open the workspace', 'Abrir el espacio de trabajo', 'Abrir o espaço de trabalho')}</a></div>
<div class="cm-next"><h3>${planned()}</h3><ul>
<li><b>${t('Daily product discovery', 'Descubrimiento diario de productos', 'Descoberta diária de produtos')}</b> <span>${t('A short list each day, with every sales estimate labeled.', 'Una lista corta cada día, con cada estimación de ventas indicada.', 'Uma lista curta por dia, com cada estimativa de vendas indicada.')}</span></li>
<li><b>${t('AI video drafts', 'Borradores de video con IA', 'Rascunhos de vídeo com IA')}</b> <span>${t('Short vertical clips, with AI use disclosed.', 'Clips verticales cortos, con aviso de uso de IA.', 'Clipes verticais curtos, com aviso de uso de IA.')}</span></li>
<li><b>${t('Approved publishing', 'Publicación con aprobación', 'Publicação com aprovação')}</b> <span>${t('Posts to your channels only after you say yes.', 'Publica en tus canales solo cuando dices que sí.', 'Publica nos seus canais só depois do seu sim.')}</span></li>
<li><b>${t('Pause rules', 'Reglas de pausa', 'Regras de pausa')}</b> <span>${t('Stops a product when stock, margin or account health drops.', 'Detiene un producto cuando baja el inventario, el margen o la salud de la cuenta.', 'Pausa um produto quando caem o estoque, a margem ou a saúde da conta.')}</span></li></ul></div></div></section>

<section class="cm-channels"><h2>${t('Built with these channels in mind', 'Pensado para estos canales', 'Pensado para estes canais')}</h2>
<ul><li class="notranslate">TikTok Shop</li><li>${t('Your own store', 'Tu propia tienda', 'Sua própria loja')}</li><li class="notranslate">Amazon</li><li class="notranslate">Walmart Marketplace</li></ul>
<p>${t('These are the channels we are designing for. None is a live integration today.', 'Estos son los canales para los que diseñamos. Ninguno es una integración activa hoy.', 'Estes são os canais para os quais estamos projetando. Nenhum é uma integração ativa hoje.')}</p></section>`,
});

/* ── REAL ESTATE MASTERY: site plan on paper ─────────────────────────────────────── */
const streams = [
  { id: 'surplus', points: '60,70 250,40 285,170 95,205', at: [172, 122],
    name: () => t('Surplus funds & overages', 'Fondos excedentes', 'Fundos excedentes'),
    text: () => t('Money left after a tax or foreclosure sale may belong to the former owner. REAL ESTATE MASTERY finds the official program and tracks each case.', 'El dinero que sobra de una venta por impuestos o ejecución puede pertenecer al dueño anterior. REAL ESTATE MASTERY encuentra el programa oficial y da seguimiento a cada caso.', 'O dinheiro que sobra de um leilão por impostos ou execução pode pertencer ao antigo dono. O REAL ESTATE MASTERY encontra o programa oficial e acompanha cada caso.') },
  { id: 'motivated', points: '285,170 250,40 470,20 500,150', at: [378, 96],
    name: () => t('Pre-foreclosures & motivated sellers', 'Preejecuciones y vendedores motivados', 'Pré-execuções e vendedores motivados'),
    text: () => t('Owners who may want to sell soon. Review each lead, run the numbers and write a fair offer.', 'Dueños que quizá quieran vender pronto. Revisa cada contacto, calcula los números y escribe una oferta justa.', 'Donos que talvez queiram vender logo. Revise cada contato, calcule os números e escreva uma oferta justa.') },
  { id: 'land', points: '95,205 285,170 320,330 120,370', at: [205, 270],
    name: () => t('Lots & land', 'Lotes y terrenos', 'Lotes e terrenos'),
    text: () => t('Vacant lots, splits and under-market land. Check flood zone and area data before you go further.', 'Lotes vacíos, subdivisiones y terrenos por debajo del mercado. Revisa la zona de inundación y los datos del área antes de seguir.', 'Lotes vazios, desmembramentos e terrenos abaixo do mercado. Confira a zona de inundação e os dados da área antes de avançar.') },
  { id: 'packages', points: '285,170 500,150 640,200 610,340 320,330', at: [462, 250],
    name: () => t('Investor project packages', 'Paquetes de proyecto para inversionistas', 'Pacotes de projeto para investidores'),
    text: () => t('Turn a parcel into a clear concept: what gets built, for whom, what it costs and what could go wrong.', 'Convierte una parcela en un concepto claro: qué se construye, para quién, cuánto cuesta y qué puede salir mal.', 'Transforme um lote em um conceito claro: o que será construído, para quem, quanto custa e o que pode dar errado.') },
];
const board = [
  ['Research', 'Investigar', 'Pesquisar', [['Find the parcel', 'Encontrar la parcela', 'Encontrar o lote'], ['Pull public records', 'Consultar registros públicos', 'Consultar registros públicos']]],
  ['Analyze', 'Analizar', 'Analisar', [['Run the deal numbers', 'Calcular el negocio', 'Calcular o negócio'], ['Mark every assumption', 'Señalar cada supuesto', 'Marcar cada premissa']]],
  ['Package', 'Empaquetar', 'Montar o pacote', [['Site concept', 'Concepto del sitio', 'Conceito do terreno'], ['Pitch book', 'Presentación', 'Apresentação']]],
  ['Find partners', 'Buscar socios', 'Buscar parceiros', [['Investor list with sources', 'Lista de inversionistas con fuentes', 'Lista de investidores com fontes']]],
  ['Outreach', 'Contactar', 'Contatar', [['Email drafts', 'Borradores de correo', 'Rascunhos de e-mail']]],
  ['Follow-up', 'Dar seguimiento', 'Acompanhar', [['Replies and next steps', 'Respuestas y próximos pasos', 'Respostas e próximos passos']]],
];

export const rei = () => page({
  id: 'rei', path: '/agents/rei', css: 'rei', scripts, theme: '#f1e8d6', scheme: 'light',
  title: ['REAL ESTATE MASTERY | Money Masteries', 'REAL ESTATE MASTERY | Money Masteries', 'REAL ESTATE MASTERY | Money Masteries'],
  desc: ['An AI agent in preview for real estate: deal numbers, public records, surplus programs and investor-ready project packages for your review.', 'Un agente de IA en vista previa para bienes raíces: números del negocio, registros públicos, programas de excedentes y paquetes de proyecto para tu revisión.', 'Um agente de IA em prévia para imóveis: números do negócio, registros públicos, programas de excedentes e pacotes de projeto para a sua revisão.'],
  foot: t('Estimates, not appraisals. Not legal, tax or investment advice. Verify records with the county. Money Masteries does not raise or manage investor funds.', 'Son estimaciones, no avalúos. No es asesoría legal, fiscal ni de inversión. Verifica los registros con el condado. Money Masteries no recauda ni administra fondos de inversionistas.', 'São estimativas, não avaliações oficiais. Não é consultoria jurídica, fiscal ou de investimento. Verifique os registros com o condado. A Money Masteries não capta nem administra fundos de investidores.'),
  body: `<section class="re-hero">
<div class="re-title">${chip('preview')}<h1>${t('REAL ESTATE MASTERY finds opportunities, runs the numbers, and prepares the pitch.', 'REAL ESTATE MASTERY encuentra oportunidades, calcula los números y prepara la presentación.', 'REAL ESTATE MASTERY encontra oportunidades, calcula os números e prepara a apresentação.')}</h1>
<p>${t('Some of its tools already work inside the app. The rest is still being built.', 'Algunas de sus herramientas ya funcionan dentro de la app. El resto sigue en construcción.', 'Algumas das ferramentas já funcionam dentro do app. O resto ainda está em construção.')}</p>
<p class="re-cta"><a class="re-btn" href="#start">${t('Set up your agent', 'Configura tu agente', 'Configure seu agente')}</a><a class="re-btn re-btn-2" href="/?join=1">${free()}</a><a class="re-text-link" href="/pricing">${t('Unlock REAL ESTATE MASTERY', 'Desbloquear REAL ESTATE MASTERY', 'Liberar o REAL ESTATE MASTERY')}</a></p></div>
<div class="re-map">
<svg viewBox="0 0 700 410" role="group" aria-label="${t('Illustrated parcel map with four deal types', 'Mapa ilustrado de parcelas con cuatro tipos de negocio', 'Mapa ilustrado de lotes com quatro tipos de negócio')}">
<defs><pattern id="reGrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0v20" fill="none" stroke="#2c5f8a" stroke-opacity=".16" stroke-width="1"/></pattern></defs>
<rect width="700" height="410" fill="url(#reGrid)"/>
<g fill="none" stroke="#b99a66" stroke-width="18" stroke-linecap="round" opacity=".5"><path d="M-10 30C70 220 60 300 130 420"/><path d="M110 388 330 345 640 358 710 340"/><path d="M510 0 520 140 660 190 710 188"/></g>
<path d="M-10 250c60-30 70 30 120 60s50 80 40 110" fill="none" stroke="#4d8fbd" stroke-width="7" opacity=".55"/>
${streams.map((s, i) => `<g class="re-parcel" data-stream="${s.id}" tabindex="0" role="button" aria-pressed="${i === 3}" aria-label="${s.name()}"><polygon points="${s.points}"/><text class="notranslate" x="${s.at[0]}" y="${s.at[1]}">${['A', 'B', 'C', 'D'][i]}</text></g>`).join('\n')}
<g fill="none" stroke="#2c5f8a" stroke-width="1.4" pointer-events="none"><path d="M350 205h50v36h-50zM350 262h50v36h-50zM510 190h44v30h-44zM510 285h62v28h-62z"/><path d="M335 250h270M420 160v172" stroke-dasharray="6 5"/></g>
<g fill="#2f6b46" opacity=".6" pointer-events="none"><circle cx="590" cy="236" r="9"/><circle cx="572" cy="258" r="7"/><circle cx="336" cy="316" r="7"/><circle cx="150" cy="330" r="10"/><circle cx="174" cy="346" r="7"/></g>
<g class="notranslate" fill="none" stroke="#2c5f8a" stroke-width="1.6" transform="translate(655 60)"><circle r="20"/><path d="M0 14V-26M-6-16 0-28 6-16"/></g>
</svg>
<div class="re-legend">${streams.map((s, i) => `<button type="button" class="re-key" data-stream="${s.id}" aria-pressed="${i === 3}"><b class="notranslate">${['A', 'B', 'C', 'D'][i]}</b><span>${s.name()}</span></button>`).join('')}</div>
<div class="re-detail" aria-live="polite">${streams.map((s, i) => `<p data-stream="${s.id}"${i === 3 ? '' : ' hidden'}>${s.text()}</p>`).join('')}</div>
<p class="re-map-note">${t('Illustration, not a real property', 'Ilustración, no es una propiedad real', 'Ilustração, não é um imóvel real')}</p></div></section>

${reiFunnel()}

${offerBand()}

<section class="re-board" aria-labelledby="reBoard"><h2 id="reBoard">${t('How a deal moves across the desk', 'Cómo avanza un negocio por la mesa', 'Como um negócio avança na mesa')}</h2>
<div class="re-cols" tabindex="0" role="region" aria-labelledby="reBoard">${board.map(([a, b, c, cards], i) => `<section class="re-col${i === 4 ? ' re-hold' : ''}"><h3>${t(a, b, c)}</h3>${cards.map((x) => `<div class="re-task">${t(...x)}</div>`).join('')}${i === 4 ? `<p class="re-stamp">${t('Held for your approval', 'En espera de tu aprobación', 'Aguardando a sua aprovação')}</p>` : ''}</section>`).join('')}</div></section>

<section class="re-sheet"><h2>${t('Sheet 1: what works. Sheet 2: what is planned.', 'Hoja 1: lo que funciona. Hoja 2: lo planeado.', 'Folha 1: o que funciona. Folha 2: o que está planejado.')}</h2>
<div class="re-sheets"><div><h3>${today()}</h3><dl>
<dt>${t('Deal Analyzer', 'Analizador de negocios', 'Analisador de negócios')}</dt><dd>${t('Repairs, resale value, offer price and spread in one place.', 'Reparaciones, valor de reventa, oferta y margen en un solo lugar.', 'Reformas, valor de revenda, oferta e margem em um só lugar.')}</dd>
<dt>${t('Public Records', 'Registros públicos', 'Registros públicos')}</dt><dd>${t('FEMA flood zones and Census area data for an address.', 'Zonas de inundación de FEMA y datos del Censo para una dirección.', 'Zonas de inundação da FEMA e dados do Censo para um endereço.')}</dd>
<dt>${t('Surplus program finder', 'Buscador de programas de excedentes', 'Buscador de programas de excedentes')}</dt><dd>${t('A directory of official programs, with case tracking and briefs.', 'Un directorio de programas oficiales, con seguimiento de casos y resúmenes.', 'Um diretório de programas oficiais, com acompanhamento de casos e resumos.')}</dd>
<dt>${t('Listings, Leads and Map', 'Propiedades, contactos y mapa', 'Imóveis, contatos e mapa')}</dt><dd>${t('Sample leads until you connect a data source.', 'Contactos de muestra hasta que conectes una fuente de datos.', 'Contatos de exemplo até você conectar uma fonte de dados.')}</dd></dl>
<a class="re-btn re-btn-2" href="/?login=1&amp;view=reimaster">${t('Open the workspace', 'Abrir el espacio de trabajo', 'Abrir o espaço de trabalho')}</a></div>
<div class="re-planned"><h3>${planned()}</h3><dl>
<dt>${t('Opportunity research', 'Búsqueda de oportunidades', 'Pesquisa de oportunidades')}</dt><dd>${t('Regular searches for land and sellers in the area you choose.', 'Búsquedas periódicas de terrenos y vendedores en la zona que elijas.', 'Buscas regulares de terrenos e vendedores na região que você escolher.')}</dd>
<dt>${t('Project concept and pitch book', 'Concepto de proyecto y presentación', 'Conceito de projeto e apresentação')}</dt><dd>${t('Layout, budget, timeline and risks, with every assumption marked.', 'Distribución, presupuesto, calendario y riesgos, con cada supuesto señalado.', 'Implantação, orçamento, cronograma e riscos, com cada premissa marcada.')}</dd>
<dt>${t('Investor list', 'Lista de inversionistas', 'Lista de investidores')}</dt><dd>${t('Published business contacts, each with its source.', 'Contactos comerciales publicados, cada uno con su fuente.', 'Contatos comerciais publicados, cada um com a sua fonte.')}</dd>
<dt>${t('Outreach and reply tracking', 'Contacto y seguimiento de respuestas', 'Contato e acompanhamento de respostas')}</dt><dd>${t('Drafts wait for your approval. It never sends or replies by itself.', 'Los borradores esperan tu aprobación. Nunca envía ni responde sin ti.', 'Os rascunhos aguardam a sua aprovação. Ele nunca envia nem responde sem você.')}</dd></dl></div></div></section>`,
});

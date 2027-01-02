/* Copy, route and pricing rules for the public site. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, routes } = require('./static.cjs');

const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const PAGES = { academy: '/academy', community: '/community', pricing: '/pricing', legal: '/legal', commerce: '/agents/commerce', rei: '/agents/rei' };
/* /agents/rei and /agents/commerce are React apps built from niche-masteries/ (the static funnel pages stay as generated sources). */
const APPS = { commerce: { address: '/agents/commerce', dist: 'niche-masteries/dist-commerce', html: 'niche-masteries/commerce/index.html' }, rei: { address: '/agents/rei', dist: 'niche-masteries/dist-rei', html: 'niche-masteries/rei/index.html' } };
const page = (name) => read(`pages/${name}.html`);
const walk = (dir) => fs.existsSync(path.join(root, dir))
  ? fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const name = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) return ['node_modules', 'vendor'].includes(entry.name) ? [] : walk(name);
    return [name];
  }) : [];

const BANNED = [
  'paid membership platform', 'credential revalidation', 'havenhomesdesignbuild', '#1 way', 'loved by members',
  'real commissions paid out', 'get paid while you learn', 'proven income', 'zero experience needed', 'while you sleep',
  'founding member pricing ends', '$1,000/month', 'unlock every course', 'make money from home',
  // The Academy is just "Academy" now, and it lives on Skool.
  'free academy', 'academia gratis', 'academia grátis',
  // The same claims in Spanish and Portuguese.
  'plataforma de membresía de pago', 'plataforma de assinatura paga', 'mientras duermes', 'enquanto você dorme',
  'gana dinero mientras aprendes', 'ganhe enquanto aprende', 'ingresos comprobados', 'renda comprovada',
  'sin experiencia necesaria', 'desbloquea todos los cursos', 'desbloqueie todos os cursos',
  'revalidación de credenciales', 'revalidação de credenciais', '$1,000/mes', '$1,000/mês',
];
/* Everything a browser can receive, plus the sources it is built from. */
const shipped = () => ['index.html', 'compensation.html', 'surplus-course.html', 'shopify-privacy.html',
  ...walk('pages'), ...walk('assets'), ...walk('downloads'), ...walk('site'), ...walk('trading-master/src'), 'trading-master/index.html', ...walk('trading-master/dist'),
  ...walk('niche-masteries/src').filter((n) => !/\.test\.ts$/.test(n)), APPS.rei.html, APPS.commerce.html, ...walk(APPS.rei.dist), ...walk(APPS.commerce.dist)]
  .filter((name) => /\.(html|js|mjs|json|ts|tsx|css|webmanifest|svg|md|txt)$/.test(name));

test('banned copy appears nowhere in the built HTML, scripts or translations', () => {
  const files = shipped();
  assert.ok(files.length > 40, 'expected to scan the whole site');
  const hits = [];
  for (const name of files) {
    const text = read(name).toLowerCase().replaceAll('&nbsp;', ' ').replace(/\s+/g, ' ');
    for (const phrase of BANNED) if (text.includes(phrase)) hits.push(`${name}: ${phrase}`);
  }
  assert.deepEqual(hits, []);
});

test('every spec route is a real file in the image, and each page describes itself', () => {
  const { files } = routes();
  for (const [name, address] of Object.entries(PAGES)) {
    assert.equal(files.get(address), APPS[name] ? `${address}/index.html` : `/pages/${name}.html`, address);
    const html = page(name);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.moneymasteries\\.com${address}">`));
    assert.equal(html.match(/<h1\b/g)?.length, 1, name + ' has one h1');
  }
  for (const address of ['/dashboard', '/billing']) assert.equal(files.get(address), '/index.html');
  for (const app of Object.values(APPS)) assert.match(read(app.html), new RegExp(`<link rel="canonical" href="https://www\\.moneymasteries\\.com${app.address}" />`));
  const heads = Object.keys(PAGES).map(page).concat(read('index.html'), read('trading-master/index.html'), read(APPS.rei.html), read(APPS.commerce.html));
  const titles = heads.map((html) => html.match(/<title>([^<]+)<\/title>/)[1]);
  const descriptions = heads.map((html) => html.match(/<meta\s+name="description"\s+content="([^"]+)"/)[1]);
  assert.equal(new Set(titles).size, titles.length, 'titles are unique');
  assert.equal(new Set(descriptions).size, descriptions.length, 'descriptions are unique');
  assert.match(read('Dockerfile'), /^COPY pages \/usr\/share\/nginx\/html\/pages$/m);
  assert.match(read('.dockerignore'), /^!pages\/\*\*$/m);
  assert.match(read('Dockerfile'), /^COPY --from=niche-masteries \/src\/dist-rei \/usr\/share\/nginx\/html\/agents\/rei$/m);
  assert.match(read('Dockerfile'), /^COPY --from=niche-masteries \/src\/dist-commerce \/usr\/share\/nginx\/html\/agents\/commerce$/m);
  for (const line of ['!niche-masteries/**', '!server/grok-voice/**', '!docker-entrypoint.sh']) assert.ok(read('.dockerignore').split('\n').includes(line), line);
});

test('the Docker image runs nginx and the live voice server side by side', () => {
  const docker = read('Dockerfile');
  assert.match(docker, /^FROM node:22-alpine AS niche-masteries$/m);
  assert.match(docker, /^RUN npm ci$[\s\S]*^RUN npm run build$/m);
  assert.match(docker, /^FROM nginx:1\.28-alpine$[\s\S]*^RUN apk add --no-cache nodejs$/m);
  assert.match(docker, /^COPY server\/grok-voice \/app\/server\/grok-voice$/m);
  assert.match(docker, /^COPY docker-entrypoint\.sh \/usr\/local\/bin\/docker-entrypoint\.sh$/m);
  assert.match(docker, /^ENTRYPOINT \["\/usr\/local\/bin\/docker-entrypoint\.sh"\]$/m);
  const entry = read('docker-entrypoint.sh');
  assert.match(entry, /^#!\/bin\/sh/);
  assert.match(entry, /^node \/app\/server\/grok-voice\/server\.js &$/m);
  assert.match(entry, /^exec nginx -g "daemon off;"$/m);
  assert.ok(fs.statSync(path.join(root, 'docker-entrypoint.sh')).mode & 0o111, 'the entrypoint is executable');
  assert.match(read('package.json'), /"build":"npm --prefix trading-master run build && npm --prefix niche-masteries run build"/);
});

test('nginx keeps the trading app and the older short addresses', () => {
  const conf = read('nginx.conf');
  assert.match(conf, /location \/trading-master\/ \{\s*try_files \$uri \$uri\/ \/trading-master\/index\.html;/);
  assert.match(conf, /\^\/\(commerce\|ecommerce\)\/\?\$ \{ return 301 \/agents\/commerce; \}/);
  assert.match(conf, /\^\/\(rei\|rei-master\)\/\?\$ \{ return 301 \/agents\/rei; \}/);
});

test('nginx serves the REI and Ecommerce apps and proxies the live voice endpoint', () => {
  const conf = read('nginx.conf');
  for (const name of ['rei', 'commerce']) {
    assert.ok(conf.includes(`location = /agents/${name} { add_header Cache-Control "no-cache"; try_files /agents/${name}/index.html =404; }`), name);
    assert.ok(conf.includes(`location = /agents/${name}/index.html { add_header Cache-Control "no-cache"; }`), name);
    assert.ok(conf.includes(`location /agents/${name}/ { try_files $uri $uri/ /agents/${name}/index.html; }`), name);
  }
  assert.match(conf, /location = \/api\/grok-voice\/session \{[^}]*proxy_pass http:\/\/127\.0\.0\.1:8081;/);
  assert.ok(conf.includes('location ~ ^/(academy|community|pricing|legal|dashboard|billing)/$ { return 301 /$1; }'), 'app addresses keep their trailing slash');
  assert.doesNotMatch(conf, /pages\/(rei|commerce)\.html/);
});

test('committed pages match their sources', async () => {
  const { build } = await import('../site/build.mjs');
  for (const [name, text] of Object.entries(build())) assert.ok(read(name) === text, `${name} is stale. Run npm run build:pages`);
});

test('the header has the same six places on every page', () => {
  const nav = (html) => html.match(/<nav class="rv-nav"[\s\S]*?<\/nav>/)[0].replace(/ aria-current="page"/g, '');
  const home = nav(read('index.html'));
  assert.deepEqual([...home.matchAll(/href="([^"]+)"/g)].map((m) => m[1]),
    ['https://www.skool.com/moneymasteries', '/trading-master/', '/agents/commerce', '/agents/rei', '/pricing', '/community', '/?login=1']);
  assert.match(home, /<a class="rv-link" href="https:\/\/www\.skool\.com\/moneymasteries" target="_blank" rel="noopener noreferrer">Academy<\/a>/);
  for (const name of Object.keys(PAGES)) assert.equal(nav(page(name)), home, name);
  const shell = read('trading-master/src/Shell.tsx');
  assert.ok(shell.includes('href="https://www.skool.com/moneymasteries" target="_blank" rel="noopener noreferrer">{t("Academy", "Academia", "Academia")}'), 'trading header: Academy on Skool');
  for (const address of ['/agents/commerce', '/agents/rei', '/pricing', '/community', '/?login=1', '/?join=1']) assert.ok(shell.includes(`href="${address}"`), 'trading header: ' + address);
  const niche = read('niche-masteries/src/Shell.tsx');
  assert.ok(niche.includes('href="https://www.skool.com/moneymasteries" target="_blank" rel="noopener noreferrer">{t("Academy", "Academia", "Academia")}'), 'niche header: Academy on Skool');
  for (const address of ['/trading-master/', '/agents/commerce', '/agents/rei', '/pricing', '/community', '/?login=1', '/?join=1']) assert.ok(niche.includes(`href="${address}"`), 'niche header: ' + address);
  for (const to of ['/#method', '/setup', '/terms', '/dashboard', '/guide']) assert.ok(niche.includes(`to="${to}"`), 'niche desk bar: ' + to);
  for (const href of ['/legal#terms', '/legal#refund', '/legal#earnings', '/legal#disclaimer']) assert.ok(niche.includes(`href="${href}"`), 'niche footer: ' + href);
  assert.match(niche, /mailto:\$\{CONTACT\}/);
  assert.match(niche, /Results are not guaranteed\./);
  assert.match(read('niche-masteries/src/lang.ts'), /STORAGE_KEY = "mm_lang"/);
  assert.match(read('niche-masteries/src/lang.ts'), /document\.documentElement\.lang = lang/);
});

test('links on the public pages go somewhere', () => {
  const known = new Set(['/', '/trading-master/', '/dashboard', '/billing', ...Object.values(PAGES)]);
  const home = read('index.html').match(/<!-- revamp:home-top -->[\s\S]*?<!-- \/revamp:home-bottom -->/)[0];
  for (const [name, html] of [['home', home], ...Object.keys(PAGES).map((n) => [n, page(n)])]) {
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)) {
      if (/^(mailto:|https:)/.test(href)) continue;
      assert.ok(href !== '#' && href !== '', `${name} has a dead link`);
      const [address, hash] = href.split('#');
      const target = address.split('?')[0];
      if (target) assert.ok(known.has(target), `${name} links to ${href}`);
      if (hash) {
        const owner = !target ? html : target === '/' ? read('index.html') : page(Object.keys(PAGES).find((n) => PAGES[n] === target));
        assert.ok(owner.includes(`id="${hash}"`), `${name} links to a missing section ${href}`);
      }
    }
  }
});

test('the community channels say coming soon until real invite links exist', () => {
  for (const html of [page('community'), read('index.html').match(/<!-- revamp:home-top -->[\s\S]*?<!-- \/revamp:home-bottom -->/)[0]]) {
    for (const name of ['Discord', 'WhatsApp']) assert.ok(html.includes(name), name);
    assert.match(html, /Coming soon/);
    assert.doesNotMatch(html, /href="https:\/\/(chat\.whatsapp|discord|t\.me)/);
  }
  assert.ok(page('community').includes('Telegram'));
  for (const id of ['discord', 'telegram', 'whatsapp']) {
    assert.match(page('community'), new RegExp(`id="${id}" data-soon="${id}"`));
    assert.ok(read('index.html').includes(`href="/community#${id}" id="nav-${id}"`), 'sidebar: ' + id);
    assert.match(page('community'), new RegExp(`<article [^>]*data-soon="${id}"><h2[^>]*>\\w+</h2><span class="rv-chip rv-chip-soon">Coming soon</span>`));
  }
  for (const id of ['discord', 'telegram', 'whatsapp']) {
    assert.match(read('index.html'), new RegExp(`class="comm-join-card" data-soon="${id}"`));
  }
});

test('the live invite driver still reads MM_DISCORD_INVITE, MM_TELEGRAM_INVITE and MM_WHATSAPP_INVITE', () => {
  const src = (html) => html.match(/<script src="(\/assets\/community-links\.js\?v=\w+)"><\/script>/)?.[1];
  const links = read('assets/community-links.js');
  assert.ok(src(read('index.html')));
  assert.equal(src(page('community')), src(read('index.html')));
  assert.ok(page('community').indexOf('/assets/community-links.js') < page('community').indexOf('/assets/revamp/site.js'));
  assert.match(links, /window\.MM_DISCORD_INVITE/);
  assert.match(links, /window\.MM_TELEGRAM_INVITE/);
  assert.match(links, /window\.MM_WHATSAPP_INVITE/);
  assert.ok(links.includes('https:\\/\\/discord\\.gg\\/'));
  assert.ok(links.includes('https:\\/\\/t\\.me\\/'));
  assert.ok(links.includes('https:\\/\\/chat\\.whatsapp\\.com\\/'));
  assert.doesNotMatch(links, /MM_COMMUNITY_LINKS/);
});

test('prices and terms match, in both places that show them', () => {
  const plans = (html) => Object.fromEntries([...html.matchAll(/data-plan="(\w+)"[\s\S]*?<b class="notranslate">(\$\d+)<\/b>/g)].map((m) => [m[1], m[2]]));
  for (const html of [page('pricing'), read('index.html')]) {
    assert.deepEqual(plans(html), { allaccess: '$17', free: '$0' });
    assert.doesNotMatch(html, /pc-limited|Limited time only|data-plan="(pro|elite)"/);
    assert.match(html, /\$17\/month \+ usage — full access to everything\. Cancel anytime\./);
    assert.match(html, /<b class="notranslate">\$17<\/b><span>\/month<\/span> <em>\+ usage<\/em>/);
    assert.match(html, />Always free</);
    assert.match(html, /\+ usage/);
    assert.match(html, /higher of \$17 or 30% of that month’s copy-trading profit/);
    assert.match(html, /stops at \$1,000,000 per student/);
    assert.match(html, /\$10,000,000 figure is your own goal, not a promise/);
  }
  const landing = read('trading-master/src/pages/Landing.tsx');
  assert.match(landing, /the higher of \$17 or 30% of that month's copy-trading profit/);
  assert.match(landing, /capped at \$1,000,000/);
  assert.match(landing, /href="\/pricing"/);
});

test('the $17/month + usage offer is on every page that sells it, with no timer', () => {
  const offer = require('../assets/revamp/offer-timer.js');
  assert.equal(offer.ALL_ACCESS_PRICE_USD, 17);
  assert.equal(offer.BILLING_MODEL, 'subscription');
  assert.equal(offer.INTERVAL, 'month');
  const home = read('index.html').match(/<!-- revamp:home-top -->[\s\S]*?<!-- \/revamp:home-bottom -->/)[0];
  for (const [name, html] of [['home', home], ['pricing', page('pricing')], ['rei', page('rei')], ['commerce', page('commerce')]]) {
    assert.doesNotMatch(html, /data-offer-timer|data-offer-value|role="timer"/, name);
    assert.ok(html.includes(`>$${offer.ALL_ACCESS_PRICE_USD}</b>`), name);
    assert.match(html, /\$17\/month \+ usage — full access to everything\. Cancel anytime\./, name);
    assert.match(html, /Real Estate Mastery, Ecommerce Mastery and Trading Mastery, plus every AI agent and tool/, name);
    assert.match(html, /Tool and AI usage is billed monthly at actual use and charged to your saved card with each membership renewal\. A \$30 monthly usage minimum applies/, name);
    assert.match(html, /<a class="pc-btn"[^>]*>Start for \$17\/month<\/a>\s*<p class="pc-fine">Usage is billed monthly at actual use, with a \$30 monthly usage minimum\. Cancel anytime\.<\/p>/, name);
    assert.match(html, /Trading Bot: billed for usage only during the first 30 days\. Starting 30 days after activation, an additional monthly custom charge applies/, name);
  }
  for (const html of [read('index.html'), page('pricing'), page('rei'), page('commerce')]) {
    assert.ok(html.indexOf('/assets/revamp/offer-timer.js') > 0 && html.indexOf('/assets/revamp/offer-timer.js') < html.indexOf('/assets/revamp/site.js'));
  }
});

test('$17 is monthly plus usage: no one-time claims, no deadline, no countdown, no other tiers', () => {
  const files = ['index.html', 'compensation.html', ...walk('pages'), ...walk('site'), ...walk('assets').filter((n) => /\.js$/.test(n)), ...walk('trading-master/src').filter((n) => !/\.test\.tsx?$/.test(n)), ...walk('niche-masteries/src').filter((n) => !/\.test\.tsx?$/.test(n))];
  const banned = /\$17 ?one[- ]time|one[- ]time \$17|\$17 un solo pago|un solo pago de \$17|pago único de \$17|\$17 pagamento único|pagamento único de \$17|\$17 (is|are) (paid|charged) once|se pagan una sola vez|são pagos uma única vez|nothing to cancel|nada que cancelar|nada para cancelar|no monthly membership fee|no hay cuota mensual de membresía|não há mensalidade|nothing to renew|nada que renovar|February 28, 2027|28 de febrero de 2027|2027-02-28|Limited time only|Solo por tiempo limitado|Só por tempo limitado|data-offer-timer|prepaid pack|paquete prepago|pacote pré-pago|\$(50|97|100) ?\/ ?(mo|month|mes|mês)\b.{0,40}(All-Access|new members?)/i;
  for (const name of files) assert.doesNotMatch(read(name), banned, name);
  // Monthly pricing is required where All-Access is sold, in all three languages.
  for (const name of ['pricing', 'rei', 'commerce']) assert.match(page(name), /\$17\/month \+ usage/, name);
  const rows = read('assets/revamp/i18n.js');
  assert.ok(rows.includes('"$17/month + usage — full access to everything. Cancel anytime.","$17 al mes + uso — acceso completo a todo. Cancela cuando quieras.","$17/mês + uso — acesso completo a tudo. Cancele quando quiser."'));
  assert.match(page('pricing'), /<h2>Cancel anytime<\/h2>/);
  assert.match(page('legal'), /billed monthly to your saved card[\s\S]*cancel anytime in Billing &amp; Usage|billed monthly to your saved card[\s\S]*cancel anytime in Billing & Usage/);
  assert.match(read('compensation.html'), /\$17\/month \+ usage/);
});

test('usage is post-paid with a $30 monthly minimum: readable fine print, legal terms, no prepaid or auto-reload claims', () => {
  const EN = 'Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime.';
  const ES = 'El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes. Cancela cuando quieras.';
  const PT = 'O uso é cobrado mensalmente pelo uso real, com um mínimo de uso de $30 por mês. Cancele quando quiser.';
  // Fine print sits under the $17/month buy button, in body-text color, never faint.
  for (const name of ['pricing', 'rei', 'commerce']) assert.ok(page(name).includes(`<p class="pc-fine">${EN}</p>`), name);
  assert.match(page('pricing'), /<h1>\$17\/month \+ usage\. Full access to everything\.<\/h1>/);
  const css = read('assets/revamp/site.css').match(/\.pc-fine\{[^}]*\}/)[0];
  assert.match(css, /color:inherit/);
  assert.doesNotMatch(css, /opacity|color:#(6|7|8|9)/);
  const rows = read('assets/revamp/i18n.js');
  assert.ok(rows.includes(JSON.stringify([EN, ES, PT])));
  assert.ok(rows.includes(JSON.stringify(['Start for $17/month', 'Empezar por $17 al mes', 'Comece por $17 por mês'])));
  assert.ok(rows.includes(JSON.stringify(['Usage minimum adjustment', 'Ajuste por mínimo de uso', 'Ajuste pelo mínimo de uso'])));
  assert.ok(rows.includes(JSON.stringify(['Your $17/month All-Access membership is active. Usage is billed monthly at actual use, with a $30 monthly usage minimum.', 'Tu membresía All-Access de $17 al mes está activa. El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes.', 'Sua assinatura All-Access de $17/mês está ativa. O uso é cobrado mensalmente pelo uso real, com um mínimo de uso de $30 por mês.'])));
  // The in-app plans screen and the membership gate carry the same fine print.
  const index = read('index.html');
  assert.ok(index.split(`class="mm-usage-fine"`).length - 1 >= 3);
  assert.ok(index.includes(`>${EN}</p>`));
  assert.match(read('compensation.html'), /billed monthly at actual use, with a \$30 monthly usage minimum/);
  // Legal: the minimum, how usage is collected, final usage, failed payments.
  const legal = page('legal');
  assert.match(legal, /Tool and AI usage is billed monthly at actual use, with a \$30 monthly usage minimum\./);
  assert.match(legal, /charged to it each month at each membership renewal/);
  assert.match(legal, /Usage minimum adjustment/);
  assert.match(legal, /Any usage not yet billed is charged when the membership ends\./);
  assert.match(legal, /If a usage payment fails, paid AI agents pause until it is paid\./);
  assert.match(legal, /con un mínimo de uso de \$30 al mes/);
  assert.match(legal, /Ajuste por mínimo de uso/);
  assert.match(legal, /com um mínimo de uso de \$30 por mês/);
  assert.match(legal, /Ajuste pelo mínimo de uso/);
  assert.match(read('assets/i18n/legal.js'), /los agentes de IA de pago se pausan hasta que se pague/);
  assert.doesNotMatch(legal, /exempt|owner account|cuenta exenta/i);
  // No prepaid credit / auto-reload claims anywhere in new-member copy.
  const ownedElsewhere = /assets\/revamp\/(guided-enrollment|usage-billing-panel)\.js$|assets\/all-access\.js$/;
  const files = ['index.html', 'compensation.html', 'server/grok-voice/service.js', ...walk('pages'), ...walk('site'), ...walk('assets').filter((n) => /\.js$/.test(n) && !ownedElsewhere.test(n)), ...walk('trading-master/src').filter((n) => !/\.test\.tsx?$/.test(n)), ...walk('niche-masteries/src').filter((n) => !/\.test\.tsx?$/.test(n))];
  const prepaid = /auto-?reload|prepaid|recarga autom[áa]tica|cr[ée]dito (de uso )?prepagado|pr[ée]-pago|reloads? \$20|drops below \$5|baja de \$5|grace buffer|margen de gracia|usage credit|cr[ée]dito de uso/i;
  for (const name of files) assert.doesNotMatch(read(name), prepaid, name);
});

test('members never see the usage multiplier', () => {
  const visible = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');
  for (const name of Object.keys(PAGES)) assert.doesNotMatch(visible(page(name)), /mark-?up|multiplier|\b[25]\s?[x×]\b/i, name);
  assert.match(page('pricing'), /Tool and AI usage is billed monthly at actual use/);
  for (const name of ['revamp/offer-timer.js', 'trading-bot-admin.js', 'trading-bot-admin.css', 'all-access.js', 'membership-options.js', 'member-access.js', 'creative/studio.js', 'surplus-finder/workspace.js']) assert.ok(!/mark-?up\b|multiplier|× ?\d|\b\d+x (the )?(cost|provider)/i.test(read('assets/' + name)), name + ' mentions the multiplier');
  assert.match(read('trading-master/src/App.tsx'), /import\.meta\.env\.DEV \|\| import\.meta\.env\.VITE_TM_ADMIN === "1"/);
  assert.doesNotMatch(read('trading-master/src/Shell.tsx'), /"\/admin/);
  for (const name of [...walk('trading-master/dist'), ...walk(APPS.rei.dist), ...walk(APPS.commerce.dist)].filter((n) => n.endsWith('.js'))) assert.doesNotMatch(read(name), /markup multiplier|times your markup/i, name);
});

test('the homepage says what is free, what is paid, and promises nothing', () => {
  const home = read('index.html').match(/<!-- revamp:home-top -->[\s\S]*?<!-- \/revamp:home-bottom -->/)[0];
  assert.match(home, /<h1[^>]*>[\s\S]*?Learn for free\.[\s\S]*?Let AI agents do the work\.[\s\S]*?<\/h1>/);
  assert.match(home, /Results are not guaranteed/);
  assert.doesNotMatch(home, /countdown|days left|members online|watching now/i);
});

test('agent pages separate today from planned work and carry their disclaimer', () => {
  for (const [name, note] of [['commerce', /Sales are not guaranteed\. Product data may include estimates/], ['rei', /Estimates, not appraisals[\s\S]*does not raise or manage investor funds/]]) {
    const html = page(name);
    assert.match(html, /rv-chip-preview">Preview</, name);
    assert.match(html, /today/i, name);
    assert.match(html, /planned|not (yet )?(built|ready|live|connected)|coming soon/i, name);
    assert.match(html, note, name);
  }
  const control = read('trading-master/src/ControlCenter.tsx');
  assert.match(control, /Preview — simulated data/);
  assert.match(read('trading-master/src/floor.tsx'), /Sample session\. Not a live market\./);
});

test('each agent page has its three-stage funnel, right after the hero', () => {
  const expected = {
    commerce: { names: ['Model &amp; niche', 'Store setup', 'Launch workflows'], options: { store: 3, model: 3, niche: 4, goal: 4 }, caps: ['find', 'store', 'content', 'time'], after: 'class="cm-pipe"' },
    rei: { names: ['Strategy &amp; market', 'Deal rules', 'Launch workspace'], options: { strategy: 4, level: 3, market: 3 }, caps: ['screen', 'numbers', 'pitch', 'outreach'], after: 'class="re-board"' },
  };
  for (const [name, want] of Object.entries(expected)) {
    const html = page(name), from = html.indexOf(`data-funnel="${name}"`), to = html.indexOf(want.after);
    assert.ok(from > html.indexOf('<h1') && to > from, name + ' order');
    const funnel = html.slice(from, to);
    const bar = funnel.match(/<ol class="fn-bar"[\s\S]*?<\/ol>/)[0];
    assert.deepEqual([...bar.matchAll(/<span>([^<]+)<\/span>/g)].map((m) => m[1]), want.names);
    assert.equal(bar.match(/aria-current="step"/g).length, 1);
    assert.deepEqual([...funnel.matchAll(/data-stage="(\d)"/g)].map((m) => m[1]), ['1', '2', '3']);
    for (const [key, count] of Object.entries(want.options)) {
      const buttons = [...funnel.matchAll(new RegExp(`class="fn-opt" data-key="${key}" data-value="\\w+" aria-pressed="(\\w+)"`, 'g'))].map((m) => m[1]);
      assert.equal(buttons.length, count, key);
      assert.equal(buttons.filter((b) => b === 'true').length, 1, key + ' has one default');
    }
    assert.deepEqual([...funnel.matchAll(/data-cap="(\w+)"/g)].map((m) => m[1]), want.caps);
    assert.equal(funnel.match(/<dt>Planned, not live yet<\/dt>/g).length, 4, name + ' says what is planned');
    const last = funnel.slice(funnel.indexOf('data-stage="3"'));
    assert.match(funnel.slice(funnel.indexOf('data-stage="2"')), /class="fn-sim">Preview — simulated</);
    assert.match(funnel, /<aside class="fn-guide"/, name + ' has the AI Setup Guide');
    assert.match(last, /class="fn-ready"/, name + ' ends on a readiness checklist');
    assert.match(last, /href="https:\/\/www\.skool\.com\/moneymasteries" target="_blank" rel="noopener noreferrer">Open the Academy</);
    assert.match(last, /href="\/pricing">See All-Access, \$17\/month \+ usage</);
    assert.match(last, /href="\/\?join=1"/);
    assert.ok(html.indexOf('/assets/revamp/agent-funnels.js') < html.indexOf('/assets/revamp/site.js'), 'it listens before the first rv:lang');
  }
  assert.match(page('commerce'), /It is not connected to any sales channel today/);
  assert.match(page('rei'), /It never sends by itself/);
});

test('funnel text that a script writes is translated, and typed text is never HTML', () => {
  const window = {};
  new Function('window', read('assets/revamp/i18n.js'))(window);
  const { es, pt } = window.MM_REVAMP_I18N;
  for (const name of ['commerce', 'rei']) {
    const written = [...page(name).matchAll(/ data-(?:on|off|bad|thin|ok)="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(written.length >= 4, name);
    for (const text of written) assert.ok(es[text] && pt[text], text);
  }
  assert.doesNotMatch(read('assets/revamp/agent-funnels.js'), /innerHTML|insertAdjacentHTML|outerHTML|fetch\(|localStorage|cookie/);
});

test('funnels carry no filler, hype or invented proof', () => {
  for (const name of ['commerce', 'rei']) assert.doesNotMatch(page(name), /lorem|TODO|placeholder|guaranteed (income|profit|sales|returns)|passive income|testimonial|\d[\d,]* (members|students|users)/i, name);
});

test('each flagship page has its own stylesheet and theme color', () => {
  const color = (html) => html.match(/<meta name="theme-color" content="(#[0-9a-f]{6})"/i)[1].toLowerCase();
  const colors = [page('commerce'), page('rei'), read('index.html'), read('trading-master/index.html'), read(APPS.rei.html), read(APPS.commerce.html)].map(color);
  assert.equal(new Set(colors).size, 6, colors.join(' '));
  assert.deepEqual([read(APPS.rei.html), read(APPS.commerce.html)].map(color), ['#16422c', '#d91b68']);
  for (const name of ['commerce', 'rei', 'home', 'tower']) assert.match(read(`assets/revamp/${name}.css`), /prefers-reduced-motion|./);
  for (const name of ['commerce', 'rei']) assert.doesNotMatch(page(name), /mmCityBackdrop|master-control-city|spline/i);
});

test('every translated row is complete and the page text is covered', () => {
  const window = {};
  new Function('window', read('assets/revamp/i18n.js'))(window);
  const { es, pt } = window.MM_REVAMP_I18N;
  assert.deepEqual(Object.keys(es), Object.keys(pt));
  const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  for (const name of Object.keys(PAGES).filter((n) => n !== 'legal')) {
    const body = page(name).match(/<main[\s\S]*<\/footer>/)[0].replace(/<(\w+)[^>]*class="[^"]*\bnotranslate\b[^"]*"[^>]*>[^<]*<\/\1>/g, '');
    for (const [, raw] of body.matchAll(/>([^<]+)</g)) {
      const text = decode(raw).trim();
      if (/[a-z]{3}/i.test(text)) assert.ok(es[text] && pt[text], `${name}: no translation for "${text}"`);
    }
  }
});

test('/legal prints the same policies the app shows', async () => {
  const { readLegal } = await import('../site/build.mjs');
  const legal = readLegal(read('index.html'));
  assert.deepEqual(Object.keys(legal).sort(), ['disclaimer', 'earnings', 'refund', 'terms']);
  for (const id of Object.keys(legal)) assert.ok(page('legal').includes(`id="${id}"`), id);
  assert.ok(read('index.html').includes('drgainz@moneymasteries.com'));
});

test('the signed-in niche doors open the three mastery apps directly', () => {
  const doors = read('index.html').match(/<!-- revamp:member-home -->[\s\S]*?<!-- \/revamp:member-home -->/)[0];
  assert.match(doors, /<a class="hm-door hm-door-trading" href="\/trading-master\/">/);
  assert.match(doors, /<a class="hm-door hm-door-commerce" href="\/agents\/commerce">/);
  assert.match(doors, /<a class="hm-door hm-door-rei" href="\/agents\/rei">/);
  assert.doesNotMatch(doors, /data-route="(mystoremaster|reimaster)"/);
});

test('trading-master and both niche apps load the live voice and chat Agent bubble', () => {
  for (const name of ['trading-master/index.html', APPS.rei.html, APPS.commerce.html]) {
    assert.equal(read(name).match(/<script src="\/assets\/revamp\/grok-voice-bubble\.js" defer><\/script>/g)?.length, 1, name);
    assert.match(read(name), /<script src="\/assets\/revamp\/affiliate-links\.js"><\/script>/, name);
  }
  assert.match(read('niche-masteries/src/pages/Setup.tsx'), /MMGrokVoiceBubble\?\.setStep\?\.\(/);
});

test('the niche apps sell $17/month + usage with the $30 minimum as fine print, and build to their own folders', () => {
  const lang = read('niche-masteries/src/lang.ts');
  assert.ok(lang.includes('en: "$17/month + usage — full access to everything. Cancel anytime."'));
  assert.ok(lang.includes('en: "Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime."'));
  assert.match(read('niche-masteries/src/components.tsx'), /className="section of-band" id=\{id\}/);
  const vite = read('niche-masteries/vite.config.ts');
  assert.match(vite, /rei: \{ base: "\/agents\/rei\/", outDir: "dist-rei" \}/);
  assert.match(vite, /commerce: \{ base: "\/agents\/commerce\/", outDir: "dist-commerce" \}/);
  for (const app of Object.values(APPS)) {
    if (!fs.existsSync(path.join(root, app.dist, 'index.html'))) continue; // built by npm run build
    const html = read(`${app.dist}/index.html`);
    assert.ok(html.includes(`src="${app.address}/assets/`), app.address + ' assets live under its base');
  }
});

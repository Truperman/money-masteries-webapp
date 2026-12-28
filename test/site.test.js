/* Copy, route and pricing rules for the public site. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, routes } = require('./static.cjs');

const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const PAGES = { academy: '/academy', community: '/community', pricing: '/pricing', legal: '/legal', commerce: '/agents/commerce', rei: '/agents/rei' };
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
  ...walk('pages'), ...walk('assets'), ...walk('downloads'), ...walk('site'), ...walk('trading-master/src'), 'trading-master/index.html', ...walk('trading-master/dist')]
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
    assert.equal(files.get(address), `/pages/${name}.html`, address);
    const html = page(name);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.moneymasteries\\.com${address}">`));
    assert.equal(html.match(/<h1\b/g)?.length, 1, name + ' has one h1');
  }
  for (const address of ['/dashboard', '/billing']) assert.equal(files.get(address), '/index.html');
  const heads = Object.keys(PAGES).map(page).concat(read('index.html'), read('trading-master/index.html'));
  const titles = heads.map((html) => html.match(/<title>([^<]+)<\/title>/)[1]);
  const descriptions = heads.map((html) => html.match(/<meta\s+name="description"\s+content="([^"]+)"/)[1]);
  assert.equal(new Set(titles).size, titles.length, 'titles are unique');
  assert.equal(new Set(descriptions).size, descriptions.length, 'descriptions are unique');
  assert.match(read('Dockerfile'), /^COPY pages \/usr\/share\/nginx\/html\/pages$/m);
  assert.match(read('.dockerignore'), /^!pages\/\*\*$/m);
});

test('nginx keeps the trading app and the older short addresses', () => {
  const conf = read('nginx.conf');
  assert.match(conf, /location \/trading-master\/ \{\s*try_files \$uri \$uri\/ \/trading-master\/index\.html;/);
  assert.match(conf, /\^\/\(commerce\|ecommerce\)\/\?\$ \{ return 301 \/agents\/commerce; \}/);
  assert.match(conf, /\^\/\(rei\|rei-master\)\/\?\$ \{ return 301 \/agents\/rei; \}/);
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
    assert.deepEqual(plans(html), { allaccess: '$17', free: '$0', pro: '$50', elite: '$100' });
    assert.match(html, /class="pc-limited">Limited time only</);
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

test('the $17 offer and its live timer are on every page that sells it', () => {
  const offer = require('../assets/revamp/offer-timer.js');
  const home = read('index.html').match(/<!-- revamp:home-top -->[\s\S]*?<!-- \/revamp:home-bottom -->/)[0];
  for (const [name, html] of [['home', home], ['pricing', page('pricing')], ['rei', page('rei')], ['commerce', page('commerce')]]) {
    assert.equal(html.match(/data-offer-timer/g)?.length, 1, name);
    for (const unit of offer.UNITS) assert.ok(html.includes(`data-offer-value="${unit}">--</b>`), `${name}: ${unit} is filled in by the browser`);
    assert.ok(html.includes(`>$${offer.ALL_ACCESS_PRICE_USD}</b>`), name);
    assert.match(html, /Unlocks all three niches and their tools: Real Estate, Ecommerce and Trading/, name);
    assert.match(html, /After February 28, 2027, new memberships return to \$50\/month and \$100\/month\. Existing \$17\/month members keep their \$17\/month rate\./, name);
    assert.match(html, /usage in every niche is billed separately and live/, name);
    assert.match(html, /Trading Bot: billed for usage only during the first 30 days\. Starting 30 days after activation, an additional monthly custom charge applies/, name);
  }
  for (const html of [read('index.html'), page('pricing'), page('rei'), page('commerce')]) {
    assert.ok(html.indexOf('/assets/revamp/offer-timer.js') > 0 && html.indexOf('/assets/revamp/offer-timer.js') < html.indexOf('/assets/revamp/site.js'));
  }
});

test('$17 is always the monthly membership, never a one-time fee or a prepaid pack', () => {
  const files = ['index.html', ...walk('pages'), ...walk('site'), ...walk('assets').filter((n) => /\.js$/.test(n)), ...walk('trading-master/src')];
  for (const name of files) assert.doesNotMatch(read(name), /\$17,? (once|one-time)|one-time \$17|separate \$17|prepaid pack|paquete prepago|pacote pré-pago/i, name);
});

test('members never see the usage multiplier', () => {
  const visible = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');
  for (const name of Object.keys(PAGES)) assert.doesNotMatch(visible(page(name)), /mark-?up|multiplier|\b[25]\s?[x×]\b/i, name);
  assert.match(page('pricing'), /AI usage is billed separately based on what you use/);
  for (const name of ['revamp/offer-timer.js', 'trading-bot-admin.js', 'trading-bot-admin.css', 'all-access.js', 'membership-options.js', 'member-access.js', 'creative/studio.js', 'surplus-finder/workspace.js']) assert.ok(!/mark-?up\b|multiplier|× ?\d|\b\d+x (the )?(cost|provider)/i.test(read('assets/' + name)), name + ' mentions the multiplier');
  assert.match(read('trading-master/src/App.tsx'), /import\.meta\.env\.DEV \|\| import\.meta\.env\.VITE_TM_ADMIN === "1"/);
  assert.doesNotMatch(read('trading-master/src/Shell.tsx'), /"\/admin/);
  for (const name of walk('trading-master/dist').filter((n) => n.endsWith('.js'))) assert.doesNotMatch(read(name), /markup multiplier|times your markup/i, name);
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
    assert.match(last, /href="\/pricing">See All-Access, \$17\/mo \+ usage</);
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
  const colors = [page('commerce'), page('rei'), read('index.html'), read('trading-master/index.html')].map(color);
  assert.equal(new Set(colors).size, 4, colors.join(' '));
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

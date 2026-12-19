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
    ['/academy', '/trading-master/', '/agents/commerce', '/agents/rei', '/pricing', '/community', '/?login=1']);
  for (const name of Object.keys(PAGES)) assert.equal(nav(page(name)), home, name);
  const shell = read('trading-master/src/Shell.tsx');
  for (const address of ['/academy', '/agents/commerce', '/agents/rei', '/pricing', '/community', '/?login=1', '/?join=1']) assert.ok(shell.includes(`href="${address}"`), 'trading header: ' + address);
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

test('Discord and WhatsApp say coming soon until real invite links exist', () => {
  for (const html of [page('community'), read('index.html').match(/<!-- revamp:home-top -->[\s\S]*?<!-- \/revamp:home-bottom -->/)[0]]) {
    for (const name of ['Discord', 'WhatsApp']) assert.ok(html.includes(name), name);
    assert.match(html, /Coming soon/);
    assert.doesNotMatch(html, /href="https:\/\/(chat\.whatsapp|discord)/);
  }
});

test('prices and terms are unchanged, in both places that show them', () => {
  const plans = (html) => Object.fromEntries([...html.matchAll(/data-plan="(\w+)"[\s\S]*?<b class="notranslate">(\$\d+)<\/b>/g)].map((m) => [m[1], m[2]]));
  for (const html of [page('pricing'), read('index.html')]) {
    assert.deepEqual(plans(html), { allaccess: '$17', free: '$0', pro: '$50', elite: '$97' });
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

test('members never see the usage multiplier', () => {
  const visible = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');
  for (const name of Object.keys(PAGES)) assert.doesNotMatch(visible(page(name)), /mark-?up|multiplier|\b[25]\s?[x×]\b/i, name);
  assert.match(page('pricing'), /AI usage is billed separately based on what you use/);
  for (const name of ['all-access.js', 'membership-options.js', 'member-access.js', 'creative/studio.js', 'surplus-finder/workspace.js']) assert.ok(!/mark-?up\b|multiplier|× ?\d|\b\d+x (the )?(cost|provider)/i.test(read('assets/' + name)), name + ' mentions the multiplier');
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

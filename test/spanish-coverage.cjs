/* Browser check: with the site set to Spanish, no visible English may remain on key routes.
   Desktop + mobile, public pages, trading-master, signed-in dashboard screens and the open voice/chat bubble.
   Checks visible text plus visible placeholder, aria-label, title and alt. Exit 1 on leftover English,
   a page that fails to load, or a page that is not in Spanish.
   Usage: node test/spanish-coverage.cjs   (env: CHROME_PATH, MM_WORKERS=4, MM_FILTER=regex on job key) */
const fs = require('node:fs');
const { chromium } = require('playwright');
const { serve } = require('./static.cjs');
const { englishWords, isOnlyBrand } = require('./spanish-detect.cjs');

const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((file) => fs.existsSync(file));
const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const PUBLIC = ['/', '/pricing', '/academy', '/community', '/legal', '/agents/commerce', '/agents/rei', '/trading-master/', '/trading-master/setup'];
/* REAL ESTATE MASTERY and Ecommerce Mastery (React apps from niche-masteries/): every route. */
const NICHE_ROUTES = ['/', '/guide', '/setup', '/checkout', '/dashboard?sample=1', '/checklist?sample=1', '/terms'];
for (const app of ['/agents/rei', '/agents/commerce']) for (const route of NICHE_ROUTES.slice(1)) PUBLIC.push(app + route);
const SCREENS = ['account', 'plans', 'reimaster', 'businessmaster', 'financing', 'aicoach'];

/* Same sample sign-in as test/login-nav.cjs (kept in sync by hand; runs inside the page only). */
function sampleMember({ plan }) {
  const workspace = { projects: [{ id: 'p1', name: 'Candle shop' }], agents: [{ id: 'a', name: 'Nova', role: 'Product research' }],
    tasks: [{ id: '2', title: 'Approve product page draft', status: 'Needs review', agent: 'a', project: 'p1' }], activity: [], workLog: [], sales: [] };
  window.mmControlState = async () => ({ uid: 'demo', workspace, revision: 1 });
  window.callGetTileRegistry = async () => ({ tiles: [{ id: 'questionnaire', name: 'Business questionnaire', category: 'GAIN$', gainStep: 'questionnaire', displayOrder: 1 }] });
  window.callGetGainPlan = async () => ({ businessId: 'b1', gainPlan: Object.fromEntries(['questionnaire', 'merchant', 'website', 'social', 'marketing'].map((s) => [s, { status: 'complete' }])), questionnaire: {} });
  window.currentUser = { uid: 'demo', email: 'member@example.test', displayName: 'Sample Member', photoURL: '/assets/revamp/logo.png', emailVerified: true };
  window.userData = { plan, progress: {}, affiliateCode: 'MM000000' };
  if (plan === 'allaccess') sessionStorage.setItem('mmSampleAllAccess', '1');
  window.showLoggedIn(window.currentUser, window.userData);
  document.dispatchEvent(new Event('mm:auth'));
  document.head.insertAdjacentHTML('beforeend', '<style>#notifToast{display:none!important}</style>');
  scrollTo(0, 0);
}

/* Collects visible text nodes (with the nearest short ancestor text, for split brand names) and visible attributes. */
function collect() {
  const vis = (e) => !!(e && (e.checkVisibility ? e.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true }) : e.getClientRects().length));
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const e = n.parentElement;
    if (!e || e.closest('script,style,noscript,template') || !vis(e)) continue;
    const text = norm(n.nodeValue);
    if (!text) continue;
    const parents = [];
    for (let a = e, k = 0; a && a !== document.body && k < 3; a = a.parentElement, k++) { const t = norm(a.textContent); if (t.length < 80) parents.push(t); }
    out.push({ text, parents });
  }
  for (const el of document.querySelectorAll('[placeholder],[aria-label],[title],[alt]')) {
    if (!vis(el)) continue;
    for (const a of ['placeholder', 'aria-label', 'title', 'alt']) { const v = norm(el.getAttribute(a)); if (v) out.push({ text: '@' + a + ': ' + v, attr: v, parents: [] }); }
  }
  return out;
}

async function goto(page, url) {
  for (let k = 0; ; k++) {
    try { return await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 }); } catch (e) { if (k === 2) throw e; }
  }
}

(async () => {
  const { server, base } = await serve();
  let browser = null, launching = null;
  const getBrowser = () => {
    if (browser && browser.isConnected()) return browser;
    if (!launching) launching = chromium.launch({ executablePath: chrome, args: ['--disable-dev-shm-usage'] }).then((b) => { browser = b; launching = null; return b; });
    return launching;
  };

  const jobs = [];
  for (const size of Object.keys(SIZES)) {
    for (const url of PUBLIC) jobs.push({ size, url, key: url });
    jobs.push({ size, url: '/', key: '/ #bubble', bubble: true });
    jobs.push({ size, url: '/agents/rei', key: '/agents/rei #bubble', bubble: true });
    jobs.push({ size, url: '/agents/commerce/setup', key: '/agents/commerce/setup #bubble', bubble: true });
    jobs.push({ size, url: '/dashboard', key: '/dashboard home', screen: 'home' });
    jobs.push({ size, url: '/dashboard', key: '/dashboard home #bubble', screen: 'home', bubble: true });
    for (const s of SCREENS) jobs.push({ size, url: '/dashboard', key: '/dashboard ' + s, screen: s });
  }
  const filter = process.env.MM_FILTER ? new RegExp(process.env.MM_FILTER) : null;
  const queue = jobs.filter((j) => !filter || filter.test(j.size + ' ' + j.key));
  const failures = [];

  async function run(j) {
    const b = await getBrowser();
    const context = await b.newContext({ viewport: SIZES[j.size], isMobile: j.size === 'mobile', hasTouch: j.size === 'mobile' });
    try {
      await context.addCookies([{ name: 'mmlang', value: 'es', url: base }]);
      const page = await context.newPage();
      const res = await goto(page, base + j.url);
      if (!res || res.status() >= 400) return ['page failed to load: HTTP ' + (res ? res.status() : 'none')];
      await page.waitForLoadState('load', { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(1200);
      if (j.screen) {
        await page.evaluate(sampleMember, { plan: 'allaccess' });
        await page.waitForTimeout(800);
        if (j.screen !== 'home') { await page.evaluate((s) => window.showScreen(s), j.screen); await page.waitForTimeout(1000); }
      }
      const problems = [];
      if (j.bubble) {
        const panel = page.locator('#mmAgentPanel');
        for (let k = 0; k < 2 && !(await panel.isVisible().catch(() => false)); k++) {
          await page.locator('.gvb-launch').first().click({ timeout: 8000 }).catch(() => {});
          await panel.waitFor({ state: 'visible', timeout: 7000 }).catch(() => {});
        }
        if (!(await panel.isVisible().catch(() => false))) problems.push('voice/chat bubble did not open');
        await page.waitForTimeout(500);
      }
      const lang = await page.evaluate(() => document.documentElement.lang);
      if (!/^es/.test(lang)) problems.push('page is not in Spanish (html lang="' + lang + '")');
      const seen = new Set();
      for (const item of await page.evaluate(collect)) {
        if (seen.has(item.text)) continue;
        seen.add(item.text);
        // Split logos/doors ("Money <b>Masteries</b>", "Trading" + "Mastery") are fine when the parent is just the brand.
        if (item.parents.some(isOnlyBrand)) continue;
        const words = englishWords(item.attr || item.text);
        if (words.length) problems.push(item.text + '   [' + words.join(', ') + ']');
      }
      return problems;
    } finally { await context.close().catch(() => {}); }
  }

  async function worker() {
    for (let j = queue.shift(); j; j = queue.shift()) {
      let problems;
      for (let attempt = 0; attempt < 2; attempt++) {
        let timer;
        try {
          problems = await Promise.race([run(j), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout after 60s')), 60000); })]);
          break;
        } catch (e) { problems = ['page failed: ' + String(e.message || e).split('\n')[0]]; } finally { clearTimeout(timer); }
      }
      console.log((problems.length ? 'FAIL ' : 'ok   ') + j.size.padEnd(8) + j.key + (problems.length ? ' (' + problems.length + ')' : ''));
      if (problems.length) failures.push({ j, problems });
    }
  }
  const started = Date.now();
  await Promise.all(Array.from({ length: Number(process.env.MM_WORKERS || 4) }, worker));
  if (browser) await browser.close().catch(() => {});
  server.close();

  for (const { j, problems } of failures) {
    console.log('\n[' + j.size + '] ' + j.key);
    for (const p of problems) console.log('  - ' + p);
  }
  const total = failures.reduce((n, f) => n + f.problems.length, 0);
  console.log(`\n${failures.length ? 'FAILED' : 'PASSED'}: ${failures.length} page(s), ${total} problem(s), ${((Date.now() - started) / 1000).toFixed(0)}s`);
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

/* Opens the built site in Chrome. Run `npm run build` first, then `npm run test:site:ui`.
   Add a folder (node test/browser.cjs <folder>) to save review screenshots. Set CHROME_PATH if Chrome is elsewhere.
   The member screens use a made-up member and workspace: nothing signs in or reaches a server. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('./static.cjs');

const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const ROUTES = { home: '/', academy: '/academy', 'trading-master': '/trading-master/', commerce: '/agents/commerce', rei: '/agents/rei', pricing: '/pricing', community: '/community', legal: '/legal' };
const BANNED = /paid membership platform|credential revalidation|havenhomesdesignbuild|#1 way|loved by members|real commissions paid out|while you (learn and earn|sleep)|get paid while you learn|proven income|zero experience needed|founding member pricing ends|\$1,000\/month|unlock every course|mientras duermes|enquanto você dorme/i;
const MARKUP = /mark-?up|multiplier|margen de uso|cost times/i;
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((file) => fs.existsSync(file));
const shots = process.argv[2];

/* Signs in a sample member inside the page only. */
function sampleMember() {
  const iso = (hours) => new Date(Date.now() - hours * 36e5).toISOString();
  localStorage.setItem('mm-building-visit:demo', String(Date.now() - 20 * 36e5));
  const workspace = {
    projects: [{ id: 'p1', name: 'Candle shop' }, { id: 'p2', name: 'Lot research' }],
    agents: [{ id: 'a', name: 'Nova', role: 'Product research' }, { id: 'b', name: 'Forge', role: 'Store build', paused: true }],
    tasks: [
      { id: '1', title: 'Compare three candle suppliers', status: 'In progress', agent: 'a', project: 'p1' },
      { id: '2', title: 'Approve product page draft', status: 'Needs review', agent: 'a', project: 'p1' },
      { id: '3', title: 'Check flood zone for lot 14', status: 'Queued', project: 'p2' },
    ],
    activity: [{ text: 'Margin sheet saved', time: iso(5), project: 'p1' }],
    workLog: [{ kind: 'complete', time: iso(3), task: '9', title: 'Keyword list', agent: 'a', projectName: 'Candle shop' }], sales: [],
  };
  window.mmControlState = async () => ({ uid: 'demo', workspace, revision: 1 });
  window.currentUser = { uid: 'demo', email: 'member@example.test', displayName: 'Sample Member', photoURL: '/assets/revamp/logo.png' };
  window.userData = { plan: 'free', progress: {}, affiliateCode: 'MM000000' };
  window.showLoggedIn(window.currentUser, window.userData);
  document.dispatchEvent(new Event('mm:auth'));
  window.showScreen('dashboard');
  // No server here, so the app's own "could not verify membership" notice would cover the page.
  document.head.insertAdjacentHTML('beforeend', '<style>#notifToast{display:none!important}</style>');
  scrollTo(0, 0);
}

(async () => {
  const { server, base } = await serve();
  const browser = await chromium.launch({ executablePath: chrome, args: ['--use-gl=swiftshader'] });
  let checks = 0;
  const ok = (value, message) => { assert.ok(value, message); checks++; };
  const same = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  try {
    for (const [size, viewport] of Object.entries(SIZES)) {
      const mobile = size === 'mobile';
      const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('response', (r) => { if (r.url().startsWith(base) && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
      const fits = (name) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        .then((extra) => ok(extra <= 0, `${name} ${size} scrolls sideways by ${extra}px`));
      const save = async (name) => { if (shots) await page.screenshot({ path: path.join(shots, `${name}-${size}.png`) }); };
      const language = async (code) => { await context.addCookies([{ name: 'mmlang', value: code, url: base }]); };

      /* Public pages, three languages each. */
      for (const [name, address] of Object.entries(ROUTES)) {
        const seen = {};
        for (const code of ['en', 'es', 'pt']) {
          await language(code);
          await page.goto(base + address, { waitUntil: 'load' });
          await page.waitForTimeout(code === 'en' ? 2200 : 500);
          const text = await page.locator('body').innerText();
          ok(!BANNED.test(text), `${name} ${code}: ${text.match(BANNED)?.[0]}`);
          ok(!MARKUP.test(text), `${name} ${code}: ${text.match(MARKUP)?.[0]}`);
          same(await page.evaluate(() => document.documentElement.lang), code, `${name} language`);
          seen[code] = await page.locator('h1:visible').first().innerText();
          await fits(`${name} ${code}`);
          if (code === 'en') await save(name);
        }
        if (name !== 'legal') ok(seen.es !== seen.en && seen.pt !== seen.en, `${name} heading is not translated`);
      }

      /* The header menu. */
      await language('en');
      await page.goto(base + '/pricing');
      if (mobile) await page.locator('.rv-burger').click();
      else await page.locator('.rv-dd-btn').click();
      await page.locator('#rvAgents a[href="/agents/rei"]').waitFor({ state: 'visible', timeout: 3000 });
      checks++;
      await page.locator('.rv-lang [data-l="es"]').click();
      ok((await page.locator('.rv-nav').innerText()).includes('Precios'), 'the switch translates without a reload');
      await language('en');

      /* Join and log in open the right form on the homepage. */
      await page.goto(base + '/?join=1');
      await page.waitForFunction(() => document.activeElement?.id === 'suName', null, { timeout: 8000 });
      checks++;

      /* Trading Master: stages, preview desk, admin page not in the build. */
      await page.goto(base + '/trading-master/');
      same(await page.locator('#method h3').allInnerTexts(), ['Your setup', 'Your trading bot', 'Your Trading Master'], 'three stages');
      same(await page.locator('.caps article').count(), 6, 'six capabilities');
      ok(await page.getByText('Preview — simulated data').isVisible(), 'control center is labeled');
      same(await page.locator('.mc-pane').count(), 4, 'four panes');
      await page.locator('.mc-pane button[aria-expanded]').first().click();
      same(await page.locator('.mc-pane').count(), 1, 'one pane expanded');
      await page.keyboard.press('Escape');
      same(await page.locator('.mc-pane').count(), 4, 'Esc returns to four panes');
      await page.goto(base + '/trading-master/admin');
      same(await page.locator('h1').innerText(), 'Follow the trade.', 'the public build has no admin page');
      await page.goto(base + '/trading-master/guide');
      same(await page.locator('.stage-bar .now span').innerText(), 'Your setup', 'the guide starts at stage one');
      await page.goto(base + '/trading-master/dashboard?sample=maya');
      await page.waitForTimeout(1200);
      await fits('sample desk');

      /* Signed-out member routes ask for a login. */
      await page.goto(base + '/dashboard');
      await page.waitForTimeout(2200);

      /* The building, with the sample member. */
      await page.evaluate(sampleMember);
      await page.waitForTimeout(1500);
      same(await page.locator('#mmTower .tw-zone').count(), 6, 'six zones');
      for (const label of ['Lobby', 'Trading Floor', 'Studio', 'Land Office', 'Coach Suite', 'Finance Office']) ok(await page.locator('#mmTower .tw-zones').getByText(label, { exact: true }).isVisible(), label);
      same(await page.locator('#mmTower select').count(), 1, 'one floor picker');
      ok(!(await page.locator('#twPanel').isVisible()), 'the panel starts closed');
      ok(!(await page.locator('#sidebarAff').isVisible()), 'no affiliate box on the dashboard');
      ok(!(await page.locator('#dashLegacySection').isVisible()), 'no goal, sales or quick action tiles');
      await fits('dashboard');
      await save('dashboard');
      await page.locator('.tw-panel-btn').click();
      await page.waitForTimeout(500);
      ok(await page.locator('#twPanel').isVisible(), 'the panel opens');
      const work = await page.locator('#twPanel').innerText();
      ok(work.includes('Approve product page draft'), 'it shows work waiting for approval: ' + work);
      if (shots) await page.screenshot({ path: path.join(shots, `dashboard-panel-${size}.png`) });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      ok(!(await page.locator('#twPanel').isVisible()), 'Esc closes the panel');
      await page.locator('#mmTower .tw-zone').filter({ hasText: 'Finance Office' }).locator('button').first().click();
      await page.waitForTimeout(700);
      ok(page.url().endsWith('/billing'), 'Finance Office opens /billing');
      await page.goBack();
      await page.waitForTimeout(700);
      ok(page.url().endsWith('/dashboard'), 'Back returns to the building');
      for (const view of ['plans', 'account', 'commissions', 'universitymaster', 'communitymaster', 'aicoach']) {
        await page.evaluate((screen) => window.showScreen(screen), view);
        await page.waitForTimeout(700);
        const text = await page.locator('#appLayout .screen.active').innerText();
        ok(!BANNED.test(text), `${view}: ${text.match(BANNED)?.[0]}`);
        ok(!MARKUP.test(text), `${view}: ${text.match(MARKUP)?.[0]}`);
        await fits(view);
      }
      same(errors, [], `${size} page errors`);
      await context.close();
    }

    /* Reduced motion. */
    const calm = await browser.newPage({ reducedMotion: 'reduce' });
    for (const address of ['/agents/commerce', '/agents/rei', '/pricing', '/trading-master/']) {
      await calm.goto(base + address);
      await calm.waitForTimeout(600);
      const moving = await calm.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity && a.effect.getComputedTiming().duration > 1).length);
      same(moving, 0, `${address} keeps moving with reduced motion on`);
    }
    console.log(`site browser checks passed: ${checks}`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });

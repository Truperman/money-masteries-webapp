/* Signed-in navigation: the three niches are home, My Building opens only when clicked,
   the agent chat stays closed until clicked, and every Academy link goes to Skool.
   Run `npm run build` first (for /trading-master/), then `node test/login-nav.cjs [shots folder]`.
   Uses a made-up member: nothing signs in, reaches a server, Stripe or xAI. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('./static.cjs');

const SKOOL = 'https://www.skool.com/moneymasteries';
const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 }, small: { width: 360, height: 800 } };
const NAMES = ['Trading Mastery', 'Ecommerce Mastery', 'REAL ESTATE MASTERY'];
const OLD_NAMES = /REI Master\b|Trading Master\b|Commerce Agent|Ecommerce Master\b|Agente de Comerci|Agente de Comérci/;
/* Every way a member normally arrives. None of them asks for My Building. */
const ENTRIES = ['/', '/dashboard', '/?login=1', '/dashboard?login=1'];
const PUBLIC = ['/', '/academy', '/pricing', '/community', '/legal', '/agents/commerce', '/agents/rei', '/agents/commerce/setup', '/agents/rei/setup', '/agents/commerce/guide', '/agents/rei/guide', '/trading-master/'];
const FREE_ACADEMY = /Free Academy|Academia gratis|Academia grátis/i;
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((file) => fs.existsSync(file));
const shots = process.argv[2] || '/workspace/mm-revamp-claude-shots';

/* Signs in a sample member inside the page only. `pendingGain` leaves a GAIN$ step
   pending, which used to open the setup guide and the agent chat on its own. */
function sampleMember({ plan, pendingGain }) {
  const workspace = { projects: [{ id: 'p1', name: 'Candle shop' }], agents: [{ id: 'a', name: 'Nova', role: 'Product research' }],
    tasks: [{ id: '2', title: 'Approve product page draft', status: 'Needs review', agent: 'a', project: 'p1' }], activity: [], workLog: [], sales: [] };
  window.mmControlState = async () => ({ uid: 'demo', workspace, revision: 1 });
  window.callGetTileRegistry = async () => ({ tiles: [{ id: 'questionnaire', name: 'Business questionnaire', category: 'GAIN$', gainStep: 'questionnaire', displayOrder: 1 }] });
  window.callGetGainPlan = async () => ({ businessId: 'b1', gainPlan: pendingGain ? { questionnaire: { status: 'pending' } } : Object.fromEntries(['questionnaire', 'merchant', 'website', 'social', 'marketing'].map((s) => [s, { status: 'complete' }])), questionnaire: {} });
  window.currentUser = { uid: 'demo', email: 'member@example.test', displayName: 'Sample Member', photoURL: '/assets/revamp/logo.png', emailVerified: true };
  window.userData = { plan, progress: {}, affiliateCode: 'MM000000' };
  // Paid access is checked on the server; the app's sample switch stands in for an active All-Access member.
  if (plan === 'allaccess') sessionStorage.setItem('mmSampleAllAccess', '1');
  window.showLoggedIn(window.currentUser, window.userData);
  document.dispatchEvent(new Event('mm:auth'));
  // A real first login shows the dashboard without calling showScreen, so don't call it here.
  // No server here, so the app's own "could not verify membership" notice would cover the page.
  document.head.insertAdjacentHTML('beforeend', '<style>#notifToast{display:none!important}</style>');
  scrollTo(0, 0);
}

(async () => {
  const { server, base } = await serve();
  const browser = await chromium.launch({ executablePath: chrome, args: ['--use-gl=swiftshader'] });
  fs.mkdirSync(shots, { recursive: true });
  let checks = 0;
  const ok = (value, message) => { assert.ok(value, message); checks++; };
  const same = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };

  const fits = async (page, at) => same(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, at + ': no horizontal overflow');
  const noFreeAcademy = async (page, at) => {
    const text = await page.evaluate(() => document.body.innerText);
    ok(!FREE_ACADEMY.test(text), `${at}: shows "${text.match(FREE_ACADEMY)?.[0]}"`);
  };
  /* Every Academy link, shown or not, goes to Skool; the ones on screen read Academy. */
  const academyLinks = async (page, at, { least = 1 } = {}) => {
    const links = await page.evaluate(() => [...document.querySelectorAll('a')]
      .filter((a) => /academ/i.test(a.textContent))
      .map((a) => ({ href: a.href, rel: a.rel, target: a.target, label: (a.querySelector('.nav-item-label') || a).innerText.trim(), raw: a.textContent.trim(), shown: !!a.getClientRects().length && getComputedStyle(a).visibility !== 'hidden' })));
    for (const link of links) {
      same(link.href, SKOOL, `${at}: "${link.raw}" goes to Skool`);
      if (link.target === '_blank') ok(/noopener/.test(link.rel) && /noreferrer/.test(link.rel), `${at}: "${link.raw}" new tab is noopener noreferrer`);
      ok(!FREE_ACADEMY.test(link.raw) && !/free|gratis|grátis/i.test(link.label), `${at}: "${link.raw}" does not say free`);
    }
    const shown = links.filter((l) => l.shown);
    ok(shown.length >= least, `${at}: ${shown.length} Academy links on screen`);
    return shown;
  };

  /* The three names sit inside their arched doors, on one shared bottom line. */
  const doorsFit = async (page, at) => {
    const doors = await page.locator('#mmNiches .hm-door').evaluateAll((all) => all.map((door) => {
      const box = door.getBoundingClientRect(), name = door.querySelector('.hm-door-name');
      const parts = [...name.children].map((part) => part.getBoundingClientRect());
      return { inside: parts.every((p) => p.left >= box.left && p.right <= box.right && p.bottom <= box.bottom), bottom: Math.round(Math.max(...parts.map((p) => p.bottom))), whole: name.scrollWidth <= name.clientWidth + 1 };
    }));
    ok(doors.every((d) => d.inside && d.whole), at + ': door names fit inside their doors ' + JSON.stringify(doors));
    ok(Math.max(...doors.map((d) => d.bottom)) - Math.min(...doors.map((d) => d.bottom)) <= 1, at + ': door names share a bottom line ' + JSON.stringify(doors));
  };
  /* The headline starts below the header, inside the screen, on first load. */
  const titleVisible = async (page, at) => {
    const [title, head, y, height] = await page.evaluate(() => [document.querySelector('#mmNichesTitle').getBoundingClientRect().top, document.querySelector('#mainNav').getBoundingClientRect().bottom, scrollY, innerHeight]);
    same(y, 0, at + ': home opens at the top');
    ok(title >= head && title < height / 2, `${at}: "Choose your niche." starts at ${title}px, below the ${head}px header`);
  };
  /* The menu shows the Mastery names, and no old name is left on screen. */
  const names = async (page, at) => {
    same(await page.locator('#nav-trading-master .nav-item-label, #nav-mystoremaster .nav-item-label, #nav-reimaster .nav-item-label').evaluateAll((all) => all.map((el) => el.textContent.replace(/ 🔒$/, '').trim())), NAMES, at + ': menu names');
    const text = await page.evaluate(() => document.body.innerText);
    ok(!OLD_NAMES.test(text), `${at}: still shows "${text.match(OLD_NAMES)?.[0]}"`);
  };
  /* The signed-out page smooth-scrolls to its login box; sign in once it has stopped,
     as a person typing a password would. */
  const quiet = async (page) => {
    let last = -1, still = 0;
    for (let i = 0; i < 40 && still < 3; i++) { await page.waitForTimeout(100); const y = await page.evaluate(() => scrollY); still = y === last ? still + 1 : 0; last = y; }
  };
  /* A locked tool checks access before it opens Billing, so wait for the screen to settle. */
  const settle = async (page) => {
    let last = '', same = 0;
    for (let i = 0; i < 40 && same < 3; i++) {
      await page.waitForTimeout(150);
      const now = await page.evaluate(() => document.querySelector('#appLayout .screen.active')?.id + location.pathname + location.search);
      same = now === last ? same + 1 : 0; last = now;
    }
  };

  const goHomeForDoors = async (page) => {
    await page.evaluate(() => window.hideMasterPreviewOverlay?.());
    if (!(await page.locator('#mmNiches').isVisible())) { await page.locator('#mainNav .nav-brand').click(); await page.locator('#mmNiches').waitFor({ state: 'visible' }); }
  };

  async function member({ size, plan, pendingGain, save }) {
    const viewport = SIZES[size], mobile = size !== 'desktop', at = `${size} ${plan}${pendingGain ? ' + pending GAIN$' : ''}`;
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (r) => { if (/x\.ai|grok\.com|api\.stripe\.com/.test(r.url())) errors.push('live call: ' + r.url()); });
    await context.route('https://www.skool.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>Skool</title>' }));
    await page.goto(base + '/dashboard');
    await page.waitForTimeout(1500);
    await quiet(page);
    await page.evaluate(sampleMember, { plan, pendingGain });

    /* Home: the three niches, no building. Wait to catch a delayed pop-up. */
    const home = page.locator('#mmNiches');
    await home.waitFor({ state: 'visible' });
    const doors = home.locator('.hm-door');
    same(await doors.count(), 3, at + ': three niches');
    for (const [i, name] of NAMES.entries()) {
      ok(await doors.nth(i).isVisible(), `${at}: ${name} door visible`);
      same((await doors.nth(i).locator('.hm-door-name').textContent()).replace(/\s+/g, ' ').trim(), name, `${at}: door ${i + 1}`);
    }
    same(await doors.nth(0).getAttribute('href'), '/trading-master/', at + ': Trading Mastery link');
    ok(!(await page.locator('#mmTower').isVisible()), at + ': no building on home');
    ok(!(await page.locator('#mmTower .tw-photo img').isVisible()), at + ': no building photo on home');
    ok(!(await page.locator('#nav-dashboard').evaluate((el) => el.classList.contains('active') || el.hasAttribute('aria-current'))), at + ': My Building is not selected on home');
    await page.waitForTimeout(4000);
    ok(!(await page.locator('.gvb-panel').isVisible()), at + ': chat stays closed after sign-in');
    same(await page.evaluate(() => window.MMGrokVoiceBubble.isOpen()), false, at + ': bubble reports closed');
    same(await page.locator('#mmDsOverlay').count(), 0, at + ': setup guide stays closed');
    ok(await page.locator('.gvb-launch').isVisible(), at + ': launcher is there');
    ok(page.url().endsWith('/dashboard'), at + ': address is /dashboard, got ' + page.url());
    await fits(page, at + ' home');
    await doorsFit(page, at);
    await names(page, at + ' home');
    if (mobile) {
      same(await page.locator('.mm-mobile-bar [data-route="mybuilding"]').evaluate((b) => b.textContent.replace(/^\W+/, '').trim()), 'My Building', at + ': bottom bar says My Building');
      ok(await page.locator('.mm-mobile-bar [data-route="mybuilding"]').evaluate((b) => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().height <= 70), at + ': My Building fits its tab on one line');
      ok(!(await page.locator('.mm-mobile-bar [data-route="mybuilding"]').evaluate((b) => b.classList.contains('active'))), at + ': bottom bar does not select My Building on home');
    }
    await titleVisible(page, at);
    await noFreeAcademy(page, at + ' home');
    const homeLinks = await academyLinks(page, at + ' home', { least: mobile ? 0 : 1 });
    if (!mobile) same(homeLinks.map((l) => l.label), ['Academy'], at + ': the menu Academy link');
    if (save) await page.screenshot({ path: path.join(shots, `login-home-niches-${size}.png`) });

    /* Spanish: the home and the menu Academy link translate. */
    if (!mobile) {
      await page.locator('#mainNav .site-lang [data-l="es"]').click();
      await page.waitForTimeout(300);
      same((await page.locator('#mmNichesTitle span').innerText()).trim(), 'Elige tu nicho.', at + ': Spanish home title');
      same((await page.locator('#nav-universitymaster .nav-item-label').innerText()).trim(), 'Academia', at + ': Spanish menu Academy');
      same((await page.locator('#nav-universitymaster .nav-item-niche').innerText()).trim(), 'En Skool', at + ': Spanish menu Academy note');
      await noFreeAcademy(page, at + ' home in Spanish');
      await page.locator('#mainNav .site-lang [data-l="en"]').click();
      await page.waitForTimeout(300);
    }

    /* The chat opens on a click. */
    await page.locator('.gvb-launch').click();
    ok(await page.locator('.gvb-panel').isVisible(), at + ': clicking the launcher opens the chat');
    await page.locator('.gvb-close').click();
    ok(!(await page.locator('.gvb-panel').isVisible()), at + ': the chat closes');

    /* My Building, from the menu. */
    if (mobile) {
      await page.locator('.mm-menu-button').click();
      await page.locator('#nav-universitymaster').waitFor({ state: 'visible' });
      await page.waitForTimeout(400);
      await academyLinks(page, at + ' open menu');
    }
    await page.locator('#nav-dashboard').click();
    const tower = page.locator('#mmTower');
    await tower.waitFor({ state: 'visible' });
    ok(await page.locator('#mmTower .tw-photo img').isVisible(), at + ': the building photo shows');
    same(await page.locator('#mmTower .tw-zone').count(), 6, at + ': six zones');
    ok(!(await home.isVisible()), at + ': niches hide inside My Building');
    ok(await page.locator('#nav-dashboard').evaluate((el) => el.classList.contains('active') && el.getAttribute('aria-current') === 'page'), at + ': My Building is selected');
    ok(page.url().endsWith('/dashboard?view=mybuilding'), at + ': address ' + page.url());
    same((await page.locator('#mmTower .tw-zone[data-zone="lobby"] span').first().innerText()).trim(), 'Academy & Community', at + ': lobby label');
    const zoneText = await page.locator('#mmTower').innerText();
    for (const name of NAMES) ok(zoneText.includes(name), `${at}: My Building names ${name}`);
    ok(!OLD_NAMES.test(zoneText), at + ': My Building has no old names');
    if (mobile) ok(await page.locator('.mm-mobile-bar [data-route="mybuilding"]').evaluate((b) => b.classList.contains('active')), at + ': bottom bar selects My Building');
    await fits(page, at + ' building');
    await noFreeAcademy(page, at + ' building');
    if (save) {
      // The menu drawer slides away first; take the picture once it is off screen.
      await page.waitForFunction(() => document.querySelector('#appLayout .sidebar').getBoundingClientRect().right <= 0 || innerWidth > 920, null, { timeout: 5000 });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(shots, `my-building-tab-${size}.png`) });
    }

    /* The Lobby opens Skool in a new tab. */
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('#mmTower .tw-zone[data-zone="lobby"] button').first().click()]);
    await popup.waitForLoadState();
    same(popup.url().replace(/\/$/, ''), SKOOL, at + ': the Lobby opens Skool');
    await popup.close();

    /* Back in history returns to the niches. */
    await page.goBack();
    await page.waitForTimeout(500);
    ok(await home.isVisible() && !(await tower.isVisible()), at + ': history back returns to the niches');
    ok(page.url().endsWith('/dashboard'), at + ': back address ' + page.url());

    /* The full building returns to My Building. */
    if (mobile) { await page.locator('.mm-menu-button').click(); await page.waitForTimeout(400); }
    await page.locator('#nav-dashboard').click();
    await tower.waitFor({ state: 'visible' });
    await page.evaluate(() => window.showScreen('building', { keepBuilding: true }));
    same(await page.evaluate(() => document.body.dataset.mmDashboard), 'building', at + ': full building mode');
    ok(await page.locator('#nav-dashboard').evaluate((el) => el.classList.contains('active')), at + ': My Building stays selected in the full building');
    ok(await page.locator('.tw-back').isVisible(), at + ': way back from the full building');
    same((await page.locator('.tw-back').innerText()).trim(), '← Back to My Building', at + ': back label');
    await page.locator('.tw-back').click();
    ok(await tower.isVisible(), at + ': back returns to My Building');
    ok(page.url().endsWith('/dashboard?view=mybuilding'), at + ': back address ' + page.url());

    /* The logo returns to the niches. */
    await page.locator('#mainNav .nav-brand').click();
    ok(await home.isVisible() && !(await tower.isVisible()), at + ': the logo returns to the niches');
    ok(!(await page.locator('#nav-dashboard').evaluate((el) => el.classList.contains('active'))), at + ': My Building is not selected after the logo');

    /* The Commerce and REI doors open their full mastery apps, just like Trading. */
    for (const [door, address] of [['commerce', '/agents/commerce'], ['rei', '/agents/rei']]) {
      const link = page.locator(`#mmNiches .hm-door-${door}`);
      same([await link.getAttribute('href'), await link.getAttribute('data-mm-action'), await link.getAttribute('data-route')], [address, null, null], `${at}: ${door} door links to ${address}`);
    }
    ok(!(await page.locator('.gvb-panel').isVisible()), at + ': the chat is still closed');

    /* The Academy menu link opens Skool (desktop; mobile was checked in the open menu). */
    if (!mobile) {
      const [tab] = await Promise.all([page.waitForEvent('popup'), page.locator('#nav-universitymaster').click()]);
      same(tab.url().replace(/\/$/, ''), SKOOL, at + ': the menu Academy opens Skool');
      await tab.close();
    }
    /* Clicking a niche door leaves the dashboard for that mastery app. */
    await goHomeForDoors(page);
    await page.locator('#mmNiches .hm-door-rei').click();
    await page.waitForURL((url) => url.pathname === '/agents/rei', { timeout: 10000 });
    await page.locator('.desk-bar-title').waitFor({ state: 'visible' });
    same((await page.locator('.desk-bar-title').innerText()).trim(), 'REAL ESTATE MASTERY v.1.0 (Genio)', at + ': the REI door opens REAL ESTATE MASTERY');
    same(errors, [], at + ': page errors');
    await context.close();
  }

  /* Every normal way in, fresh and returning, lands on the three niches. A watcher
     records the building or a building mode if it ever shows, even for a moment. */
  async function entries(size) {
    const viewport = SIZES[size], mobile = size !== 'desktop';
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    await context.addInitScript(() => {
      window.__sawBuilding = [];
      const look = () => {
        const tower = document.getElementById('mmTower'), mode = document.body?.dataset.mmDashboard;
        if (tower && tower.getClientRects().length && getComputedStyle(tower).visibility !== 'hidden') window.__sawBuilding.push('#mmTower');
        if (['building', 'manual', 'tower'].includes(mode)) window.__sawBuilding.push(mode);
        if (/view=(mybuilding|building|manual)/.test(location.search)) window.__sawBuilding.push(location.search);
      };
      setInterval(look, 40);
    });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const arrive = async (address, at) => {
      await page.goto(base + address);
      await page.waitForTimeout(1500);
      await quiet(page);
      await page.evaluate(sampleMember, { plan: 'free', pendingGain: true });
      await page.locator('#mmNiches').waitFor({ state: 'visible' });
      await page.waitForTimeout(2500);
      ok(await page.locator('#mmNiches').isVisible(), at + ': the niches show');
      ok(!(await page.locator('#mmTower').isVisible()), at + ': no building');
      same(await page.evaluate(() => document.body.dataset.mmDashboard), 'home', at + ': home mode');
      same(await page.evaluate(() => [...new Set(window.__sawBuilding)]), [], at + ': the building never showed');
      ok(page.url().endsWith('/dashboard'), at + ': address ' + page.url());
      ok(!(await page.locator('.gvb-panel').isVisible()), at + ': chat stays closed');
      if (mobile) await titleVisible(page, at);
    };
    for (const address of ENTRIES) {
      await arrive(address, `${size} fresh ${address}`);
      // Visit My Building, then come back later the normal way: still the niches.
      if (mobile) { await page.locator('.mm-mobile-bar [data-route="mybuilding"]').click(); }
      else await page.locator('#nav-dashboard').click();
      await page.locator('#mmTower').waitFor({ state: 'visible' });
      ok(page.url().endsWith('/dashboard?view=mybuilding'), `${size} ${address}: My Building opened from its button`);
      await arrive(address, `${size} returning ${address}`);
    }
    same(errors, [], size + ' entries: page errors');
    await context.close();
  }

  /* A deep link opens My Building directly, because it was asked for. */
  async function deepLink() {
    const page = await browser.newPage({ viewport: SIZES.desktop });
    await page.goto(base + '/dashboard?view=mybuilding');
    await page.waitForTimeout(1500);
    await quiet(page);
    await page.evaluate(sampleMember, { plan: 'free', pendingGain: false });
    await page.waitForTimeout(500);
    ok(await page.locator('#mmTower').isVisible() && !(await page.locator('#mmNiches').isVisible()), 'deep link opens My Building');
    await page.close();
  }

  async function publicPages(size) {
    const viewport = SIZES[size];
    const context = await browser.newContext({ viewport, isMobile: size === 'mobile', hasTouch: size === 'mobile' });
    const page = await context.newPage();
    for (const address of PUBLIC) {
      await page.goto(base + address);
      await page.waitForTimeout(address === '/trading-master/' || address.startsWith('/agents/') ? 1200 : 500);
      const at = `${size} ${address}`;
      await noFreeAcademy(page, at);
      const [text, title] = await page.evaluate(() => [document.body.innerText, document.title]);
      ok(!OLD_NAMES.test(text) && !OLD_NAMES.test(title), `${at}: old name "${(text + title).match(OLD_NAMES)?.[0]}"`);
      await academyLinks(page, at, { least: size === 'desktop' ? 1 : 0 });
      await fits(page, at);
    }
    for (const [code, word] of [['es', 'Academia'], ['pt', 'Academia']]) {
      await context.addCookies([{ name: 'mmlang', value: code, url: base }]);
      await page.goto(base + '/pricing');
      await page.waitForTimeout(500);
      await noFreeAcademy(page, `${size} /pricing ${code}`);
      if (size === 'desktop') same((await page.locator(`.rv-nav a[href="${SKOOL}"]`).innerText()).trim(), word, `${size} /pricing ${code} header reads ${word}`);
    }
    await context.close();
  }

  try {
    await member({ size: 'desktop', plan: 'free', pendingGain: true, save: true });
    await member({ size: 'desktop', plan: 'allaccess', pendingGain: true });
    await member({ size: 'mobile', plan: 'free', pendingGain: true, save: true });
    await member({ size: 'mobile', plan: 'allaccess', pendingGain: false });
    await member({ size: 'small', plan: 'free', pendingGain: false });
    await entries('desktop');
    await entries('mobile');
    await deepLink();
    await publicPages('desktop');
    await publicPages('mobile');
    console.log(`login nav checks passed: ${checks}`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });

/* The signed-in home and My Building: data rules and wiring. Layout and clicks are in browser.cjs and login-nav.cjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root } = require('./static.cjs');
const { ZONES, TABS, ACADEMY, summarize } = require('../assets/revamp/tower.js');
const { path: address } = require('../assets/revamp/router.js');

test('the building has the six zones from the spec', () => {
  assert.deepEqual(ZONES.map((z) => [z.name, z.what, z.cost, z.href || z.go]), [
    ['Finance Office', 'Usage & Billing', undefined, 'plans'],
    ['Coach Suite', 'Dr. Gainz AI Coach', 'free', 'aicoach'],
    ['Land Office', 'REAL ESTATE MASTERY', 'paid', 'reimaster'],
    ['Studio', 'Ecommerce Mastery', 'paid', 'mystoremaster'],
    ['Trading Floor', 'Trading Mastery', 'paid', '/trading-master/'],
    ['Lobby', 'Academy & Community', 'free', 'https://www.skool.com/moneymasteries'],
  ]);
  assert.equal(ACADEMY, 'https://www.skool.com/moneymasteries');
  assert.equal(ZONES.find((z) => z.id === 'lobby').external, true, 'Skool opens in a new tab');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const zone of ZONES) for (const screen of [zone.go, zone.also?.go]) if (screen) assert.ok(html.includes(`id="screen-${screen}"`), screen);
});

test('one panel holds all six report lists', () => {
  assert.deepEqual(TABS.map(([id]) => id), ['agents', 'working', 'attention', 'next', 'results', 'away']);
});

test('summarize sorts saved work into the right lists', () => {
  const now = Date.parse('2026-12-19T12:00:00Z'), hours = (h) => new Date(now - h * 36e5).toISOString();
  const view = summarize({
    projects: [{ id: 'p', name: 'Candles' }],
    agents: [{ id: 'a', name: 'Nova', role: 'Research' }, { id: 'b', name: 'Forge', paused: true }, { id: 'c', name: 'Idle' }],
    tasks: [
      { id: 1, title: 'Run', status: 'In progress', agent: 'a', project: 'p' },
      { id: 2, title: 'Stuck', status: 'In progress', blocker: 'key', agent: 'c' },
      { id: 3, title: 'Review', status: 'Needs review' },
      { id: 4, title: 'Later', status: 'Queued', schedule: { start: '2026-12-21' } },
      { id: 5, title: 'Sooner', status: 'Queued', schedule: { start: '2026-12-20' } },
      { id: 'draft', title: 'Shipped example', status: 'Queued', workflow: 'tiktok' },
      { id: 7, title: 'Done but flagged', status: 'Complete', blocker: 'old' },
    ],
    activity: [{ text: 'old', time: hours(9) }, { text: 'new', time: hours(1), project: 'p' }],
    workLog: [
      { kind: 'complete', time: hours(2), task: 9, title: 'Keyword list' },
      { kind: 'result', time: hours(3), task: 9, title: 'Keyword list' },
      { kind: 'complete', time: hours(30), task: 8, title: 'Before my visit' },
    ],
  }, now - 10 * 36e5, now);
  const titles = (list) => list.map((item) => item.title);
  assert.deepEqual(view.counts, { total: 3, working: 1, paused: 1 });
  assert.deepEqual(titles(view.working), ['Run']);
  assert.deepEqual(titles(view.attention), ['Stuck', 'Review']);
  assert.deepEqual(titles(view.next), ['Sooner', 'Later']);
  assert.deepEqual(titles(view.results), ['new', 'old']);
  assert.deepEqual(titles(view.away), ['Keyword list']);
  assert.equal(view.working[0].detail, 'Nova · Candles');
});

test('an empty or broken workspace gives empty lists, not an error', () => {
  for (const value of [null, undefined, {}, { tasks: 'x', agents: null }]) {
    const view = summarize(value);
    for (const [id] of TABS) assert.deepEqual(view[id], []);
    assert.deepEqual(view.floors, []);
  }
});

test('member screens have stable addresses', () => {
  assert.equal(address('dashboard'), '/dashboard');
  assert.equal(address('mybuilding'), '/dashboard?view=mybuilding');
  assert.equal(address('plans'), '/billing');
  assert.equal(address('aicoach'), '/dashboard?view=aicoach');
  assert.equal(address('a&b'), '/dashboard?view=a%26b');
});

test('a free account is never asked for a card at signup', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /Card-on-file policy/);
  assert.match(html, /A free account never needs a card/);
});

test('the Master Control connection and the building/manual switch are intact', () => {
  const control = fs.readFileSync(path.join(root, 'assets/master-control.js'), 'utf8');
  const masters = fs.readFileSync(path.join(root, 'assets/masters.js'), 'utf8');
  assert.match(control, /openSurface:mode=>window\.showScreen\?\.\(mode==='manual'\?'manual':'building'\)/);
  assert.match(control, /window\.mmControlState/);
  assert.match(masters, /mmLaunchControl\(\{\s*manual\s*\}\)/);
});

test('sign-in lands on the three niches; the building waits behind My Building', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const masters = fs.readFileSync(path.join(root, 'assets/masters.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'assets/revamp/tower.css'), 'utf8');
  const niches = html.match(/<!-- revamp:member-home -->([\s\S]*?)<!-- \/revamp:member-home -->/)[1];
  assert.deepEqual([...niches.matchAll(/class="hm-door hm-door-(\w+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]),
    [['trading', '/trading-master/'], ['commerce', '/agents/commerce'], ['rei', '/agents/rei']]);
  assert.doesNotMatch(niches, /data-mm-action="navigate"/, 'every door opens its mastery app directly, like Trading');
  assert.match(html, /id="nav-dashboard" onclick="showScreen\('mybuilding'\)">/, 'My Building opens the building');
  assert.doesNotMatch(html.match(/<button[^>]*id="nav-dashboard"[^>]*>/)[0], /\bactive\b/, 'My Building is not selected before it is clicked');
  assert.match(masters, /data-route="mybuilding"><span>⌂<\/span>My Building<\/button>/, 'the quick bar opens My Building');
  assert.match(masters, /tower \? "tower" : "home"/);
  assert.match(css, /body\[data-mm-dashboard="home"\] #screen-dashboard>:not\(#mmNiches\)\{display:none!important\}/);
  assert.match(css, /body:not\(\[data-mm-dashboard="tower"\]\) #mmTower\{display:none!important\}/);
});

test('nothing opens the setup guide or the agent chat on its own after sign-in', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /function mmMaybePromptGainPlan\(\)\{\}/);
});

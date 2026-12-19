/* The building dashboard's data rules. Layout and clicks are in browser.cjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root } = require('./static.cjs');
const { ZONES, TABS, summarize } = require('../assets/revamp/tower.js');
const { path: address } = require('../assets/revamp/router.js');

test('the building has the six zones from the spec', () => {
  assert.deepEqual(ZONES.map((z) => [z.name, z.what, z.cost, z.href || z.go]), [
    ['Finance Office', 'Usage & Billing', undefined, 'plans'],
    ['Coach Suite', 'Dr. Gainz AI Coach', 'free', 'aicoach'],
    ['Land Office', 'REI Master', 'paid', 'reimaster'],
    ['Studio', 'Commerce Agent', 'paid', 'mystoremaster'],
    ['Trading Floor', 'Trading Master', 'paid', '/trading-master/'],
    ['Lobby', 'Free Academy & Community', 'free', 'universitymaster'],
  ]);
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

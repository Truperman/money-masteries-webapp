/* Partner (affiliate) links and the AI-guided setup funnels.
   assets/revamp/affiliate-links.js is the only place a partner URL may live. An empty URL must
   never become a generic signup link; a configured one opens only that URL, in a new tab,
   with rel="noopener noreferrer sponsored". */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.dirname(__dirname);
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const affiliate = require('../assets/revamp/affiliate-links.js');

const REQUIRED = ['ninjatrader', 'kraken', 'tradovate', 'ibkr', 'tradeify', 'shopify'];
const TRADING = ['ninjatrader', 'tradovate', 'kraken', 'ibkr', 'tradeify'];
const GENERIC = ['shopify.com', 'ninjatrader.com', 'kraken.com', 'tradovate.com', 'interactivebrokers.com', 'tradeify.co', 'example.com'];
const GENERIC_URL = new RegExp(`https?://[^\\s"'<>)]*(${GENERIC.map((d) => d.replace(/\./g, '\\.')).join('|')})`, 'i');
const REL = 'noopener noreferrer sponsored';
const SAMPLE = {
  ninjatrader: 'https://ninjatrader.pxf.io/mm-test', kraken: 'https://kraken.pxf.io/mm-test', tradovate: 'https://trader.tradovate.com/welcome?ref=mm-test',
  ibkr: 'https://ibkr.com/referral/mm-test', tradeify: 'https://tradeify.co/?ref=mm-test', shopify: 'https://shopify.pxf.io/mm-test',
};
const EMPTY = Object.fromEntries(REQUIRED.map((key) => [key, '']));

/* Just enough DOM for affiliate-links.js hydrate(): no HTML parsing, only elements. */
class FakeElement {
  constructor(doc, tag, attrs = {}, children = []) {
    this.ownerDocument = doc; this.tagName = tag.toUpperCase(); this.attrs = new Map(Object.entries(attrs)); this.children = []; this.parent = null; this.hidden = 'hidden' in attrs;
    for (const child of children) this.appendChild(child);
    this.dataset = new Proxy({}, {
      get: (_, key) => this.attrs.get('data-' + String(key).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())),
      set: (_, key, value) => { this.attrs.set('data-' + String(key).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), String(value)); return true; },
      has: (_, key) => this.attrs.has('data-' + String(key).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())),
    });
  }
  get attributes() { return [...this.attrs].map(([name, value]) => ({ name, value })); }
  get firstChild() { return this.children[0] || null; }
  getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null; }
  setAttribute(name, value) { this.attrs.set(name, String(value)); }
  removeAttribute(name) { this.attrs.delete(name); }
  appendChild(child) { if (child.parent) child.parent.children.splice(child.parent.children.indexOf(child), 1); child.parent = this; this.children.push(child); return child; }
  replaceWith(next) { const list = this.parent.children; next.parent = this.parent; list[list.indexOf(this)] = next; this.parent = null; }
  *walk() { for (const child of this.children) { yield child; yield* child.walk(); } }
  querySelectorAll(selector) { const attr = selector.match(/^\[([\w-]+)\]$/)[1]; return [...this.walk()].filter((el) => el.attrs.has(attr)); }
}
function fakePage() {
  const doc = { createElement: (tag) => new FakeElement(doc, tag) };
  const el = (tag, attrs, children) => new FakeElement(doc, tag, attrs, children);
  const button = el('button', { type: 'button', class: 'fn-partner cm-btn', 'data-affiliate': 'shopify', 'aria-disabled': 'true' }, [
    el('span', { 'data-aff-ready': '', hidden: '' }), el('span', { 'data-aff-pending': '' }),
  ]);
  const body = el('body', {}, [el('main', {}, [button])]);
  return { body, find: () => body.querySelectorAll('[data-affiliate]')[0] };
}

test('the config has the six required partner keys, each with a url string', () => {
  assert.deepEqual([...affiliate.KEYS].sort(), [...REQUIRED].sort());
  assert.deepEqual([...affiliate.TRADING_KEYS].sort(), [...TRADING].sort());
  for (const key of REQUIRED) {
    assert.equal(typeof affiliate.links[key].url, 'string', key);
    assert.ok(affiliate.links[key].name && affiliate.links[key].label, key);
  }
  const source = read('assets/revamp/affiliate-links.js');
  const block = source.slice(0, source.indexOf('/* ── Below this line'));
  for (const key of REQUIRED) assert.match(block, new RegExp(`^  ${key}: \\{ url: '[^']*' \\},$`, 'm'), `${key} is in the editable block at the top`);
  // The browser gets the same object.
  assert.equal(globalThis.MM_AFFILIATE.resolveAffiliateLink, affiliate.resolveAffiliateLink);
  assert.equal(globalThis.MM_AFFILIATE_LINKS, affiliate.links);
});

test('an empty or stand-in url resolves to nothing, never a generic signup page', () => {
  for (const key of REQUIRED) {
    assert.deepEqual(affiliate.resolveAffiliateLink(key, EMPTY), { key, name: affiliate.links[key].name, label: affiliate.links[key].label, configured: false, url: null, rel: null, target: null });
    for (const value of ['  ', 'https://example.com/' + key, 'http://www.example.com', 'ftp://files.test/x', 'javascript:alert(1)', 'https://localhost/x', 'PASTE_HERE', 'https://your-affiliate-link.com/x']) {
      assert.equal(affiliate.resolveAffiliateLink(key, { [key]: value }).url, null, `${key}: ${value}`);
    }
  }
  // A bare brand homepage is the generic signup page, not an affiliate link.
  for (const [key, url] of [['shopify', 'https://www.shopify.com/'], ['kraken', 'https://kraken.com'], ['ibkr', 'https://www.interactivebrokers.com/'], ['tradeify', 'https://tradeify.co/']]) {
    assert.equal(affiliate.resolveAffiliateLink(key, { [key]: url }).configured, false, url);
  }
  assert.equal(affiliate.resolveAffiliateLink('unknown').configured, false);
  // With the shipped config: whatever is set there must itself be a valid affiliate URL.
  for (const key of REQUIRED) {
    const link = affiliate.resolveAffiliateLink(key);
    if (link.configured) assert.doesNotMatch(link.url, /example\.com/);
    else assert.equal(link.url, null);
  }
});

test('a configured url resolves to only that url, in a new tab, marked sponsored', () => {
  for (const key of REQUIRED) {
    const link = affiliate.resolveAffiliateLink(key, SAMPLE);
    assert.equal(link.configured, true, key);
    assert.equal(link.url, new URL(SAMPLE[key]).toString());
    assert.equal(link.target, '_blank');
    assert.equal(link.rel, REL);
    assert.equal(affiliate.resolveAffiliateLink(key, { [key]: { url: SAMPLE[key] } }).url, link.url, 'the { url } form works too');
  }
});

test('the DOM helper keeps pending buttons inert and turns configured ones into sponsored links', () => {
  const pending = fakePage();
  assert.equal(affiliate.hydrate(pending.body, EMPTY), 0);
  const button = pending.find();
  assert.equal(button.tagName, 'BUTTON');
  assert.equal(button.getAttribute('href'), null);
  assert.equal(button.getAttribute('aria-disabled'), 'true');
  assert.equal(button.dataset.affState, 'pending');

  const ready = fakePage();
  assert.equal(affiliate.hydrate(ready.body, SAMPLE), 1);
  const link = ready.find();
  assert.equal(link.tagName, 'A');
  assert.equal(link.getAttribute('href'), SAMPLE.shopify);
  assert.equal(link.getAttribute('target'), '_blank');
  assert.equal(link.getAttribute('rel'), REL);
  assert.equal(link.getAttribute('type'), null);
  assert.equal(link.getAttribute('aria-disabled'), null);
  assert.equal(link.getAttribute('class'), 'fn-partner cm-btn');
  assert.equal(link.querySelectorAll('[data-aff-ready]')[0].hidden, false);
  assert.equal(link.querySelectorAll('[data-aff-pending]')[0].hidden, true);
});

test('the FTC disclosure and pending label exist in English, Spanish and Portuguese', () => {
  for (const lang of ['en', 'es', 'pt']) {
    assert.match(affiliate.disclosure(lang), /Money Masteries/);
    assert.match(affiliate.pendingLabel(lang), /Money Masteries/);
  }
  assert.match(affiliate.DISCLOSURE.en, /^Affiliate disclosure: .*commission.*no extra cost/);
  const window = {};
  new Function('window', read('assets/revamp/i18n.js'))(window);
  assert.equal(window.MM_REVAMP_I18N.es[affiliate.DISCLOSURE.en], affiliate.DISCLOSURE.es, 'the page translator has the disclosure');
  assert.equal(window.MM_REVAMP_I18N.pt[affiliate.PENDING.en], affiliate.PENDING.pt, 'and the pending label');
});

test('no generic signup or stand-in URL leaks into the built pages or the trading app', () => {
  const files = ['pages/commerce.html', 'pages/rei.html', 'assets/revamp/agent-funnels.js', 'assets/revamp/affiliate-links.js', 'site/pages/funnels.mjs', 'site/pages/agents.mjs', 'trading-master/index.html'];
  const dist = path.join(root, 'trading-master/dist');
  if (fs.existsSync(dist)) for (const name of fs.readdirSync(path.join(dist, 'assets'))) if (name.endsWith('.js')) files.push('trading-master/dist/assets/' + name);
  for (const name of fs.readdirSync(path.join(root, 'trading-master/src'), { recursive: true })) {
    if (/\.tsx?$/.test(name) && !/\.test\.ts$/.test(name)) files.push('trading-master/src/' + name);
  }
  files.push('niche-masteries/rei/index.html', 'niche-masteries/commerce/index.html');
  for (const name of fs.readdirSync(path.join(root, 'niche-masteries/src'), { recursive: true })) {
    if (/\.tsx?$/.test(name) && !/\.test\.ts$/.test(name)) files.push('niche-masteries/src/' + name);
  }
  for (const dir of ['niche-masteries/dist-rei/assets', 'niche-masteries/dist-commerce/assets']) {
    if (fs.existsSync(path.join(root, dir))) for (const name of fs.readdirSync(path.join(root, dir))) if (name.endsWith('.js')) files.push(`${dir}/${name}`);
  }
  const hits = files.filter((name) => GENERIC_URL.test(read(name))).map((name) => `${name}: ${read(name).match(GENERIC_URL)[0]}`);
  assert.deepEqual(hits, []);
  for (const name of ['commerce', 'rei']) {
    for (const [, href] of read(`pages/${name}.html`).matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)) {
      assert.ok(!GENERIC.some((domain) => href.includes(domain)), `${name} links to ${href}`);
    }
  }
});

test('/agents/commerce sets up the store only through the Shopify partner link, with the FTC disclosure', () => {
  const html = read('pages/commerce.html');
  const funnel = html.slice(html.indexOf('data-funnel="commerce"'), html.indexOf('class="cm-pipe"'));
  assert.ok(html.indexOf('/assets/revamp/affiliate-links.js') > 0, 'loads affiliate-links.js');
  assert.ok(html.indexOf('/assets/revamp/affiliate-links.js') < html.indexOf('/assets/revamp/agent-funnels.js'));
  assert.ok(html.indexOf('/assets/revamp/agent-funnels.js') < html.indexOf('/assets/revamp/site.js'));
  assert.match(funnel, /<aside class="fn-guide" aria-labelledby="cmGuide">[\s\S]*AI Setup Guide/);
  for (const stage of ['Pick your ecommerce model and niche', 'Set up your store through the Money Masteries Shopify partner link', 'Connect your store and launch your AI ecommerce workflows']) assert.ok(funnel.includes(stage), stage);
  const stage2 = funnel.slice(funnel.indexOf('data-stage="2"'), funnel.indexOf('data-stage="3"'));
  const partners = [...stage2.matchAll(/<(\w+) [^>]*data-affiliate="(\w+)"[^>]*>/g)];
  assert.deepEqual(partners.map((m) => [m[1], m[2]]), [['button', 'shopify']], 'one Shopify partner control, printed as a pending button');
  assert.match(partners[0][0], /aria-disabled="true"/);
  assert.doesNotMatch(partners[0][0], /href=/);
  assert.match(stage2, /Open your Shopify store through the Money Masteries partner link/);
  assert.ok(stage2.includes(`<p class="fn-disclose">${affiliate.DISCLOSURE.en}</p>`), 'the FTC disclosure sits next to the partner link');
  assert.ok(stage2.includes(affiliate.PENDING.en), 'the pending state says the official link is activating');
  assert.equal([...funnel.matchAll(/class="fn-chip" data-ask="(\w+)"/g)].length, 5, 'five guide questions');
  assert.match(funnel, /data-answer="why"[\s\S]*Money Masteries way in/);
  assert.match(funnel, /data-when="stage:2"/, 'the guide changes with the stage');
  assert.match(funnel, /data-ready="store"[\s\S]*data-ready="store"/, 'stage 2 and the readiness list share the partner-link step');
});

test('/agents/rei has the AI-guided deal setup with criteria, underwriting, approval and readiness', () => {
  const html = read('pages/rei.html');
  const funnel = html.slice(html.indexOf('data-funnel="rei"'), html.indexOf('class="re-board"'));
  assert.ok(html.indexOf('/assets/revamp/affiliate-links.js') > 0 && html.indexOf('/assets/revamp/affiliate-links.js') < html.indexOf('/assets/revamp/agent-funnels.js'));
  assert.match(funnel, /<aside class="fn-guide" aria-labelledby="reGuide">[\s\S]*AI Setup Guide/);
  for (const stage of ['Pick your strategy and target market', 'Configure your deal criteria, underwriting and outreach rules', 'Launch your REAL ESTATE MASTERY workspace']) assert.ok(funnel.includes(stage), stage);
  const stage2 = funnel.slice(funnel.indexOf('data-stage="2"'), funnel.indexOf('data-stage="3"'));
  assert.match(stage2, /data-rule/);
  assert.match(stage2, /id="rePrice"/);
  assert.match(stage2, /data-approve/);
  assert.equal([...funnel.matchAll(/class="fn-chip" data-ask="(\w+)"/g)].length, 4, 'four guide questions');
  for (const key of ['criteria', 'numbers', 'approve', 'records']) assert.match(funnel, new RegExp(`data-ready="${key}"`), key);
  for (const strategy of ['land', 'wholesale', 'flip', 'capital']) assert.match(funnel, new RegExp(`data-when="stage:1 strategy:${strategy}"`), strategy);
  assert.doesNotMatch(funnel, /data-affiliate=/, 'no partner links on the real estate funnel');
});

test('the trading app loads the same config file live and bundles it through one bridge', () => {
  assert.match(read('trading-master/index.html'), /<script src="\/assets\/revamp\/affiliate-links\.js"><\/script>/);
  assert.match(read('trading-master/src/affiliateLinks.ts'), /^import "\.\.\/\.\.\/assets\/revamp\/affiliate-links\.js";$/m);
  assert.match(read('Dockerfile'), /^COPY assets\/revamp\/affiliate-links\.js \/assets\/revamp\/affiliate-links\.js$/m, 'the image build can see the shared file');
  const others = fs.readdirSync(path.join(root, 'trading-master/src'), { recursive: true }).filter((name) => /\.tsx?$/.test(name) && !/\.test\.ts$/.test(name) && name !== 'affiliateLinks.ts');
  for (const name of others) assert.doesNotMatch(read('trading-master/src/' + name), /(import|require)\b[^;\n]*affiliate-links\.js/, `${name} goes through affiliateLinks.ts`);
});

test('the agent funnel pages sell $17/month first, with the $30 usage minimum as fine print and no prepaid or auto-reload claims', () => {
  for (const name of ['commerce', 'rei']) {
    const html = read(`pages/${name}.html`);
    assert.match(html, /<a class="pc-btn" href="\/pricing\?enrollStep=1">Start for \$17\/month<\/a>\s*<p class="pc-fine">Usage is billed monthly at actual use, with a \$30 monthly usage minimum\. Cancel anytime\.<\/p>/, name);
    assert.doesNotMatch(html, /auto-?reload|prepaid|recarga autom|crédito (de uso )?prepagado|pré-pago|reloads \$20/i, name);
  }
});

test('REAL ESTATE MASTERY and Ecommerce Mastery read the same config through one bridge', () => {
  for (const name of ['rei', 'commerce']) assert.match(read(`niche-masteries/${name}/index.html`), /<script src="\/assets\/revamp\/affiliate-links\.js"><\/script>/, name);
  assert.match(read('niche-masteries/src/affiliateLinks.ts'), /^import "\.\.\/\.\.\/assets\/revamp\/affiliate-links\.js";$/m);
  const others = fs.readdirSync(path.join(root, 'niche-masteries/src'), { recursive: true }).filter((name) => /\.tsx?$/.test(name) && !/\.test\.ts$/.test(name) && name !== 'affiliateLinks.ts');
  for (const name of others) assert.doesNotMatch(read('niche-masteries/src/' + name), /(import|require)\b[^;\n]*affiliate-links\.js/, `${name} goes through affiliateLinks.ts`);
  const docker = read('Dockerfile');
  const stage = docker.slice(docker.indexOf('AS niche-masteries'), docker.indexOf('FROM nginx'));
  assert.match(stage, /^COPY assets\/revamp\/affiliate-links\.js \/assets\/revamp\/affiliate-links\.js$/m, 'the niche build can see the shared file');
});

test('the niche Setup Coach shows partner buttons only through PartnerLink, pending until configured', () => {
  const partner = read('niche-masteries/src/PartnerLink.tsx');
  assert.match(partner, /rel=\{AFFILIATE_REL\}/);
  assert.match(partner, /data-partner-state="pending"/);
  assert.match(partner, /pendingPartnerLabel\(lang\)/);
  assert.match(read('niche-masteries/src/affiliateLinks.ts'), /export const AFFILIATE_REL = "noopener noreferrer sponsored";/);
  const setup = read('niche-masteries/src/pages/Setup.tsx');
  assert.match(setup, /<PartnerLink linkKey=\{card\.key\}>/);
  assert.match(setup, /<Disclosure \/>/);
  const commerce = read('niche-masteries/src/content/commerce.ts');
  assert.match(commerce, /cards: \[\{ key: "shopify"/);
  for (const channel of ['TikTok Shop', 'Amazon', 'Walmart Marketplace']) assert.ok(commerce.includes(`{ name: "${channel}", note:`), channel);
  assert.match(read('niche-masteries/src/content/rei.ts'), /\{ key: "skiptrace"[\s\S]*\{ key: "records"[\s\S]*\{ key: "crm"/);
  assert.match(read('niche-masteries/src/content/rei.ts'), /No legal or financial advice\./);
});

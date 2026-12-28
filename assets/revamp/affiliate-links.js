/* ════════════════════════════════════════════════════════════════════════════
   MONEY MASTERIES PARTNER (AFFILIATE) LINKS: THE ONLY PLACE THEY LIVE
   ────────────────────────────────────────────────────────────────────────────
   Paste each affiliate URL between the quotes, then save. That is all.

     ninjatrader : NinjaTrader        (Futures brokerage & platform)
     kraken      : Kraken             (Crypto exchange)
     tradovate   : Tradovate          (Futures broker, copy-trading path)
     ibkr        : Interactive Brokers (Multi-asset global brokerage)
     tradeify    : Tradeify           (Lightning Instant Funding, 90% split, EOD drawdown)
     shopify     : Shopify            (Ecommerce Mastery store setup)

   Rules this file enforces everywhere (static pages AND /trading-master/):
   - An empty url ("") shows a "partner link activating shortly" state. Nothing
     ever falls back to the brand's normal signup page or to example.com.
   - A real https URL opens in a new tab with rel="noopener noreferrer sponsored".
   - The static pages read this file live: no rebuild needed after an edit.
     Trading Mastery also reads it live (script tag in its index.html).
   ════════════════════════════════════════════════════════════════════════════ */
const MM_AFFILIATE_CONFIG = {
  ninjatrader: { url: '' },
  kraken: { url: '' },
  tradovate: { url: '' },
  ibkr: { url: '' },
  tradeify: { url: '' },
  shopify: { url: '' },
};

/* ── Below this line: no edits needed ─────────────────────────────────────── */
((root, config, factory) => {
  const api = factory(config);
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (!root) return;
  // A copy loaded first (the live <script> tag) wins over a bundled copy.
  if (!root.MM_AFFILIATE) { root.MM_AFFILIATE = api; root.MM_AFFILIATE_LINKS = api.links; }
  const live = root.MM_AFFILIATE;
  const doc = root.document;
  if (doc && typeof doc.querySelectorAll === 'function') {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', () => live.hydrate(doc));
    else live.hydrate(doc);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : null, MM_AFFILIATE_CONFIG, (config) => {
  'use strict';

  /* What each partner is, for labels. The url comes from the block at the top. */
  const PARTNERS = {
    ninjatrader: { name: 'NinjaTrader', label: 'Futures brokerage & platform', domains: ['ninjatrader.com'] },
    kraken: { name: 'Kraken', label: 'Crypto exchange', domains: ['kraken.com'] },
    tradovate: { name: 'Tradovate', label: 'Futures broker — copy-trading path', domains: ['tradovate.com'] },
    ibkr: { name: 'Interactive Brokers', label: 'Multi-asset global brokerage', domains: ['interactivebrokers.com', 'ibkr.com'] },
    tradeify: { name: 'Tradeify', label: 'Lightning Instant Funding — 90% profit split, EOD drawdown', domains: ['tradeify.co'] },
    shopify: { name: 'Shopify', label: 'Ecommerce Mastery store setup', domains: ['shopify.com'] },
  };
  const KEYS = Object.freeze(Object.keys(PARTNERS));
  const TRADING_KEYS = Object.freeze(['ninjatrader', 'tradovate', 'kraken', 'ibkr', 'tradeify']);
  const REL = 'noopener noreferrer sponsored';
  const TARGET = '_blank';

  /* FTC 16 CFR Part 255: clear, close to the link, in the reader's language. */
  const DISCLOSURE = Object.freeze({
    en: 'Affiliate disclosure: Money Masteries may earn a commission if you open an account through our partner links, at no extra cost to you. We only link to partners we use in our setup guides. This is not financial, investment or trading advice.',
    es: 'Aviso de afiliados: Money Masteries puede ganar una comisión si abres una cuenta con nuestros enlaces de socio, sin costo extra para ti. Solo enlazamos socios que usamos en nuestras guías de configuración. Esto no es asesoría financiera, de inversión ni de comercio bursátil.',
    pt: 'Aviso de afiliados: a Money Masteries pode ganhar uma comissão se você abrir uma conta pelos nossos links de parceiro, sem custo extra para você. Só indicamos parceiros que usamos nos nossos guias de configuração. Isto não é consultoria financeira, de investimento nem de comércio no mercado.',
  });
  const PENDING = Object.freeze({
    en: 'Official Money Masteries partner link — activating shortly',
    es: 'Enlace oficial de socio de Money Masteries — se activa muy pronto',
    pt: 'Link oficial de parceiro da Money Masteries — ativando em breve',
  });

  /* Brand signup pages and stand-in hosts. An unconfigured link must never land on any of them. */
  const GENERIC_DOMAINS = Object.freeze(['shopify.com', 'ninjatrader.com', 'kraken.com', 'tradovate.com', 'interactivebrokers.com', 'tradeify.co', 'example.com']);
  const PLACEHOLDER_HOST = /(^|\.)(example\.(com|org|net)|localhost|test|invalid|local)$|\.example$/i;
  const PLACEHOLDER_TEXT = /your[-_ ]?(affiliate|link|url|code)|placeholder|changeme|paste[-_ ]?here|xxx|<|>|\{|\}/i;

  const hostOf = (url) => url.hostname.toLowerCase().replace(/^www\./, '');
  const onDomain = (host, domain) => host === domain || host.endsWith('.' + domain);

  /* A usable affiliate URL: http(s), a real host, not a stand-in, and not the brand's bare homepage. */
  function validAffiliateUrl(value, key) {
    if (typeof value !== 'string') return null;
    const raw = value.trim();
    if (!raw || PLACEHOLDER_TEXT.test(raw)) return null;
    let url;
    try { url = new URL(raw); } catch { return null; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.username || url.password) return null;
    const host = hostOf(url);
    if (!host.includes('.') || PLACEHOLDER_HOST.test(host)) return null;
    const own = PARTNERS[key]?.domains || [];
    const bare = (url.pathname === '/' || url.pathname === '') && !url.search && !url.hash;
    if (bare && own.some((domain) => onDomain(host, domain))) return null;
    return url.toString();
  }

  const urlFrom = (entry) => (typeof entry === 'string' ? entry : entry && typeof entry === 'object' ? entry.url : '');

  /* resolveAffiliateLink('shopify') → { configured, url, rel, target, name, label }.
     `overrides` ({ shopify: 'https://…' } or { shopify: { url } }) is for tests and previews. */
  function resolveAffiliateLink(key, overrides) {
    const partner = PARTNERS[key];
    const base = { key, name: partner ? partner.name : String(key), label: partner ? partner.label : '' };
    if (!partner) return { ...base, configured: false, url: null, rel: null, target: null };
    const source = overrides && Object.prototype.hasOwnProperty.call(overrides, key) ? overrides[key] : config[key];
    const url = validAffiliateUrl(urlFrom(source), key);
    return url ? { ...base, configured: true, url, rel: REL, target: TARGET } : { ...base, configured: false, url: null, rel: null, target: null };
  }

  const links = Object.freeze(Object.fromEntries(KEYS.map((key) => [key, Object.freeze({ name: PARTNERS[key].name, label: PARTNERS[key].label, url: urlFrom(config[key]) || '' })])));
  const pick = (table, lang) => table[lang] || table.en;

  /* Static pages print a pending control with data-affiliate="key". When the key is configured
     it becomes a real link; otherwise it stays a non-navigating, clearly labeled button.
     DOM methods only: nothing here parses HTML. */
  function hydrate(scope, overrides) {
    if (!scope || typeof scope.querySelectorAll !== 'function') return 0;
    let ready = 0;
    for (const el of [...scope.querySelectorAll('[data-affiliate]')]) {
      const link = resolveAffiliateLink(el.dataset.affiliate, overrides);
      if (!link.configured) {
        el.dataset.affState = 'pending';
        if (el.tagName === 'A') el.removeAttribute('href');
        el.setAttribute('aria-disabled', 'true');
        continue;
      }
      let anchor = el;
      if (el.tagName !== 'A') {
        anchor = el.ownerDocument.createElement('a');
        for (const { name, value } of [...el.attributes]) if (!['type', 'aria-disabled', 'disabled'].includes(name)) anchor.setAttribute(name, value);
        while (el.firstChild) anchor.appendChild(el.firstChild);
        el.replaceWith(anchor);
      }
      anchor.setAttribute('href', link.url);
      anchor.setAttribute('target', link.target);
      anchor.setAttribute('rel', link.rel);
      anchor.removeAttribute('aria-disabled');
      anchor.dataset.affState = 'ready';
      for (const part of anchor.querySelectorAll('[data-aff-ready]')) part.hidden = false;
      for (const part of anchor.querySelectorAll('[data-aff-pending]')) part.hidden = true;
      ready += 1;
    }
    return ready;
  }

  return Object.freeze({
    KEYS, TRADING_KEYS, REL, TARGET, GENERIC_DOMAINS, DISCLOSURE, PENDING,
    links, resolveAffiliateLink, validAffiliateUrl, hydrate,
    disclosure: (lang) => pick(DISCLOSURE, lang),
    pendingLabel: (lang) => pick(PENDING, lang),
    isConfigured: (key, overrides) => resolveAffiliateLink(key, overrides).configured,
  });
});

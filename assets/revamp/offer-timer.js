/* The All-Access offer: $17/month + usage, full access to everything, cancel anytime.
   It has no timer, no end date and no other tier. The file keeps its old name so every
   existing <script> tag still loads it. Node (site build, tests) gets the functions with
   require/import. A page gets window.MMOffer, and every [data-offer-badge] shows the offer line
   in the page language. */
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MMOffer = api; api.mount(root.document); }
})(typeof self === 'undefined' ? this : self, () => {
  'use strict';
  const ALL_ACCESS_PRICE_USD = 17;
  const BILLING_MODEL = 'subscription';
  const INTERVAL = 'month';
  const NICHES = Object.freeze(['realestate', 'ecommerce', 'trading']);
  /* Usage is post-paid: billed monthly at actual use, with a $30 monthly usage minimum.
     A shortfall below the minimum is billed as a "Usage minimum adjustment" line. */
  const USAGE_MINIMUM_USD = 30;
  const USAGE_BILLING = Object.freeze({
    model: 'postpaid', billedMonthly: true, monthlyMinimumUsd: USAGE_MINIMUM_USD,
    adjustmentLabel: Object.freeze({ en: 'Usage minimum adjustment', es: 'Ajuste por mínimo de uso', pt: 'Ajuste pelo mínimo de uso' }),
  });
  const USAGE_FINE_PRINT = Object.freeze({
    en: 'Usage is billed monthly at actual use, with a $30 monthly usage minimum. Cancel anytime.',
    es: 'El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes. Cancela cuando quieras.',
    pt: 'O uso é cobrado mensalmente pelo uso real, com um mínimo de uso de $30 por mês. Cancele quando quiser.',
  });
  const OFFER_LINE = Object.freeze({
    en: '$17/month + usage — full access to everything. Cancel anytime.',
    es: '$17 al mes + uso — acceso completo a todo. Cancela cuando quieras.',
    pt: '$17/mês + uso — acesso completo a tudo. Cancele quando quiser.',
  });
  const BADGE = Object.freeze({ en: '$17/month + usage', es: '$17 al mes + uso', pt: '$17/mês + uso' });

  /* Kept for older callers: the offer never ends. */
  const isAllAccessOfferActive = () => true;

  function getMembershipOfferState() {
    return {
      offerActive: true,
      billingModel: BILLING_MODEL,
      newMemberPlans: [{ id: 'allaccess', priceUsd: ALL_ACCESS_PRICE_USD, interval: INTERVAL, cancelAnytime: true, niches: [...NICHES] }],
      usage: { model: USAGE_BILLING.model, billedMonthly: true, monthlyMinimumUsd: USAGE_MINIMUM_USD, adjustmentLabel: { ...USAGE_BILLING.adjustmentLabel } },
      tradingBot: { usageOnlyDays: 30, customMonthlyFromDay: 30 },
    };
  }

  const pick = (table, lang) => table[String(lang || '').slice(0, 2)] || table.en;
  const offerLine = (lang) => pick(OFFER_LINE, lang);
  const badgeText = (lang) => pick(BADGE, lang);
  const usageFinePrint = (lang) => pick(USAGE_FINE_PRINT, lang);

  function mount(doc) {
    if (!doc) return;
    const langOf = () => doc.documentElement.lang || (doc.cookie.match(/(?:^|;\s*)mmlang=([a-z]{2})/) || [])[1] || 'en';
    function render(lang = langOf()) {
      doc.documentElement.dataset.offer = 'active';
      for (const el of doc.querySelectorAll('[data-offer-badge]')) {
        const text = el.dataset.offerBadge === 'line' ? offerLine(lang) : badgeText(lang);
        if (el.textContent !== text) el.textContent = text;
      }
    }
    for (const name of ['rv:lang', 'mm:langchange']) doc.addEventListener(name, (event) => render(event.detail?.lang));
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', () => render(), { once: true });
    else render();
  }

  return { ALL_ACCESS_PRICE_USD, BILLING_MODEL, INTERVAL, NICHES, USAGE_MINIMUM_USD, USAGE_BILLING, USAGE_FINE_PRINT, OFFER_LINE, BADGE, isAllAccessOfferActive, getMembershipOfferState, offerLine, badgeText, usageFinePrint, mount };
});

/* The $17 All-Access offer: one source for the price, the end date and the live timer.
   Node (site build, tests) gets the functions with require/import. A page gets window.MMOffer,
   and every [data-offer-timer] block on it is kept up to date once a second. */
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MMOffer = api; api.mount(root.document); }
})(typeof self === 'undefined' ? this : self, () => {
  'use strict';
  const ALL_ACCESS_OFFER_END_ISO = '2027-02-28T23:59:59-07:00';
  const ALL_ACCESS_PRICE_USD = 17;
  const POST_TIMER_PLANS = Object.freeze({ pro: 50, elite: 100 });
  const NICHES = Object.freeze(['realestate', 'ecommerce', 'trading']);
  const UNITS = ['days', 'hours', 'minutes', 'seconds'];
  const END = Date.parse(ALL_ACCESS_OFFER_END_ISO);

  const isAllAccessOfferActive = (now = new Date()) => new Date(now).getTime() <= END;

  function getCountdownParts(now = new Date()) {
    const left = Math.max(0, Math.floor((END - new Date(now).getTime()) / 1000));
    return {
      expired: !isAllAccessOfferActive(now),
      days: Math.floor(left / 86400), hours: Math.floor(left / 3600) % 24, minutes: Math.floor(left / 60) % 60, seconds: left % 60,
    };
  }

  /* What a new member can join today, and what happens to the people already paying $17. */
  function getMembershipOfferState(now = new Date()) {
    const offerActive = isAllAccessOfferActive(now);
    return {
      offerActive,
      endsAt: ALL_ACCESS_OFFER_END_ISO,
      countdown: getCountdownParts(now),
      newMemberPlans: offerActive
        ? [{ id: 'allaccess', priceUsd: ALL_ACCESS_PRICE_USD, interval: 'month', niches: [...NICHES] }]
        : Object.entries(POST_TIMER_PLANS).map(([id, priceUsd]) => ({ id, priceUsd, interval: 'month' })),
      afterOffer: { ...POST_TIMER_PLANS },
      existingAllAccessMembers: { id: 'allaccess', priceUsd: ALL_ACCESS_PRICE_USD, interval: 'month', keepsRate: true, niches: [...NICHES] },
      usageBilledSeparately: true,
    };
  }

  /* The timer writes its own words, because they change with the number beside them. */
  const TEXT = {
    en: { days: ['Day', 'Days'], hours: ['Hour', 'Hours'], minutes: ['Minute', 'Minutes'], seconds: ['Second', 'Seconds'],
      many: 'Ends in {n} days (February 28, 2027)', one: 'Ends in 1 day (February 28, 2027)', today: 'Ends today (February 28, 2027)', ended: 'Ended February 28, 2027' },
    es: { days: ['Día', 'Días'], hours: ['Hora', 'Horas'], minutes: ['Minuto', 'Minutos'], seconds: ['Segundo', 'Segundos'],
      many: 'Termina en {n} días (28 de febrero de 2027)', one: 'Termina en 1 día (28 de febrero de 2027)', today: 'Termina hoy (28 de febrero de 2027)', ended: 'Terminó el 28 de febrero de 2027' },
    pt: { days: ['Dia', 'Dias'], hours: ['Hora', 'Horas'], minutes: ['Minuto', 'Minutos'], seconds: ['Segundo', 'Segundos'],
      many: 'Termina em {n} dias (28 de fevereiro de 2027)', one: 'Termina em 1 dia (28 de fevereiro de 2027)', today: 'Termina hoje (28 de fevereiro de 2027)', ended: 'Terminou em 28 de fevereiro de 2027' },
  };
  function timerText(parts, lang = 'en') {
    const words = TEXT[lang] || TEXT.en;
    const lead = parts.expired ? words.ended : parts.days > 1 ? words.many.replace('{n}', parts.days) : parts.days === 1 ? words.one : words.today;
    return { lead, units: Object.fromEntries(UNITS.map((unit) => [unit, words[unit][parts[unit] === 1 ? 0 : 1]])) };
  }

  function mount(doc) {
    let lang = doc.documentElement.lang;
    /* Edits the text node in place: no layout work, and nothing for the page translator to pick up. */
    const write = (el, value) => { if (el && el.firstChild.nodeValue !== value) el.firstChild.nodeValue = value; };
    function render() {
      const parts = getCountdownParts(), text = timerText(parts, lang);
      doc.documentElement.dataset.offer = parts.expired ? 'ended' : 'active';
      for (const timer of doc.querySelectorAll('[data-offer-timer]')) {
        write(timer.querySelector('[data-offer-lead]'), text.lead);
        for (const unit of UNITS) {
          write(timer.querySelector(`[data-offer-value="${unit}"]`), String(parts[unit]).padStart(2, '0'));
          write(timer.querySelector(`[data-offer-unit="${unit}"]`), text.units[unit]);
        }
      }
      return parts.expired;
    }
    const tick = () => { if (!render()) setTimeout(tick, 1000 - Date.now() % 1000); };
    doc.addEventListener('rv:lang', (event) => { lang = event.detail.lang; render(); });
    tick();
  }

  return { ALL_ACCESS_OFFER_END_ISO, ALL_ACCESS_PRICE_USD, POST_TIMER_PLANS, NICHES, UNITS, isAllAccessOfferActive, getCountdownParts, getMembershipOfferState, timerText, mount };
});

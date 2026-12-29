/* Billing & Usage: the $17/month membership plus post-paid usage with a monthly usage minimum.
   Shows this month's usage so far, the monthly minimum, the estimated usage charge (the higher of the two), the saved card
   with Update Card, the history of usage and settled monthly usage charges (including minimum adjustments and payment
   status), and membership cancel/resume.
   Mounts in every [data-usage-billing-panel] (#screen-plans in the app; /pricing?view=billing for preview).
   Live data comes from callables:
     mmBillingOverview, mmOwnerUsageMinimum (server/usage-billing/exports.js; engine: server/usage-billing/monthly-usage.js),
     mmCreateCardUpdateCheckout + mmConfirmCardUpdate (server/membership-policy/membership-functions.js): Update Card opens
     Stripe Checkout in setup mode and comes back with ?card_update={CHECKOUT_SESSION_ID} or ?card_update=cancelled. The new card
     pays the membership and usage, and an unpaid usage charge is retried with it right away.
     The legacy metered portal (mmUsagePortal, assets/usage-billing.js) is not used here.
     mmAllAccessMembership, mmCancelAllAccess, mmResumeAllAccess (server/membership-policy/membership-functions.js): the
     $17/month membership card. Cancel stops renewal at the end of the paid month; "Keep my membership" undoes that.
   Preview (no server, nothing leaves the browser): /pricing?view=billing, or ?billingPreview=1 in the app.
     &billingState=active|action_needed|ended|exempt|setup_needed   &membership=canceling   &admin=1 shows the owner minimum card.
   The owner minimum card also sits beside the Trading Bot day-30 billing panel in the Admin Portal.
   The top half is plain functions that Node can test. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MMUsageBillingPanel = api; api.autoMount(root, root.document); }
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';

  const DEFAULTS = { minimumCents: 3000 };

  const COPY = {
    en: {
      title: 'Billing & Usage', usageSoFar: 'This month’s usage so far', minimum: 'Monthly usage minimum', estimate: 'Estimated usage charge',
      estimateNote: (m) => `You pay your actual usage or the ${m} monthly usage minimum, whichever is higher. It is charged to your saved card when your membership renews.`,
      adjustmentNote: (a) => `If your usage stays here, a ${a} “Usage minimum adjustment” is added.`,
      period: (s, e) => `Current period: ${s} – ${e}`,
      status: 'Usage billing',
      badge: { active: 'Active', action_needed: 'Action Needed — Update Card', setup_needed: 'Setup Needed', ended: 'Membership ended', exempt: 'Complimentary' },
      alertTitle: 'Your monthly usage payment didn’t go through',
      alert: (amount) => `We couldn’t charge ${amount} to your saved card. Your paid AI agents are paused until it is paid. Update your card and we retry right away.`,
      retry: (d) => `Next automatic retry: ${d}.`, retryStripe: 'Stripe will also retry the charge automatically.',
      exempt: 'This account has complimentary usage. No usage or minimum is charged.',
      setup: 'Join All-Access for $17/month to start. Usage is billed monthly at actual use, with a $30 monthly usage minimum.',
      ended: 'Your membership has ended. Any remaining usage was billed on a final usage invoice.',
      updateCard: 'Update Card',
      card: (brand, last4) => `Saved card: ${brand || 'Card'} ending in ${last4}`, noCard: 'No card saved yet.',
      cardUse: 'This card pays your $17/month membership and your monthly usage charge.',
      history: 'Usage & Monthly Charges', date: 'Date', type: 'Type', amountCol: 'Amount', statusCol: 'Status', empty: 'No usage or charges yet.',
      types: { usage: 'AI usage', charge: 'Monthly usage charge', adjustment: 'Usage minimum adjustment', final: 'Final usage charge' },
      statuses: { paid: 'Paid', invoiced: 'Billing', settling: 'Processing', payment_failed: 'Payment failed', no_charge: 'No charge', exempt: 'Complimentary', recorded: 'This month', open: 'This month' },
      loading: 'Loading your billing…', signIn: 'Log in to see your billing.', loadFailed: 'Billing could not load. Please try again.', retryLoad: 'Try again',
      preview: 'Preview mode: sample numbers. Nothing is charged and nothing leaves this browser.',
      cardPreview: 'Preview: in live mode this opens Stripe’s secure page to update your card.',
      cardOpening: 'Opening Stripe’s secure page…', cardOpenFailed: 'The card update page could not open. Please try again.',
      cardConfirming: 'Confirming your new card…', cardUpdated: 'Your new card is saved. It pays your membership and monthly usage charges.',
      cardCanceled: 'Card update canceled. Your saved card did not change.', cardFailed: 'We could not confirm your new card. Please try again.',
      owner: 'Owner Admin: Monthly Usage Minimum', ownerLead: 'Applies to membership periods that start after you save. A period keeps the minimum it started with.',
      ownerLabel: 'Monthly usage minimum (USD)', ownerSave: 'Save Minimum', ownerSaved: 'Minimum saved. It applies to periods that start from now on.',
      ownerFailed: 'The minimum could not be saved.', ownerInvalid: 'Enter a whole-dollar amount from $0 to $1,000.',
      ownerCopy: 'Pricing, checkout and the consent box say $30. Checkout refuses a different minimum until that copy is updated to match.',
      ownerNote: 'The Trading Bot day-30 custom monthly billing stays in its own panel.',
      memTitle: 'All-Access membership', memPrice: '$17/month + usage',
      memRenews: (d) => `Renews on ${d}. Cancel anytime.`, memEnds: (d) => `Canceled. Your access stays on until ${d}, then it ends and you are not billed again.`,
      memInactive: 'Your membership is not active.',
      memCancel: 'Cancel membership', memResume: 'Keep my membership', memWorking: 'Updating your membership…',
      memConfirm: (d) => `Cancel your $17/month All-Access membership? You keep access until ${d} and the membership is not billed again. Usage until then is billed on a final usage invoice.`,
      memCanceled: (d) => `Your membership is canceled. Access stays on until ${d}.`, memResumed: 'Your membership will keep renewing each month.',
      memFailed: 'Your membership could not be updated. Please try again.',
      memPreview: 'Preview: in live mode this updates your Stripe subscription.',
    },
    es: {
      title: 'Facturación y Uso', usageSoFar: 'Uso de este mes hasta ahora', minimum: 'Mínimo de uso mensual', estimate: 'Cobro de uso estimado',
      estimateNote: (m) => `Pagas tu uso real o el mínimo de uso de ${m} al mes, lo que sea mayor. Se cobra a tu tarjeta guardada cuando se renueva tu membresía.`,
      adjustmentNote: (a) => `Si tu uso se queda aquí, se agrega un “Ajuste por mínimo de uso” de ${a}.`,
      period: (s, e) => `Periodo actual: ${s} – ${e}`,
      status: 'Cobro de uso',
      badge: { active: 'Activo', action_needed: 'Acción necesaria — Actualiza tu tarjeta', setup_needed: 'Falta configurar', ended: 'Membresía terminada', exempt: 'Cortesía' },
      alertTitle: 'Tu pago mensual de uso no se completó',
      alert: (amount) => `No pudimos cobrar ${amount} a tu tarjeta guardada. Tus agentes de IA de pago están en pausa hasta que se pague. Actualiza tu tarjeta y lo reintentamos de inmediato.`,
      retry: (d) => `Próximo reintento automático: ${d}.`, retryStripe: 'Stripe también reintentará el cobro automáticamente.',
      exempt: 'Esta cuenta tiene uso de cortesía. No se cobra uso ni mínimo.',
      setup: 'Únete a All-Access por $17 al mes para empezar. El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes.',
      ended: 'Tu membresía terminó. El uso pendiente se cobró en una factura final de uso.',
      updateCard: 'Actualizar tarjeta',
      card: (brand, last4) => `Tarjeta guardada: ${brand || 'Tarjeta'} terminada en ${last4}`, noCard: 'Todavía no hay una tarjeta guardada.',
      cardUse: 'Esta tarjeta paga tu membresía de $17 al mes y tu cobro mensual de uso.',
      history: 'Uso y cobros mensuales', date: 'Fecha', type: 'Tipo', amountCol: 'Monto', statusCol: 'Estado', empty: 'Todavía no hay uso ni cobros.',
      types: { usage: 'Uso de IA', charge: 'Cobro mensual de uso', adjustment: 'Ajuste por mínimo de uso', final: 'Cobro final de uso' },
      statuses: { paid: 'Pagado', invoiced: 'En cobro', settling: 'Procesando', payment_failed: 'Pago fallido', no_charge: 'Sin cobro', exempt: 'Cortesía', recorded: 'Este mes', open: 'Este mes' },
      loading: 'Cargando tu facturación…', signIn: 'Inicia sesión para ver tu facturación.', loadFailed: 'No se pudo cargar la facturación. Inténtalo de nuevo.', retryLoad: 'Reintentar',
      preview: 'Modo de vista previa: números de ejemplo. No se cobra nada y nada sale de este navegador.',
      cardPreview: 'Vista previa: en modo real esto abre la página segura de Stripe para actualizar tu tarjeta.',
      cardOpening: 'Abriendo la página segura de Stripe…', cardOpenFailed: 'No se pudo abrir la página para actualizar tu tarjeta. Inténtalo de nuevo.',
      cardConfirming: 'Confirmando tu nueva tarjeta…', cardUpdated: 'Tu nueva tarjeta quedó guardada. Paga tu membresía y tus cobros mensuales de uso.',
      cardCanceled: 'Se canceló la actualización. Tu tarjeta guardada no cambió.', cardFailed: 'No pudimos confirmar tu nueva tarjeta. Inténtalo de nuevo.',
      owner: 'Administrador: mínimo de uso mensual', ownerLead: 'Se aplica a los periodos de membresía que empiecen después de guardar. Cada periodo conserva el mínimo con el que empezó.',
      ownerLabel: 'Mínimo de uso mensual (USD)', ownerSave: 'Guardar mínimo', ownerSaved: 'Mínimo guardado. Se aplica a los periodos que empiecen desde ahora.',
      ownerFailed: 'No se pudo guardar el mínimo.', ownerInvalid: 'Escribe un monto en dólares enteros de $0 a $1,000.',
      ownerCopy: 'Los precios, el pago y la casilla de consentimiento dicen $30. El pago rechaza otro mínimo hasta que ese texto se actualice.',
      ownerNote: 'El cobro mensual personalizado del bot de comercio bursátil desde el día 30 sigue en su propio panel.',
      memTitle: 'Membresía All-Access', memPrice: '$17 al mes + uso',
      memRenews: (d) => `Se renueva el ${d}. Cancela cuando quieras.`, memEnds: (d) => `Cancelada. Tu acceso sigue activo hasta el ${d}; después termina y no se te vuelve a cobrar.`,
      memInactive: 'Tu membresía no está activa.',
      memCancel: 'Cancelar membresía', memResume: 'Mantener mi membresía', memWorking: 'Actualizando tu membresía…',
      memConfirm: (d) => `¿Cancelar tu membresía All-Access de $17 al mes? Conservas el acceso hasta el ${d} y la membresía no se vuelve a cobrar. El uso hasta esa fecha se cobra en una factura final de uso.`,
      memCanceled: (d) => `Tu membresía está cancelada. El acceso sigue activo hasta el ${d}.`, memResumed: 'Tu membresía seguirá renovándose cada mes.',
      memFailed: 'No se pudo actualizar tu membresía. Inténtalo de nuevo.',
      memPreview: 'Vista previa: en modo real esto actualiza tu suscripción de Stripe.',
    },
  };

  const normalizeLang = (lang) => (String(lang ?? '').trim().toLowerCase().startsWith('es') ? 'es' : 'en');
  const money = (cents, lang = 'en') => new Intl.NumberFormat(normalizeLang(lang) === 'es' ? 'es-US' : 'en-US', { style: 'currency', currency: 'USD' }).format((Number(cents) || 0) / 100);
  const STATUSES = ['active', 'action_needed', 'setup_needed', 'ended', 'exempt'];
  const statusOf = (overview) => (STATUSES.includes(overview?.status) ? overview.status : 'setup_needed');
  const badgeText = (status, lang) => COPY[normalizeLang(lang)].badge[STATUSES.includes(status) ? status : 'setup_needed'];

  /* The usage charge for the month: the higher of actual usage and the minimum (0 for complimentary accounts). */
  function estimate(overview) {
    const cur = overview?.currentPeriod || {}, exempt = overview?.status === 'exempt' || overview?.billingExempt === true;
    const usage = exempt ? 0 : Math.max(0, Number(cur.usageCents) || 0);
    const minimum = exempt ? 0 : Math.max(0, Number(cur.minimumCents ?? overview?.minimumCents ?? DEFAULTS.minimumCents) || 0);
    return { usageCents: usage, minimumCents: minimum, totalCents: Math.max(usage, minimum), adjustmentCents: Math.max(0, minimum - usage) };
  }

  /* Usage events and settled monthly charges (with their minimum adjustments) in one list, newest first. */
  function historyRows(overview) {
    const rows = [];
    for (const p of overview?.history?.periods || []) {
      const at = p.settledAt || p.end || 0, status = p.state || 'invoiced';
      rows.push({ at, type: p.kind === 'final' ? 'final' : 'charge', amountCents: p.usageCents || 0, status, periodEnd: p.end || null });
      if (p.adjustmentCents > 0) rows.push({ at: at - 1, type: 'adjustment', amountCents: p.adjustmentCents, status, periodEnd: p.end || null });
    }
    for (const u of overview?.history?.usage || []) rows.push({ at: u.at || 0, type: 'usage', amountCents: u.amountCents || 0, status: 'recorded', description: u.description || '' });
    return rows.sort((a, b) => b.at - a.at);
  }

  /* ?card_update= on the way back from Stripe: a session id, 'cancelled', or nothing. */
  function cardReturn(search) {
    let v = null;
    try { v = new URLSearchParams(search || '').get('card_update'); } catch { v = null; }
    if (!v) return null;
    if (v === 'cancelled') return { kind: 'cancelled' };
    return /^cs_[A-Za-z0-9_]{1,250}$/.test(v) ? { kind: 'session', sessionId: v } : { kind: 'invalid' };
  }
  /* The page to come back to, without a stale card_update value or a fragment. */
  function cardReturnUrl(href) {
    const u = new URL(href);
    u.searchParams.delete('card_update');
    u.hash = '';
    return u.href;
  }
  /* Only Stripe's hosted Checkout may receive the member. */
  function checkoutAddress(value) {
    const u = new URL(String(value || ''));
    if (u.protocol !== 'https:' || u.hostname !== 'checkout.stripe.com' || u.username || u.password) throw new Error('Invalid card update address.');
    return u.href;
  }

  /* Sample overview with the same shape as mmBillingOverview (monthly model). */
  function sampleOverview(state = 'active', now = Date.now()) {
    const status = STATUSES.includes(state) ? state : 'active', day = 86400000, hour = 3600000;
    const exempt = status === 'exempt', failed = status === 'action_needed';
    const start = now - 12 * day, end = now + 18 * day;
    return {
      platform: 'money_masteries', model: 'monthly_minimum', status, billingExempt: exempt, minimumCents: exempt ? 0 : DEFAULTS.minimumCents, defaultMinimumCents: DEFAULTS.minimumCents,
      currentPeriod: status === 'setup_needed' ? { start: null, end: null, usageCents: 0, minimumCents: DEFAULTS.minimumCents, estimatedTotalCents: DEFAULTS.minimumCents, adjustmentCents: DEFAULTS.minimumCents }
        : { start, end, usageCents: exempt ? 0 : 1240, minimumCents: exempt ? 0 : DEFAULTS.minimumCents, estimatedTotalCents: exempt ? 0 : 3000, adjustmentCents: exempt ? 0 : 1760 },
      card: status === 'setup_needed' ? { hasSavedCard: false, cardBrand: null, cardLast4: null } : { hasSavedCard: true, cardBrand: 'Visa', cardLast4: '4242' },
      hold: failed ? { amountCents: 3000, code: 'card_declined', attempts: 1, nextRetryAt: now + 23 * hour, retryBy: 'money_masteries', since: now - hour, cardUpdateRequired: true } : null,
      notifications: [],
      history: status === 'setup_needed' ? { periods: [], usage: [] } : {
        periods: exempt ? [] : [
          { id: 'p_2', start: start - 30 * day, end: start, kind: 'renewal', state: failed ? 'payment_failed' : 'paid', usageCents: 1200, minimumCents: 3000, adjustmentCents: 1800, totalCents: 3000, paidAt: failed ? null : start + hour, settledAt: start },
          { id: 'p_1', start: start - 60 * day, end: start - 30 * day, kind: 'renewal', state: 'paid', usageCents: 4125, minimumCents: 3000, adjustmentCents: 0, totalCents: 4125, paidAt: start - 30 * day + hour, settledAt: start - 30 * day },
        ],
        usage: exempt ? [] : [
          { id: 'u2', amountCents: 340, description: 'ai', at: now - 30 * hour },
          { id: 'u1', amountCents: 900, description: 'ai', at: now - 50 * hour },
        ],
      },
    };
  }

  /* Sample membership with the same shape as mmAllAccessMembership. */
  function sampleMembership(state = 'active', now = Date.now()) {
    return { plan: 'allaccess', status: 'active', billingModel: 'subscription', currentPeriodEnd: now + 18 * 86400000, cancelAtPeriodEnd: state === 'canceling', canManage: true, priceCents: 1700, interval: 'month' };
  }

  /* ── In the browser ───────────────────────────────────────────────────── */
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function readLang(window, document) {
    let fromUrl = null, stored = null;
    try { fromUrl = new URLSearchParams(window.location.search).get('lang'); } catch { /* no url */ }
    try { stored = window.localStorage.getItem('mmlang'); } catch { /* storage is off */ }
    const cookie = (document.cookie.match(/(?:^|;\s*)mmlang=([a-z]{2})/) || [])[1];
    return normalizeLang(fromUrl || cookie || document.documentElement.lang || stored || 'en');
  }

  function mountOne(window, document, el, { preview, previewState, previewMembership, adminPreview, ownerOnly = false }) {
    const inApp = el.dataset.inApp === '1';
    const isOwner = () => adminPreview || (window.isMaster === true && !window.mmAdminMemberSession);
    // ownerOnly: just the minimum card, for the Admin Portal beside the Trading Bot panel.
    let lang = readLang(window, document), data = null, error = '', note = '', ownerNote = '', cardBusy = false;
    let membership = null, memNote = '', memBusy = false;
    const NO_RETURN = Promise.resolve('');
    let cardReturnTask = null;
    let owner = { minimumCents: DEFAULTS.minimumCents };
    const c = () => COPY[lang];
    const call = (name, payload = {}) => window.mmCall(name, payload);
    const canCall = () => typeof window.mmCall === 'function' && !!window.currentUser?.uid;
    el.classList.add('ubp', 'notranslate');

    async function loadOwnerMinimum() {
      if (!isOwner() || adminPreview || typeof window.mmCall !== 'function') return;
      try {
        const d = await call('mmOwnerUsageMinimum', { read: true });
        if (d && Number.isFinite(d.minimumCents)) owner = { minimumCents: d.minimumCents };
      } catch (e) { console.warn('[billing] owner minimum', e); }
    }

    async function load() {
      error = ''; note = '';
      await loadOwnerMinimum();
      if (ownerOnly) { render(); return; }
      if (preview) { data = sampleOverview(previewState); membership = sampleMembership(previewMembership); render(); return; }
      if (!canCall()) { data = null; render(); return; }
      el.innerHTML = `<section class="ubp-card"><h2 class="ubp-title">${esc(c().title)}</h2><p role="status">${esc(c().loading)}</p></section>`;
      // Overlapping loads (start-up and mm:auth) share one confirmation so its message is not lost.
      const task = cardReturnTask || (cardReturnTask = confirmCardReturn());
      const cardNote = await task;
      if (cardReturnTask === task) cardReturnTask = NO_RETURN;
      try { data = await call('mmBillingOverview'); } catch (e) { console.warn('[billing] overview', e); error = c().loadFailed; data = null; }
      try { membership = await call('mmAllAccessMembership'); } catch (e) { console.warn('[billing] membership', e); membership = null; }
      note = cardNote;
      render();
    }

    const longDate = (ms) => new Date(ms).toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const shortDate = (ms) => (ms ? new Date(ms).toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—');
    /* The $17/month membership: renewal date, and Cancel (at period end) or Keep my membership. */
    function membershipCard() {
      const m = membership;
      if (!m || m.plan !== 'allaccess' || !m.canManage) return '';
      const end = m.currentPeriodEnd ? longDate(m.currentPeriodEnd) : '—';
      const line = m.status !== 'active' ? c().memInactive : m.cancelAtPeriodEnd ? c().memEnds(end) : c().memRenews(end);
      const button = m.status !== 'active' ? '' : m.cancelAtPeriodEnd
        ? `<button type="button" class="ubp-btn" data-ubp-action="resume-membership"${memBusy ? ' disabled' : ''}>${esc(c().memResume)}</button>`
        : `<button type="button" class="ubp-btn ubp-ghost" data-ubp-action="cancel-membership"${memBusy ? ' disabled' : ''}>${esc(c().memCancel)}</button>`;
      return `<div class="ubp-membership" data-ubp-membership data-cancel-at-period-end="${m.cancelAtPeriodEnd ? '1' : '0'}"><div><span>${esc(c().memTitle)}</span><b>${esc(c().memPrice)}</b><p>${esc(line)}</p></div>
<div class="ubp-actions">${button}</div><p class="ubp-note" role="status" data-ubp-mem-note>${esc(memNote)}</p></div>`;
    }

    /* Cancel at period end (after a confirm) or undo it. Preview only changes the sample. */
    async function setMembership(cancel) {
      if (!membership || memBusy) return;
      const end = membership.currentPeriodEnd ? longDate(membership.currentPeriodEnd) : '—';
      if (cancel && typeof window.confirm === 'function' && !window.confirm(c().memConfirm(end))) return;
      memBusy = true; memNote = c().memWorking; render();
      try {
        if (preview) membership = { ...membership, cancelAtPeriodEnd: cancel };
        else membership = await call(cancel ? 'mmCancelAllAccess' : 'mmResumeAllAccess');
        memNote = (preview ? c().memPreview + ' ' : '') + (cancel ? c().memCanceled(membership.currentPeriodEnd ? longDate(membership.currentPeriodEnd) : end) : c().memResumed);
      } catch (e) { console.warn('[billing] membership', e); memNote = c().memFailed; }
      memBusy = false; render();
    }

    function ownerCard() {
      if (!isOwner()) return '';
      return `<section class="ubp-owner" data-ubp-owner><h3>${esc(c().owner)}</h3><p>${esc(c().ownerLead)}</p>
<label class="ubp-field"><span>${esc(c().ownerLabel)}</span><input type="number" name="minimumDollars" min="0" max="1000" step="1" inputmode="numeric" value="${esc(Math.round(owner.minimumCents / 100))}"></label>
<button type="button" class="ubp-btn" data-ubp-action="owner-save">${esc(c().ownerSave)}</button><p class="ubp-note" role="status">${esc(ownerNote)}</p>
<p class="ubp-small">${esc(c().ownerCopy)}</p><p class="ubp-small">${esc(c().ownerNote)}</p></section>`;
    }

    function render() {
      el.lang = lang;
      if (ownerOnly) { el.innerHTML = ownerCard(); return; }
      if (!preview && !canCall()) {
        el.innerHTML = inApp ? '' : `<section class="ubp-card"><h2 class="ubp-title">${esc(c().title)}</h2><p>${esc(c().signIn)}</p></section>`;
        return;
      }
      if (!data) {
        el.innerHTML = `<section class="ubp-card"><h2 class="ubp-title">${esc(c().title)}</h2><p role="alert">${esc(error || c().loadFailed)}</p><button type="button" class="ubp-btn ubp-ghost" data-ubp-action="retry">${esc(c().retryLoad)}</button></section>${ownerCard()}`;
        return;
      }
      const status = statusOf(data), est = estimate(data), cur = data.currentPeriod || {}, card = data.card || {}, hold = data.hold;
      const rows = historyRows(data);
      const exempt = status === 'exempt';
      const statusNote = exempt ? c().exempt : status === 'setup_needed' ? c().setup : status === 'ended' ? c().ended : '';
      el.innerHTML = `<section class="ubp-card" data-status="${status}">
<header class="ubp-head"><h2 class="ubp-title">${esc(c().title)}</h2>${preview ? `<p class="ubp-preview">${esc(c().preview)}</p>` : ''}</header>
${membershipCard()}
${hold ? `<div class="ubp-alert" role="alert"><b>${esc(c().alertTitle)}</b><p>${esc(c().alert(money(hold.amountCents, lang)))}</p>${hold.nextRetryAt ? `<p class="ubp-small" data-ubp-retry>${esc(c().retry(shortDate(hold.nextRetryAt)))}</p>` : hold.retryBy === 'stripe' ? `<p class="ubp-small" data-ubp-retry>${esc(c().retryStripe)}</p>` : ''}<button type="button" class="ubp-btn" data-ubp-action="card"${cardBusy ? ' disabled' : ''}>${esc(c().updateCard)}</button></div>` : ''}
${statusNote ? `<p class="ubp-statusnote" data-ubp-statusnote>${esc(statusNote)}</p>` : ''}
<div class="ubp-stats">
<div><span>${esc(c().usageSoFar)}</span><b class="ubp-amount" data-ubp-usage>${esc(money(est.usageCents, lang))}</b></div>
<div><span>${esc(c().minimum)}</span><b class="ubp-amount" data-ubp-minimum>${esc(money(est.minimumCents, lang))}</b></div>
<div class="ubp-estimate"><span>${esc(c().estimate)}</span><b class="ubp-amount" data-ubp-estimate>${esc(money(est.totalCents, lang))}</b></div>
</div>
${exempt ? '' : `<p class="ubp-fine" data-ubp-fine>${esc(c().estimateNote(money(est.minimumCents, lang)))}${est.adjustmentCents > 0 && status !== 'setup_needed' ? ' ' + esc(c().adjustmentNote(money(est.adjustmentCents, lang))) : ''}</p>`}
${cur.start && cur.end ? `<p class="ubp-small" data-ubp-period>${esc(c().period(shortDate(cur.start), shortDate(cur.end)))}</p>` : ''}
<div class="ubp-statusrow"><span>${esc(c().status)}</span><b class="ubp-badge ubp-badge-${status}" data-ubp-badge>${esc(badgeText(status, lang))}</b></div>
<div class="ubp-cardrow"><div><p class="ubp-cardline">${esc(card.hasSavedCard && card.cardLast4 ? c().card(card.cardBrand, card.cardLast4) : c().noCard)}</p>${card.hasSavedCard ? `<p class="ubp-small">${esc(c().cardUse)}</p>` : ''}</div>
${status === 'setup_needed' || exempt ? '' : `<button type="button" class="ubp-btn ubp-ghost" data-ubp-action="card"${cardBusy ? ' disabled' : ''}>${esc(c().updateCard)}</button>`}</div>
<p class="ubp-note" role="status" data-ubp-note>${esc(note)}</p>
<h3>${esc(c().history)}</h3>
<div class="ubp-scroll" tabindex="0"><table class="ubp-table"><thead><tr><th scope="col">${esc(c().date)}</th><th scope="col">${esc(c().type)}</th><th scope="col">${esc(c().amountCol)}</th><th scope="col">${esc(c().statusCol)}</th></tr></thead>
<tbody>${rows.map((r) => `<tr data-type="${r.type}" data-state="${esc(r.status)}"><td>${esc(shortDate(r.at))}</td><td>${esc(c().types[r.type])}</td><td>${esc(money(r.amountCents, lang))}</td><td class="ubp-st-${esc(r.status)}">${esc(c().statuses[r.status] || r.status)}</td></tr>`).join('') || `<tr><td colspan="4">${esc(c().empty)}</td></tr>`}</tbody></table></div>
</section>${ownerCard()}`;
    }

    /* Both Update Card buttons: Stripe Checkout (setup mode) on the member's customer. Preview never calls out. */
    async function updateCard() {
      if (preview || !canCall()) { note = c().cardPreview; render(); return; }
      if (cardBusy) return;
      cardBusy = true; note = c().cardOpening; render();
      try {
        const r = await call('mmCreateCardUpdateCheckout', { returnUrl: cardReturnUrl(window.location.href) });
        window.location.assign(checkoutAddress(r?.url));
      } catch (e) { console.warn('[billing] card update', e); cardBusy = false; note = c().cardOpenFailed; render(); }
    }

    /* Back from Stripe: confirm the session once (the webhook may already have applied it), then reload the panel. */
    async function confirmCardReturn() {
      const params = new URLSearchParams(window.location.search), back = cardReturn(window.location.search);
      // Failure notifications and emails link to /?billing=usage: open Billing & Usage in the app.
      if (!back && inApp && params.get('billing') === 'usage' && typeof window.showScreen === 'function') { try { window.showScreen('plans'); } catch { /* screen missing */ } }
      if (!back) return '';
      try { window.history.replaceState(window.history.state, '', cardReturnUrl(window.location.href)); } catch { /* old browser */ }
      if (inApp && typeof window.showScreen === 'function') { try { window.showScreen('plans'); } catch { /* screen missing */ } }
      if (back.kind === 'cancelled') return c().cardCanceled;
      if (back.kind !== 'session') return c().cardFailed;
      const seen = (window.__mmCardUpdateConfirmed = window.__mmCardUpdateConfirmed || new Set());
      if (seen.has(back.sessionId)) return '';
      seen.add(back.sessionId);
      el.querySelector('[role=status]')?.replaceChildren(document.createTextNode(c().cardConfirming));
      try { await call('mmConfirmCardUpdate', { sessionId: back.sessionId }); return c().cardUpdated; }
      catch (e) { console.warn('[billing] card confirm', e); return c().cardFailed; }
    }

    async function saveOwner(box) {
      const dollars = Number(box.querySelector('[name=minimumDollars]').value);
      if (!Number.isInteger(dollars) || dollars < 0 || dollars > 1000) { ownerNote = c().ownerInvalid; render(); return; }
      try {
        if (!adminPreview) await call('mmOwnerUsageMinimum', { minimumCents: dollars * 100 });
        owner = { minimumCents: dollars * 100 };
        ownerNote = c().ownerSaved;
      } catch (e) { console.warn('[billing] owner minimum', e); ownerNote = c().ownerFailed; }
      render();
    }

    el.addEventListener('click', (event) => {
      const action = event.target.closest('[data-ubp-action]')?.dataset.ubpAction;
      if (action === 'retry') load();
      else if (action === 'card') updateCard();
      else if (action === 'cancel-membership') setMembership(true);
      else if (action === 'resume-membership') setMembership(false);
      else if (action === 'owner-save') saveOwner(event.target.closest('[data-ubp-owner]'));
    });
    const setLang = (next) => { const code = normalizeLang(next); if (code !== lang) { lang = code; render(); } };
    for (const name of ['rv:lang', 'mm:langchange']) document.addEventListener(name, (event) => setLang(event.detail?.lang));
    document.addEventListener('mm:auth', () => { if (!preview || ownerOnly) load(); });
    load();
    return { reload: load, setLang, getState: () => ({ lang, data, preview }) };
  }

  /* The owner minimum card beside the Trading Bot day-30 panel. It is a sibling, so the
     Trading Bot screen keeps drawing itself exactly as before; it follows that tab's visibility. */
  function mountOwnerBeside(window, document, opts) {
    const tbb = document.getElementById('admpanel-trading-bot-billing');
    if (!tbb || document.getElementById('admpanel-usage-minimum')) return;
    const box = document.createElement('div');
    box.id = 'admpanel-usage-minimum';
    box.className = tbb.className;
    box.dataset.usageBillingOwner = '1';
    tbb.after(box);
    const sync = () => { box.className = tbb.className; box.style.display = tbb.style.display; };
    new window.MutationObserver(sync).observe(tbb, { attributes: true, attributeFilter: ['class', 'style'] });
    let mounted = null;
    const draw = () => {
      const owner = opts.adminPreview || (window.isMaster === true && !window.mmAdminMemberSession);
      if (!owner) { box.innerHTML = ''; return; }
      if (mounted) mounted.reload();
      else mounted = mountOne(window, document, box, { ...opts, ownerOnly: true });
    };
    document.addEventListener('mm:auth', draw);
    draw();
  }

  function autoMount(window, document) {
    const start = () => {
      const params = new URLSearchParams(window.location.search);
      const onPricing = !document.getElementById('screen-plans');
      const billingView = params.get('view') === 'billing';
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
      const preview = (onPricing && billingView) || params.get('billingPreview') === '1';
      const adminPreview = preview && params.get('admin') === '1' && (onPricing || local || window.isMaster === true);
      const opts = { preview, previewState: params.get('billingState') || 'active', previewMembership: params.get('membership') || 'active', adminPreview };
      if (onPricing) {
        const section = document.getElementById('billing'), enroll = document.getElementById('enroll');
        if (section) section.hidden = !billingView;
        if (enroll && billingView) enroll.hidden = true;
        if (!billingView) return;
      }
      const mounted = [...document.querySelectorAll('[data-usage-billing-panel]')].map((el) => mountOne(window, document, el, opts));
      if (mounted.length) window.MM_USAGE_BILLING_PANEL = mounted[0];
      if (!onPricing) mountOwnerBeside(window, document, opts);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  }

  return { DEFAULTS, COPY, STATUSES, normalizeLang, money, statusOf, badgeText, estimate, historyRows, sampleOverview, sampleMembership, cardReturn, cardReturnUrl, checkoutAddress, mountOne, autoMount };
});

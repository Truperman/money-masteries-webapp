/* Owner admin: Monthly Trading Bot Billing. The server enforces every rule again
   (server/trading-bot-billing); the locks here only keep the screen honest.
   Open it from the Admin Portal tab, ?adminView=trading-bot-billing or #admin-trading-bot-billing.
   ?previewTradingBilling=1 fills it with made-up members and never calls the server. Preview opens
   on a local address, or for the signed-in owner. */
(() => {
  'use strict';
  const VIEW = 'trading-bot-billing', DAY = 86400000, MIN = 100, MAX = 10000000;
  const params = new URLSearchParams(location.search);
  const asked = params.get('adminView') === VIEW || location.hash === '#admin-' + VIEW;
  const wantsPreview = params.get('previewTradingBilling') === '1';
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const isOwner = () => window.isMaster === true && !window.mmAdminMemberSession;
  const preview = () => wantsPreview && (local || isOwner());
  const root = () => document.getElementById('admpanel-' + VIEW);

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const money = (cents) => '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const day = (ms) => (ms ? new Date(ms).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' }) : 'Not started');

  /* ── Data: the server, or sample members ──────────────────────────────── */
  function sampleData() {
    const now = Date.now(), billingMonth = new Date(now).toISOString().slice(0, 7);
    const member = (uid, displayName, days, note, more = {}) => {
      const startedAt = now - days * DAY, usageOnly = days < 30, hasConsent = more.hasConsent !== false, hasPaymentMethod = more.hasPaymentMethod !== false;
      const billed = more.billed ? { billingMonth, amountCents: more.billed, memo: note, billedAt: now, status: 'paid', stripeInvoiceId: 'preview' } : null;
      return { uid, displayName, email: uid + '@example.test', startedAt, eligibleAt: startedAt + 30 * DAY, daysRemaining: Math.max(0, 30 - days), billingMonth,
        eligible: !usageOnly && hasConsent && hasPaymentMethod && !billed, reason: usageOnly ? 'USAGE_ONLY_PERIOD' : 'ELIGIBLE',
        hasConsent, hasPaymentMethod, agreedTermsNote: note, alreadyBilledThisMonth: !!billed, billedThisMonthCents: billed?.amountCents ?? null, history: billed ? [billed] : [] };
    };
    return { billingMonth, members: [
      member('sample.ready', 'Sample: Ready to bill', 46, 'Agreed $250.00 a month for bot hosting and support'),
      member('sample.new', 'Sample: First 30 days', 12, 'Agreed $180.00 a month from day 30'),
      member('sample.nocard', 'Sample: No saved card', 61, 'Agreed $300.00 a month', { hasPaymentMethod: false }),
      member('sample.noconsent', 'Sample: No consent', 38, 'Agreed $150.00 a month', { hasConsent: false }),
      member('sample.billed', 'Sample: Already billed', 75, 'Agreed $420.00 a month', { billed: 42000 }),
    ] };
  }
  const source = {
    list: async () => (preview() ? sampleData() : window.mmCall('mmTradingBotBillingList')),
    bill: async (request) => (preview()
      ? { ...request, billedAt: Date.now(), status: 'paid', stripeInvoiceId: 'preview' }
      : window.mmCall('mmTradingBotBillMonthly', request)),
  };

  /* ── Screen ───────────────────────────────────────────────────────────── */
  let data = null, loading = false;
  const badge = (tone, text) => `<span class="tbb-badge tbb-${tone}">${esc(text)}</span>`;
  const lockReason = (m) => (m.alreadyBilledThisMonth ? `Billed for ${m.billingMonth}. Opens again next month.`
    : m.reason === 'USAGE_ONLY_PERIOD' ? `Usage-only until ${day(m.eligibleAt)}.`
      : !m.hasConsent ? 'Needs billing consent.' : !m.hasPaymentMethod ? 'Needs a saved card.' : '');

  function row(m) {
    const locked = !m.eligible, off = locked ? ' disabled' : '', name = m.displayName || m.email || m.uid;
    const last = m.history?.[0];
    const amount = m.alreadyBilledThisMonth ? m.billedThisMonthCents : last?.amountCents;
    return `<tr data-uid="${esc(m.uid)}" data-state="${m.alreadyBilledThisMonth ? 'billed' : locked ? 'locked' : 'ready'}">
<td data-label="Member"><div><b>${esc(name)}</b><small>${esc(m.email)}</small></div></td>
<td data-label="Bot start date">${esc(day(m.startedAt))}</td>
<td data-label="30-day rule">${m.reason === 'USAGE_ONLY_PERIOD' ? badge('wait', `${m.daysRemaining} ${m.daysRemaining === 1 ? 'day' : 'days'} left (usage-only)`) : badge('ok', 'Eligible')}</td>
<td data-label="Consent and card"><div class="tbb-stack">${m.hasConsent ? badge('ok', 'Consent on file') : badge('stop', 'No consent')}${m.hasPaymentMethod ? badge('ok', 'Card saved') : badge('stop', 'No saved card')}</div></td>
<td data-label="${esc(m.billingMonth)}"><span data-month-status>${m.alreadyBilledThisMonth ? badge('done', 'Billed ' + money(m.billedThisMonthCents)) : locked ? badge('wait', 'Not billable yet') : badge('ready', 'Ready to bill')}</span></td>
<td data-label="Monthly charge"><form class="tbb-form" novalidate>
<label><span>Custom amount ($)</span><input name="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${amount ? (amount / 100).toFixed(2) : ''}"${off}></label>
<label><span>Agreed terms memo</span><input name="memo" type="text" maxlength="500" autocomplete="off" placeholder="What you both agreed" value="${esc((m.alreadyBilledThisMonth && last?.memo) || m.agreedTermsNote)}"${off}></label>
<button type="submit"${off}>Bill for ${esc(m.billingMonth)}</button>
<p class="tbb-note" role="status">${esc(lockReason(m))}</p></form></td></tr>`;
  }

  function ledger() {
    const entries = data.members.flatMap((m) => (m.history || []).map((h) => ({ ...h, name: m.displayName || m.email || m.uid }))).sort((a, b) => b.billedAt - a.billedAt);
    return `<section class="tbb-card"><h3>Monthly Billing Ledger</h3>
<table class="tbb-table" id="tbbLedger"><thead><tr><th>Billed on</th><th>Member</th><th>Month</th><th>Amount</th><th>Memo</th><th>Status</th></tr></thead>
<tbody>${entries.map((h) => `<tr><td data-label="Billed on">${esc(day(h.billedAt))}</td><td data-label="Member">${esc(h.name)}</td><td data-label="Month">${esc(h.billingMonth)}</td><td data-label="Amount"><b>${esc(money(h.amountCents))}</b></td><td data-label="Memo"><div>${esc(h.memo)}</div></td><td data-label="Status">${badge('done', h.stripeInvoiceId === 'preview' ? 'Preview only' : 'Paid')}</td></tr>`).join('') || '<tr><td colspan="6">No monthly charges yet.</td></tr>'}</tbody></table></section>`;
  }

  function paint(message = '') {
    const el = root();
    if (!el) return;
    const head = `<div class="tbb-head"><h2>Monthly Trading Bot Billing</h2>${preview() ? '<p class="tbb-preview-tag">Local Preview Mode (no live Stripe calls)</p>' : ''}</div>
<ol class="tbb-rules"><li><b>First 30 days after Trading Bot activation</b>Usage is billed live. No monthly charge.</li><li><b>Starting day 30</b>Bill each member’s own agreed monthly charge, once per month.</li></ol>`;
    el.innerHTML = `<div class="tbb">${head}${message ? `<p class="tbb-message" role="status">${esc(message)} <button type="button" data-tbb-reload>Try again</button></p>` : ''}${data ? `<section class="tbb-card"><h3>Trading Bot members <span>Billing month ${esc(data.billingMonth)} (UTC)</span></h3>
<table class="tbb-table" id="tbbMembers"><thead><tr><th>Member</th><th>Bot start date</th><th>30-day rule</th><th>Consent and card</th><th>${esc(data.billingMonth)}</th><th>Monthly charge</th></tr></thead>
<tbody>${data.members.map(row).join('') || '<tr><td colspan="6">No member has activated the Trading Bot yet.</td></tr>'}</tbody></table></section>${ledger()}` : ''}</div>`;
  }

  async function render(reload = false) {
    const el = root();
    if (!el) return;
    if (!preview() && !isOwner()) { data = null; el.innerHTML = ''; return; }
    // Leave a drawn screen alone: a repaint would drop typed amounts and the row of a charge in progress.
    // Preview keeps its sample charges until the page is reloaded.
    if (loading || (data && !reload)) { if (data && !el.querySelector('#tbbMembers')) paint(); return; }
    loading = true;
    el.innerHTML = '<div class="tbb"><p class="tbb-message" role="status">Loading Trading Bot members…</p></div>';
    try { data = await source.list(); paint(); } catch (error) {
      data = null; paint('Could not load Trading Bot billing. ' + (error?.message || ''));
    } finally { loading = false; }
    if (!preview() && !isOwner()) render();
  }

  function cents(text) {
    const clean = text.trim().replace(/^\$/, '').replace(/,(?=\d{3}(\D|$))/g, '');
    return /^\d{1,6}(\.\d{1,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : NaN;
  }
  async function bill(form) {
    const tr = form.closest('tr'), m = data.members.find((x) => x.uid === tr.dataset.uid), note = form.querySelector('.tbb-note');
    if (!m || !m.eligible || form.dataset.busy || (!preview() && !isOwner())) return;
    const say = (text, input) => { note.textContent = text; note.classList.add('is-error'); input?.focus(); };
    const amountCents = cents(form.elements.amount.value), memo = form.elements.memo.value.trim();
    if (!(amountCents >= MIN && amountCents <= MAX)) return say('Enter an amount from $1.00 to $100,000.00.', form.elements.amount);
    if (!memo) return say('Describe the agreed monthly charge.', form.elements.memo);
    if (!preview() && !window.confirm(`Charge ${m.displayName || m.email} ${money(amountCents)} for ${m.billingMonth}?\n\nThis charges the saved card now.`)) return;
    const controls = [...form.querySelectorAll('input,button')];
    form.dataset.busy = '1'; controls.forEach((c) => { c.disabled = true; });
    note.classList.remove('is-error'); note.textContent = preview() ? 'Recording…' : 'Charging the saved card…';
    try {
      const paid = await source.bill({ uid: m.uid, amountCents, billingMonth: m.billingMonth, memo });
      // The list may have been reloaded, or the owner signed out, while the card was being charged.
      const current = data?.members.find((x) => x.uid === m.uid);
      const shown = [...document.querySelectorAll('#tbbMembers tr[data-uid]')].find((x) => x.dataset.uid === m.uid);
      if (!current || !shown) return;
      if (!current.alreadyBilledThisMonth) Object.assign(current, { eligible: false, alreadyBilledThisMonth: true, billedThisMonthCents: paid.amountCents, history: [paid, ...(current.history || [])] });
      // Only this row and the ledger change, so amounts typed for other members stay put.
      shown.outerHTML = row(current);
      document.getElementById('tbbLedger').closest('section').outerHTML = ledger();
    } catch (error) {
      const code = error?.details?.code;
      if (code === 'ALREADY_BILLED_THIS_MONTH') { await render(true); return; }
      delete form.dataset.busy; controls.forEach((c) => { c.disabled = false; });
      say(error?.message || 'The charge did not go through.');
    }
  }
  document.addEventListener('submit', (event) => {
    const form = event.target.closest?.('.tbb-form');
    if (form) { event.preventDefault(); bill(form); }
  });
  document.addEventListener('click', (event) => { if (event.target.closest?.('[data-tbb-reload]')) render(true); });

  /* ── Opening it ───────────────────────────────────────────────────────── */
  function open() {
    // Preview without the owner signed in shows this section alone, not the rest of the portal.
    const alone = preview() && !isOwner();
    document.body.classList.toggle('tbb-alone', alone);
    if (!alone && !isOwner()) return;
    if (alone) {
      document.getElementById('landingScreen').style.display = 'none';
      document.getElementById('appLayout').style.display = 'flex';
      // showScreen('admin') only opens for the owner, and stays that way. Preview shows this one section itself.
      document.querySelectorAll('.screen').forEach((screen) => screen.classList.toggle('active', screen.id === 'screen-admin'));
    } else window.showScreen('admin');
    window.switchAdminTab(VIEW);
  }
  window.mmTradingBotBilling = { render, open };
  document.addEventListener('mm:auth', () => {
    if (!isOwner() && !preview()) { data = null; render(); }
    // After the other sign-in and sign-out listeners have picked their own screen.
    if (asked || (wantsPreview && local)) setTimeout(open, 50);
  });
  window.addEventListener('hashchange', () => { if (location.hash === '#admin-' + VIEW) open(); });
  if (asked || wantsPreview) { if (document.readyState === 'complete') open(); else window.addEventListener('load', open); }
})();

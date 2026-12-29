/* "Spoon-feed" guided enrollment: five small steps, one primary action each.
   1 Create your account  2 Unlock full access ($17/month)  3 Save card + monthly usage billing consent ($30 monthly usage minimum)
   4 Pick your first mastery  5 Guided setup
   Mounts in every [data-guided-enrollment] (the /pricing page and #screen-plans in the app).
   ?enrollStep=1..5 opens a step directly and ?lang=es switches to Spanish.
   Each step change calls window.MM_VOICE_GUIDE.setStep(...) and fires `mm:enrollment-step`,
   so the AI agent and the live Grok voice guide know where the member is.
   The top half is plain functions that Node can test. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MMGuidedEnrollment = api; api.autoMount(root, root.document); }
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';

  const TOTAL = 5;
  // Usage is post-paid: billed monthly at actual use with a monthly usage minimum (server/usage-billing/monthly-usage.js).
  // The server refuses checkout if this consent version or minimum no longer matches what it bills.
  const USAGE_MINIMUM_CENTS = 3000;
  const CONSENT_VERSION = 'mm-allaccess-usage-minimum-2026-12-28';
  const STORE = 'mmGuidedEnrollment';

  const MASTERIES = [
    { id: 'rei', href: '/agents/rei', name: { en: 'Real Estate Mastery', es: 'Real Estate Mastery' },
      line: { en: 'Land, deals and investor packages', es: 'Terrenos, negocios y paquetes para inversionistas' },
      cta: { en: 'Start My Real Estate Mastery Setup', es: 'Empezar mi configuración de Real Estate Mastery' } },
    { id: 'commerce', href: '/agents/commerce', name: { en: 'Ecommerce Mastery', es: 'Ecommerce Mastery' },
      line: { en: 'Products, margins and content', es: 'Productos, márgenes y contenido' },
      cta: { en: 'Start My Ecommerce Mastery Setup', es: 'Empezar mi configuración de Ecommerce Mastery' } },
    { id: 'trading', href: '/trading-master/setup', name: { en: 'Trading Mastery', es: 'Trading Mastery' },
      line: { en: 'Setup, the trading bot and the trading desk', es: 'Configuración, el bot de comercio bursátil y la mesa de operaciones' },
      cta: { en: 'Start My Trading Mastery Setup', es: 'Empezar mi configuración de Trading Mastery' } },
  ];

  const usd = (cents) => '$' + (cents / 100).toFixed(cents % 100 ? 2 : 0);

  const COPY = {
    en: {
      label: 'Guided enrollment', progress: (n) => `Step ${n} of ${TOTAL}`, back: 'Back',
      offer: '$17/month + usage — full access to everything. Cancel anytime.',
      preview: 'Preview mode: nothing is charged and nothing leaves this browser.',
      steps: {
        account: { title: 'Create Your Account', lead: 'Start with a free account. It takes about 30 seconds.',
          name: 'Your name', email: 'Email address', go: 'Create Account & Continue', member: (who) => `Continue as ${who}`,
          signedIn: (who) => `You're signed in as ${who}.`, login: 'Already a member? Log in', invalid: 'Enter your name and a valid email address.',
          next: 'Enter your name and email, then tap "Create Account & Continue"', nextMember: 'Tap "Continue" to keep going as a signed-in member',
          hint: 'Your account is free. No card is needed for this step.' },
        unlock: { title: 'Unlock Full Access — $17/month', lead: 'One membership opens everything. $17/month + usage. Cancel anytime.',
          list: ['Real Estate Mastery', 'Ecommerce Mastery', 'Trading Mastery', 'Every AI agent and tool'], go: 'Continue to Card Setup',
          next: 'Tap "Continue to Card Setup"', hint: 'The membership is $17/month. On top of that you pay for the AI usage you use, billed monthly with a $30 monthly usage minimum. Cancel anytime in Billing & Usage.' },
        card: { title: 'Save Card & Confirm Usage Billing', lead: 'Your card pays the $17/month membership. AI and automation usage is billed to the same card once a month, at actual use.',
          how: (m) => `Each month you pay for the usage you actually used, with a ${usd(m)} monthly usage minimum. If you use less, the difference is a "Usage minimum adjustment". Follow it anytime in Billing & Usage.`,
          consent: (m) => `I understand usage is billed monthly at actual use, with a ${usd(m)} monthly usage minimum.`,
          fine: (m) => `Usage is billed monthly at actual use, with a ${usd(m)} monthly usage minimum. Cancel anytime.`,
          go: 'Start for $17/month', needConsent: 'Tick the box above to continue.', working: 'Opening secure checkout…',
          failed: 'Checkout could not open. Please try again.', previewDone: 'Preview: no card was charged. In live mode this opens Stripe’s secure checkout.',
          next: 'Tick the usage billing box, then tap "Start for $17/month"',
          hint: 'Your card pays the $17/month membership and the monthly usage bill: actual usage, with a $30 monthly usage minimum. Cancel the membership anytime in Billing & Usage.' },
        mastery: { title: 'Pick Your First Mastery', lead: 'You have all three. Choose the one to set up first — you can open the others anytime.',
          next: 'Tap the mastery you want to start with', hint: 'There is no wrong choice. All three masteries are already unlocked.' },
        done: { title: "You're In!", lead: 'Full access is unlocked. Your AI guide will walk you through setup one small step at a time.',
          summaryOffer: 'All-Access: $17/month + usage — full access to everything. Cancel anytime.', summaryUsage: (m) => `Usage: billed monthly at actual use, ${usd(m)} monthly usage minimum`,
          summaryMastery: (m) => `First mastery: ${m}`, change: 'Choose a different mastery',
          next: 'Tap the big button to launch your guided setup', hint: 'Your guided setup opens next. The AI guide stays with you the whole way.' },
      },
    },
    es: {
      label: 'Inscripción guiada', progress: (n) => `Paso ${n} de ${TOTAL}`, back: 'Atrás',
      offer: '$17 al mes + uso — acceso completo a todo. Cancela cuando quieras.',
      preview: 'Modo de vista previa: no se cobra nada y nada sale de este navegador.',
      steps: {
        account: { title: 'Crea tu cuenta', lead: 'Empieza con una cuenta gratis. Toma unos 30 segundos.',
          name: 'Tu nombre', email: 'Correo electrónico', go: 'Crear cuenta y continuar', member: (who) => `Continuar como ${who}`,
          signedIn: (who) => `Iniciaste sesión como ${who}.`, login: '¿Ya eres miembro? Inicia sesión', invalid: 'Escribe tu nombre y un correo válido.',
          next: 'Escribe tu nombre y correo, y toca "Crear cuenta y continuar"', nextMember: 'Toca "Continuar" para seguir como miembro con sesión iniciada',
          hint: 'Tu cuenta es gratis. No necesitas tarjeta en este paso.' },
        unlock: { title: 'Desbloquea acceso completo — $17 al mes', lead: 'Una sola membresía lo abre todo. $17 al mes + uso. Cancela cuando quieras.',
          list: ['Real Estate Mastery', 'Ecommerce Mastery', 'Trading Mastery', 'Todos los agentes y herramientas de IA'], go: 'Continuar a guardar tarjeta',
          next: 'Toca "Continuar a guardar tarjeta"', hint: 'La membresía cuesta $17 al mes. Además pagas el uso de IA que usas, cobrado cada mes con un mínimo de uso de $30 al mes. Cancela cuando quieras en Facturación y Uso.' },
        card: { title: 'Guarda tu tarjeta y confirma el cobro de uso', lead: 'Tu tarjeta paga la membresía de $17 al mes. El uso de IA y automatización se cobra a la misma tarjeta una vez al mes, según el uso real.',
          how: (m) => `Cada mes pagas el uso que realmente usaste, con un mínimo de uso de ${usd(m)} al mes. Si usas menos, la diferencia es un "Ajuste por mínimo de uso". Síguelo cuando quieras en Facturación y Uso.`,
          consent: (m) => `Entiendo que el uso se cobra cada mes según el uso real, con un mínimo de uso de ${usd(m)} al mes.`,
          fine: (m) => `El uso se cobra cada mes según el uso real, con un mínimo de uso de ${usd(m)} al mes. Cancela cuando quieras.`,
          go: 'Empezar por $17 al mes', needConsent: 'Marca la casilla de arriba para continuar.', working: 'Abriendo el pago seguro…',
          failed: 'No se pudo abrir el pago. Inténtalo de nuevo.', previewDone: 'Vista previa: no se cobró ninguna tarjeta. En modo real esto abre el pago seguro de Stripe.',
          next: 'Marca la casilla del cobro de uso y toca "Empezar por $17 al mes"',
          hint: 'Tu tarjeta paga la membresía de $17 al mes y el cobro mensual de uso: el uso real, con un mínimo de uso de $30 al mes. Cancela la membresía cuando quieras en Facturación y Uso.' },
        mastery: { title: 'Elige tu primera maestría', lead: 'Tienes las tres. Elige cuál configurar primero; puedes abrir las otras cuando quieras.',
          next: 'Toca la maestría con la que quieres empezar', hint: 'No hay opción equivocada. Las tres maestrías ya están desbloqueadas.' },
        done: { title: '¡Ya estás dentro!', lead: 'El acceso completo está desbloqueado. Tu guía de IA te acompaña en la configuración, un paso pequeño a la vez.',
          summaryOffer: 'All-Access: $17 al mes + uso — acceso completo a todo. Cancela cuando quieras.', summaryUsage: (m) => `Uso: se cobra cada mes según el uso real, mínimo de uso de ${usd(m)} al mes`,
          summaryMastery: (m) => `Primera maestría: ${m}`, change: 'Elegir otra maestría',
          next: 'Toca el botón grande para abrir tu configuración guiada', hint: 'Tu configuración guiada se abre ahora. La guía de IA te acompaña todo el camino.' },
      },
    },
  };
  const STEP_IDS = ['account', 'unlock', 'card', 'mastery', 'done'];

  const normalizeLang = (lang) => (String(lang ?? '').trim().toLowerCase().startsWith('es') ? 'es' : 'en');
  function normalizeStep(value) {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= TOTAL ? n : null;
  }
  const readStepParam = (search) => normalizeStep(new URLSearchParams(search || '').get('enrollStep'));
  const masteryById = (id) => MASTERIES.find((m) => m.id === id) || null;

  /* What the voice guide and the chat bubble need to know about one step, in both languages. */
  function stepContext(stepNumber, lang, { signedIn = false } = {}) {
    const n = normalizeStep(stepNumber) || 1, id = STEP_IDS[n - 1];
    const en = COPY.en.steps[id], es = COPY.es.steps[id];
    const nextEn = id === 'account' && signedIn ? en.nextMember : en.next;
    const nextEs = id === 'account' && signedIn ? es.nextMember : es.next;
    const code = normalizeLang(lang);
    return {
      stepNumber: n, totalSteps: TOTAL, stepId: id,
      stepTitle: code === 'es' ? es.title : en.title, nextAction: code === 'es' ? nextEs : nextEn,
      stepTitleEn: en.title, stepTitleEs: es.title, nextActionEn: nextEn, nextActionEs: nextEs,
      hintEn: en.hint, hintEs: es.hint, language: code,
    };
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

  function mountOne(window, document, el) {
    const inApp = el.dataset.inApp === '1';
    let saved = {};
    try { saved = JSON.parse(window.sessionStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
    const state = {
      step: readStepParam(window.location.search) || normalizeStep(saved.step) || (inApp && window.userData?.plan === 'allaccess' ? 4 : 1),
      lang: readLang(window, document),
      consent: false,
      mastery: masteryById(saved.mastery) ? saved.mastery : null,
      name: saved.name || '', email: saved.email || '',
      status: '', busy: false, visible: !inApp,
    };
    if (state.step === 5 && !state.mastery) state.step = 4;
    el.classList.add('ge', 'notranslate');
    el.setAttribute('role', 'region');

    const persist = () => { try { window.sessionStorage.setItem(STORE, JSON.stringify({ step: state.step, mastery: state.mastery, name: state.name, email: state.email })); } catch { /* storage is off */ } };
    const member = () => window.currentUser && window.currentUser.uid ? (window.currentUser.displayName || window.currentUser.email || '') : '';
    const live = () => typeof window.mmIsOneTimeCheckoutLive === 'function' && window.mmIsOneTimeCheckoutLive();
    const c = () => COPY[state.lang];

    function notify() {
      const ctx = state.visible ? stepContext(state.step, state.lang, { signedIn: !!member() }) : null;
      if (ctx) window.MM_ENROLLMENT_STEP = ctx;
      else if (window.MM_ENROLLMENT_STEP && window.MM_ENROLLMENT_STEP.__el === el) window.MM_ENROLLMENT_STEP = null;
      if (ctx) Object.defineProperty(ctx, '__el', { value: el, enumerable: false });
      try { window.MM_VOICE_GUIDE?.setStep(ctx); } catch (error) { console.warn('[enroll] voice guide', error); }
      document.dispatchEvent(new CustomEvent('mm:enrollment-step', { detail: ctx }));
    }

    function goTo(n, { focus = true } = {}) {
      const next = normalizeStep(n);
      if (!next) return;
      state.step = next === 5 && !state.mastery ? 4 : next;
      state.status = ''; state.busy = false;
      if (state.step !== 3) state.consent = false;
      persist();
      if (!inApp) {
        try { const u = new URL(window.location.href); u.searchParams.set('enrollStep', String(state.step)); window.history.replaceState(window.history.state, '', u); } catch { /* no history */ }
      }
      render(focus);
      notify();
    }

    const progress = () => {
      const pct = Math.round((state.step / TOTAL) * 100);
      return `<div class="ge-progress"><p class="ge-count" id="geCount">${esc(c().progress(state.step))}</p>
<div class="ge-bar" role="progressbar" aria-labelledby="geCount" aria-valuemin="1" aria-valuemax="${TOTAL}" aria-valuenow="${state.step}"><i style="width:${pct}%"></i></div>
<ol class="ge-dots" aria-hidden="true">${STEP_IDS.map((id, i) => `<li class="${i + 1 < state.step ? 'is-done' : i + 1 === state.step ? 'is-now' : ''}"></li>`).join('')}</ol></div>`;
    };
    const back = () => (state.step > 1 ? `<button type="button" class="ge-back" data-ge-back>${esc(c().back)}</button>` : '');
    const statusLine = () => `<p class="ge-status" role="status" aria-live="polite">${esc(state.status)}</p>`;

    function body() {
      const s = c().steps[STEP_IDS[state.step - 1]];
      const head = `<h2 class="ge-title" tabindex="-1">${esc(s.title)}</h2><p class="ge-lead">${esc(s.lead)}</p>`;
      switch (STEP_IDS[state.step - 1]) {
        case 'account': {
          const who = member();
          if (who) return `${head}<p class="ge-note">${esc(s.signedIn(who))}</p>
<button type="button" class="ge-primary" data-ge-action="account-continue">${esc(s.member(who))}</button>`;
          return `${head}<form class="ge-form" data-ge-form="account" novalidate>
<label><span>${esc(s.name)}</span><input name="name" autocomplete="name" maxlength="80" value="${esc(state.name)}" required></label>
<label><span>${esc(s.email)}</span><input name="email" type="email" autocomplete="email" maxlength="160" value="${esc(state.email)}" required></label>
<button type="submit" class="ge-primary">${esc(s.go)}</button></form>
<a class="ge-link" href="/?login=1">${esc(s.login)}</a>`;
        }
        case 'unlock':
          return `${head}<div class="ge-offer"><p class="ge-price"><b>$17</b> <span>${esc(state.lang === 'es' ? 'al mes' : '/month')}</span> <em>${esc(state.lang === 'es' ? '+ uso' : '+ usage')}</em></p>
<p class="ge-offer-line">${esc(c().offer)}</p>
<ul>${s.list.map((item) => `<li>${esc(item)}</li>`).join('')}</ul><p class="ge-fine" data-ge-fine>${esc(c().steps.card.fine(USAGE_MINIMUM_CENTS))}</p></div>
<button type="button" class="ge-primary" data-ge-action="unlock-continue">${esc(s.go)}</button>`;
        case 'card': {
          const m = USAGE_MINIMUM_CENTS;
          return `${head}<p class="ge-how" data-ge-how>${esc(s.how(m))}</p>
<label class="ge-consent"><input type="checkbox" data-ge-consent${state.consent ? ' checked' : ''} required><span data-ge-consent-text>${esc(s.consent(m))}</span></label>
<button type="button" class="ge-primary" data-ge-action="pay"${state.consent && !state.busy ? '' : ' disabled'} aria-describedby="geNeed geFine">${esc(s.go)}</button>
<p class="ge-fine" id="geFine" data-ge-fine>${esc(s.fine(m))}</p>
<p class="ge-need" id="geNeed"${state.consent ? ' hidden' : ''}>${esc(s.needConsent)}</p>${live() ? '' : `<p class="ge-preview">${esc(c().preview)}</p>`}`;
        }
        case 'mastery':
          return `${head}<div class="ge-masteries">${MASTERIES.map((m) => `<button type="button" class="ge-mastery ge-mastery-${m.id}" data-ge-mastery="${m.id}" aria-pressed="${state.mastery === m.id}"><b>${esc(m.name[state.lang])}</b><span>${esc(m.line[state.lang])}</span></button>`).join('')}</div>`;
        case 'done': {
          const m = masteryById(state.mastery);
          return `<div class="ge-celebrate" aria-hidden="true">🎉</div>${head}
<ul class="ge-summary"><li>${esc(s.summaryOffer)}</li><li>${esc(s.summaryUsage(USAGE_MINIMUM_CENTS))}</li><li>${esc(s.summaryMastery(m.name[state.lang]))}</li></ul>
<a class="ge-primary ge-launch" data-ge-launch href="${esc(m.href)}">${esc(m.cta[state.lang])}</a>
<button type="button" class="ge-link" data-ge-back>${esc(s.change)}</button>`;
        }
        default: return '';
      }
    }

    function render(focus) {
      el.lang = state.lang;
      el.dataset.step = String(state.step);
      el.setAttribute('aria-label', c().label);
      el.innerHTML = `<div class="ge-card">${progress()}<div class="ge-body">${body()}</div>${statusLine()}<div class="ge-foot">${state.step === 5 ? '' : back()}</div></div>`;
      if (focus && state.visible) el.querySelector('.ge-title')?.focus({ preventScroll: true });
    }

    async function pay() {
      if (!state.consent || state.busy) return;
      const s = c().steps.card;
      state.busy = true; state.status = s.working; render(false);
      const payload = { usageConsent: true, consentVersion: CONSENT_VERSION, usageMinimumCents: USAGE_MINIMUM_CENTS, lang: state.lang };
      try {
        let result;
        if (typeof window.mmStartOneTimeCheckout === 'function') result = await window.mmStartOneTimeCheckout(payload);
        else if (window.MM_ALL_ACCESS_ONE_TIME_LIVE === true) {
          // The public page has no sign-in; the app finishes checkout with the same choices.
          window.location.assign('/?checkout=allaccess&enrollStep=3');
          return;
        } else result = { mode: 'preview' };
        if (result?.mode === 'redirect') return;
        if (result?.mode === 'signin') { state.busy = false; state.status = ''; render(false); return; }
        goTo(4);
        state.status = s.previewDone;
        el.querySelector('.ge-status').textContent = s.previewDone;
      } catch (error) {
        console.warn('[enroll] checkout', error);
        state.busy = false; state.status = error?.message && error.message !== 'Usage minimum consent is required.' ? `${s.failed} (${error.message})` : s.failed;
        render(false);
      }
    }

    el.addEventListener('click', (event) => {
      const target = event.target;
      if (target.closest('[data-ge-back]')) { goTo(state.step - 1); return; }
      const mastery = target.closest('[data-ge-mastery]');
      if (mastery) { state.mastery = mastery.dataset.geMastery; persist(); goTo(5); return; }
      const action = target.closest('[data-ge-action]')?.dataset.geAction;
      if (action === 'account-continue' || action === 'unlock-continue') goTo(state.step + 1);
      else if (action === 'pay') pay();
      if (target.closest('[data-ge-launch]')) {
        document.dispatchEvent(new CustomEvent('mm:enrollment-complete', { detail: { mastery: state.mastery } }));
      }
    });
    el.addEventListener('submit', (event) => {
      if (event.target.dataset.geForm !== 'account') return;
      event.preventDefault();
      const form = event.target, name = form.elements.name.value.trim(), email = form.elements.email.value.trim();
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { state.status = c().steps.account.invalid; el.querySelector('.ge-status').textContent = state.status; return; }
      state.name = name; state.email = email;
      // In the app the real sign-up form owns account creation; here the details carry into checkout.
      if (inApp && typeof window.rvOpenAuth === 'function' && !window.currentUser) { window.rvOpenAuth('signup'); return; }
      goTo(2);
    });
    el.addEventListener('change', (event) => {
      const input = event.target;
      if (input.matches('[data-ge-consent]')) {
        state.consent = input.checked;
        const button = el.querySelector('[data-ge-action="pay"]');
        if (button) button.disabled = !state.consent || state.busy;
        const need = el.querySelector('#geNeed');
        if (need) need.hidden = state.consent;
      }
    });

    const setLang = (next) => { const code = normalizeLang(next); if (code === state.lang) return; state.lang = code; render(false); notify(); };
    for (const name of ['rv:lang', 'mm:langchange']) document.addEventListener(name, (event) => setLang(event.detail?.lang));
    document.addEventListener('mm:auth', () => { if (state.step === 1) render(false); notify(); });

    /* In the app the screen is often hidden. The guide only follows a step the member can see. */
    if (inApp && typeof window.IntersectionObserver === 'function') {
      // A huge margin turns this into "is it displayed": a hidden screen has no box, a shown one always intersects.
      new window.IntersectionObserver((entries) => {
        const seen = entries.some((entry) => entry.isIntersecting);
        if (seen !== state.visible) { state.visible = seen; notify(); }
      }, { rootMargin: '100000px 0px 100000px 0px' }).observe(el);
    }

    // Consent is always asked again in the app, even when the member came from the public page.
    render(false);
    notify();
    return { goTo, getState: () => ({ ...state }), setLang, scrollIntoView: () => el.scrollIntoView({ block: 'start', behavior: 'smooth' }), el };
  }

  function autoMount(window, document) {
    const start = () => {
      const mounted = [...document.querySelectorAll('[data-guided-enrollment]')].map((el) => mountOne(window, document, el));
      if (!mounted.length) return;
      const first = mounted[0];
      window.MM_GUIDED_ENROLLMENT = {
        goTo: (n) => mounted.forEach((m) => m.goTo(n)), getState: first.getState,
        setLang: (lang) => mounted.forEach((m) => m.setLang(lang)), scrollIntoView: first.scrollIntoView,
      };
      // On /pricing every "Start All-Access" button opens the wizard instead of leaving the page.
      if (!document.getElementById('screen-plans')) {
        document.addEventListener('click', (event) => {
          const link = event.target.closest('[data-rv-checkout]');
          if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          window.MM_GUIDED_ENROLLMENT.goTo(window.currentUser ? 2 : 1);
          first.scrollIntoView();
        });
      }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  }

  return { TOTAL, USAGE_MINIMUM_CENTS, CONSENT_VERSION, MASTERIES, COPY, STEP_IDS, normalizeLang, normalizeStep, readStepParam, stepContext, mountOne, autoMount };
});

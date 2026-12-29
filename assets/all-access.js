/* All-Access: $17/month + usage — full access to everything. Cancel anytime.
   Checkout goes through the mmCreateAllAccessCheckout callable (Stripe Checkout, mode=subscription on the
   $17/month price; the same card is saved and charged each month for actual usage, with a $30 monthly usage minimum).
   The member must tick the usage-minimum consent box first; the guided enrollment (assets/revamp/guided-enrollment.js) collects it.

   KEEP LIVE CHECKOUT OFF until the Firebase membership functions are deployed with
   MM_ALL_ACCESS_STRIPE_PRICE_ID set to the $17/month price and the billing webhook is confirmed.
   Then serve the page with: window.MM_ALL_ACCESS_ONE_TIME_LIVE = true
   (the flag keeps its original name so existing pages keep working; it now switches on the monthly checkout).
   Until then everything runs in preview: nothing is charged and nothing leaves the browser.
   Steps: docs/ALL-ACCESS-STRIPE-ACTIVATION.md */
(()=>{ 'use strict';
  const SAMPLE_KEY = 'mmSampleAllAccess';
  const say = (text) => (window.rvTranslate ? window.rvTranslate(text) : text);
  const style = document.createElement('style');
  style.textContent = [
    '.mm-rec{display:inline-block;margin-left:8px;font-size:.68rem;letter-spacing:.04em;text-transform:uppercase;background:#e6c37c;color:#1a1408;border-radius:999px;padding:2px 8px;vertical-align:middle}',
    '#screen-plans .comp-tier-grid{grid-template-columns:minmax(0,1fr);max-width:640px;padding:22px 6px 8px}',
    '#screen-plans .comp-tier.allaccess{z-index:2;overflow:hidden;border:2px solid #f0d48a;background:linear-gradient(165deg,rgba(240,212,138,.18),#17140c 46%,#0c0c0e);box-shadow:inset 0 1px 0 rgba(255,236,196,.45),0 18px 36px -14px rgba(0,0,0,.75),0 0 28px rgba(230,195,124,.4)}',
    '#screen-plans .comp-tier.allaccess::before{display:none}',
    '#screen-plans .comp-tier.allaccess .comp-tier-price{font-size:2.15rem}',
    '#mmAllAccessHome{margin:0 0 18px;padding:22px;border:1px solid #e6c37c;border-radius:16px;background:#17140c;color:#f4efe4}#mmAllAccessHome h2{margin:0 0 8px}#mmAllAccessHome p{margin:0 0 10px;line-height:1.5}'
  ].join('');
  document.head.append(style);

  const sampleOn = () => { try { return sessionStorage.getItem(SAMPLE_KEY) === '1'; } catch (e) { return false; } };
  const signedIn = () => !!(window.currentUser && window.currentUser.uid && window.currentUser.uid !== 'sample-allaccess');
  /* Live only when the owner switches it on and the callable bridge is there. */
  const live = () => window.MM_ALL_ACCESS_ONE_TIME_LIVE === true && typeof window.mmCall === 'function';

  function memberPanel(){
    let el = document.getElementById('mmAllAccessHome');
    const screen = document.getElementById('screen-plans');
    if (!screen) return null;
    if (!el) {
      el = document.createElement('section');
      el.id = 'mmAllAccessHome';
      screen.prepend(el);
    }
    const on = sampleOn() || (window.userData && window.userData.plan) === 'allaccess';
    el.hidden = !on;
    if (!on) return el;
    const sample = sampleOn() && !(window.userData && window.userData.billingModel === 'subscription');
    el.innerHTML =
      '<p class="mm-rec" style="margin:0 0 10px">Your plan</p>' +
      '<h2>All-Access · $17/month + usage</h2>' +
      (sample ? '<p><b>Sample mode.</b> <span>Live checkout is not switched on yet, so nothing was charged and this stays in this browser.</span></p>' : '<p>Your $17/month All-Access membership is active. Usage is billed monthly at actual use, with a $30 monthly usage minimum.</p>') +
      '<p>You can open every AI agent, tool and workspace. AI usage is billed separately based on what you use. Lessons, community, coaching and calculators are free.</p>' +
      '<p>Copy trading costs the higher of $17 or 30% of that month’s copy-trading profit. That copy-trading payment is separate from your $17/month All-Access membership. Money Masteries’ share stops at $1,000,000 per student. Trading can lose money.</p>' +
      '<p>The $10,000,000 figure is your own goal, not a promise. Results are not guaranteed.</p>';
    return el;
  }
  function applySample(user, { navigate = true } = {}){
    try { sessionStorage.setItem(SAMPLE_KEY, '1'); } catch (e) {}
    const data = Object.assign({}, window.userData || {}, { plan: 'allaccess', billingMode: 'usage' });
    window.userData = data;
    const person = user || window.currentUser || { displayName: 'Sample Member', email: 'sample.allaccess@moneymasteries.test', photoURL: '', uid: 'sample-allaccess' };
    window.currentUser = window.currentUser || person;
    if (!navigate) { memberPanel(); return; }
    if (typeof window.showLoggedIn === 'function') {
      try { window.showLoggedIn(window.currentUser, data); } catch (e) { console.error(e); }
    }
    const landing = document.getElementById('landingScreen');
    const app = document.getElementById('appLayout');
    const nav = document.getElementById('mainNav');
    if (landing) landing.style.display = 'none';
    if (app) app.style.display = 'flex';
    if (nav) nav.style.display = 'flex';
    if (typeof window.showScreen === 'function') window.showScreen('plans');
    const panel = memberPanel();
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* Validates the usage-minimum consent, then opens Stripe Checkout (live) or finishes in preview.
     Resolves { mode: 'redirect' } just before leaving the page, or { mode: 'preview' }. */
  const pageLang = () => { const l = String((document.documentElement && document.documentElement.lang) || 'en').toLowerCase(); return l.startsWith('es') ? 'es' : l.startsWith('pt') ? 'pt' : 'en'; };
  async function startOneTimeCheckout({ usageConsent, consentVersion, usageMinimumCents, lang } = {}){
    if (usageConsent !== true) throw new Error('Usage minimum consent is required.');
    if (live() && !signedIn()) {
      // Live checkout needs the signed-in member; never pretend a payment happened.
      try { sessionStorage.setItem('mmPendingAllAccess', '1'); } catch (e) {}
      const note = say('Create your free account first. All-Access opens next.');
      if (window.rvOpenAuth) window.rvOpenAuth('signup', note); else window.switchAuthTab?.('signup');
      return { mode: 'signin' };
    }
    if (live() && signedIn()) {
      const back = location.origin + location.pathname;
      const result = await window.mmCall('mmCreateAllAccessCheckout', {
        usageConsent: true,
        consentVersion: consentVersion || undefined,
        usageMinimumCents: Number.isSafeInteger(usageMinimumCents) ? usageMinimumCents : undefined,
        lang: lang || pageLang(),
        successUrl: back + '?allaccess_checkout={CHECKOUT_SESSION_ID}',
        cancelUrl: back + '?allaccess_checkout=cancelled',
      });
      const url = new URL(result && result.url);
      if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com') throw new Error('Invalid checkout address.');
      location.assign(url.href);
      return { mode: 'redirect' };
    }
    applySample(null, { navigate: false });
    return { mode: 'preview' };
  }
  window.mmStartOneTimeCheckout = startOneTimeCheckout; // original name kept for existing callers
  window.mmStartAllAccessCheckout = startOneTimeCheckout;
  window.mmIsOneTimeCheckoutLive = live;

  /* Every "Start All-Access" button lands in the guided enrollment, which asks for the
     usage-minimum consent before any payment. */
  window.startAllAccessCheckout = function(){
    const guide = window.MM_GUIDED_ENROLLMENT;
    if (!window.currentUser) {
      try { sessionStorage.setItem('mmPendingAllAccess', '1'); } catch (e) {}
      if (guide && document.getElementById('screen-plans') === null) { guide.goTo(1); return; }
      const note = say('Create your free account first. All-Access opens next.');
      if (window.rvOpenAuth) window.rvOpenAuth('signup', note); else window.switchAuthTab?.('signup');
      return;
    }
    if (typeof window.showScreen === 'function' && document.getElementById('screen-plans')) window.showScreen('plans');
    if (guide) { guide.goTo(2); guide.scrollIntoView?.(); return; }
    location.assign('/pricing?enrollStep=2');
  };

  /* Back from Stripe: confirm the paid session once, then continue at "Pick your first mastery". */
  async function confirmReturn(){
    const params = new URLSearchParams(location.search), session = params.get('allaccess_checkout');
    if (!session || !signedIn() || typeof window.mmCall !== 'function') return;
    const clean = () => { const u = new URL(location.href); u.searchParams.delete('allaccess_checkout'); history.replaceState({}, '', u); };
    if (session === 'cancelled') { clean(); window.MM_GUIDED_ENROLLMENT?.goTo(3); return; }
    try {
      const result = await window.mmCall('mmConfirmAllAccessCheckout', { sessionId: session });
      clean();
      if (result && result.entitlement && result.entitlement.status !== 'active') {
        window.showNotifToast?.('All-Access', say('This membership is no longer active. Start All-Access again to rejoin.'));
        return;
      }
      window.showNotifToast?.('All-Access', say('Your $17/month All-Access membership is confirmed. Welcome to All-Access!'));
      if (typeof window.showScreen === 'function' && document.getElementById('screen-plans')) window.showScreen('plans');
      window.MM_GUIDED_ENROLLMENT?.goTo(4);
    } catch (e) {
      window.showNotifToast?.('All-Access', e.message || say('Checkout could not open. Please try again.'));
    }
  }

  document.addEventListener('mm:auth', () => {
    let pending = false;
    try { pending = sessionStorage.getItem('mmPendingAllAccess') === '1'; } catch (e) {}
    if (pending && window.currentUser) {
      try { sessionStorage.removeItem('mmPendingAllAccess'); } catch (e) {}
      window.startAllAccessCheckout();
    }
    memberPanel();
    confirmReturn();
  });
  /* Back from the public /pricing wizard (live mode): it sends ?checkout=allaccess&enrollStep=3.
     Open the plans screen at the consent step; consent is always ticked again here before paying. */
  function resumeFromPricing(){
    const params = new URLSearchParams(location.search);
    if (params.get('checkout') !== 'allaccess') return;
    const clean = new URL(location.href);
    for (const k of ['checkout', 'threshold', 'reload']) clean.searchParams.delete(k);
    clean.searchParams.set('enrollStep', '3');
    history.replaceState(history.state, '', clean);
    const open = () => {
      if (typeof window.showScreen === 'function' && document.getElementById('screen-plans')) window.showScreen('plans');
      const guide = window.MM_GUIDED_ENROLLMENT;
      if (guide) { guide.goTo(3); guide.scrollIntoView?.(); }
    };
    if (!window.currentUser) {
      try { sessionStorage.setItem('mmPendingAllAccess', '1'); } catch (e) {}
      const note = say('Create your free account first. All-Access opens next.');
      if (window.rvOpenAuth) window.rvOpenAuth('signup', note); else window.switchAuthTab?.('signup');
    }
    open();
    setTimeout(open, 800);
  }
  function boot(){ memberPanel(); resumeFromPricing(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

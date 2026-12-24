/* All-Access: $17/month plus the existing usage account.
   Stripe is not created here. Set these before serving if David has made the price:
   window.MM_ALL_ACCESS_STRIPE_PAYMENT_LINK  — https://buy.stripe.com/...
   window.MM_ALL_ACCESS_STRIPE_PRICE_ID      — price_...
   window.MM_ALL_ACCESS_STRIPE_PRODUCT_ID    — prod_... (also read server-side)
   An empty payment link uses sample checkout and charges nothing.
   KEEP LIVE CHECKOUT OFF until the Firebase membership functions have
   MM_ALL_ACCESS_STRIPE_PRODUCT_ID=prod_VqBO3JOMqZm6lk and
   MM_ALL_ACCESS_STRIPE_PRICE_ID=price_1UoV1cCSkEeAdrbrn6C7nnJA, and the webhook is
   confirmed to sync memberEntitlements for allaccess.
   Steps: docs/ALL-ACCESS-STRIPE-ACTIVATION.md */
(()=>{ 'use strict';
  window.MM_ALL_ACCESS_STRIPE_PAYMENT_LINK = window.MM_ALL_ACCESS_STRIPE_PAYMENT_LINK || '';
  window.MM_ALL_ACCESS_STRIPE_PRICE_ID = window.MM_ALL_ACCESS_STRIPE_PRICE_ID || '';
  window.MM_ALL_ACCESS_STRIPE_PRODUCT_ID = window.MM_ALL_ACCESS_STRIPE_PRODUCT_ID || '';
  const SAMPLE_KEY = 'mmSampleAllAccess';
  const style = document.createElement('style');
  style.textContent = [
    '.mm-rec{display:inline-block;margin-left:8px;font-size:.68rem;letter-spacing:.04em;text-transform:uppercase;background:#e6c37c;color:#1a1408;border-radius:999px;padding:2px 8px;vertical-align:middle}',
    '.mm-limited{display:block;margin:0 0 14px;padding:12px 10px;text-align:center;font-weight:900;font-size:clamp(1.05rem,2.4vw,1.45rem);letter-spacing:.14em;text-transform:uppercase;line-height:1.1;color:#1a1408;background:linear-gradient(90deg,#8d5e1c,#f8e7b0 46%,#e6c37c 54%,#a9782e);box-shadow:0 7px 0 #6d4a16,0 12px 18px rgba(0,0,0,.35)}',
    '#screen-plans .comp-tier-grid{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) minmax(0,1fr);padding:22px 6px 8px}',
    '#screen-plans .comp-tier.allaccess{z-index:2;padding-top:0;overflow:hidden;border:2px solid #f0d48a;background:linear-gradient(165deg,rgba(240,212,138,.18),#17140c 46%,#0c0c0e);box-shadow:inset 0 1px 0 rgba(255,236,196,.45),0 18px 36px -14px rgba(0,0,0,.75),0 0 28px rgba(230,195,124,.4);transform:perspective(1100px) translateY(-8px) rotateX(4deg) rotateY(-6deg);transform-origin:center bottom}',
    '#screen-plans .comp-tier.allaccess::before{display:none}',
    '#screen-plans .comp-tier.allaccess .mm-limited{margin:0 -20px 16px}',
    '#screen-plans .comp-tier.allaccess:hover{transform:perspective(1100px) translateY(-16px) rotateX(2deg) rotateY(-2deg) !important;border-color:#ffe7a8;box-shadow:inset 0 1px 0 rgba(255,236,196,.6),0 26px 48px -16px rgba(0,0,0,.8),0 0 36px rgba(230,195,124,.5)}',
    '#screen-plans .comp-tier.allaccess .comp-tier-price{font-size:2.15rem}',
    '@media(max-width:899px){.mm-limited{letter-spacing:.08em;font-size:1rem;padding:10px 8px}#screen-plans .comp-tier.allaccess,#screen-plans .comp-tier.allaccess:hover{transform:none !important}#screen-plans .comp-tier-grid{grid-template-columns:1fr}}',
    '@media(prefers-reduced-motion:reduce){#screen-plans .comp-tier.allaccess,#screen-plans .comp-tier.allaccess:hover{transform:none !important;transition:none !important}}',
    '#mmAllAccessHome{margin:0 0 18px;padding:22px;border:1px solid #e6c37c;border-radius:16px;background:#17140c;color:#f4efe4}#mmAllAccessHome h2{margin:0 0 8px}#mmAllAccessHome p{margin:0 0 10px;line-height:1.5}'
  ].join('');
  document.head.append(style);

  function sampleOn(){ try { return sessionStorage.getItem(SAMPLE_KEY) === '1'; } catch (e) { return false; } }
  function paymentLink(){
    const link = String(window.MM_ALL_ACCESS_STRIPE_PAYMENT_LINK || '').trim();
    return /^https:\/\/buy\.stripe\.com\//.test(link) ? link : '';
  }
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
    const sample = sampleOn() && !(window.userData && window.userData.stripeSubscriptionId);
    el.innerHTML =
      '<p class="mm-rec" style="margin:0 0 10px">Your plan</p>' +
      '<h2>All-Access · $17/month + usage</h2>' +
      (sample ? '<p><b>Sample mode.</b> <span>Live checkout is not switched on yet, so nothing was charged and this stays in this browser.</span></p>' : '<p>Your $17 monthly membership is active. Usage is billed separately.</p>') +
      '<p>You can open every AI agent, tool and workspace. AI usage is billed separately based on what you use. Lessons, community, coaching and calculators are free.</p>' +
      '<p>Copy trading costs the higher of $17 or 30% of that month’s copy-trading profit. The $17 is the same monthly amount, not a second fee. Money Masteries’ share stops at $1,000,000 per student. Trading can lose money.</p>' +
      '<p>The $10,000,000 figure is your own goal, not a promise. Results are not guaranteed.</p>';
    return el;
  }
  function applySample(user){
    try { sessionStorage.setItem(SAMPLE_KEY, '1'); } catch (e) {}
    const data = Object.assign({}, window.userData || {}, { plan: 'allaccess', billingMode: 'usage' });
    window.userData = data;
    const person = user || window.currentUser || { displayName: 'Sample Member', email: 'sample.allaccess@moneymasteries.test', photoURL: '', uid: 'sample-allaccess' };
    window.currentUser = window.currentUser || person;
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
  function askSample(){
    let dialog = document.getElementById('mmAllAccessSample');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'mmAllAccessSample';
      dialog.style.cssText = 'width:min(520px,calc(100vw - 24px));background:#17140c;color:#f4efe4;border:1px solid #e6c37c;border-radius:16px;padding:22px';
      dialog.innerHTML = '<h2 style="margin:0 0 8px">Sample All-Access checkout</h2><p>Live checkout is not switched on yet. This opens All-Access in this browser only and charges $0.</p><p>All-Access is $17 a month plus usage. AI usage is billed separately based on what you use. Results are not guaranteed.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="mmAllAccessYes" style="padding:12px 16px;border:0;border-radius:10px;background:#e6c37c;color:#1a1408;font-weight:800">Continue in sample mode</button><button type="button" id="mmAllAccessNo" style="padding:12px 16px;border-radius:10px;background:transparent;color:#f4efe4;border:1px solid #5c5344">Not now</button></div>';
      document.body.append(dialog);
      dialog.querySelector('#mmAllAccessNo').onclick = () => dialog.close();
      dialog.querySelector('#mmAllAccessYes').onclick = () => { dialog.close(); applySample(); };
    }
    if (!dialog.open) dialog.showModal();
  }
  window.startAllAccessCheckout = function(){
    // New sign-ups only. Members already paying $17 never come back through checkout.
    if (window.MMOffer && !window.MMOffer.isAllAccessOfferActive()) {
      const say = window.rvTranslate || (text => text);
      window.showNotifToast?.('All-Access', say('The $17 offer has ended. Existing $17/month members keep their rate.'));
      return;
    }
    const link = paymentLink();
    if (link && window.currentUser && window.currentUser.uid && window.currentUser.uid !== 'sample-allaccess') {
      const params = new URLSearchParams();
      params.set('client_reference_id', window.currentUser.uid);
      if (window.currentUser.email) params.set('prefilled_email', window.currentUser.email);
      window.location.href = link + (link.includes('?') ? '&' : '?') + params.toString();
      return;
    }
    if (!window.currentUser) {
      try { sessionStorage.setItem('mmPendingAllAccess', '1'); } catch (e) {}
      const note = window.rvTranslate ? window.rvTranslate('Create your free account first. All-Access opens next.') : '';
      if (window.rvOpenAuth) window.rvOpenAuth('signup', note); else window.switchAuthTab?.('signup');
      return;
    }
    askSample();
  };
  document.addEventListener('mm:auth', () => {
    let pending = false;
    try { pending = sessionStorage.getItem('mmPendingAllAccess') === '1'; } catch (e) {}
    if (pending && window.currentUser) {
      try { sessionStorage.removeItem('mmPendingAllAccess'); } catch (e) {}
      window.startAllAccessCheckout();
    }
    memberPanel();
  });
  function boot(){ memberPanel(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

/* All-Access: $17/month plus the existing usage account (provider cost × admin markup).
   Stripe is not created here. Set these before serving if David has made the price:
   window.MM_ALL_ACCESS_STRIPE_PAYMENT_LINK  — https://buy.stripe.com/...
   window.MM_ALL_ACCESS_STRIPE_PRICE_ID      — price_...
   window.MM_ALL_ACCESS_STRIPE_PRODUCT_ID    — prod_... (also read server-side)
   An empty payment link uses sample checkout and charges nothing. */
(()=>{ 'use strict';
  window.MM_ALL_ACCESS_STRIPE_PAYMENT_LINK = window.MM_ALL_ACCESS_STRIPE_PAYMENT_LINK || '';
  window.MM_ALL_ACCESS_STRIPE_PRICE_ID = window.MM_ALL_ACCESS_STRIPE_PRICE_ID || '';
  window.MM_ALL_ACCESS_STRIPE_PRODUCT_ID = window.MM_ALL_ACCESS_STRIPE_PRODUCT_ID || '';
  const SAMPLE_KEY = 'mmSampleAllAccess';
  const style = document.createElement('style');
  style.textContent = '.mm-rec{display:inline-block;margin-left:8px;font-size:.68rem;letter-spacing:.04em;text-transform:uppercase;background:#e6c37c;color:#1a1408;border-radius:999px;padding:2px 8px;vertical-align:middle}#screen-plans .comp-tier.allaccess{border-color:#e6c37c;box-shadow:0 16px 40px -16px rgba(230,195,124,.45)}#mmAllAccessHome{margin:0 0 18px;padding:22px;border:1px solid #e6c37c;border-radius:16px;background:#17140c;color:#f4efe4}#mmAllAccessHome h2{margin:0 0 8px}#mmAllAccessHome p{margin:0 0 10px;line-height:1.5}#mmAllAccessGoal{height:10px;border-radius:999px;background:#2a261c;overflow:hidden;margin:8px 0}#mmAllAccessGoal span{display:block;height:100%;width:0;background:#e6c37c}';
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
      (sample ? '<p><b>Sample mode.</b> Stripe price <code>MM_ALL_ACCESS_STRIPE_PRICE_ID</code> is not set, so nothing was charged and this stays in this browser.</p>' : '<p>Your $17 monthly membership is active. Usage is billed separately.</p>') +
      '<p>You can open every tool, lesson, and workspace. AI, leads, video, and other activated tools use the existing usage account: provider cost times the markup an admin sets. Lessons, calculators, and course playback are not metered. New phone numbers and unverified property lookups stay paused until a rate is configured.</p>' +
      '<p>Copy trading, when you use it, bills the higher of $17 or 30% of that month\'s copy-trading profit. That $17 is the same monthly floor, not a second fee. Money Masteries\' total share stops at $1,000,000. The $10,000,000 figure below is your own goal, not a balance you owe.</p>' +
      '<p><b>Your goal: $10,000,000.</b> Progress starts at $0 until copy-trading profit is on file. Results are not guaranteed.</p>' +
      '<div id="mmAllAccessGoal" aria-hidden="true"><span></span></div>' +
      '<p>Goal progress: $0 of $10,000,000. This number does not move on its own.</p>';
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
      dialog.innerHTML = '<h2 style="margin:0 0 8px">Sample All-Access checkout</h2><p>The live price is not configured yet (<code>MM_ALL_ACCESS_STRIPE_PAYMENT_LINK</code> and <code>MM_ALL_ACCESS_STRIPE_PRICE_ID</code>). This records All-Access in this browser and charges $0.</p><p>$17/month is the floor. Usage is billed later at cost times the admin markup. Copy trading bills the higher of $17 or 30% of that month\'s profit, and Money Masteries\' share stops at $1,000,000. Your $10,000,000 figure is a goal. Results are not guaranteed.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="mmAllAccessYes" style="padding:12px 16px;border:0;border-radius:10px;background:#e6c37c;color:#1a1408;font-weight:800">Continue in sample mode</button><button type="button" id="mmAllAccessNo" style="padding:12px 16px;border-radius:10px;background:transparent;color:#f4efe4;border:1px solid #5c5344">Not now</button></div>';
      document.body.append(dialog);
      dialog.querySelector('#mmAllAccessNo').onclick = () => dialog.close();
      dialog.querySelector('#mmAllAccessYes').onclick = () => { dialog.close(); applySample(); };
    }
    if (!dialog.open) dialog.showModal();
  }
  window.startAllAccessCheckout = function(){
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
      if (typeof window.switchAuthTab === 'function') window.switchAuthTab('signup');
      const box = document.querySelector('.auth-box');
      if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      askSample();
      return;
    }
    askSample();
  };
  document.addEventListener('mm:auth', () => {
    let pending = false;
    try { pending = sessionStorage.getItem('mmPendingAllAccess') === '1'; } catch (e) {}
    if (pending && window.currentUser) {
      try { sessionStorage.removeItem('mmPendingAllAccess'); } catch (e) {}
      if (!paymentLink()) applySample(window.currentUser);
    }
    memberPanel();
  });
  function boot(){ memberPanel(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

/* Gives signed-in screens an address: /dashboard, /billing and /dashboard?view=<screen>.
   Loaded last, so it sees every other change to showScreen. */
(() => {
  'use strict';
  const HOME = 'dashboard';
  const path = (screen) => (screen === HOME ? '/dashboard' : screen === 'plans' ? '/billing' : '/dashboard?view=' + encodeURIComponent(screen));
  /* Only these parameters belong to the router. Payment returns, referral links and
     setup links carry others; their address stays as it is until their own code is done. */
  const OURS = ['view', 'join', 'login', 'checkout'];
  const foreign = () => [...new URLSearchParams(location.search).keys()].some((key) => !OURS.includes(key));
  const exists = (screen) => /^[a-z0-9-]+$/i.test(screen) && (['manual', 'building'].includes(screen) || !!document.getElementById('screen-' + screen));
  function wanted() {
    const params = new URLSearchParams(location.search);
    const view = params.get('view');
    if (view && exists(view)) return view;
    const here = location.pathname.replace(/\/$/, '');
    return here === '/billing' ? 'plans' : here === '/dashboard' ? HOME : null;
  }
  if (typeof module === 'object') { module.exports = { path }; return; }

  /* A locked tool opens Billing instead, so use the screen that is really showing. */
  function shown(screen) {
    const id = document.querySelector('#appLayout .screen.active')?.id.slice('screen-'.length) || screen;
    if (id !== HOME) return id;
    const mode = document.body.dataset.mmDashboard;
    return mode === 'manual' || mode === 'building' ? mode : HOME;
  }
  const note = (text) => window.rvTranslate?.(text) ?? text;
  let restoring = false, settled = null;
  const show = window.showScreen;
  window.showScreen = function (screen) {
    const result = show?.apply(this, arguments);
    if (!window.currentUser || restoring || foreign()) return result;
    const next = path(shown(screen));
    if (location.pathname + location.search !== next) history[settled ? 'pushState' : 'replaceState']({ screen }, '', next);
    return result;
  };

  function go(screen) {
    restoring = true;
    try { window.showScreen(screen); } finally { restoring = false; }
  }
  /* First address this visitor asked for. Other code opens the dashboard on sign-in. */
  const asked = wanted(), start = new URLSearchParams(location.search);
  document.addEventListener('mm:auth', () => {
    const user = window.currentUser;
    if (!user) { settled = null; return; }
    if (settled === user.uid) return;
    const first = settled === null;
    if (first && !foreign()) {
      const target = asked || HOME;
      // Runs after the other sign-in listeners, which open the dashboard.
      setTimeout(() => {
        if (window.currentUser?.uid !== user.uid) return;
        if (target !== HOME) go(target);
        history.replaceState({ screen: target }, '', path(target));
        settled = user.uid;
      }, 0);
    } else settled = user.uid;
  });
  window.addEventListener('popstate', () => { if (window.currentUser && !foreign()) go(wanted() || HOME); });

  /* Signed-out visitors: explain why they see the homepage, and open the right form. */
  let told = false;
  document.addEventListener('mm:auth', () => {
    if (window.currentUser || told) return;
    told = true;
    if (start.get('checkout') === 'allaccess') { window.startAllAccessCheckout?.(); return; }
    if (asked) window.rvOpenAuth?.('login', note(asked === 'plans' ? 'Log in to see your billing.' : 'Log in to open your dashboard.'));
    else if (start.has('login')) window.rvOpenAuth?.('login');
    else if (start.has('join')) window.rvOpenAuth?.('signup');
  });
})();

/* Gives signed-in screens an address: /dashboard (the three niches), /billing and
   /dashboard?view=<screen>, including /dashboard?view=mybuilding for My Building.
   Loaded last, so it sees every other change to showScreen. */
(() => {
  'use strict';
  const HOME = 'dashboard';
  /* Views that share #screen-dashboard with the home. */
  const VIEWS = ['mybuilding', 'building', 'manual'];
  const path = (screen) => (screen === HOME ? '/dashboard' : screen === 'plans' ? '/billing' : '/dashboard?view=' + encodeURIComponent(screen));
  /* Only these parameters belong to the router. Payment returns, referral links and
     setup links carry others; their address stays as it is until their own code is done. */
  const OURS = ['view', 'join', 'login', 'checkout'];
  const foreign = () => [...new URLSearchParams(location.search).keys()].some((key) => !OURS.includes(key));
  const exists = (screen) => /^[a-z0-9-]+$/i.test(screen) && (VIEWS.includes(screen) || !!document.getElementById('screen-' + screen));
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
    if (VIEWS.includes(screen)) return screen;
    const mode = document.body.dataset.mmDashboard;
    return { manual: 'manual', building: 'building', tower: 'mybuilding' }[mode] || HOME;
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
        // The first login shows the dashboard without calling showScreen, so open the
        // home (the three niches) here too; otherwise no view mode is set and it stays blank.
        go(target);
        history.replaceState({ screen: target }, '', path(target));
        settled = user.uid;
        // The signed-out page may still be smooth-scrolling to the login box; let it finish
        // at the top, so "Choose your niche." is not left under the header.
        if (target === HOME) for (const wait of [50, 400, 900]) setTimeout(() => { if (window.currentUser?.uid === user.uid && document.body.dataset.mmDashboard === 'home' && scrollY && scrollY < innerHeight) scrollTo({ top: 0, behavior: 'instant' }); }, wait);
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

/* Header, language switch and small page tools, shared by the homepage and the public pages. */
(() => {
  'use strict';
  const home = document.getElementById('landingScreen');
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const tables = window.MM_REVAMP_I18N || { es: {}, pt: {} };
  let lang = 'en';
  const tr = (text) => (lang === 'en' ? text : tables[lang]?.[text] ?? text);
  window.rvTranslate = tr;

  /* ── Language ─────────────────────────────────────────────────────────
     index.html has its own translator for text (mmSetLang). The public pages
     use the one below. Both read and write the same `mmlang` cookie. */
  const original = new WeakMap();
  function translateText(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!node.nodeValue.trim() || !parent || parent.closest('script,style,.notranslate,.site-lang-btn')) continue;
      if (!original.has(node)) original.set(node, node.nodeValue);
      const source = original.get(node), key = source.trim();
      node.nodeValue = source.replace(key, () => tr(key));
    }
  }
  function translateAttributes() {
    for (const el of $$('[data-rv-head],.rv-foot,.rv-page main,.hm')) {
      for (const item of [el, ...$$('[aria-label]', el)]) {
        const value = item.getAttribute('aria-label');
        if (!value || item.closest('.notranslate,.site-lang-btn')) continue;
        item.dataset.rvLabel ??= value;
        item.setAttribute('aria-label', tr(item.dataset.rvLabel));
      }
    }
  }
  const headSource = { title: document.title, meta: $$('meta[name=description],meta[property="og:title"],meta[property="og:description"]').map((el) => [el, el.content]) };
  function apply(next) {
    lang = tables[next] ? next : 'en';
    document.documentElement.lang = lang;
    document.title = tr(headSource.title);
    headSource.meta.forEach(([el, value]) => { el.content = tr(value); });
    if (!home) {
      translateText(document.body);
      $$('.site-lang-btn').forEach((b) => b.classList.toggle('active', b.dataset.l === lang));
    }
    translateAttributes();
    $$('.rv-lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === lang)));
    document.dispatchEvent(new CustomEvent('rv:lang', { detail: { lang } }));
  }
  document.addEventListener('click', (event) => {
    const button = event.target.closest('.rv-lang [data-l]');
    if (!button) return;
    if (home && typeof window.mmSetLang === 'function') { window.mmSetLang(button.dataset.l); return; }
    document.cookie = 'mmlang=' + button.dataset.l + ';path=/;max-age=31536000';
    apply(button.dataset.l);
  });
  document.addEventListener('mm:langchange', (event) => apply(event.detail?.lang));

  /* ── Header ───────────────────────────────────────────────────────────── */
  const head = document.querySelector('[data-rv-head]');
  if (head) {
    const burger = head.querySelector('.rv-burger'), dropdown = head.querySelector('.rv-dd'), toggle = dropdown.querySelector('.rv-dd-btn');
    const setMenu = (open) => { head.classList.toggle('is-open', open); burger.setAttribute('aria-expanded', String(open)); document.documentElement.classList.toggle('rv-lock', open); };
    const setDropdown = (open) => { dropdown.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); };
    burger.addEventListener('click', () => setMenu(!head.classList.contains('is-open')));
    toggle.addEventListener('click', () => setDropdown(!dropdown.classList.contains('is-open')));
    document.addEventListener('click', (event) => { if (!dropdown.contains(event.target)) setDropdown(false); });
    head.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (dropdown.classList.contains('is-open')) { setDropdown(false); toggle.focus(); }
      else if (head.classList.contains('is-open')) { setMenu(false); burger.focus(); }
    });
    head.addEventListener('click', (event) => { if (event.target.closest('.rv-nav a')) setMenu(false); });
    matchMedia('(min-width:901px)').addEventListener('change', () => setMenu(false));
  }

  /* ── Homepage: join, log in and checkout stay on the page ─────────────── */
  if (home) {
    window.rvOpenAuth = (tab, note) => {
      window.switchAuthTab?.(tab);
      const message = document.getElementById('rvAuthNote');
      if (message) { message.hidden = !note; message.textContent = note || ''; }
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.getElementById('join')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
      document.getElementById(tab === 'login' ? 'liEmail' : 'suName')?.focus({ preventScroll: true });
    };
    document.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      const auth = event.target.closest('[data-rv-auth]'), checkout = event.target.closest('[data-rv-checkout]');
      if (!auth && !checkout) return;
      event.preventDefault();
      if (auth) window.rvOpenAuth(auth.dataset.rvAuth); else window.startAllAccessCheckout?.();
    });
  }

  /* ── Commerce: margin check ───────────────────────────────────────────── */
  const form = document.getElementById('cmForm');
  if (form) {
    const value = (id) => Number(document.getElementById(id).value);
    const money = (n) => (n < 0 ? '−$' : '$') + Math.abs(n).toFixed(2);
    const update = () => {
      $$('output', form).forEach((o) => { const n = value(o.dataset.for); o.textContent = o.dataset.unit === '%' ? n + '%' : money(n); });
      const price = value('cmPrice');
      const left = price - value('cmCost') - value('cmShip') - price * value('cmFee') / 100 - value('cmAds');
      const share = left / price * 100;
      document.getElementById('cmProfit').textContent = money(left);
      document.getElementById('cmPct').textContent = Math.round(share) + '%';
      document.getElementById('cmVerdict').textContent = tr(left <= 0 ? 'This loses money on every sale.' : share < 20 ? 'Thin. One return could wipe out several sales.' : 'Room to test. Order samples before buying stock.');
      form.closest('.cm-margin').dataset.verdict = left <= 0 ? 'bad' : share < 20 ? 'thin' : 'ok';
    };
    form.addEventListener('input', update);
    document.addEventListener('rv:lang', update);
    update();
  }

  /* ── REI: parcel map ──────────────────────────────────────────────────── */
  const map = document.querySelector('.re-map');
  if (map) {
    const pick = (id) => {
      $$('[data-stream][aria-pressed]', map).forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.stream === id)));
      $$('.re-detail [data-stream]', map).forEach((el) => { el.hidden = el.dataset.stream !== id; });
    };
    map.addEventListener('click', (event) => { const el = event.target.closest('[data-stream][aria-pressed]'); if (el) pick(el.dataset.stream); });
    map.addEventListener('keydown', (event) => {
      const el = event.target.closest('.re-parcel');
      if (el && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); pick(el.dataset.stream); }
    });
  }

  apply(document.cookie.match(/(?:^|;\s*)mmlang=([a-z]{2})/)?.[1] || 'en');
})();

/* The three-stage funnels on /agents/commerce and /agents/rei. The copy is in
   site/pages/funnels.mjs; this file only shows the parts that match the choices.
   Nothing the visitor picks or types leaves the page. */
(() => {
  'use strict';
  const root = document.querySelector('[data-funnel]');
  if (!root) return;
  const $$ = (s, from = root) => [...from.querySelectorAll(s)];
  const $ = (s) => root.querySelector(s);
  const tr = (text) => window.rvTranslate?.(text) ?? text;
  const picked = () => $$('[data-key][aria-pressed=true]');

  /* ── Stages ───────────────────────────────────────────────────────────── */
  function go(number) {
    $$('[data-stage]').forEach((el) => { el.hidden = el.dataset.stage !== String(number); });
    $$('.fn-bar button').forEach((button) => {
      const n = Number(button.dataset.go);
      button.parentElement.className = n < number ? 'done' : n === number ? 'now' : '';
      if (n === number) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
    });
    $('#fnStage' + number).focus({ preventScroll: true });
    const bar = $('.fn-bar'), head = document.querySelector('.rv-head')?.offsetHeight || 0;
    const top = bar.getBoundingClientRect().top;
    if (top < head || top > innerHeight / 2) scrollTo({ top: top + scrollY - head - 20 });
  }

  /* ── Choices ──────────────────────────────────────────────────────────── */
  function match() {
    const choice = Object.fromEntries(picked().map((el) => [el.dataset.key, el.dataset.value]));
    $$('[data-when]').forEach((el) => {
      el.toggleAttribute('hidden', !el.dataset.when.split(' ').every((part) => {
        const [key, values] = part.split(':');
        return values.split(',').includes(choice[key]);
      }));
    });
    const order = picked().find((el) => el.dataset.order).dataset.order.split(' ');
    const first = picked().find((el) => el.dataset.first)?.dataset.first;
    if (first) order.unshift(first);
    $('.fn-caps').append(...[...new Set(order)].map((id) => $(`[data-cap=${id}]`)));
    return choice;
  }
  function choose(button) {
    $$(`[data-key=${button.dataset.key}]`).forEach((el) => el.setAttribute('aria-pressed', String(el === button)));
    if (button.dataset.open) openTab(button.dataset.open);
    const choice = match();
    if (button.dataset.key === 'strategy') loadDeal(choice.strategy);
    // A different draft has not been approved yet.
    $$('[data-approve]').forEach((el) => el.setAttribute('aria-pressed', 'false'));
    words();
  }

  /* ── Sample workspace ─────────────────────────────────────────────────── */
  function openTab(id) {
    $$('[role=tab]').forEach((tab) => {
      const on = tab.dataset.tab === id;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !on;
    });
  }

  const price = $('[data-price]'), deals = price && JSON.parse($('[data-deals]').dataset.deals);
  let deal = deals?.land;
  const money = (thousands) => (thousands < 0 ? '−$' : '$') + (Math.abs(thousands) >= 1000 ? (Math.abs(thousands) / 1000).toFixed(2) + 'M' : Math.abs(thousands) + 'k');
  function loadDeal(strategy) {
    deal = deals[strategy];
    [price.min, price.max, price.value] = [deal.price[1], deal.price[2], deal.price[0]];
  }
  function underwrite() {
    const paid = Number(price.value);
    const rows = { value: deal.value, work: deal.work, costs: deal.costs, price: [paid, paid, paid], left: deal.value.map((value, i) => value - deal.work[i] - deal.costs[i] - paid) };
    for (const [name, values] of Object.entries(rows)) {
      $$(`[data-row=${name}] td`).forEach((cell, i) => {
        cell.textContent = money(values[i]);
        if (name === 'left') cell.className = 'notranslate' + (values[i] <= 0 ? ' is-loss' : '');
      });
    }
    $('.fn-price output').textContent = money(paid);
    price.setAttribute('aria-valuetext', money(paid));
    const state = rows.left[1] <= 0 ? 'bad' : rows.left[0] <= 0 ? 'thin' : 'ok';
    $('.fn-verdict').textContent = tr($('.fn-verdict').dataset[state]);
    $('.fn-deal').dataset.verdict = state;
  }

  /* Text written by this script. Runs again when the language changes. */
  function words() {
    $$('.fn-approve').forEach((box) => {
      const button = box.querySelector('button'), status = box.querySelector('p');
      const key = button.getAttribute('aria-pressed') === 'true' ? 'on' : 'off';
      button.textContent = tr(button.dataset[key]);
      status.textContent = tr(status.dataset[key]);
    });
    if (price) underwrite();
  }

  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.go) go(Number(button.dataset.go));
    else if (button.dataset.key) choose(button);
    else if (button.dataset.tab) openTab(button.dataset.tab);
    else if ('approve' in button.dataset) { button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true')); words(); }
  });
  root.addEventListener('keydown', (event) => {
    const tab = event.target.closest('[role=tab]');
    if (!tab) return;
    const all = $$('[role=tab]'), at = all.indexOf(tab);
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const target = all[(to + all.length) % all.length];
    openTab(target.dataset.tab);
    target.focus();
  });
  price?.addEventListener('input', underwrite);
  $('[data-place-input]')?.addEventListener('input', (event) => {
    const place = event.target.value.trim();
    $$('[data-place]').forEach((el) => { el.textContent = place; el.hidden = !place; });
  });
  document.addEventListener('rv:lang', words);

  match();
  words();
})();

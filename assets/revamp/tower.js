/* My Building: one building, six labeled zones, one floor picker, one panel.
   It opens from the My Building menu item (route "mybuilding"), not on sign-in.
   The member's own Master Control workspace still opens in full from here. */
(() => {
  'use strict';
  /* The Academy lives on Skool. */
  const ACADEMY = 'https://www.skool.com/moneymasteries';
  /* Where each zone sits on the 1200×800 photo, in percent of the picture. */
  const ZONES = [
    { id: 'finance', name: 'Finance Office', what: 'Usage & Billing', top: 18.1, height: 12.2, side: 'right', go: 'plans' },
    { id: 'coach', name: 'Coach Suite', what: 'Dr. Gainz AI Coach', cost: 'free', top: 30.5, height: 11.9, side: 'left', go: 'aicoach' },
    { id: 'land', name: 'Land Office', what: 'REAL ESTATE MASTERY', cost: 'paid', top: 42.6, height: 12, side: 'right', go: 'reimaster' },
    { id: 'studio', name: 'Studio', what: 'Ecommerce Mastery', cost: 'paid', top: 54.5, height: 11.9, side: 'left', go: 'mystoremaster' },
    { id: 'trading', name: 'Trading Floor', what: 'Trading Mastery', cost: 'paid', top: 66.6, height: 12.4, side: 'right', href: '/trading-master/' },
    { id: 'lobby', name: 'Lobby', what: 'Academy & Community', cost: 'free', top: 79, height: 14.8, side: 'left', href: ACADEMY, external: true, also: { name: 'Community', go: 'communitymaster' } },
  ];
  const COST = { free: 'FREE', paid: 'Paid tool' };
  const TABS = [
    ['agents', 'Agent status', 'No agents are working right now.'],
    ['working', 'In progress', 'Nothing is in progress.'],
    ['attention', 'Needs your approval', 'Nothing is waiting for you.'],
    ['next', 'Up next', 'Nothing is queued.'],
    ['results', 'Recent results', 'Results show here when an agent finishes work.'],
    ['away', 'Finished while you were away', 'No finished work since your last visit.'],
  ];

  /* Turns a saved workspace into the six lists. Same rules as Robot Reports. */
  function summarize(workspace, lastVisit = 0, now = Date.now()) {
    const list = (key) => (Array.isArray(workspace?.[key]) ? workspace[key] : []);
    const agents = list('agents'), activity = list('activity'), log = list('workLog');
    const names = new Map(agents.map((a) => [a.id, a.name]));
    const floors = new Map(list('projects').map((p) => [p.id, p.name]));
    const at = (value) => Date.parse(value) || 0;
    // The workspace ships with example assignments. Hide them until someone uses them.
    const samples = ['brief-review', 'publish-check', 'draft', 'idea'];
    const tasks = list('tasks').filter((t) => t.workflow !== 'tiktok' || !samples.includes(t.id) || t.directorRun || t.deliverable
      || Number.isInteger(t.reportedProgress) || activity.some((e) => e.text?.includes(t.title)));
    const row = (t, note) => ({ title: t.title, detail: [names.get(t.agent), floors.get(t.project)].filter(Boolean).join(' · '), note });
    const working = tasks.filter((t) => t.status === 'In progress' && !t.blocker);
    const busy = new Set(working.map((t) => t.agent).filter(Boolean));
    const order = (t) => at(t.schedule?.start) || Infinity;
    return {
      agents: agents.filter((a) => a.paused || busy.has(a.id)).map((a) => ({ title: a.name, detail: a.role || '', note: a.paused ? 'Paused' : 'Working' })),
      counts: { total: agents.length, working: agents.filter((a) => !a.paused && busy.has(a.id)).length, paused: agents.filter((a) => a.paused).length },
      working: working.map((t) => row(t)),
      attention: [
        ...tasks.filter((t) => t.status !== 'Complete' && t.blocker).map((t) => row(t, 'Blocked')),
        ...tasks.filter((t) => t.status === 'Needs review' && !t.blocker).map((t) => row(t, 'Needs review')),
      ],
      next: tasks.filter((t) => t.status === 'Queued' && !t.blocker).sort((a, b) => order(a) - order(b)).map((t) => row(t)),
      results: [...activity].sort((a, b) => at(b.time) - at(a.time)).slice(0, 30).map((e) => ({ title: e.text || '', detail: floors.get(e.project) || '', time: at(e.time) })),
      away: lastVisit ? log.filter((e) => ['complete', 'result'].includes(e.kind) && at(e.time) > lastVisit && at(e.time) <= now)
        .sort((a, b) => at(b.time) - at(a.time))
        .filter((e, i, all) => all.findIndex((other) => other.task === e.task) === i)
        .map((e) => ({ title: e.title || '', detail: [names.get(e.agent), e.projectName].filter(Boolean).join(' · '), note: e.kind === 'complete' ? 'Completed' : 'Draft delivered', time: at(e.time) })) : [],
      floors: list('projects').map((p) => ({ id: p.id, name: p.name })),
    };
  }

  if (typeof module === 'object') module.exports = { ZONES, TABS, ACADEMY, summarize };
  const root = typeof document === 'undefined' ? null : document.getElementById('mmTower');
  if (!root) return;

  const tr = (text) => window.rvTranslate?.(text) ?? text;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const label = (text) => esc(tr(text));
  let uid = null, lastVisit = 0, data = summarize(null), state = 'idle', tab = 'attention', open = false;

  const open_ = (zone) => {
    if (zone.external) window.open(zone.href, '_blank', 'noopener,noreferrer');
    else if (zone.href) location.href = zone.href;
    else window.showScreen?.(zone.go);
  };
  function workspace(target) {
    if (target) window.mmPanelTarget = target;
    window.showScreen?.('building');
  }

  function draw() {
    const focus = root.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const cost = (z) => (z.cost ? `<em class="tw-cost tw-${z.cost}">${label(COST[z.cost])}</em>` : '');
    root.innerHTML = `
<div class="tw-top">
  <h1 class="notranslate">${label('My Building')}</h1>
  <div class="tw-tools">
    <label class="tw-picker"><span class="notranslate">${label('Go to')}</span><select data-key="picker" class="notranslate" aria-label="${label('Choose a floor')}">
      <option value="">${label('Choose a floor')}</option>
      <optgroup label="${label('Building')}">${ZONES.map((z) => `<option value="zone:${z.id}">${label(z.name)} · ${label(z.what)}</option>`).join('')}</optgroup>
      <optgroup label="${label('Your floors')}">${data.floors.map((f) => `<option value="floor:${esc(f.id)}">${esc(f.name)}</option>`).join('')}<option value="building">${label('Open the full building')}</option></optgroup>
    </select></label>
    <button type="button" class="tw-icon" data-key="manage" data-tw="manage" aria-label="${label('Manage floors')}" title="${label('Manage floors')}"><i class="fa-solid fa-gear" aria-hidden="true"></i></button>
    <button type="button" class="tw-panel-btn" data-key="panel" data-tw="panel" aria-expanded="${open}" aria-controls="twPanel"><span class="notranslate">${label('Agent work')}</span>${data.attention.length ? `<b class="notranslate">${data.attention.length}</b>` : ''}</button>
  </div>
</div>
<div class="tw-stage">
  <div class="tw-photo">
    <img src="/assets/master-control-media/cinema-v1/front.jpg" width="1200" height="800" alt="${label('Your building at dusk, with the lights on')}">
    <span class="tw-lights" aria-hidden="true">${[[46, 24.5], [62, 37], [38, 49], [55, 60.5], [43, 72.5], [60, 84]].map(([x, y], i) => `<i style="left:${x}%;top:${y}%;animation-delay:${-i * 2.3}s"></i>`).join('')}</span>
    ${ZONES.map((z) => `<button type="button" tabindex="-1" aria-hidden="true" class="tw-floor" data-zone="${z.id}" style="top:${z.top}%;height:${z.height}%"></button>`).join('')}
  </div>
  <ul class="tw-zones">${ZONES.map((z) => `<li class="tw-zone tw-${z.side}" data-zone="${z.id}" style="--y:${z.top + z.height / 2}%">
    <button type="button" data-key="${z.id}" data-zone="${z.id}"><strong class="notranslate">${label(z.name)}</strong><span class="notranslate">${label(z.what)}</span>${cost(z).replace('class="', 'class="notranslate ')}</button>${z.also ? `<button type="button" class="tw-also notranslate" data-key="${z.id}-also" data-go="${z.also.go}">${label(z.also.name)}</button>` : ''}</li>`).join('')}</ul>
</div>
<aside class="tw-panel${open ? ' is-open' : ''}" id="twPanel" aria-label="${label('Agent work')}" ${open ? '' : 'inert'}>${panel()}</aside>`;
    if (focus) root.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
  }

  function panel() {
    const [, , empty] = TABS.find(([id]) => id === tab);
    const rows = data[tab];
    const when = (time) => (time ? `<time>${esc(new Date(time).toLocaleString(document.documentElement.lang || undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</time>` : '');
    const message = state === 'loading' ? 'Loading agent work…' : state === 'error' ? 'Agent work could not load. Your saved workspace is safe.' : empty;
    return `<header><h2 class="notranslate">${label('Agent work')}</h2><button type="button" class="tw-icon" data-key="close" data-tw="panel" aria-label="${label('Close')}">×</button></header>
<p class="tw-counts notranslate"><span><b>${data.counts.working}</b> ${label('Working')}</span><span><b>${data.counts.paused}</b> ${label('Paused')}</span><span><b>${data.attention.length}</b> ${label('Needs your approval')}</span></p>
<div class="tw-tabs" role="tablist" aria-label="${label('Agent work')}">${TABS.map(([id, name]) => `<button type="button" role="tab" class="notranslate" id="twTab-${id}" data-key="tab-${id}" data-tab="${id}" aria-selected="${id === tab}" tabindex="${id === tab ? 0 : -1}" aria-controls="twList">${label(name)}${data[id].length ? ` <b>${data[id].length}</b>` : ''}</button>`).join('')}</div>
<div id="twList" role="tabpanel" aria-labelledby="twTab-${tab}" tabindex="0">${rows.length && state !== 'loading'
      ? `<ul>${rows.map((r) => `<li class="notranslate"><strong>${esc(r.title)}</strong>${r.detail ? `<span>${esc(r.detail)}</span>` : ''}${r.note ? `<em>${label(r.note)}</em>` : ''}${when(r.time)}</li>`).join('')}</ul>`
      : `<p class="tw-empty notranslate">${label(message)}</p>${state === 'error' ? `<button type="button" class="tw-open notranslate" data-key="retry" data-tw="retry">${label('Try again')}</button>` : ''}`}</div>
<button type="button" class="tw-open notranslate" data-key="reports" data-tw="reports">${label('Open Robot Reports')}</button>`;
  }

  async function load() {
    if (!window.currentUser) return;
    const mine = window.currentUser.uid;
    if (uid !== mine) {
      uid = mine; data = summarize(null); open = false;
      try { lastVisit = Number(localStorage.getItem('mm-building-visit:' + uid)) || 0; } catch { lastVisit = 0; }
    }
    state = 'loading'; draw();
    try {
      for (let i = 0; !window.mmControlState && i < 20; i++) await new Promise((r) => setTimeout(r, 250));
      const next = await window.mmControlState();
      if (uid !== mine) return;
      data = summarize(next?.workspace, lastVisit); state = 'ready';
      tab = ['attention', 'away', 'working'].find((id) => data[id].length) || 'agents';
    } catch { if (uid === mine) state = 'error'; }
    draw();
  }

  function togglePanel() {
    open = !open; draw();
    root.querySelector(open ? '[data-key="close"]' : '[data-key="panel"]')?.focus({ preventScroll: true });
  }
  root.addEventListener('click', (event) => {
    const el = event.target.closest('button');
    if (!el) return;
    if (el.dataset.go) window.showScreen?.(el.dataset.go);
    else if (el.dataset.zone) open_(ZONES.find((z) => z.id === el.dataset.zone));
    else if (el.dataset.tab) { tab = el.dataset.tab; draw(); }
    else if (el.dataset.tw === 'panel') togglePanel();
    else if (el.dataset.tw === 'manage') workspace('manage');
    else if (el.dataset.tw === 'reports') window.showScreen?.('manual');
    else if (el.dataset.tw === 'retry') load();
  });
  root.addEventListener('change', (event) => {
    if (event.target.dataset.key !== 'picker') return;
    const value = event.target.value;
    event.target.value = '';
    if (value.startsWith('zone:')) open_(ZONES.find((z) => 'zone:' + z.id === value));
    else if (value === 'building') workspace();
    else if (value) workspace(value);
  });
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) { event.stopPropagation(); togglePanel(); return; }
    if (!event.target.dataset.tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const i = TABS.findIndex(([id]) => id === tab), last = TABS.length - 1;
    tab = TABS[event.key === 'Home' ? 0 : event.key === 'End' ? last : (i + (event.key === 'ArrowRight' ? 1 : last)) % TABS.length][0];
    draw(); root.querySelector(`[data-tab="${tab}"]`).focus();
  });
  /* Hovering a floor lights its label, and the other way round. */
  const light = (event) => {
    const id = event.type === 'mouseout' || event.type === 'focusout' ? null : event.target.closest('[data-zone]')?.dataset.zone;
    root.querySelectorAll('[data-zone]').forEach((el) => el.classList.toggle('is-lit', el.dataset.zone === id));
  };
  for (const type of ['mouseover', 'mouseout', 'focusin', 'focusout']) root.addEventListener(type, light);

  /* The full building covers the page, so it needs its own way back to My Building. */
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'tw-back notranslate';
  back.onclick = () => window.showScreen?.('mybuilding');
  const nameBack = () => { back.textContent = '← ' + tr('Back to My Building'); };
  document.body.append(back);

  document.addEventListener('rv:lang', () => { nameBack(); draw(); });
  document.addEventListener('mm:auth', load);
  window.addEventListener('pagehide', () => { if (uid) try { localStorage.setItem('mm-building-visit:' + uid, String(Date.now())); } catch { /* storage is optional */ } });
  nameBack(); draw(); load();
})();

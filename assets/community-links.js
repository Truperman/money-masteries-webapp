/* Community invite links for Discord, Telegram and WhatsApp.
   Set these env vars before serving to activate the links:
     window.MM_DISCORD_INVITE   — https://discord.gg/...
     window.MM_TELEGRAM_INVITE  — https://t.me/...
     window.MM_WHATSAPP_INVITE  — https://chat.whatsapp.com/...
   An empty string keeps that platform in "coming soon" state. */
(() => {
  'use strict';

  const LINKS = [
    {
      key: 'discord',
      label: 'Discord',
      icon: 'fa-brands fa-discord',
      color: '#5865F2',
      desc: 'Channels for every subject.',
      env: 'MM_DISCORD_INVITE',
    },
    {
      key: 'telegram',
      label: 'Telegram',
      icon: 'fa-brands fa-telegram',
      color: '#26A5E4',
      desc: 'Updates and quick Q&A.',
      env: 'MM_TELEGRAM_INVITE',
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      icon: 'fa-brands fa-whatsapp',
      color: '#25D366',
      desc: 'Reminders and announcements.',
      env: 'MM_WHATSAPP_INVITE',
    },
  ];

  function href(platform) {
    const val = String(window[platform.env] || '').trim();
    if (platform.key === 'discord' && /^https:\/\/discord\.gg\//.test(val))  return val;
    if (platform.key === 'telegram' && /^https:\/\/t\.me\//.test(val))       return val;
    if (platform.key === 'whatsapp' && /^https:\/\/chat\.whatsapp\.com\//.test(val)) return val;
    return '';
  }

  /* ── Community screen (comm-join-grid) ── */
  function renderCommJoin() {
    const grid = document.querySelector('.comm-join-grid');
    if (!grid) return;

    /* Rebuild the grid with all three platforms */
    grid.innerHTML = LINKS.map((p) => {
      const url = href(p);
      const tag  = url ? 'a' : 'div';
      const extra = url
        ? `href="${url}" target="_blank" rel="noopener noreferrer"`
        : `data-soon="${p.key}"`;
      return `<${tag} class="comm-join-card" ${extra}>` +
        `<div class="comm-join-icon ${p.key}" style="background:${p.color}">` +
        `<i class="${p.icon}" aria-hidden="true"></i></div>` +
        `<div class="comm-join-name notranslate">${p.label}</div>` +
        `<div class="comm-join-cta">${url ? 'Join now' : 'Coming soon'}</div>` +
        `</${tag}>`;
    }).join('');

    /* Update the subtitle based on whether any links are live */
    const sub = grid.closest('.comm-join-section')?.querySelector('.comm-join-sub');
    const anyLive = LINKS.some((p) => !!href(p));
    if (sub) {
      sub.textContent = anyLive
        ? 'Join a group chat to ask questions and share progress.'
        : 'These open here as soon as their invite links are ready.';
    }
  }

  /* ── Sidebar community links ── */
  function renderSidebarLinks() {
    const navItem = document.getElementById('nav-communitymaster');
    if (!navItem || document.getElementById('mm-community-social-links')) return;

    const liveLinks = LINKS.filter((p) => !!href(p));
    if (!liveLinks.length) return;

    const row = document.createElement('div');
    row.id = 'mm-community-social-links';
    row.className = 'mm-community-social-links';
    row.setAttribute('aria-label', 'Community group chats');
    row.innerHTML = liveLinks.map((p) => {
      const url = href(p);
      return `<a class="mm-comm-soc-btn notranslate" href="${url}" target="_blank" rel="noopener noreferrer" ` +
        `aria-label="${p.label} group" title="${p.label}">` +
        `<i class="${p.icon}" aria-hidden="true" style="color:${p.color}"></i>` +
        `<span>${p.label}</span></a>`;
    }).join('');

    navItem.insertAdjacentElement('afterend', row);
  }

  /* Draft sidebar items stay pointed at /community#channel until a live invite is set. */
  function renderDraftSidebarLinks() {
    for (const p of LINKS) {
      const url = href(p);
      if (!url) continue;
      for (const item of document.querySelectorAll(`[data-community-link="${p.key}"]`)) {
        item.href = url;
        item.target = '_blank';
        item.rel = 'noopener noreferrer';
      }
    }
  }

  /* /community bubbles: live markup used #co-discord; the draft uses #discord. */
  function renderCommunityPage() {
    for (const p of LINKS) {
      const url = href(p);
      if (!url) continue;
      const article = document.getElementById('co-' + p.key) || document.getElementById(p.key);
      if (!article) continue;
      const chip = article.querySelector('.co-chip-state') || article.querySelector('.rv-chip-soon');
      if (chip) {
        chip.textContent = 'Join now';
        chip.classList.remove('rv-chip-soon');
        chip.classList.add('rv-chip-live');
      }
      if (!article.querySelector('a[data-community-open]')) {
        const desc = article.querySelector('.co-bubble-desc') || article.querySelector('p');
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.dataset.communityOpen = p.key;
        link.textContent = 'Open group';
        if (desc) article.insertBefore(link, desc.nextSibling); else article.append(link);
      }
      article.removeAttribute('data-soon');
    }
  }

  /* ── Minimal styles ── */
  const style = document.createElement('style');
  style.textContent = [
    '.mm-community-social-links{display:flex;flex-wrap:wrap;gap:6px;padding:4px 12px 8px 44px}',
    '.mm-comm-soc-btn{display:inline-flex;align-items:center;gap:5px;font-size:.72rem;font-weight:700;color:#c4b896;text-decoration:none;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:4px 8px;transition:.15s}',
    '.mm-comm-soc-btn:hover{color:#f4efe4;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.18)}',
    '.comm-join-icon i{font-size:1.1rem}',
  ].join('');
  document.head.append(style);

  /* ── Run once DOM is ready ── */
  function init() {
    renderCommJoin();
    renderSidebarLinks();
    renderDraftSidebarLinks();
    renderCommunityPage();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* Re-run when the community screen is shown (single-page app) */
  const _orig = window.showScreen;
  window.showScreen = function(id) {
    const result = _orig ? _orig.apply(this, arguments) : undefined;
    if (id === 'communitymaster') setTimeout(renderCommJoin, 30);
    return result;
  };
})();

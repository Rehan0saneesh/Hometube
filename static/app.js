/* ==========================================================================
   Hometube — client
   ========================================================================== */
'use strict';

/* ---------- icons ---------- */
const ICONS = {
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  subs: '<rect x="3" y="7" width="18" height="14" rx="2.5"/><path d="M6 3.5h12M10 11.2v6.6l5.4-3.3z"/>',
  download: '<path d="M12 3v12m0 0-5-5m5 5 5-5M4 21h16"/>',
  history: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5M12 7.5V12l3 2"/>',
  like: '<path d="M7 10v11"/><path d="M15 5.9 14 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9z"/>',
  dislike: '<path d="M17 14V3"/><path d="M9 18.1 10 14H4.2a2 2 0 0 1-1.9-2.6l2.3-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.8a2 2 0 0 0-1.8 1.1L12 22a3.1 3.1 0 0 1-3-3.9z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  userc: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="10" r="3.2"/><path d="M6.2 18.6a7 7 0 0 1 11.6 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.3-4.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  moon: '<path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.6 6.6 0 0 0 9.7 9.7z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  share: '<path d="M14 5l7 7-7 7"/><path d="M21 12H11a8 8 0 0 0-8 8"/>',
  save: '<path d="M6 3h12v18l-6-4.5L6 21z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 11v6M14 11v6"/>',
  play: '<path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  next: '<path d="M5 4.6v14.8a.8.8 0 0 0 1.2.7l10.6-7.4a.8.8 0 0 0 0-1.4L6.2 3.9A.8.8 0 0 0 5 4.6z"/><rect x="17.5" y="4" width="2.5" height="16" rx="1"/>',
  replay: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/>',
  vol: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  vollow: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>',
  mute: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 6 6M22 9l-6 6"/>',
  fs: '<path d="M3 9V4a1 1 0 0 1 1-1h5M21 9V4a1 1 0 0 0-1-1h-5M3 15v5a1 1 0 0 0 1 1h5M21 15v5a1 1 0 0 1-1 1h-5"/>',
  fsx: '<path d="M9 3v5a1 1 0 0 1-1 1H3M15 3v5a1 1 0 0 0 1 1h5M9 21v-5a1 1 0 0 0-1-1H3M15 21v-5a1 1 0 0 1 1-1h5"/>',
  theater: '<rect x="2" y="6" width="20" height="12" rx="2"/>',
  settings: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  upload: '<path d="M12 21V9m0 0-5 5m5-5 5 5M4 3h16"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M19 12H5M11 5l-7 7 7 7"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  film: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M7.5 3v18M16.5 3v18M3 8h4.5M3 16h4.5M16.5 8H21M16.5 16H21"/>',
  retry: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  sort: '<path d="M3 6h18M6 12h12M10 18h4"/>',
  wifi: '<path d="M2 8.8a15 15 0 0 1 20 0M5 12.6a10 10 0 0 1 14 0M8.5 16.4a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r="1"/>',
  library: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 20h10M10 8.5v4l3.5-2z"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
};
const FILLED = new Set(['play', 'pause', 'next', 'more']);
function ic(name, cls = '') {
  return `<svg class="i ${FILLED.has(name) ? 'fill' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');

function hue(str) { let h = 0; for (const c of String(str || '?')) h = (h * 31 + c.codePointAt(0)) % 360; return h; }
function avatar(name, cls = '', seed) {
  const n = String(name || '?').trim();
  const letter = [...n.replace(/^[@#]/, '')][0] || '?';
  return `<span class="avatar ${cls}" style="--h:${hue(seed || n)}">${esc(letter)}</span>`;
}
function fmtNum(n) {
  n = Number(n) || 0;
  if (n < 1000) return String(n);
  if (n < 1e6) return (n / 1e3).toFixed(n < 1e4 ? 1 : 0).replace(/\.0$/, '') + 'K';
  if (n < 1e9) return (n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace(/\.0$/, '') + 'M';
  return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
}
const plural = (n, w) => `${fmtNum(n)} ${w}${Number(n) === 1 ? '' : 's'}`;
function fmtDur(s) {
  s = Math.max(0, Math.floor(Number(s) || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}
function timeAgo(ts) {
  if (!ts) return '';
  const d = (Date.now() / 1000 - ts);
  const u = [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
  for (const [s, w] of u) if (d >= s) { const n = Math.floor(d / s); return `${n} ${w}${n > 1 ? 's' : ''} ago`; }
  return 'just now';
}
function ytDate(d) {
  if (!d || d.length !== 8) return '';
  const dt = new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8));
  return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
function fmtBytes(n) {
  n = Number(n) || 0; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i > 1 ? 1 : 0)} ${u[i]}`;
}
function linkify(text) {
  let t = esc(text);
  t = t.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  t = t.replace(/(^|\s)((?:\d{1,2}:)?\d{1,2}:\d{2})(?=\s|$)/gm, (m, pre, ts) => `${pre}<a href="#" data-seek="${ts}">${ts}</a>`);
  return t;
}
function parseTs(ts) { return ts.split(':').reduce((a, b) => a * 60 + Number(b), 0); }
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function isYtLink(s) { return /^(https?:\/\/)?(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//i.test(s.trim()) || /^https?:\/\//i.test(s.trim()); }

async function api(method, path, body) {
  const opts = { method, headers: {} };
  if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  const r = await fetch(path, opts);
  let data = {};
  try { data = await r.json(); } catch { /* empty */ }
  if (!r.ok) {
    if (r.status === 401 && path !== '/api/login' && S.me) showLogin('Your session ended. Sign in again.');
    const e = new Error(data.error || `Request failed (${r.status})`); e.status = r.status; throw e;
  }
  return data;
}

/* Inline event handlers are blocked by the Content-Security-Policy, so markup uses
   data-do="…" and this one delegated listener instead of onclick="…". */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-do]');
  if (!el) return;
  const act = el.dataset.do;
  if (act === 'close-modal') { e.preventDefault(); closeModal(); }
  else if (act === 'retry-route') { e.preventDefault(); route(); }
  else if (act === 'signin') { e.preventDefault(); showLogin(); }
  else if (act === 'click') { e.preventDefault(); document.getElementById(el.dataset.target)?.click(); }
});

function toast(msg, action) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span>${esc(msg)}</span>`;
  if (action) {
    const a = document.createElement(action.href ? 'a' : 'button');
    if (action.href) a.href = action.href;
    a.textContent = action.label;
    a.onclick = () => { action.onClick?.(); el.remove(); };
    el.appendChild(a);
  }
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, action ? 6000 : 3200);
}

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } finally { ta.remove(); }
  return Promise.resolve();
}

/* ---------- state ---------- */
const S = { me: null, subs: [], info: null, pageCleanup: [], activeJobs: 0 };
const cleanup = (fn) => S.pageCleanup.push(fn);

function requireLogin() {
  if (S.me) return true;
  showLogin();
  return false;
}

/* ---------- top bar ---------- */
function initChrome() {
  $('#menuBtn').innerHTML = ic('menu');
  $('#searchBack').innerHTML = ic('back');
  $('.search-ico').innerHTML = ic('search');
  $('#searchClear').innerHTML = ic('x');
  $('.search-btn').innerHTML = ic('search');
  $('#mobileSearch').innerHTML = ic('search');
  $('.ico-plus').outerHTML = ic('plus');
  $('#dlBtn').insertAdjacentHTML('afterbegin', ic('download'));
  setThemeIcon();

  if (localStorage.getItem('ht-mini') === '1') document.body.classList.add('mini');
  $('#menuBtn').onclick = () => {
    const narrow = innerWidth <= 1312 || document.body.classList.contains('watch');
    if (narrow) document.body.classList.toggle('drawer');
    else {
      document.body.classList.toggle('mini');
      localStorage.setItem('ht-mini', document.body.classList.contains('mini') ? '1' : '0');
    }
  };
  $('#scrim').onclick = () => document.body.classList.remove('drawer');
  $('#themeBtn').onclick = toggleTheme;

  // search
  const form = $('#searchForm'), input = $('#searchInput'), sug = $('#suggest');
  let sel = -1;
  const updClear = () => { $('#searchClear').hidden = !input.value; };
  updClear();
  form.onsubmit = (e) => {
    e.preventDefault();
    const v = input.value.trim();
    sug.hidden = true;
    if (!v) return;
    input.blur();
    document.body.classList.remove('searching');
    location.hash = `#/search?q=${encodeURIComponent(v)}`;
  };
  $('#searchClear').onclick = () => { input.value = ''; updClear(); input.focus(); sug.hidden = true; };
  $('#mobileSearch').onclick = () => { document.body.classList.add('searching'); input.focus(); };
  $('#searchBack').onclick = () => { document.body.classList.remove('searching'); sug.hidden = true; };
  const fetchSug = debounce(async () => {
    const v = input.value.trim();
    if (!v || isYtLink(v)) { sug.hidden = true; return; }
    try {
      const { suggestions } = await api('GET', `/api/suggest?q=${encodeURIComponent(v)}`);
      if (input.value.trim() !== v) return;
      const items = [v, ...suggestions.filter((s) => s.toLowerCase() !== v.toLowerCase())].slice(0, 9);
      sug.innerHTML = items.map((s, i) => `<li data-i="${i}">${ic('search')}<span>${esc(s)}</span></li>`).join('');
      sug.hidden = document.activeElement !== input;
      sel = -1;
    } catch { /* ignore */ }
  }, 140);
  input.addEventListener('input', () => { updClear(); fetchSug(); });
  input.addEventListener('focus', () => { if (input.value.trim() && sug.children.length) sug.hidden = false; });
  input.addEventListener('blur', () => setTimeout(() => { sug.hidden = true; }, 150));
  input.addEventListener('keydown', (e) => {
    const lis = $$('li', sug);
    if (sug.hidden || !lis.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + lis.length) % lis.length;
      lis.forEach((l, i) => l.classList.toggle('sel', i === sel));
      input.value = lis[sel].textContent;
    } else if (e.key === 'Escape') sug.hidden = true;
  });
  sug.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li'); if (!li) return;
    e.preventDefault(); input.value = li.textContent; form.requestSubmit();
  });
}

function setThemeIcon() {
  $('#themeBtn').innerHTML = ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon');
}
function toggleTheme() {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  localStorage.setItem('ht-theme', t);
  $('meta[name=theme-color]').content = t === 'dark' ? '#0d0d0f' : '#fbfbfa';
  setThemeIcon();
}

function renderAccount() {
  const el = $('#account');
  if (!S.me) { el.innerHTML = ''; return; }
  el.innerHTML = `<button class="avatar-btn" id="avatarBtn" aria-label="Account">${avatar(S.me.display_name, '', S.me.username)}</button>`;
  $('#avatarBtn').onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    openMenu({ top: r.bottom + 8, right: innerWidth - r.right }, `
      <div class="menu-head">${avatar(S.me.display_name, 'md', S.me.username)}<div>
        <b>${esc(S.me.display_name)}</b><small>@${esc(S.me.username)}</small><br>
        <a href="#/channel/${encodeURIComponent(S.me.channel_id)}">View your channel</a></div></div>
      <a class="menu-item" href="#/downloads">${ic('upload')}Upload or add video</a>
      <a class="menu-item" href="#/history">${ic('history')}History</a>
      <a class="menu-item" href="#/settings">${ic('settings')}Settings</a>
      <button class="menu-item" data-act="theme">${ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon')}Appearance: ${document.documentElement.dataset.theme === 'dark' ? 'Dark' : 'Light'}</button>
      <div class="menu-sep"></div>
      <button class="menu-item" data-act="logout">${ic('logout')}Sign out</button>`,
    {
      theme: toggleTheme,
      logout: async () => { try { await api('POST', '/api/logout'); } finally { location.reload(); } },
    });
  };
}

function openMenu(pos, html, actions = {}) {
  closeMenu();
  const m = document.createElement('div');
  m.className = 'menu'; m.id = 'openMenu'; m.innerHTML = html;
  Object.assign(m.style, Object.fromEntries(Object.entries(pos).map(([k, v]) => [k, v + 'px'])));
  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  if (r.bottom > innerHeight - 8) { m.style.top = 'auto'; m.style.bottom = '8px'; }
  if (r.left < 8) { m.style.left = '8px'; m.style.right = 'auto'; }
  m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b && actions[b.dataset.act]) actions[b.dataset.act]();
    if (e.target.closest('a,button')) closeMenu();
  });
  setTimeout(() => document.addEventListener('pointerdown', outside, true));
  function outside(e) { if (!m.contains(e.target)) { closeMenu(); } }
  m._outside = outside;
}
function closeMenu() {
  const m = $('#openMenu');
  if (m) { document.removeEventListener('pointerdown', m._outside, true); m.remove(); }
}

function renderSidebar() {
  const cur = location.hash || '#/';
  const item = (href, icon, label, cls = '') =>
    `<a class="nav-item ${cls} ${cur === href || (href !== '#/' && cur.startsWith(href)) ? 'on' : ''}" href="${href}">${icon}<span>${esc(label)}</span></a>`;
  let h = '';
  h += item('#/', ic('home'), 'Home');
  h += item('#/subs', ic('subs'), 'Subscriptions');
  h += item('#/downloads', ic('download'), 'Downloads');
  h += item('#/history', ic('library'), 'You', 'mini-only');
  h += item('#/music', ic('music'), 'Music', 'mini-only');
  h += `<div class="nav-sep full-only"></div><div class="full-only">`;
  h += `<div class="nav-title">You</div>`;
  h += item('#/music', ic('music'), 'Music', 'nav-music');
  if (S.me) h += item(`#/channel/${encodeURIComponent(S.me.channel_id)}`, ic('userc'), 'Your channel');
  h += item('#/history', ic('history'), 'History');
  h += item('#/liked', ic('like'), 'Liked videos');
  h += item('#/later', ic('clock'), 'Watch later');
  if (S.me && S.subs.length) {
    h += `<div class="nav-sep"></div><div class="nav-title">Subscriptions</div>`;
    for (const s of S.subs) h += item(`#/channel/${encodeURIComponent(s.channel_id)}`, avatar(s.channel, 'sm', s.channel_id), s.channel);
  }
  h += `<div class="nav-sep"></div>`;
  h += item('#/settings', ic('settings'), 'Settings');
  h += `<div class="nav-foot">Hometube · self-hosted · private</div>`;
  h += `</div>`;
  $('#sidebar').innerHTML = h;
}

function refreshChrome() { renderAccount(); renderSidebar(); }

async function loadMe() {
  try {
    const r = await api('GET', '/api/me');
    S.me = r.user; S.subs = r.subs || [];
  } catch { S.me = null; }
}

/* ---------- auth modal ---------- */
function openModal(html, { sticky = false } = {}) {
  const root = $('#modal');
  root.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  root.dataset.sticky = sticky ? '1' : '';
  root.onclick = (e) => { if (e.target === root) closeModal(); };
  const first = $('input,textarea,button', root); first?.focus();
  return $('.modal', root);
}
function closeModal() { const root = $('#modal'); if (root.dataset.sticky) return; root.innerHTML = ''; }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModal(); closeMenu(); document.body.classList.remove('drawer'); } });

/* Sign-in gate. There is one account and no sign-up; nothing else renders until it passes. */
function showLogin(message) {
  S.me = null; S.subs = [];
  clearTimeout(pollTimer);
  S.pageCleanup.splice(0).forEach((fn) => { try { fn(); } catch { /* */ } });
  document.body.classList.add('locked');
  $('#sidebar').innerHTML = ''; $('#account').innerHTML = ''; app.innerHTML = '';
  const root = $('#modal'); root.dataset.sticky = '';
  const m = openModal(`
    <div class="logo-big"><img src="/static/logo.svg" width="44" height="44" alt=""></div>
    <h2 style="text-align:center">Sign in</h2>
    <p class="sub" style="text-align:center">${esc(message || 'This Hometube is private.')}</p>
    <form id="authForm">
      <label class="field-lbl" for="fUser">Username</label>
      <input class="input" id="fUser" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="64" required>
      <label class="field-lbl" for="fPass">Password</label>
      <input class="input" id="fPass" type="password" autocomplete="current-password" maxlength="1024" required>
      <div class="form-err" id="authErr" role="alert"></div>
      <div class="acts"><span></span><button class="btn accent" type="submit">Sign in</button></div>
    </form>`, { sticky: true });
  $('#fUser', m).focus();
  $('#authForm', m).onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('button[type=submit]', m); btn.disabled = true;
    try {
      await api('POST', '/api/login', { username: $('#fUser', m).value.trim(), password: $('#fPass', m).value });
      location.reload();
    } catch (err) {
      $('#fPass', m).value = '';
      $('#authErr', m).textContent = err.message;
      btn.disabled = false;
    }
  };
}
window.openAuth = () => showLogin();   // used by music.js

/* ---------- cards ---------- */
function jobBar(v) {
  const pct = v.progress || 0;
  const label = v.status === 'error' ? 'Failed' :
    v.status === 'queued' ? 'Queued' :
      `${esc(v.stage || 'Downloading')} ${v.status === 'downloading' && pct ? Math.round(pct) + '%' : ''}`;
  return `<div class="dl-state" data-job="${v.id}">
    <div class="prog ${v.status === 'processing' || v.status === 'queued' || (!pct && v.status === 'downloading') ? 'indet' : ''}"><i style="width:${pct}%"></i></div>
    <small class="muted job-lbl">${label}</small></div>`;
}

function card(v, opts = {}) {
  const ready = v.status === 'ready';
  const href = `#/watch/${v.id}`;
  const pos = opts.position && v.duration ? Math.min(100, (opts.position / v.duration) * 100) : 0;
  return `<div class="card" data-id="${v.id}">
    <a class="thumb" href="${href}">
      ${v.thumb ? `<img src="${esc(v.thumb)}" alt="" loading="lazy" decoding="async">` : ''}
      ${v.duration ? `<span class="dur">${fmtDur(v.duration)}</span>` : ''}
      ${pos > 2 ? `<span class="resume"><i style="width:${pos}%"></i></span>` : ''}
      ${!ready ? `<span class="overlay">${v.status === 'error' ? 'Download failed' : 'Downloading…'}</span>` : ''}
      ${ready ? `<span class="hover-act"><button data-wl="${v.id}" title="Watch later" aria-label="Watch later">${ic('clock')}</button></span>` : ''}
    </a>
    <div class="meta">
      ${opts.noAvatar ? '' : `<a href="#/channel/${encodeURIComponent(v.channel_id)}" aria-hidden="true" tabindex="-1">${avatar(v.channel, 'md', v.channel_id)}</a>`}
      <div class="meta-text">
        <a href="${href}"><h3 class="v-title" title="${esc(v.title)}">${esc(v.title)}</h3></a>
        <div class="v-sub">
          ${opts.noAvatar ? '' : `<a href="#/channel/${encodeURIComponent(v.channel_id)}">${esc(v.channel)}</a><br>`}
          ${ready ? `${plural(v.views, 'view')}<span class="dot"></span>${timeAgo(v.added_at)}` : ''}
        </div>
        ${!ready ? jobBar(v) : ''}
      </div>
    </div>
  </div>`;
}

function row(v, opts = {}) {
  const href = `#/watch/${v.id}`;
  const ready = v.status === 'ready';
  const pos = opts.position && v.duration ? Math.min(100, (opts.position / v.duration) * 100) : 0;
  return `<div class="row ${opts.compact ? 'compact' : ''}" data-id="${v.id}">
    <a class="thumb" href="${href}">
      ${v.thumb ? `<img src="${esc(v.thumb)}" alt="" loading="lazy" decoding="async">` : ''}
      ${v.duration ? `<span class="dur">${fmtDur(v.duration)}</span>` : ''}
      ${pos > 2 ? `<span class="resume"><i style="width:${pos}%"></i></span>` : ''}
    </a>
    <div class="meta-text">
      <a href="${href}"><h3 class="v-title" title="${esc(v.title)}">${esc(v.title)}</h3></a>
      ${opts.compact ? `<div class="v-sub"><a href="#/channel/${encodeURIComponent(v.channel_id)}">${esc(v.channel)}</a><br>${ready ? `${plural(v.views, 'view')}<span class="dot"></span>${timeAgo(v.added_at)}` : ''}</div>`
      : `<div class="v-sub">${plural(v.views, 'view')}<span class="dot"></span>${timeAgo(v.added_at)}</div>
         <a class="chan-line" href="#/channel/${encodeURIComponent(v.channel_id)}">${avatar(v.channel, 'sm', v.channel_id)}${esc(v.channel)}</a>
         ${v.description ? `<div class="desc">${esc(v.description)}</div>` : ''}`}
      ${!ready ? jobBar(v) : ''}
    </div>
    ${opts.removable ? `<button class="icon-btn row-act" data-remove="${v.id}" title="Remove" aria-label="Remove">${ic('x')}</button>` : ''}
  </div>`;
}

function skeletonGrid(n = 12) {
  return `<div class="grid">${Array.from({ length: n }, () => `<div class="card"><div class="sk sk-thumb"></div><div style="display:flex;gap:12px"><div class="sk" style="width:40px;height:40px;border-radius:50%;flex:none"></div><div style="flex:1"><div class="sk sk-line" style="width:90%;margin-top:2px"></div><div class="sk sk-line" style="width:60%"></div></div></div></div>`).join('')}</div>`;
}
function emptyState(icon, title, text, btn = '') {
  return `<div class="empty">${ic(icon)}<h2>${esc(title)}</h2><p>${text}</p>${btn}</div>`;
}

/* global card click handlers */
document.addEventListener('click', async (e) => {
  const wl = e.target.closest('[data-wl]');
  if (wl) {
    e.preventDefault(); e.stopPropagation();
    if (!requireLogin('Sign in to save videos for later')) return;
    const r = await api('POST', `/api/watchlater/${wl.dataset.wl}`);
    toast(r.watch_later ? 'Saved to Watch later' : 'Removed from Watch later', r.watch_later ? { label: 'View', href: '#/later' } : null);
  }
  const retry = e.target.closest('[data-retry]');
  if (retry) {
    e.preventDefault();
    if (!requireLogin()) return;
    try { await api('POST', `/api/download/${retry.dataset.retry}/retry`); toast('Retrying download'); pollJobs(); } catch (err) { toast(err.message); }
  }
});

/* ---------- download job polling ---------- */
let pollTimer = null;
async function pollJobs() {
  clearTimeout(pollTimer);
  let data = null;
  try { data = await api('GET', '/api/downloads'); } catch { /* offline */ }
  if (data) {
    const active = data.active.filter((v) => v.status !== 'error');
    S.activeJobs = active.length;
    const b = $('#dlBadge'); b.hidden = !active.length; b.textContent = active.length;
    const byId = Object.fromEntries(data.active.map((v) => [v.id, v]));
    for (const el of $$('[data-job]')) {
      const id = el.dataset.job;
      const v = byId[id];
      if (!v) {
        const ready = data.recent.find((x) => x.id === id);
        el.innerHTML = ready
          ? `<a class="btn sm primary" href="#/watch/${id}">${ic('play')}Watch now</a><small class="muted">Saved to your library</small>`
          : `<small class="muted">Removed</small>`;
        el.removeAttribute('data-job');
        if (ready) document.dispatchEvent(new CustomEvent('job-ready', { detail: ready }));
        continue;
      }
      const p = $('.prog', el), lbl = $('.job-lbl', el);
      if (v.status === 'error') {
        el.innerHTML = `<small style="color:#ff7b7b">Failed: ${esc((v.error || '').slice(0, 140))}</small> <button class="btn sm" data-retry="${id}">${ic('retry')}Retry</button>`;
        el.removeAttribute('data-job');
        continue;
      }
      if (p) {
        p.classList.toggle('indet', v.status !== 'downloading' || !v.progress);
        $('i', p).style.width = `${v.progress || 0}%`;
      }
      if (lbl) {
        lbl.textContent = v.status === 'queued' ? 'Queued' :
          `${v.stage || 'Downloading'}${v.status === 'downloading' && v.progress ? ` · ${Math.round(v.progress)}%` : ''}${v.speed ? ` · ${v.speed}` : ''}${v.eta ? ` · ${v.eta} left` : ''}`;
      }
    }
    document.dispatchEvent(new CustomEvent('jobs', { detail: data }));
  }
  const busy = S.activeJobs > 0 || $$('[data-job]').length > 0 || location.hash.startsWith('#/downloads');
  pollTimer = setTimeout(pollJobs, busy ? 1500 : 10000);
}

async function startDownload(payload, btn) {
  if (!requireLogin('Sign in to download videos to Hometube')) return null;
  if (btn) btn.disabled = true;
  try {
    const r = await api('POST', '/api/download', payload);
    if (r.existing && r.video.status === 'ready') {
      toast('Already in your library', { label: 'Watch', href: `#/watch/${r.video.id}` });
    } else {
      toast('Added to download queue', { label: 'View', href: '#/downloads' });
    }
    setTimeout(pollJobs, 400);
    return r.video;
  } catch (err) {
    toast(err.message);
    if (btn) btn.disabled = false;
    return null;
  }
}

/* ==========================================================================
   Pages
   ========================================================================== */
async function pageHome(params) {
  const sort = params.get('sort') || 'recent';
  const tag = params.get('tag') || '';
  app.innerHTML = `<div class="page"><div class="chips" id="chips"></div><div id="cont"></div><div id="feed">${skeletonGrid()}</div><div id="sentinel" style="height:1px"></div></div>`;
  const chipBase = [['All', '#/'], ['Most viewed', '#/?sort=popular'], ['Shuffle', '#/?sort=random'], ['Oldest', '#/?sort=oldest']];
  const renderChips = (tags = []) => {
    $('#chips').innerHTML = chipBase.map(([l, h]) => {
      const on = (!tag && ((h === '#/' && sort === 'recent') || h.endsWith(`sort=${sort}`)));
      return `<a class="chip ${on ? 'on' : ''}" href="${h}">${l}</a>`;
    }).join('') + tags.map((t) => `<a class="chip ${tag === t ? 'on' : ''}" href="#/?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('');
  };
  renderChips();
  api('GET', '/api/tags').then((r) => renderChips(r.tags)).catch(() => {});

  let offset = 0, done = false, loading = false;
  const feed = $('#feed');
  const load = async () => {
    if (done || loading) return;
    loading = true;
    const qs = new URLSearchParams({ sort, offset, limit: 48 });
    if (tag) qs.set('tag', tag);
    const { videos } = await api('GET', `/api/videos?${qs}`);
    if (offset === 0) {
      if (!videos.length) {
        feed.innerHTML = tag ? emptyState('search', 'Nothing here yet', `No videos tagged “${esc(tag)}”.`) :
          emptyState('film', 'Your library is empty', 'Search for anything above — results from YouTube can be downloaded here with one click. Or paste a YouTube link.',
            `<a class="btn accent" href="#/downloads">${ic('plus')}Add your first video</a>`);
        done = true; loading = false; return;
      }
      feed.innerHTML = '<div class="grid"></div>';
    }
    $('.grid', feed).insertAdjacentHTML('beforeend', videos.map((v) => card(v)).join(''));
    offset += videos.length;
    if (videos.length < 48 || sort === 'random') done = true;
    loading = false;
  };
  await load();
  const io = new IntersectionObserver((ents) => { if (ents[0].isIntersecting) load(); }, { rootMargin: '800px' });
  io.observe($('#sentinel'));
  cleanup(() => io.disconnect());

  // continue watching
  if (S.me && !tag && sort === 'recent') {
    try {
      const { videos } = await api('GET', '/api/history');
      const cont = videos.filter((v) => v.status === 'ready' && v.position > 15 && v.duration && v.position < v.duration - 25).slice(0, 4);
      if (cont.length && $('#cont')) {
        $('#cont').innerHTML = `<div class="section-h">Continue watching</div><div class="grid">${cont.map((v) => card(v, { position: v.position })).join('')}</div><div class="divider"></div>`;
      }
    } catch { /* ignore */ }
  }
}

/* ---------- search ---------- */
async function pageSearch(params) {
  const qv = (params.get('q') || '').trim();
  $('#searchInput').value = qv; $('#searchClear').hidden = !qv;
  document.title = `${qv} - Hometube`;
  if (isYtLink(qv)) return pageSearchLink(qv);

  app.innerHTML = `<div class="page narrow">
    <div class="chips" id="schips">
      <button class="chip on" data-f="all">All</button>
      <button class="chip" data-f="local">On Hometube</button>
      <button class="chip" data-f="yt">From YouTube</button>
    </div>
    <div id="localRes"><div class="list">${Array.from({ length: 3 }, () => `<div class="row"><div class="sk sk-thumb" style="width:42%"></div><div style="flex:1"><div class="sk sk-line" style="width:80%"></div><div class="sk sk-line" style="width:40%"></div></div></div>`).join('')}</div></div>
    <div id="ytRes"></div>
  </div>`;
  $('#schips').onclick = (e) => {
    const c = e.target.closest('.chip'); if (!c) return;
    $$('.chip', $('#schips')).forEach((x) => x.classList.toggle('on', x === c));
    $('#localRes').hidden = c.dataset.f === 'yt';
    $('#ytRes').hidden = c.dataset.f === 'local';
  };

  api('GET', `/api/search?q=${encodeURIComponent(qv)}`).then(({ videos, channels }) => {
    let h = '';
    for (const ch of channels) {
      h += `<div class="chan-result"><a class="avatar-wrap" href="#/channel/${encodeURIComponent(ch.channel_id)}">${avatar(ch.channel, 'xl', ch.channel_id)}</a>
        <div style="flex:1"><a href="#/channel/${encodeURIComponent(ch.channel_id)}"><h3>${esc(ch.channel)}</h3></a>
        <div class="v-sub">${plural(ch.sub_count, 'subscriber')}<span class="dot"></span>${plural(ch.video_count, 'video')} on Hometube</div></div></div>`;
    }
    if (videos.length) {
      h += `<div class="section-h">On Hometube <small>${plural(videos.length, 'result')}</small></div><div class="list">${videos.map((v) => row(v)).join('')}</div>`;
    } else {
      h += `<div class="section-h">On Hometube <small>No matches in your library</small></div>`;
    }
    $('#localRes').innerHTML = h;
  }).catch((e) => { $('#localRes').innerHTML = `<p class="muted">${esc(e.message)}</p>`; });

  const yt = $('#ytRes');
  yt.innerHTML = `<div class="divider"></div><div class="section-h">${ic('globe')} From YouTube <small>Searching…</small></div>
    <div class="list">${Array.from({ length: 4 }, () => `<div class="row"><div class="sk sk-thumb" style="width:42%"></div><div style="flex:1"><div class="sk sk-line" style="width:80%"></div><div class="sk sk-line" style="width:40%"></div><div class="sk sk-line" style="width:60%"></div></div></div>`).join('')}</div>`;
  try {
    const { results } = await api('GET', `/api/ytsearch?q=${encodeURIComponent(qv)}`);
    if (!yt.isConnected) return;
    yt.innerHTML = `<div class="divider"></div><div class="section-h">${ic('globe')} From YouTube <small>Download any of these to watch here — on every device</small></div>
      <div class="list">${results.map(ytRow).join('') || '<p class="muted">No results.</p>'}</div>`;
    bindYtRows(yt, results);
  } catch (e) {
    yt.innerHTML = `<div class="divider"></div><div class="section-h">${ic('globe')} From YouTube</div><p class="muted">${esc(e.message)}. Check this server's internet connection.</p>`;
  }
}

function ytRow(r, i) {
  let act;
  if (r.local_status === 'ready') act = `<a class="btn sm primary" href="#/watch/${r.local_id}">${ic('play')}Watch on Hometube</a>`;
  else if (r.local_status && r.local_status !== 'error') act = jobBar({ id: r.local_id, status: r.local_status, progress: 0 });
  else if (r.live) act = `<small class="muted">Live streams can't be downloaded</small>`;
  else act = `<button class="btn sm accent" data-ytdl="${i}">${ic('download')}Download</button>`;
  return `<div class="row">
    <a class="thumb" href="${r.local_status === 'ready' ? `#/watch/${r.local_id}` : '#'}" data-ytthumb="${i}">
      <img src="${esc(r.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer">
      ${r.live ? '<span class="dur live">LIVE</span>' : r.duration ? `<span class="dur">${fmtDur(r.duration)}</span>` : ''}
    </a>
    <div class="meta-text">
      <h3 class="v-title">${esc(r.title)}</h3>
      <div class="v-sub">${r.orig_views != null ? `${plural(r.orig_views, 'view')} on YouTube` : '<span class="yt-tag">' + ic('globe') + 'YouTube</span>'}</div>
      <div class="chan-line">${avatar(r.channel, 'sm', r.channel_id)}${esc(r.channel)}</div>
      ${r.description ? `<div class="desc">${esc(r.description)}</div>` : ''}
      <div class="dl-state">${act}</div>
    </div>
  </div>`;
}
function bindYtRows(root, results) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ytdl]');
    const th = e.target.closest('[data-ytthumb]');
    let i = b ? b.dataset.ytdl : th && th.getAttribute('href') === '#' ? th.dataset.ytthumb : null;
    if (i == null) return;
    e.preventDefault();
    const r = results[+i];
    const btn = b || $(`[data-ytdl="${i}"]`, root);
    if (!btn) return;
    const v = await startDownload({ url: r.url, title: r.title, channel: r.channel, duration: r.duration }, btn);
    if (v) {
      const holder = btn.closest('.dl-state');
      if (v.status === 'ready') holder.innerHTML = `<a class="btn sm primary" href="#/watch/${v.id}">${ic('play')}Watch on Hometube</a>`;
      else holder.outerHTML = jobBar(v);
      const thumb = $(`[data-ytthumb="${i}"]`, root); if (thumb) thumb.href = `#/watch/${v.id}`;
    }
  });
}

function pageSearchLink(url) {
  if (/open\.spotify\.com\//i.test(url)) { location.replace(`#/music/import?url=${encodeURIComponent(url)}`); return; }
  app.innerHTML = `<div class="page narrow">
    <div class="panel" style="max-width:640px;margin:40px auto">
      <h3>${ic('link')} Download this link?</h3>
      <p class="hint" style="word-break:break-all">${esc(url)}</p>
      <div id="linkAct"><button class="btn accent" id="dlLink">${ic('download')}Download to Hometube</button></div>
    </div></div>`;
  $('#dlLink').onclick = async (e) => {
    const v = await startDownload({ url }, e.currentTarget);
    if (v) {
      $('#linkAct').innerHTML = v.status === 'ready' ? `<a class="btn primary" href="#/watch/${v.id}">${ic('play')}Watch now</a>` : jobBar(v);
      pollJobs();
    }
  };
}

/* ---------- watch ---------- */
let player = null;
async function pageWatch(id, params) {
  document.body.classList.add('watch');
  if (localStorage.getItem('ht-theater') === '1') document.body.classList.add('theater');
  app.innerHTML = `<div class="watch-wrap"><div class="player-slot"><div class="sk" style="aspect-ratio:16/9;border-radius:var(--radius)"></div></div><div class="watch-main"></div><div class="watch-side"></div></div>`;
  let v;
  try { v = await api('GET', `/api/video/${id}`); } catch (e) {
    app.innerHTML = emptyState('film', 'Video unavailable', esc(e.message), `<a class="btn" href="#/">Go home</a>`);
    return;
  }
  document.title = `${v.title} - Hometube`;
  const slot = $('.player-slot'), main = $('.watch-main'), side = $('.watch-side');

  // up next
  let related = [];
  const loadRelated = api('GET', `/api/related/${id}`).then((r) => {
    related = r.videos;
    const auto = localStorage.getItem('ht-autoplay') !== '0';
    side.innerHTML = `<div class="up-next-h"><b>Up next</b><label class="toggle" id="autoTog">Autoplay <span class="switch ${auto ? 'on' : ''}"></span></label></div>
      <div class="list">${related.map((x) => row(x, { compact: true })).join('') || '<p class="muted">Download more videos to fill this space.</p>'}</div>`;
    $('#autoTog').onclick = () => {
      const on = localStorage.getItem('ht-autoplay') === '0';
      localStorage.setItem('ht-autoplay', on ? '1' : '0');
      $('#autoTog .switch').classList.toggle('on', on);
    };
  }).catch(() => {});

  // player or pending
  if (v.status === 'ready' && v.src) {
    const t = params.get('t');
    player = createPlayer(v, {
      resumeAt: t ? parseTs(t) || Number(t) : (v.resume_at > 10 && v.resume_at < v.duration - 15 ? v.resume_at : 0),
      getNext: () => related[0],
    });
    slot.innerHTML = ''; slot.appendChild(player.el);
    cleanup(() => { player?.destroy(); player = null; });
  } else {
    slot.innerHTML = `<div class="pending-box">${v.thumb ? `<img src="${esc(v.thumb)}" alt="">` : ''}<div>
      <h3>${v.status === 'error' ? 'This download failed' : 'This video is still downloading'}</h3>
      ${v.status === 'error' ? `<p style="opacity:.8;font-size:13px">${esc(v.error || '')}</p><button class="btn" data-retry="${v.id}" style="background:#fff;color:#000">${ic('retry')}Retry</button>` : jobBar(v)}
      </div></div>`;
    const onReady = (e) => { if (e.detail.id === v.id) route(); };
    document.addEventListener('job-ready', onReady);
    cleanup(() => document.removeEventListener('job-ready', onReady));
    pollJobs();
  }

  // info
  const uploaded = v.upload_date ? ytDate(v.upload_date) : '';
  main.innerHTML = `
    <h1 class="w-title">${esc(v.title)}</h1>
    <div class="w-bar">
      <div class="w-owner">
        <a href="#/channel/${encodeURIComponent(v.channel_id)}">${avatar(v.channel, 'md', v.channel_id)}</a>
        <div class="names"><a href="#/channel/${encodeURIComponent(v.channel_id)}">${esc(v.channel)}</a><small id="subCount">${plural(v.sub_count, 'subscriber')}</small></div>
        <button class="btn ${v.subscribed ? 'subbed' : 'primary'}" id="subBtn">${v.subscribed ? `${ic('bell')}Subscribed` : 'Subscribe'}</button>
      </div>
      <div class="w-actions">
        <div class="seg">
          <button class="btn ${v.my_like === 1 ? 'on' : ''}" id="likeBtn" title="I like this">${ic('like')}<span>${fmtNum(v.likes)}</span></button>
          <button class="btn ${v.my_like === -1 ? 'on' : ''}" id="dislikeBtn" title="I dislike this">${ic('dislike')}</button>
        </div>
        <button class="btn" id="shareBtn">${ic('share')}Share</button>
        <button class="btn ${v.watch_later ? 'on' : ''}" id="saveBtn">${ic('save')}${v.watch_later ? 'Saved' : 'Save'}</button>
        <button class="btn" id="moreBtn" aria-label="More actions" style="padding:0 10px">${ic('more')}</button>
      </div>
    </div>
    <div class="desc-box" id="descBox">
      <div class="stats">${plural(v.views, 'view')} · Added ${timeAgo(v.added_at)}${v.added_by_name ? ` by ${esc(v.added_by_name)}` : ''}${v.tags.slice(0, 3).map((t) => `<a class="tag" href="#/search?q=${encodeURIComponent(t)}">#${esc(t.replace(/\s+/g, ''))}</a>`).join('')}</div>
      <div class="body"><div class="dtext">${linkify(v.description) || '<span class="muted">No description.</span>'}</div><div class="src">${uploaded ? `Published ${uploaded}` : ''}${v.orig_views != null ? ` · ${fmtNum(v.orig_views)} views on YouTube` : ''}${v.height ? ` · ${v.height}p` : ''}${v.filesize ? ` · ${fmtBytes(v.filesize)}` : ''}</div>
      </div>
      <div class="more" id="descMore">…more</div>
    </div>
    <section class="comments" id="comments"></section>`;

  const descBox = $('#descBox');
  descBox.onclick = (e) => {
    const s = e.target.closest('[data-seek]');
    if (s) { e.preventDefault(); e.stopPropagation(); player?.seek(parseTs(s.dataset.seek)); scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (e.target.closest('a')) return;
    if (!descBox.classList.contains('open')) { descBox.classList.add('open'); $('#descMore').textContent = 'Show less'; }
    else if (e.target.id === 'descMore') { descBox.classList.remove('open'); $('#descMore').textContent = '…more'; }
  };

  $('#subBtn').onclick = async (e) => {
    if (!requireLogin(`Sign in to subscribe to ${v.channel}`)) return;
    const r = await api('POST', '/api/subscribe', { channel_id: v.channel_id, channel: v.channel, subscribe: !v.subscribed });
    v.subscribed = r.subscribed;
    e.currentTarget.className = `btn ${v.subscribed ? 'subbed' : 'primary'}`;
    e.currentTarget.innerHTML = v.subscribed ? `${ic('bell')}Subscribed` : 'Subscribe';
    $('#subCount').textContent = plural(r.sub_count, 'subscriber');
    await loadMe(); renderSidebar();
    toast(v.subscribed ? `Subscribed to ${v.channel}` : 'Subscription removed');
  };
  const doLike = async (val) => {
    if (!requireLogin('Sign in to let others know what you think')) return;
    const next = v.my_like === val ? 0 : val;
    const r = await api('POST', `/api/video/${v.id}/like`, { value: next });
    v.my_like = next;
    $('#likeBtn').classList.toggle('on', next === 1);
    $('#dislikeBtn').classList.toggle('on', next === -1);
    $('#likeBtn span').textContent = fmtNum(r.likes);
    const b = next === 1 ? $('#likeBtn') : next === -1 ? $('#dislikeBtn') : null;
    if (b) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    if (next === 1) toast('Added to Liked videos');
  };
  $('#likeBtn').onclick = () => doLike(1);
  $('#dislikeBtn').onclick = () => doLike(-1);
  $('#saveBtn').onclick = async (e) => {
    if (!requireLogin('Sign in to save videos for later')) return;
    const r = await api('POST', `/api/watchlater/${v.id}`);
    e.currentTarget.classList.toggle('on', r.watch_later);
    e.currentTarget.innerHTML = `${ic('save')}${r.watch_later ? 'Saved' : 'Save'}`;
    toast(r.watch_later ? 'Saved to Watch later' : 'Removed from Watch later');
  };
  $('#shareBtn').onclick = () => openShare(v);
  $('#moreBtn').onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    openMenu({ top: r.bottom + 6, right: Math.max(8, innerWidth - r.right) }, `
      ${v.status === 'ready' ? `<button class="menu-item" data-act="addpl">${ic('music')}Add to playlist</button>` : ''}
      ${v.src ? `<a class="menu-item" href="${esc(v.src)}" download="${esc(v.title.replace(/[\\/:*?"<>|]/g, '_'))}.mp4">${ic('download')}Download file</a>` : ''}
      ${v.yt_id ? `<a class="menu-item" href="https://www.youtube.com/watch?v=${esc(v.yt_id)}" target="_blank" rel="noopener">${ic('external')}Open original</a>` : ''}
      ${v.can_delete ? `<button class="menu-item" data-act="edit">${ic('edit')}Edit details</button>
      <div class="menu-sep"></div><button class="menu-item danger" data-act="del">${ic('trash')}Remove from Hometube</button>` : ''}`, {
      addpl: () => window.musicAddToPlaylist?.([{ ...v, audio: `/media/audio/${v.id}.m4a` }]),
      edit: () => editVideo(v),
      del: async () => {
        if (!confirm(`Remove “${v.title}” from Hometube? The file will be deleted from this server.`)) return;
        await api('DELETE', `/api/video/${v.id}`);
        toast('Video removed'); location.hash = '#/';
      },
    });
  };

  renderComments(v);
  await loadRelated;
}

function openShare(v) {
  const url = `${location.origin}/#/watch/${v.id}`;
  const m = openModal(`<h2>Share</h2><p class="sub">Opens on your own signed-in devices.</p>
    <div class="inline-form"><input class="input" id="shareUrl" readonly value="${esc(url)}"><button class="btn accent" id="copyBtn">Copy</button></div>
    <label class="toggle" style="margin-top:14px" id="atTog"><span class="switch"></span>Start at <b id="atTime">${fmtDur(player?.time() || 0)}</b></label>
    <div class="acts"><span></span><button class="btn ghost" data-do="close-modal">Done</button></div>`);
  let at = false;
  const upd = () => { $('#shareUrl', m).value = at ? `${url}?t=${Math.floor(player?.time() || 0)}` : url; };
  $('#atTog', m).onclick = () => { at = !at; $('#atTog .switch', m).classList.toggle('on', at); upd(); };
  $('#copyBtn', m).onclick = () => copyText($('#shareUrl', m).value).then(() => { toast('Link copied'); closeModal(); });
  $('#shareUrl', m).onclick = (e) => e.target.select();
}
window.closeModal = closeModal;

function editVideo(v) {
  const m = openModal(`<h2>Edit details</h2>
    <label class="field-lbl">Title</label><input class="input" id="eTitle" maxlength="200" value="${esc(v.title)}">
    <label class="field-lbl">Description</label><textarea class="input" id="eDesc" rows="6">${esc(v.description)}</textarea>
    <div class="form-err" id="eErr"></div>
    <div class="acts"><button class="btn ghost" data-do="close-modal">Cancel</button><button class="btn accent" id="eSave">Save</button></div>`);
  $('#eSave', m).onclick = async () => {
    try {
      await api('PATCH', `/api/video/${v.id}`, { title: $('#eTitle', m).value, description: $('#eDesc', m).value });
      closeModal(); toast('Changes saved'); route();
    } catch (e) { $('#eErr', m).textContent = e.message; }
  };
}

async function renderComments(v) {
  const el = $('#comments');
  let sort = 'newest';
  const draw = async () => {
    const { comments } = await api('GET', `/api/video/${v.id}/comments?sort=${sort}`);
    if (!el.isConnected) return;
    el.innerHTML = `
      <div class="comments-h"><h3>${plural(comments.length, 'Comment')}</h3>
        <button class="btn ghost sm" id="cSort">${ic('sort')}${sort === 'newest' ? 'Newest first' : 'Oldest first'}</button></div>
      <div class="c-new">
        ${S.me ? avatar(S.me.display_name, 'md', S.me.username) : `<span class="avatar md" style="background:var(--chip);color:var(--text-2)">${ic('user')}</span>`}
        <div class="field"><textarea id="cText" rows="1" placeholder="Add a comment…"></textarea>
        <div class="acts" id="cActs" hidden><button class="btn ghost" id="cCancel">Cancel</button><button class="btn blue" id="cPost" disabled>Comment</button></div></div>
      </div>
      ${comments.map((c) => `<div class="comment" data-cid="${c.id}">
        <a href="#/channel/${encodeURIComponent('user:' + c.username.toLowerCase())}">${avatar(c.display_name, 'md', c.username)}</a>
        <div class="c-body"><div class="c-head"><b>@${esc(c.username)}</b><span>${timeAgo(c.created)}</span></div>
        <div class="c-text">${linkify(c.text)}</div></div>
        ${c.mine ? `<button class="icon-btn c-del" data-cdel="${c.id}" aria-label="Delete comment">${ic('trash')}</button>` : ''}
      </div>`).join('')}`;
    const ta = $('#cText'), post = $('#cPost');
    ta.onfocus = () => { if (!requireLogin('Sign in to comment')) { ta.blur(); return; } $('#cActs').hidden = false; };
    ta.oninput = () => { post.disabled = !ta.value.trim(); ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    $('#cCancel').onclick = () => { ta.value = ''; $('#cActs').hidden = true; post.disabled = true; ta.style.height = ''; };
    post.onclick = async () => {
      post.disabled = true;
      try { await api('POST', `/api/video/${v.id}/comments`, { text: ta.value }); draw(); } catch (e) { toast(e.message); post.disabled = false; }
    };
    ta.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !post.disabled) post.click(); };
    $('#cSort').onclick = () => { sort = sort === 'newest' ? 'oldest' : 'newest'; draw(); };
    el.onclick = async (e) => {
      const d = e.target.closest('[data-cdel]'); if (!d) return;
      await api('DELETE', `/api/comment/${d.dataset.cdel}`); draw();
    };
  };
  draw();
}

/* ---------- player ---------- */
function createPlayer(v, { resumeAt = 0, getNext }) {
  const el = document.createElement('div');
  el.className = 'player loading';
  el.tabIndex = 0;
  el.innerHTML = `
    <video playsinline preload="metadata" ${v.thumb ? `poster="${esc(v.thumb)}"` : ''} src="${esc(v.src)}"></video>
    <div class="p-title">${esc(v.title)}</div>
    <div class="p-spin"></div>
    <div class="p-center"></div>
    <div class="p-seek-ind l">« 10s</div><div class="p-seek-ind r">10s »</div>
    <div class="p-big-play"></div>
    <div class="p-grad"></div>
    <div class="p-ui">
      <div class="p-bar"><div class="p-track"><div class="p-buf"></div><div class="p-hover"></div><div class="p-played"></div><div class="p-knob"></div></div><div class="p-tip">0:00</div></div>
      <div class="p-row">
        <button class="p-btn big" data-c="play" aria-label="Play (k)">${ic('play')}</button>
        <button class="p-btn" data-c="next" aria-label="Next (Shift+N)">${ic('next')}</button>
        <div class="p-vol"><button class="p-btn" data-c="mute" aria-label="Mute (m)">${ic('vol')}</button><div class="p-vol-slider"><input type="range" min="0" max="1" step="0.02" aria-label="Volume"></div></div>
        <div class="p-time"><b class="cur">0:00</b> <span>/ ${fmtDur(v.duration)}</span></div>
        <div class="p-spacer"></div>
        <button class="p-btn" data-c="speed" aria-label="Playback speed"><span class="p-speed-lbl">1×</span></button>
        <button class="p-btn" data-c="theater" aria-label="Theater mode (t)">${ic('theater')}</button>
        <button class="p-btn" data-c="fs" aria-label="Full screen (f)">${ic('fs')}</button>
      </div>
    </div>`;
  const vid = $('video', el), bar = $('.p-bar', el), played = $('.p-played', el), buf = $('.p-buf', el), knob = $('.p-knob', el),
    tip = $('.p-tip', el), hov = $('.p-hover', el), cur = $('.cur', el), vol = $('.p-vol input', el), center = $('.p-center', el);
  const btn = (c) => $(`[data-c="${c}"]`, el);
  let viewed = false, hideT = null, saveT = null, endT = null, dragging = false, destroyed = false;

  // volume persistence
  vid.volume = Number(localStorage.getItem('ht-vol') ?? 1);
  vid.muted = localStorage.getItem('ht-muted') === '1';
  vid.playbackRate = 1;
  const updVol = () => {
    vol.value = vid.muted ? 0 : vid.volume;
    btn('mute').innerHTML = ic(vid.muted || vid.volume === 0 ? 'mute' : vid.volume < 0.5 ? 'vollow' : 'vol');
    localStorage.setItem('ht-vol', vid.volume); localStorage.setItem('ht-muted', vid.muted ? '1' : '0');
  };
  updVol();
  vid.addEventListener('volumechange', updVol);
  vol.addEventListener('input', () => { vid.volume = Number(vol.value); vid.muted = vid.volume === 0; });

  const flash = (icon) => { center.innerHTML = ic(icon); center.classList.remove('flash'); void center.offsetWidth; center.classList.add('flash'); };
  const toggle = () => { if (vid.paused || vid.ended) vid.play().catch(() => {}); else vid.pause(); };
  const seek = (t) => { vid.currentTime = Math.max(0, Math.min(t, (vid.duration || v.duration) - 0.1)); };
  const skip = (d) => {
    seek(vid.currentTime + d);
    const ind = $(`.p-seek-ind.${d < 0 ? 'l' : 'r'}`, el);
    ind.textContent = d < 0 ? `« ${-d}s` : `${d}s »`;
    ind.classList.remove('flash'); void ind.offsetWidth; ind.classList.add('flash');
  };
  const isFs = () => (document.fullscreenElement || document.webkitFullscreenElement) === el;
  const fs = () => {
    if (isFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else if (el.requestFullscreen) el.requestFullscreen().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else if (vid.webkitEnterFullscreen) vid.webkitEnterFullscreen();
  };
  const theater = () => {
    document.body.classList.toggle('theater');
    localStorage.setItem('ht-theater', document.body.classList.contains('theater') ? '1' : '0');
  };
  const goNext = () => { const n = getNext?.(); if (n) location.hash = `#/watch/${n.id}`; };

  const showUi = () => {
    el.classList.remove('hide-ui');
    clearTimeout(hideT);
    if (!vid.paused && !$('.p-menu', el)) hideT = setTimeout(() => el.classList.add('hide-ui'), 2600);
  };

  vid.addEventListener('play', () => { btn('play').innerHTML = ic('pause'); el.classList.remove('ended'); showUi(); });
  vid.addEventListener('pause', () => { btn('play').innerHTML = ic('play'); showUi(); saveProgress(); });
  vid.addEventListener('waiting', () => el.classList.add('loading'));
  vid.addEventListener('canplay', () => el.classList.remove('loading'));
  vid.addEventListener('playing', () => {
    el.classList.remove('loading');
    if (!viewed) { viewed = true; api('POST', `/api/video/${v.id}/view`).catch(() => {}); }
  });
  vid.addEventListener('loadedmetadata', () => {
    if (resumeAt) { vid.currentTime = resumeAt; if (resumeAt > 5) toast(`Resumed from ${fmtDur(resumeAt)}`, { label: 'Start over', onClick: () => seek(0) }); }
    vid.play().catch(() => { el.classList.remove('loading'); });
  });
  const pct = () => (vid.duration ? vid.currentTime / vid.duration : 0) * 100;
  const updTime = () => {
    if (!dragging) { played.style.width = pct() + '%'; knob.style.left = pct() + '%'; }
    cur.textContent = fmtDur(vid.currentTime);
  };
  vid.addEventListener('timeupdate', updTime);
  vid.addEventListener('progress', () => {
    if (vid.buffered.length && vid.duration) buf.style.width = (vid.buffered.end(vid.buffered.length - 1) / vid.duration) * 100 + '%';
  });
  vid.addEventListener('ended', () => {
    saveProgress(0);
    el.classList.add('ended'); el.classList.remove('hide-ui');
    const n = getNext?.();
    const auto = localStorage.getItem('ht-autoplay') !== '0';
    const big = $('.p-big-play', el);
    if (n && auto) {
      let s = 6;
      big.innerHTML = `<div class="p-next-card"><small>Up next in <b id="nCount">${s}</b></small><div class="t">${esc(n.title)}</div>
        <div class="acts"><button class="btn" id="nCancel">Cancel</button><button class="btn primary" id="nGo">Play now</button></div></div>`;
      endT = setInterval(() => { s--; const c = $('#nCount', el); if (c) c.textContent = s; if (s <= 0) { clearInterval(endT); goNext(); } }, 1000);
      $('#nCancel', el).onclick = (e) => { e.stopPropagation(); clearInterval(endT); big.innerHTML = `<button class="p-btn" style="width:72px;height:72px" id="rp">${ic('replay')}</button>`; $('#rp', el).onclick = () => { seek(0); vid.play(); }; };
      $('#nGo', el).onclick = (e) => { e.stopPropagation(); clearInterval(endT); goNext(); };
    } else {
      big.innerHTML = `<button class="p-btn" style="width:72px;height:72px" id="rp">${ic('replay')}</button>`;
      $('#rp', el).onclick = () => { seek(0); vid.play(); };
    }
  });

  // progress saving
  const saveProgress = (pos) => {
    if (!S.me) return;
    const p = pos ?? vid.currentTime;
    const body = JSON.stringify({ position: p });
    if (navigator.sendBeacon) navigator.sendBeacon(`/api/video/${v.id}/progress`, new Blob([body], { type: 'application/json' }));
    else api('POST', `/api/video/${v.id}/progress`, { position: p }).catch(() => {});
  };
  saveT = setInterval(() => { if (!vid.paused) saveProgress(); }, 10000);
  const onUnload = () => saveProgress();
  addEventListener('pagehide', onUnload);

  // scrubbing
  const posFromEvent = (e) => {
    const r = $('.p-track', el).getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };
  bar.addEventListener('pointermove', (e) => {
    const p = posFromEvent(e);
    hov.style.width = p * 100 + '%';
    tip.style.left = Math.max(24, Math.min(bar.clientWidth - 24, p * bar.clientWidth)) + 'px';
    tip.textContent = fmtDur(p * (vid.duration || v.duration));
    if (dragging) { played.style.width = p * 100 + '%'; knob.style.left = p * 100 + '%'; }
  });
  bar.addEventListener('pointerdown', (e) => {
    dragging = true; bar.classList.add('drag'); bar.setPointerCapture(e.pointerId);
    const p = posFromEvent(e); played.style.width = p * 100 + '%'; knob.style.left = p * 100 + '%';
  });
  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false; bar.classList.remove('drag');
    seek(posFromEvent(e) * (vid.duration || v.duration));
  };
  bar.addEventListener('pointerup', endDrag);
  bar.addEventListener('pointercancel', () => { dragging = false; bar.classList.remove('drag'); });

  // controls
  const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]');
    if (b) {
      e.stopPropagation();
      const c = b.dataset.c;
      if (c === 'play') toggle();
      else if (c === 'next') goNext();
      else if (c === 'mute') {
        if (vid.muted || vid.volume === 0) { vid.muted = false; if (vid.volume === 0) vid.volume = 0.5; } else vid.muted = true;
      }
      else if (c === 'fs') fs();
      else if (c === 'theater') theater();
      else if (c === 'speed') {
        const ex = $('.p-menu', el);
        if (ex) { ex.remove(); return; }
        const m = document.createElement('div');
        m.className = 'p-menu';
        m.innerHTML = `<div class="hd">Playback speed</div>` + speeds.map((s) => `<button data-sp="${s}" class="${vid.playbackRate === s ? 'sel' : ''}">${s === 1 ? 'Normal' : s + '×'}</button>`).join('');
        el.appendChild(m);
        m.onclick = (ev) => {
          ev.stopPropagation();
          const sp = ev.target.closest('[data-sp]'); if (!sp) return;
          vid.playbackRate = Number(sp.dataset.sp);
          $('.p-speed-lbl', el).textContent = vid.playbackRate + '×';
          m.remove();
        };
      }
      return;
    }
    if (e.target.closest('.p-ui, .p-menu, .p-next-card, .p-big-play button')) return;
    $('.p-menu', el)?.remove();
    if (e.pointerType === 'touch' || matchMedia('(hover: none)').matches) return; // handled by touch logic
    toggle(); flash(vid.paused ? 'pause' : 'play');
  });
  el.addEventListener('dblclick', (e) => { if (!e.target.closest('.p-ui') && matchMedia('(hover: hover)').matches) fs(); });

  // touch: tap toggles UI; double-tap sides to seek
  let lastTap = 0, tapT = null;
  el.addEventListener('touchend', (e) => {
    if (e.target.closest('.p-ui, .p-menu, .p-next-card, .p-big-play')) return;
    const now = Date.now();
    const x = e.changedTouches[0].clientX - el.getBoundingClientRect().left;
    if (now - lastTap < 300) {
      clearTimeout(tapT);
      const third = el.clientWidth / 3;
      if (x < third) skip(-10); else if (x > third * 2) skip(10); else { toggle(); flash(vid.paused ? 'pause' : 'play'); }
      lastTap = 0;
    } else {
      lastTap = now;
      tapT = setTimeout(() => {
        if (el.classList.contains('hide-ui') || vid.paused) { showUi(); if (vid.paused) { toggle(); } }
        else el.classList.add('hide-ui');
      }, 280);
    }
  }, { passive: true });

  el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') showUi(); });
  el.addEventListener('mouseleave', () => { if (!vid.paused) el.classList.add('hide-ui'); });
  const onFs = () => { el.classList.toggle('fs', isFs()); btn('fs').innerHTML = ic(isFs() ? 'fsx' : 'fs'); };
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);

  // keyboard
  const onKey = (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if ($('#modal').children.length) return;
    const k = e.key;
    const handled = () => { e.preventDefault(); showUi(); };
    if (k === ' ' || k === 'k' || k === 'K') { handled(); toggle(); flash(vid.paused ? 'pause' : 'play'); }
    else if (k === 'j' || k === 'J') { handled(); skip(-10); }
    else if (k === 'l' || k === 'L') { handled(); skip(10); }
    else if (k === 'ArrowLeft') { handled(); skip(-5); }
    else if (k === 'ArrowRight') { handled(); skip(5); }
    else if (k === 'ArrowUp') { handled(); vid.muted = false; vid.volume = Math.min(1, vid.volume + 0.05); }
    else if (k === 'ArrowDown') { handled(); vid.volume = Math.max(0, vid.volume - 0.05); }
    else if (k === 'm' || k === 'M') { handled(); vid.muted = !vid.muted; }
    else if (k === 'f' || k === 'F') { handled(); fs(); }
    else if (k === 't' || k === 'T') { handled(); theater(); }
    else if (k === 'N' && e.shiftKey) { handled(); goNext(); }
    else if (k === '>' || k === '<') {
      handled();
      const i = speeds.indexOf(vid.playbackRate);
      vid.playbackRate = speeds[Math.max(0, Math.min(speeds.length - 1, (i < 0 ? 3 : i) + (k === '>' ? 1 : -1)))];
      $('.p-speed-lbl', el).textContent = vid.playbackRate + '×';
      toast(`Speed ${vid.playbackRate}×`);
    } else if (/^[0-9]$/.test(k)) { handled(); seek((Number(k) / 10) * (vid.duration || v.duration)); }
  };
  document.addEventListener('keydown', onKey);

  // media session
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: v.title, artist: v.channel, album: 'Hometube', artwork: v.thumb ? [{ src: v.thumb, sizes: '1280x720', type: 'image/jpeg' }] : [] });
    navigator.mediaSession.setActionHandler('seekbackward', () => skip(-10));
    navigator.mediaSession.setActionHandler('seekforward', () => skip(10));
    navigator.mediaSession.setActionHandler('nexttrack', () => goNext());
  }

  return {
    el,
    seek: (t) => { seek(t); vid.play().catch(() => {}); },
    time: () => vid.currentTime,
    destroy() {
      if (destroyed) return; destroyed = true;
      saveProgress();
      clearInterval(saveT); clearInterval(endT); clearTimeout(hideT);
      removeEventListener('pagehide', onUnload);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
      vid.pause(); vid.removeAttribute('src'); vid.load();
    },
  };
}

/* ---------- channel ---------- */
async function pageChannel(chId, params) {
  let c;
  try { c = await api('GET', `/api/channel/${encodeURIComponent(chId)}`); } catch (e) {
    app.innerHTML = emptyState('userc', 'Channel not found', esc(e.message)); return;
  }
  document.title = `${c.channel} - Hometube`;
  const tab = params.get('tab') || 'videos';
  const h = hue(c.channel_id);
  const isMe = S.me && S.me.channel_id === c.channel_id;
  let vids = [...c.videos];
  if (tab === 'popular') vids.sort((a, b) => b.views - a.views);
  if (tab === 'oldest') vids.reverse();
  const base = `#/channel/${encodeURIComponent(chId)}`;
  app.innerHTML = `<div class="page narrow" style="max-width:1500px">
    <div class="chan-banner" style="background:linear-gradient(120deg,hsl(${h} 45% 30%),hsl(${(h + 50) % 360} 55% 45%) 60%,hsl(${(h + 90) % 360} 50% 55%))"></div>
    <div class="chan-head">${avatar(c.channel, 'xl', c.channel_id)}
      <div><h1>${esc(c.channel)}</h1>
      <p>${c.channel_id.startsWith('user:') ? `@${esc(c.channel_id.slice(5))} · ` : ''}${plural(c.sub_count, 'subscriber')} · ${plural(c.videos.length, 'video')} · ${plural(c.total_views, 'view')}</p>
      ${c.bio ? `<p>${esc(c.bio)}</p>` : ''}
      ${isMe ? `<a class="btn" href="#/settings">${ic('edit')}Customize channel</a> <a class="btn" href="#/downloads">${ic('upload')}Upload video</a>`
      : `<button class="btn ${c.subscribed ? 'subbed' : 'primary'}" id="cSub">${c.subscribed ? `${ic('bell')}Subscribed` : 'Subscribe'}</button>`}
      </div></div>
    <div class="tabs">
      <a class="tab ${tab === 'videos' ? 'on' : ''}" href="${base}">Latest</a>
      <a class="tab ${tab === 'popular' ? 'on' : ''}" href="${base}?tab=popular">Popular</a>
      <a class="tab ${tab === 'oldest' ? 'on' : ''}" href="${base}?tab=oldest">Oldest</a>
    </div>
    ${vids.length ? `<div class="grid">${vids.map((v) => card(v, { noAvatar: true })).join('')}</div>`
      : emptyState('film', 'No videos yet', isMe ? 'Upload a video and it will show up here.' : 'Nothing from this channel has been downloaded yet.')}
  </div>`;
  const sb = $('#cSub');
  if (sb) sb.onclick = async () => {
    if (!requireLogin(`Sign in to subscribe to ${c.channel}`)) return;
    const r = await api('POST', '/api/subscribe', { channel_id: c.channel_id, channel: c.channel, subscribe: !c.subscribed });
    c.subscribed = r.subscribed;
    sb.className = `btn ${c.subscribed ? 'subbed' : 'primary'}`;
    sb.innerHTML = c.subscribed ? `${ic('bell')}Subscribed` : 'Subscribe';
    await loadMe(); renderSidebar();
  };
}

/* ---------- library pages ---------- */
function signInWall() { showLogin(); }

async function pageSubs() {
  if (!S.me) return signInWall('subs', "Don't miss new videos", 'Sign in to see updates from your favourite channels.');
  app.innerHTML = `<div class="page">${skeletonGrid(8)}</div>`;
  const { videos, channels } = await api('GET', '/api/feed/subscriptions');
  app.innerHTML = `<div class="page">
    ${channels.length ? `<div class="chips" style="margin-bottom:24px">${channels.map((c) => `<a class="chip" style="gap:8px;text-transform:none" href="#/channel/${encodeURIComponent(c.channel_id)}">${avatar(c.channel, 'sm', c.channel_id)}${esc(c.channel)}</a>`).join('')}</div>` : ''}
    <div class="page-title">Latest</div>
    ${videos.length ? `<div class="grid">${videos.map((v) => card(v)).join('')}</div>`
      : emptyState('subs', 'No subscriptions yet', 'Hit Subscribe under any video and new downloads from that channel will appear here.')}
  </div>`;
}

async function pageList(kind) {
  const conf = {
    history: { title: 'Watch history', icon: 'history', ep: '/api/history', empty: 'Videos you watch will show up here.' },
    liked: { title: 'Liked videos', icon: 'like', ep: '/api/liked', empty: 'Tap the thumbs-up on a video to save it here.' },
    later: { title: 'Watch later', icon: 'clock', ep: '/api/watchlater', empty: 'Save videos to watch later and they will appear here.' },
  }[kind];
  if (!S.me) return signInWall(conf.icon, conf.title, 'Sign in to keep track of what you watch.');
  app.innerHTML = `<div class="page narrow"><div class="page-title">${conf.title}</div>${skeletonGrid(4)}</div>`;
  const { videos } = await api('GET', conf.ep);
  app.innerHTML = `<div class="page narrow">
    <div class="page-title">${conf.title}<span class="spacer"></span>
      ${kind === 'history' && videos.length ? `<button class="btn" id="clearHist">${ic('trash')}Clear all history</button>` : ''}</div>
    ${videos.length ? `<div class="list">${videos.map((v) => row(v, { position: v.position, removable: kind !== 'liked' })).join('')}</div>`
      : emptyState(conf.icon, `No ${conf.title.toLowerCase()}`, conf.empty)}
  </div>`;
  $('#clearHist')?.addEventListener('click', async () => {
    if (!confirm('Clear your entire watch history?')) return;
    await api('DELETE', '/api/history'); route();
  });
  app.onclick = async (e) => {
    const r = e.target.closest('[data-remove]'); if (!r) return;
    e.preventDefault();
    if (kind === 'history') await api('DELETE', `/api/history/${r.dataset.remove}`);
    else await api('POST', `/api/watchlater/${r.dataset.remove}`);
    r.closest('.row').remove();
  };
  cleanup(() => { app.onclick = null; });
}

/* ---------- downloads ---------- */
async function pageDownloads() {
  document.title = 'Downloads - Hometube';
  app.innerHTML = `<div class="page narrow">
    <div class="page-title">Add videos</div>
    <div class="add-panel">
      <div class="panel">
        <h3>${ic('link')}From YouTube</h3>
        <p class="hint">Paste a link — the video is saved on this server so every device on your network can watch it.</p>
        <form class="inline-form" id="urlForm"><input class="input" id="urlIn" placeholder="https://www.youtube.com/watch?v=…" inputmode="url" autocapitalize="off" spellcheck="false"><button class="btn accent">${ic('download')}Download</button></form>
        <p class="hint" style="margin:12px 0 0">Tip: you can also just search above and hit <b>Download</b> on any YouTube result.</p>
      </div>
      <div class="panel">
        <h3>${ic('upload')}Upload from this device</h3>
        <p class="hint">MP4, WebM, MOV or MKV. It will appear on your channel.</p>
        <label class="drop" id="drop"><input type="file" id="fileIn" accept="video/*,.mkv">${ic('upload')}<br><b>Choose a file</b> or drop it here</label>
        <div id="upForm" hidden>
          <label class="field-lbl">Title</label><input class="input" id="upTitle" maxlength="200">
          <label class="field-lbl">Description</label><textarea class="input" id="upDesc" rows="3"></textarea>
          <div class="dl-state" id="upProg" hidden><div class="prog"><i></i></div><small class="muted" id="upLbl"></small></div>
          <div class="acts" style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn ghost" id="upCancel">Cancel</button><button class="btn accent" id="upGo">${ic('upload')}Upload</button></div>
        </div>
      </div>
    </div>
    <div class="stat-row" id="stats"></div>
    <div class="section-h">In progress</div>
    <div id="activeList"><p class="muted">Loading…</p></div>
    <div class="section-h">Recently added</div>
    <div id="recentList"></div>
  </div>`;

  $('#urlForm').onsubmit = async (e) => {
    e.preventDefault();
    const url = $('#urlIn').value.trim();
    if (!url) return;
    const v = await startDownload({ url }, $('#urlForm button'));
    $('#urlForm button').disabled = false;
    if (v) { $('#urlIn').value = ''; sig = ''; pollJobs(); }
  };

  // uploads
  let file = null, xhr = null;
  const drop = $('#drop');
  const pick = (f) => {
    if (!f) return;
    if (!requireLogin('Sign in to upload videos')) return;
    file = f;
    drop.hidden = true; $('#upForm').hidden = false;
    $('#upTitle').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    $('#upLbl').textContent = `${f.name} · ${fmtBytes(f.size)}`;
  };
  $('#fileIn').onchange = (e) => pick(e.target.files[0]);
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); pick(e.dataTransfer.files[0]); };
  $('#upCancel').onclick = () => { xhr?.abort(); file = null; drop.hidden = false; $('#upForm').hidden = true; $('#upProg').hidden = true; $('#fileIn').value = ''; $('#upGo').disabled = false; };
  $('#upGo').onclick = () => {
    if (!file) return;
    const qs = new URLSearchParams({ filename: file.name, title: $('#upTitle').value, description: $('#upDesc').value });
    xhr = new XMLHttpRequest();
    xhr.open('PUT', `/api/upload?${qs}`);
    $('#upProg').hidden = false; $('#upGo').disabled = true;
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const p = (e.loaded / e.total) * 100;
      $('#upProg i').style.width = p + '%';
      $('#upLbl').textContent = `Uploading ${Math.round(p)}% · ${fmtBytes(e.loaded)} of ${fmtBytes(e.total)}`;
    };
    xhr.onload = () => {
      let r = {}; try { r = JSON.parse(xhr.responseText); } catch { /* */ }
      if (xhr.status >= 400) { toast(r.error || 'Upload failed'); $('#upGo').disabled = false; return; }
      toast('Upload complete — processing', { label: 'Watch', href: `#/watch/${r.video.id}` });
      $('#upCancel').click(); sig = ''; pollJobs();
    };
    xhr.onerror = () => { toast('Upload failed'); $('#upGo').disabled = false; };
    xhr.send(file);
  };
  cleanup(() => xhr?.abort());

  let sig = '';
  const onJobs = (e) => {
    const d = e.detail;
    $('#stats').innerHTML = `
      <div class="stat"><b>${fmtNum(d.library_count)}</b><small>videos in library</small></div>
      <div class="stat"><b>${fmtBytes(d.library_bytes)}</b><small>used by videos</small></div>
      <div class="stat"><b>${fmtBytes(d.disk_free)}</b><small>free on this server</small></div>
`;
    const nsig = d.active.map((v) => v.id + v.status + (v.thumb || '') + v.title).join('|') + '#' + d.recent.map((v) => v.id).join();
    if (nsig === sig) return;
    sig = nsig;
    $('#activeList').innerHTML = d.active.length ? d.active.map((v) => `
      <div class="job"><a class="thumb" href="#/watch/${v.id}">${v.thumb ? `<img src="${esc(v.thumb)}" alt="" referrerpolicy="no-referrer">` : ''}</a>
        <div class="info"><div class="t">${esc(v.title)}</div><div class="v-sub">${esc(v.channel)}</div>
          ${v.status === 'error' ? `<div class="err">${esc(v.error || 'Unknown error')}</div>` : jobBar(v)}
        </div>
        ${v.status === 'error' ? `<button class="btn sm" data-retry="${v.id}">${ic('retry')}Retry</button>` : ''}
        <button class="icon-btn" data-cancel="${v.id}" title="${v.status === 'error' ? 'Dismiss' : 'Cancel'}" aria-label="Cancel">${ic('x')}</button>
      </div>`).join('') : `<p class="muted" style="padding:4px 0 8px">Nothing downloading right now.</p>`;
    $('#recentList').innerHTML = d.recent.length ? `<div class="grid">${d.recent.map((v) => card(v)).join('')}</div>` : '<p class="muted">Nothing yet.</p>';
  };
  document.addEventListener('jobs', onJobs);
  cleanup(() => document.removeEventListener('jobs', onJobs));
  $('#activeList').onclick = async (e) => {
    const c = e.target.closest('[data-cancel]'); if (!c) return;
    if (!requireLogin()) return;
    try { await api('DELETE', `/api/video/${c.dataset.cancel}`); sig = ''; pollJobs(); } catch (err) { toast(err.message); }
  };
  pollJobs();
}

/* ---------- settings ---------- */
async function pageSettings() {
  if (!S.me) return signInWall('settings', 'Settings', 'Sign in to manage your account.');
  app.innerHTML = `<div class="page narrow" style="max-width:640px">
    <div class="page-title">Settings</div>
    <div class="panel">
      <h3>${ic('userc')}Your channel</h3>
      <label class="field-lbl">Name</label><input class="input" id="sDisp" maxlength="50" value="${esc(S.me.display_name)}">
      <label class="field-lbl">About</label><textarea class="input" id="sBio" rows="3" maxlength="1000">${esc(S.me.bio)}</textarea>
      <div class="form-err" id="sErr1"></div>
      <div style="display:flex;justify-content:flex-end"><button class="btn accent" id="sSave">Save</button></div>
    </div>
    <div class="panel" style="margin-top:16px">
      <h3>${ic('settings')}Password</h3>
      <label class="field-lbl">Current password</label><input class="input" type="password" id="sOld" autocomplete="current-password">
      <label class="field-lbl">New password <small class="muted">(at least 12 characters)</small></label><input class="input" type="password" id="sNew" autocomplete="new-password" minlength="12" maxlength="1024">
      <div class="form-err" id="sErr2"></div>
      <p class="hint">Changing it signs out every other device.</p>
      <div style="display:flex;justify-content:flex-end"><button class="btn" id="sPw">Change password</button></div>
    </div>
    <div class="panel" style="margin-top:16px">
      <h3>${ic('logout')}Sessions</h3>
      <p class="hint">Lost a device? Sign out everywhere, including here.</p>
      <div style="display:flex;justify-content:flex-end"><button class="btn" id="sOutAll">Sign out everywhere</button></div>
    </div>
    <div class="panel" style="margin-top:16px">
      <h3>${ic('sun')}Appearance</h3>
      <div style="display:flex;gap:8px;margin-top:10px">
        <button class="btn ${document.documentElement.dataset.theme === 'dark' ? 'primary' : ''}" data-th="dark">${ic('moon')}Dark</button>
        <button class="btn ${document.documentElement.dataset.theme === 'light' ? 'primary' : ''}" data-th="light">${ic('sun')}Light</button>
      </div>
    </div>
  </div>`;
  $('#sSave').onclick = async () => {
    try {
      const r = await api('PATCH', '/api/me', { display_name: $('#sDisp').value, bio: $('#sBio').value });
      S.me = r.user; refreshChrome(); toast('Saved');
    } catch (e) { $('#sErr1').textContent = e.message; }
  };
  $('#sPw').onclick = async () => {
    try {
      await api('PATCH', '/api/me', { password: $('#sOld').value, new_password: $('#sNew').value });
      $('#sOld').value = $('#sNew').value = ''; $('#sErr2').textContent = ''; toast('Password changed. Other devices were signed out.');
    } catch (e) { $('#sErr2').textContent = e.message; }
  };
  $('#sOutAll').onclick = async () => {
    if (!confirm('Sign out on every device, including this one?')) return;
    try { await api('POST', '/api/logout-all'); } finally { location.reload(); }
  };
  $$('[data-th]').forEach((b) => b.onclick = () => {
    if (document.documentElement.dataset.theme !== b.dataset.th) toggleTheme();
    pageSettings();
  });
}

/* ==========================================================================
   Router
   ========================================================================== */
async function route() {
  S.pageCleanup.splice(0).forEach((fn) => { try { fn(); } catch { /* */ } });
  closeMenu();
  document.body.classList.remove('watch', 'drawer', 'theater', 'searching');
  app.onclick = null;
  const hash = location.hash.slice(1) || '/';
  const [path, qs] = hash.split('?');
  const params = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] !== 'search') { $('#searchInput').value = ''; $('#searchClear').hidden = true; }
  document.title = 'Hometube';
  renderSidebar();
  scrollTo(0, 0);
  try {
    switch (parts[0]) {
      case undefined: await pageHome(params); break;
      case 'watch': await pageWatch(parts[1], params); break;
      case 'search': await pageSearch(params); break;
      case 'channel': await pageChannel(parts.slice(1).join('/'), params); break;
      case 'subs': await pageSubs(); break;
      case 'history': await pageList('history'); break;
      case 'liked': await pageList('liked'); break;
      case 'later': await pageList('later'); break;
      case 'downloads': await pageDownloads(); break;
      case 'music': await pageMusic(parts.slice(1), params); break;
      case 'settings': await pageSettings(); break;
      case 'login': location.replace('#/'); break;
      default: app.innerHTML = emptyState('film', 'Page not found', 'That page does not exist.', '<a class="btn" href="#/">Go home</a>');
    }
  } catch (e) {
    console.error(e);
    if (!S.me) return;   // session ended mid-page: the sign-in gate is showing
    app.innerHTML = emptyState('film', 'Something went wrong', esc(e.message), '<button class="btn" data-do="retry-route">Try again</button>');
  }
}
window.route = route;

(async function boot() {
  initChrome();
  await loadMe();
  if (!S.me) { showLogin(); return; }   // nothing else loads until signed in
  S.info = await api('GET', '/api/info').catch(() => null);
  refreshChrome();
  addEventListener('hashchange', route);
  route();
  pollJobs();
})();

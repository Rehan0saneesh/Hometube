/* ==========================================================================
   Hometube Music — an Apple Music–style player for songs downloaded from YouTube.
   Loaded after app.js and uses its helpers (ic, api, esc, $, $$, openMenu, …).
   ========================================================================== */
'use strict';

Object.assign(ICONS, {
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  repeat1: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/><path d="M11 10.5 12.5 9.5V15"/>',
  prev: '<path d="M19 4.6v14.8a.8.8 0 0 1-1.2.7L7.2 12.7a.8.8 0 0 1 0-1.4l10.6-7.4a.8.8 0 0 1 1.2.7z"/><rect x="4" y="4" width="2.5" height="16" rx="1"/>',
  queue: '<path d="M3 6h13M3 12h13M3 18h8"/><path d="M16 15v6l5-3z"/>',
  chevdown: '<path d="m6 9 6 6 6-6"/>',
  chevright: '<path d="m9 6 6 6-6 6"/>',
  grip: '<path d="M4 9h16M4 15h16"/>',
  playnext: '<path d="M3 6h11M3 12h8M3 18h11"/><path d="m17 9 4 3-4 3z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
  note: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  spotify: '<circle cx="12" cy="12" r="9.5"/><path d="M7.2 9.6c3.2-1 6.8-.7 9.6.9M7.8 12.7c2.6-.7 5.5-.4 7.7.8M8.5 15.6c2-.5 4.2-.3 5.9.6"/>',
  recent: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 7v5l3 2"/>',
  lyrics: '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3 20.5l1.4-5A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.5 13.2c0-2 .7-3.1 2.2-3.6M12.8 13.2c0-2 .7-3.1 2.2-3.6"/>',
});
FILLED.add('prev');

/* ---------- state ---------- */
const DEFAULT_PAL = [[352, .9, .55], [280, .75, .45], [322, .8, .5], [24, .9, .52]];
const MX = {
  audio: new Audio(),
  queue: [],          // tracks (null = removed from queue)
  order: [],          // play order: indices into queue
  pos: -1,            // position in order
  shuffle: false,
  repeat: 'off',      // off | all | one
  from: '',           // "Playing from …" label
  scope: localStorage.getItem('ht-music-scope') || 'music',
  npOpen: false,
  qOpen: false,
  lOpen: false,       // lyrics panel
  swap: [],           // running record-swap animations
  seeking: false,
  errors: 0,
  palKey: '',
};
MX.audio.preload = 'auto';
const mxCur = () => MX.queue[MX.order[MX.pos]] || null;

/* ---------- song metadata cleanup ("Artist - Song (Official Video)") ---------- */
function cleanArtist(s) {
  return String(s || '').replace(/\s*-\s*Topic$/i, '').replace(/\s*VEVO$/i, '').replace(/\s*official$/i, '').trim() || 'Unknown Artist';
}
function meta(t) {
  if (t._m) return t._m;
  if (t.song) { t._m = { title: t.song, artist: t.artist || cleanArtist(t.channel) }; return t._m; }
  let title = String(t.title || 'Untitled');
  let artist = cleanArtist(t.channel);
  title = title
    .replace(/\s*[([](?:official\s*)?(?:music\s*)?(?:video|audio|lyrics?|lyric\s*video|visuali[sz]er|hd|hq|4k|remastered(?:\s*\d{4})?|mv|m\/v|official)(?:\s*video)?[)\]]/gi, '')
    .replace(/\s*\|\s*.*$/, '')
    .trim();
  const m = title.match(/^(.+?)\s+[-–—~]\s+(.+)$/);
  // "Artist - Song": trust the split unless this is an auto-generated "Artist - Topic" channel
  // whose song title merely contains a dash (then only strip a leading artist name).
  if (m && (!/ - Topic$/i.test(t.channel || '') || m[1].trim().toLowerCase() === artist.toLowerCase())) { artist = m[1].trim(); title = m[2].trim(); }
  title = title.replace(/^["“'](.+)["”']$/, '$1');
  t._m = { title: title || t.title, artist };
  return t._m;
}
// "Pitbull, Sensato" / "Pitbull ft. TJR" -> ["Pitbull", "Sensato"]
const artistParts = (a) => String(a || '').split(/\s*(?:,|&|\bfeat\.?|\bft\.?|\bx\b|\bwith\b)\s*/i).map((x) => x.trim()).filter(Boolean);
const mainArtist = (a) => artistParts(a)[0] || a;
const artistHref = (a) => `#/music/artist/${encodeURIComponent(mainArtist(a))}`;
const slim = (t) => t && ({ id: t.id, title: t.title, song: t.song, artist: t.artist, channel: t.channel, channel_id: t.channel_id, duration: t.duration, thumb: t.thumb, audio: t.audio || `/media/audio/${t.id}.m4a` });
function totalTime(sec) {
  const m = Math.round((sec || 0) / 60);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'}`;
  const h = Math.floor(m / 60), r = m % 60;
  return `${h} hour${h === 1 ? '' : 's'}${r ? `, ${r} minute${r === 1 ? '' : 's'}` : ''}`;
}
function shuffleArr(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- colour extraction for the dynamic backgrounds ---------- */
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
const hsl = ([h, s, l]) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
const palCache = new Map();
function fallbackPal(seed) {
  const h = hue(seed);
  return [[h, .7, .5], [(h + 40) % 360, .65, .42], [(h + 320) % 360, .7, .48], [(h + 180) % 360, .5, .32]];
}
function extractPalette(src, seed) {
  if (!src) return Promise.resolve(fallbackPal(seed));
  if (palCache.has(src)) return Promise.resolve(palCache.get(src));
  return new Promise((resolve) => {
    const img = new Image();
    const abs = new URL(src, location.href);
    if (abs.origin !== location.origin) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      let out = null;
      try {
        const W = 36, c = document.createElement('canvas');
        c.width = c.height = W;
        const g = c.getContext('2d', { willReadFrequently: true });
        const s = Math.min(img.naturalWidth, img.naturalHeight);
        g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, W, W);
        const d = g.getImageData(0, 0, W, W).data;
        const buckets = new Map();
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], gg = d[i + 1], b = d[i + 2];
          const [, sat, l] = rgb2hsl(r, gg, b);
          if (l < .07 || l > .96) continue;
          const key = ((r >> 5) << 6) | ((gg >> 5) << 3) | (b >> 5);
          let e = buckets.get(key);
          if (!e) { e = { r: 0, g: 0, b: 0, n: 0, w: 0 }; buckets.set(key, e); }
          e.r += r; e.g += gg; e.b += b; e.n++; e.w += .3 + sat * (1 - Math.abs(l - .5));
        }
        const list = [...buckets.values()].map((e) => rgb2hsl(e.r / e.n, e.g / e.n, e.b / e.n).concat(e.w)).sort((a, b) => b[3] - a[3]);
        const picked = [];
        const far = (a, b) => Math.min(Math.abs(a[0] - b[0]), 360 - Math.abs(a[0] - b[0])) > 22 || Math.abs(a[2] - b[2]) > .18;
        for (const c2 of list) { if (picked.every((p) => far(p, c2))) picked.push(c2); if (picked.length === 4) break; }
        if (picked.length) {
          out = picked.map(([h, s, l]) => [h, Math.min(.92, Math.max(.28, s * 1.2)), Math.min(.56, Math.max(.26, l))]);
          let k = 0;
          while (out.length < 4) { const [h, s, l] = out[k++ % picked.length]; out.push([(h + 28 * out.length) % 360, s, Math.max(.22, l - .08)]); }
        }
      } catch { /* tainted canvas etc. */ }
      out = out || fallbackPal(seed);
      palCache.set(src, out);
      resolve(out);
    };
    img.onerror = () => resolve(fallbackPal(seed));
    img.src = abs.href;
  });
}
function applyPalette(p) {
  const root = document.documentElement.style;
  MX.pal = p;
  p.forEach((c, i) => root.setProperty(`--mx-c${i + 1}`, hsl(c)));
  // deep base colour: darkest, desaturated version of the main colour
  root.setProperty('--mx-base', hsl([p[0][0], Math.min(.6, p[0][1]), .14]));
  if (MX.npOpen) tintStatusBar(true);
  window.Disc3D?.setTint(rgbOf(p[1] || p[0]));
}
/* in Safari the strip behind the clock takes the theme colour: match it to the player while open */
let savedTheme = null;
function tintStatusBar(on) {
  const m = document.querySelector('meta[name=theme-color]');
  if (!m) return;
  if (on) {
    if (savedTheme === null) savedTheme = m.content;
    m.content = document.documentElement.style.getPropertyValue('--mx-base') || savedTheme;
  } else if (savedTheme !== null) { m.content = savedTheme; savedTheme = null; }
}
applyPalette(DEFAULT_PAL);

const bgHTML = (cls = '') => `<div class="mx-bg ${cls}" aria-hidden="true"><div class="mx-blobs"><i></i><i></i><i></i><i></i><i></i></div><div class="mx-shade"></div></div>`;

/* ---------- artwork helpers ---------- */
const artHTML = (t, cls = '') => `<div class="mx-art ${cls}">${t?.thumb ? `<img src="${esc(t.thumb)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ic('note')}</div>`;
function coverHTML(p, cls = '') {
  const c = p.covers || [];
  if (c.length >= 4) return `<div class="mx-art mosaic ${cls}">${c.slice(0, 4).map((s) => `<img src="${esc(s)}" alt="" loading="lazy">`).join('')}</div>`;
  if (c.length) return `<div class="mx-art ${cls}"><img src="${esc(c[0])}" alt="" loading="lazy"></div>`;
  return `<div class="mx-art blank ${cls}" style="--h:${hue(p.name)}">${ic('music')}</div>`;
}

/* ==========================================================================
   Playback engine
   ========================================================================== */
function playList(list, i = 0, opts = {}) {
  list = list.filter(Boolean).map((t) => Object.assign({}, t));
  if (!list.length) return;
  MX.queue = list;
  MX.from = opts.from || '';
  MX.shuffle = opts.shuffle ?? MX.shuffle;
  const idx = [...list.keys()];
  if (MX.shuffle) {
    const start = opts.shuffle && opts.random ? Math.floor(Math.random() * list.length) : i;
    MX.order = [start, ...shuffleArr(idx.filter((x) => x !== start))];
    MX.pos = 0;
  } else { MX.order = idx; MX.pos = Math.max(0, Math.min(i, list.length - 1)); }
  MX.errors = 0;
  loadCurrent(true);
}

function loadCurrent(autoplay = true, startAt = 0) {
  const t = mxCur();
  if (!t) return;
  const a = MX.audio;
  if (a.dataset.id !== t.id) {
    a.src = t.audio || `/media/audio/${t.id}.m4a`;
    a.dataset.id = t.id;
  } else if (!startAt) a.currentTime = 0;
  if (startAt) {
    const set = () => { try { a.currentTime = startAt; } catch { /* */ } };
    if (a.readyState >= 1) set(); else a.addEventListener('loadedmetadata', set, { once: true });
  }
  if (autoplay) a.play().catch(() => {});
  onTrackChange();
}

function mxNext(auto = false) {
  if (!MX.order.length) return;
  if (auto && MX.repeat === 'one') { MX.audio.currentTime = 0; MX.audio.play().catch(() => {}); return; }
  if (MX.pos + 1 < MX.order.length) { MX.pos++; loadCurrent(true); }
  else if (MX.repeat !== 'off') { MX.pos = 0; loadCurrent(true); }
  else { MX.pos = 0; loadCurrent(false); MX.audio.pause(); }
}
function mxPrev() {
  if (MX.audio.currentTime > 3 || (MX.pos === 0 && MX.repeat === 'off')) { MX.audio.currentTime = 0; return; }
  MX.pos = MX.pos > 0 ? MX.pos - 1 : MX.order.length - 1;
  loadCurrent(true);
}
function mxToggle() {
  if (!mxCur()) return;
  if (MX.audio.paused) MX.audio.play().catch(() => {}); else MX.audio.pause();
}
function setShuffle(on) {
  const ci = MX.order[MX.pos];
  MX.shuffle = on;
  if (ci !== undefined) {
    const live = [...MX.queue.keys()].filter((i) => MX.queue[i]);
    if (on) { MX.order = [ci, ...shuffleArr(live.filter((i) => i !== ci))]; MX.pos = 0; }
    else { MX.order = live; MX.pos = Math.max(0, live.indexOf(ci)); }
  }
  updateModes(); renderQueue(); saveState();
}
function cycleRepeat() {
  MX.repeat = { off: 'all', all: 'one', one: 'off' }[MX.repeat];
  updateModes(); saveState();
}
function enqueue(tracks, nextUp) {
  tracks = tracks.filter(Boolean).map((t) => Object.assign({}, t));
  if (!tracks.length) return;
  if (!mxCur()) { playList(tracks, 0, { from: 'Queue' }); return; }
  const start = MX.queue.length;
  MX.queue.push(...tracks);
  const idxs = tracks.map((_, k) => start + k);
  if (nextUp) MX.order.splice(MX.pos + 1, 0, ...idxs); else MX.order.push(...idxs);
  renderQueue(); saveState();
  toast(nextUp ? `“${meta(tracks[0]).title}”${tracks.length > 1 ? ` and ${tracks.length - 1} more` : ''} will play next` : `Added to Queue`);
}
function removeFromQueue(p) {
  if (p === MX.pos) return;
  const qi = MX.order[p];
  MX.order.splice(p, 1);
  if (p < MX.pos) MX.pos--;
  if (!MX.order.includes(qi)) MX.queue[qi] = null;
  renderQueue(); saveState();
}
function clearUpNext() {
  const keep = MX.order.slice(0, MX.pos + 1);
  MX.order.slice(MX.pos + 1).forEach((qi) => { if (!keep.includes(qi)) MX.queue[qi] = null; });
  MX.order = keep;
  renderQueue(); saveState();
}

/* persistence: pick up where you left off after a reload */
let lastSave = 0;
function saveState() {
  lastSave = Date.now();
  try {
    localStorage.setItem('ht-music', JSON.stringify({
      q: MX.queue.map(slim), o: MX.order, p: MX.pos, s: MX.shuffle, r: MX.repeat, f: MX.from,
      t: MX.audio.currentTime || 0,
    }));
  } catch { /* quota */ }
}
function restoreState() {
  try {
    const st = JSON.parse(localStorage.getItem('ht-music') || 'null');
    if (!st || !Array.isArray(st.q) || !st.q.length) return;
    MX.queue = st.q; MX.order = st.o; MX.pos = st.p; MX.shuffle = !!st.s; MX.repeat = st.r || 'off'; MX.from = st.f || '';
    if (!mxCur()) { MX.queue = []; MX.order = []; MX.pos = -1; return; }
    MX.audio.preload = 'metadata';
    loadCurrent(false, st.t || 0);
  } catch { /* corrupt */ }
}
function pushRecent(t) {
  try {
    const r = JSON.parse(localStorage.getItem('ht-music-recent') || '[]').filter((x) => x.id !== t.id);
    r.unshift(slim(t));
    localStorage.setItem('ht-music-recent', JSON.stringify(r.slice(0, 24)));
  } catch { /* */ }
}

/* ---------- audio events ---------- */
const A = MX.audio;
A.addEventListener('play', () => {
  $$('video').forEach((v) => { if (!v.paused) v.pause(); });  // one thing at a time
  document.body.classList.add('mx-playing');
  updatePlayState(); setMediaSession();
  const t = mxCur(); if (t) pushRecent(t);
});
A.addEventListener('pause', () => { document.body.classList.remove('mx-playing'); updatePlayState(); saveState(); });
A.addEventListener('ended', () => mxNext(true));
A.addEventListener('timeupdate', () => { updateProgress(); if (Date.now() - lastSave > 5000) saveState(); });
A.addEventListener('durationchange', updateProgress);
A.addEventListener('progress', updateProgress);
A.addEventListener('playing', () => { MX.errors = 0; document.body.classList.remove('mx-loading'); });
A.addEventListener('waiting', () => document.body.classList.add('mx-loading'));
A.addEventListener('canplay', () => document.body.classList.remove('mx-loading'));
A.addEventListener('error', () => {
  const t = mxCur(); if (!t || !A.getAttribute('src')) return;
  toast(`Couldn't play “${meta(t).title}”`);
  if (++MX.errors < 3 && MX.order.length > 1) setTimeout(() => mxNext(true), 800);
});
// pause music when a video starts playing anywhere on the site
document.addEventListener('play', (e) => { if (e.target.tagName === 'VIDEO' && !A.paused) A.pause(); }, true);
addEventListener('pagehide', saveState);

/* ==========================================================================
   Now Playing overlay + mini player dock
   ========================================================================== */
const VOL_OK = (() => { const a = new Audio(); a.volume = .5; return a.volume === .5; })();  // iOS ignores volume
function buildChrome() {
  const dock = document.createElement('div');
  dock.className = 'mx-dock'; dock.id = 'mxDock'; dock.hidden = true;
  dock.innerHTML = `
    <button class="mx-dock-main" data-mx="open" aria-label="Open Now Playing">
      <span class="mx-dock-art"></span>
      <span class="mx-dock-tx"><b></b><small></small></span>
    </button>
    <div class="mx-dock-btns">
      <button class="mx-ibtn hide-sm" data-mx="prev" aria-label="Previous">${ic('prev')}</button>
      <button class="mx-ibtn mx-pp" data-mx="toggle" aria-label="Play">${ic('play')}</button>
      <button class="mx-ibtn" data-mx="next" aria-label="Next">${ic('next')}</button>
    </div>
    <div class="mx-dock-prog"><i></i></div>`;
  document.body.appendChild(dock);

  const np = document.createElement('div');
  np.className = 'mx-np paused'; np.id = 'mxNp'; np.hidden = true;
  np.setAttribute('role', 'dialog'); np.setAttribute('aria-label', 'Now Playing');
  np.innerHTML = `${bgHTML('mx-np-bg')}
    <div class="mx-np-top">
      <button class="mx-ibtn" data-mx="close" aria-label="Close">${ic('chevdown')}</button>
      <div class="mx-np-from"></div>
      <button class="mx-ibtn" data-mx="more" aria-label="More">${ic('more')}</button>
    </div>
    <div class="mx-np-body">
      <div class="mx-np-art"><div class="mx-np-artbox" data-mx="disc3d" role="button" tabindex="0" aria-label="Hold the record in 3D"></div>
        <canvas class="mx-disc3d" aria-label="The record in 3D: drag to turn it, pinch to zoom, double-tap to flip it"></canvas>
        <div class="mx-3d-ui"><span class="mx-3d-hint">Drag to turn · pinch to zoom · double-tap to flip</span>
          <button class="mx-3d-done" data-mx="disc3d-done">Done</button></div>
      </div>
      <div class="mx-np-q">
        <div class="mx-np-qh"><b>Playing Next</b><button class="mx-chip-btn" data-mx="clear">Clear</button></div>
        <div class="mx-np-qlist"></div>
      </div>
      <div class="mx-np-lyr"><div class="mx-lyr-scroll"></div></div>
      <div class="mx-np-meta">
        <div class="mx-np-tx"><b class="t"></b><a class="a"></a></div>
        <button class="mx-ibtn mx-round" data-mx="add" aria-label="Add to playlist" title="Add to Playlist">${ic('plus')}</button>
      </div>
      <div class="mx-np-ctl">
        <div class="mx-scrub">
          <div class="mx-track"><i class="buf"></i><i class="fill"></i></div>
          <input type="range" min="0" max="1000" value="0" step="1" aria-label="Seek">
        </div>
        <div class="mx-times"><span class="cur">0:00</span><span class="rem">-0:00</span></div>
        <div class="mx-btns">
          <button class="mx-ibtn" data-mx="prev" aria-label="Previous">${ic('prev')}</button>
          <button class="mx-ibtn mx-pp big" data-mx="toggle" aria-label="Play">${ic('play')}</button>
          <button class="mx-ibtn" data-mx="next" aria-label="Next">${ic('next')}</button>
        </div>
        ${VOL_OK ? `<div class="mx-vol">${ic('vollow')}<div class="mx-scrub sm"><div class="mx-track"><i class="fill"></i></div><input type="range" min="0" max="1" step="0.01" aria-label="Volume"></div>${ic('vol')}</div>` : ''}
        <div class="mx-extra">
          <button class="mx-ibtn" data-mx="lyrics" aria-label="Lyrics" title="Lyrics">${ic('lyrics')}</button>
          <button class="mx-ibtn" data-mx="shuffle" aria-label="Shuffle" title="Shuffle">${ic('shuffle')}</button>
          <button class="mx-ibtn" data-mx="repeat" aria-label="Repeat" title="Repeat">${ic('repeat')}</button>
          <button class="mx-ibtn" data-mx="queue" aria-label="Playing Next" title="Playing Next">${ic('queue')}</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(np);

  const onClick = (e) => {
    const b = e.target.closest('[data-mx]');
    if (!b) return;
    e.stopPropagation();
    const t = mxCur();
    switch (b.dataset.mx) {
      case 'open': openNowPlaying(); break;
      case 'close': closeNowPlaying(); break;
      case 'toggle': mxToggle(); break;
      case 'prev': mxPrev(); break;
      case 'next': mxNext(); break;
      case 'shuffle': setShuffle(!MX.shuffle); break;
      case 'repeat': cycleRepeat(); break;
      case 'queue': setPanel(MX.qOpen ? '' : 'queue'); break;
      case 'lyrics': setPanel(MX.lOpen ? '' : 'lyrics'); break;
      case 'disc3d': enterDisc3D(); break;
      case 'disc3d-done': exitDisc3D(); break;
      case 'clear': clearUpNext(); break;
      case 'add': if (t) addToPlaylistDialog([t]); break;
      case 'more': if (t) songMenu(b, t, { np: true }); break;
    }
  };
  dock.addEventListener('click', onClick);
  np.addEventListener('click', onClick);
  $('.mx-np-tx .a', np).addEventListener('click', (e) => {
    const t = mxCur(); if (!t) return;
    e.preventDefault(); closeNowPlaying();
    location.hash = artistHref(meta(t).artist);
  });

  // queue interactions
  $('.mx-np-qlist', np).addEventListener('click', (e) => {
    const rm = e.target.closest('[data-qrm]');
    if (rm) { e.stopPropagation(); removeFromQueue(+rm.dataset.qrm); return; }
    const it = e.target.closest('[data-qp]');
    if (it) { MX.pos = +it.dataset.qp; loadCurrent(true); }
  });

  // lyrics: tap a line to jump to it; scrolling by hand pauses auto-scroll for a moment
  const lyr = $('.mx-lyr-scroll', np);
  lyr.addEventListener('click', (e) => {
    const l = e.target.closest('.mx-lyr-line');
    if (!l) return;
    A.currentTime = +l.dataset.t; LYR.userScroll = 0;
    if (A.paused) A.play().catch(() => {});
  });
  for (const ev of ['wheel', 'touchmove']) lyr.addEventListener(ev, () => { LYR.userScroll = Date.now(); }, { passive: true });

  watchOrientation(np);
  $('.mx-np-artbox', np).addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); enterDisc3D(); }
  });

  // seek bar
  const seek = $('.mx-np-ctl > .mx-scrub input', np);
  seek.addEventListener('input', () => {
    MX.seeking = true;
    const d = A.duration || mxCur()?.duration || 0;
    const p = seek.value / 1000;
    $('.mx-np-ctl > .mx-scrub .fill', np).style.width = p * 100 + '%';
    $('.mx-times .cur', np).textContent = fmtDur(p * d);
    $('.mx-times .rem', np).textContent = '-' + fmtDur(d - p * d);
  });
  seek.addEventListener('change', () => {
    const d = A.duration || 0;
    if (d) A.currentTime = (seek.value / 1000) * d;
    MX.seeking = false;
  });
  const vol = $('.mx-vol input', np);
  if (vol) {
    A.volume = Number(localStorage.getItem('ht-music-vol') ?? 1);
    const upd = () => { vol.value = A.volume; $('.mx-vol .fill', np).style.width = A.volume * 100 + '%'; };
    upd();
    vol.addEventListener('input', () => { A.volume = Number(vol.value); localStorage.setItem('ht-music-vol', A.volume); upd(); });
  }

  // swipe down to close on touch screens
  let y0 = null;
  np.addEventListener('touchstart', (e) => { if (!e.target.closest('input, .mx-np-q, .mx-np-lyr, .mx-disc3d')) y0 = e.touches[0].clientY; }, { passive: true });
  np.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    const dy = e.touches[0].clientY - y0;
    if (dy > 0) { np.style.transform = `translateY(${dy}px)`; np.style.transition = 'none'; }
  }, { passive: true });
  np.addEventListener('touchend', (e) => {
    if (y0 == null) return;
    const dy = e.changedTouches[0].clientY - y0; y0 = null;
    np.style.transition = ''; np.style.transform = '';
    if (dy > 120) closeNowPlaying();
  });

  addEventListener('popstate', () => { if (MX.npOpen) closeNowPlaying(true); });
  document.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, select, button, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if ($('#modal').children.length || document.body.classList.contains('watch') || !mxCur()) return;
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); mxToggle(); }
    else if (e.key === 'Escape' && MX.npOpen) { if (MX.d3) exitDisc3D(); else closeNowPlaying(); }
    else if (MX.npOpen && e.key === 'ArrowRight') A.currentTime = Math.min(A.duration || 0, A.currentTime + 5);
    else if (MX.npOpen && e.key === 'ArrowLeft') A.currentTime = Math.max(0, A.currentTime - 5);
  });
}

function openNowPlaying() {
  if (!mxCur() || MX.npOpen) return;
  MX.npOpen = true;
  const np = $('#mxNp');
  np.hidden = false;
  np.classList.toggle('q-open', MX.qOpen);
  np.classList.toggle('l-open', MX.lOpen);
  requestAnimationFrame(() => np.classList.add('open'));
  document.body.classList.add('mx-np-open');
  history.pushState({ mxnp: 1 }, '');
  tintStatusBar(true);
  renderQueue(); updateProgress(); renderLyrics();
}
function closeNowPlaying(fromPop) {
  if (!MX.npOpen) return;
  MX.npOpen = false;
  stopLyricSync();
  if (MX.d3) exitDisc3D(true);
  const np = $('#mxNp');
  np.classList.remove('open');
  document.body.classList.remove('mx-np-open');
  tintStatusBar(false);
  setTimeout(() => { if (!MX.npOpen) np.hidden = true; }, 380);
  if (!fromPop && history.state?.mxnp) history.back();
}

function onTrackChange() {
  const t = mxCur();
  const dock = $('#mxDock'), np = $('#mxNp');
  if (!t) { dock.hidden = true; document.body.classList.remove('has-dock'); return; }
  const m = meta(t);
  dock.hidden = false;
  document.body.classList.add('has-dock');
  $('.mx-dock-art', dock).innerHTML = artHTML(t);
  $('.mx-dock-tx b', dock).textContent = m.title;
  $('.mx-dock-tx small', dock).textContent = m.artist;
  const swapped = swapRecord(t, np);
  if (MX.d3) window.Disc3D?.setTrack(disc3dTrack(t));
  setNpText(np, swapped);
  $('.mx-np-from', np).innerHTML = MX.from ? `<small>Playing from</small><b>${esc(MX.from)}</b>` : '';
  const key = t.thumb || t.id;
  if (key !== MX.palKey) {
    MX.palKey = key;
    extractPalette(t.thumb, t.title).then((p) => { if (MX.palKey === key) applyPalette(p); });
  }
  setMediaSession();
  updatePlayState(); updateProgress(); updateModes(); renderQueue(); markPlaying(); renderLyrics();
  saveState();
  // warm up the next song's audio on the server (extraction happens on first request)
  const nx = MX.queue[MX.order[MX.pos + 1]];
  if (nx) fetch(nx.audio || `/media/audio/${nx.id}.m4a`, { method: 'HEAD' }).catch(() => {});
  if (nx?.thumb) new Image().src = nx.thumb;   // so the next record's sleeve is ready for the swap
}

/* ---------- record swap: the old record slides out of its sleeve and away, the new
   one arrives and slides back in (1.5 s, transform/opacity only, so it stays smooth) ---------- */
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');
const SWAP_MS = 1500;
function deckHTML(t) {
  const img = t.thumb ? `<img src="${esc(t.thumb)}" alt="" referrerpolicy="no-referrer" decoding="async">` : '';
  return `<div class="mx-deck" data-id="${esc(t.id)}"><div class="mx-deck-move">
    <div class="mx-vinyl" aria-hidden="true"><span class="mx-vinyl-label" style="--h:${hue(t.title)}">${img}</span></div>
    <div class="mx-sleeve">${img || `<div class="mx-art blank" style="--h:${hue(t.title)}">${ic('note')}</div>`}</div>
  </div></div>`;
}
function swapRecord(t, np) {
  const box = $('.mx-np-artbox', np);
  const cur = box.querySelector('.mx-deck:not(.leaving):last-child');
  if (cur && cur.dataset.id === t.id) return false;          // same song (restart / repeat one)
  MX.swap.splice(0).forEach((a) => { try { a.finish(); } catch { /* */ } });  // skipping fast: jump to the end
  box.querySelectorAll('.mx-deck.leaving').forEach((d) => d.remove());
  const prev = box.querySelector('.mx-deck');
  box.insertAdjacentHTML('beforeend', deckHTML(t));
  const next = box.lastElementChild;
  const visible = MX.npOpen && document.visibilityState === 'visible' && box.offsetParent !== null;
  if (!prev || !visible || REDUCED_MOTION.matches || !next.animate) { prev?.remove(); return false; }
  prev.classList.add('leaving');
  const o = { duration: SWAP_MS, fill: 'both' };
  const out = 'cubic-bezier(.2, .75, .25, 1)', inn = 'cubic-bezier(.45, 0, .6, 1)', io = 'cubic-bezier(.65, 0, .35, 1)';
  const OUT = 'translateX(42%)';
  MX.swap = [
    // old: step back, record slides out spinning, then the pair flies off to the left
    prev.firstElementChild.animate([
      { transform: 'none', opacity: 1, easing: out },
      { offset: .24, transform: 'translateX(-15%) scale(.72)', opacity: 1, easing: inn },
      { offset: .54, transform: 'translateX(-150%) scale(.72) rotate(-10deg)', opacity: 0 },
      { transform: 'translateX(-150%) scale(.72) rotate(-10deg)', opacity: 0 },
    ], o),
    $('.mx-vinyl', prev).animate([
      { transform: 'none', easing: out },
      { offset: .24, transform: `${OUT} rotate(110deg)`, easing: 'linear' },
      { offset: .54, transform: `${OUT} rotate(290deg)` },
      { transform: `${OUT} rotate(290deg)` },
    ], o),
    // new: arrives from the right with its record out, then the record slides home
    next.firstElementChild.animate([
      { transform: 'translateX(150%) scale(.72) rotate(10deg)', opacity: 0 },
      { offset: .36, transform: 'translateX(150%) scale(.72) rotate(10deg)', opacity: 0, easing: out },
      { offset: .7, transform: 'translateX(-15%) scale(.72)', opacity: 1, easing: io },
      { transform: 'none', opacity: 1 },
    ], o),
    $('.mx-vinyl', next).animate([
      { transform: `${OUT} rotate(-260deg)`, easing: 'linear' },
      { offset: .7, transform: `${OUT} rotate(0deg)`, easing: io },
      { transform: 'none' },
    ], o),
  ];
  const anims = MX.swap;
  Promise.all(anims.map((a) => a.finished)).then(() => {
    prev.remove();
    anims.forEach((a) => a.cancel());          // drop the fill: the deck is back at rest
    if (MX.swap === anims) MX.swap = [];
  }).catch(() => {});
  return true;
}
function setNpText(np, animate) {
  const tx = $('.mx-np-tx', np);
  const fill = () => {
    const t = mxCur(); if (!t) return;
    const m = meta(t);
    $('.t', tx).textContent = m.title;
    $('.a', tx).textContent = m.artist;
    $('.a', tx).href = artistHref(m.artist);
  };
  tx.getAnimations().forEach((a) => a.cancel());
  if (!animate) { fill(); return; }
  const fade = tx.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }],
    { duration: 260, easing: 'ease-in', fill: 'forwards' });
  fade.finished.then(() => {
    fill(); fade.cancel();
    tx.animate([{ opacity: 0, transform: 'translateY(8px)' }, { offset: .35, opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: 900, easing: 'cubic-bezier(.2, .75, .25, 1)' });
  }).catch(() => {});
}

/* ---------- orientation: a touch device on its side gets the record on the left and the
   title + controls on the right. Rotating glides each block from its old spot to its new one. ---------- */
const LANDSCAPE = matchMedia('(orientation: landscape) and (any-pointer: coarse)');
const ORIENT_MS = 650;
function watchOrientation(np) {
  np.classList.toggle('land', LANDSCAPE.matches);
  const apply = () => {
    const want = LANDSCAPE.matches;
    if (np.classList.contains('land') === want) return;
    const parts = ['.mx-np-artbox', '.mx-np-meta', '.mx-np-ctl', '.mx-np-q', '.mx-np-lyr']
      .map((s) => $(s, np)).filter((el) => el && el.offsetParent !== null);
    const visible = MX.npOpen && document.visibilityState === 'visible';
    const before = visible ? parts.map((el) => el.getBoundingClientRect()) : [];
    np.classList.toggle('land', want);
    if (!visible || REDUCED_MOTION.matches || !np.animate) return;
    const easing = 'cubic-bezier(.2, .75, .25, 1)';
    parts.forEach((el, i) => {
      const a = before[i], b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const dx = (a.left + a.width / 2) - (b.left + b.width / 2), dy = (a.top + a.height / 2) - (b.top + b.height / 2);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(a.width - b.width) < 1) return;
      // the record scales between its two sizes; text blocks only move, so their text never stretches
      const s = el.classList.contains('mx-np-artbox') && b.width ? a.width / b.width : 1;
      el.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: s === 1 ? .35 : 1 },
        { transform: 'none', opacity: 1 },
      ], { duration: ORIENT_MS, easing });
    });
  };
  LANDSCAPE.addEventListener('change', apply);
}

/* ---------- hold the record: tap the artwork and the record comes out as a 3D object
   (WebGL, in disc3d.js). Done, Esc or closing the player puts it back. ---------- */
function rgbOf([h, s, l]) {          // hsl (0-360, 0-1, 0-1) -> [r, g, b] 0-1
  const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}
const disc3dTrack = (t) => ({ id: t.id, thumb: t.thumb, hue: hue(t.title), title: meta(t).title });
let d3HintTimer = 0;
function enterDisc3D() {
  const np = $('#mxNp'), t = mxCur();
  if (!t || MX.d3 || !window.Disc3D) return;
  const box = $('.mx-np-artbox', np);
  const ok = Disc3D.open($('.mx-disc3d', np), {
    track: disc3dTrack(t), playing: !A.paused, tint: rgbOf(MX.pal?.[1] || MX.pal?.[0] || [220, .5, .6]),
    artbox: () => box.getBoundingClientRect(),
  });
  if (!ok) { toast('3D view is not available on this device'); return; }
  MX.d3 = true;
  np.classList.add('d3'); np.classList.remove('d3-hint-off');
  clearTimeout(d3HintTimer);
  d3HintTimer = setTimeout(() => np.classList.add('d3-hint-off'), 4000);
  $('.mx-3d-done', np).focus({ preventScroll: true });
}
function exitDisc3D(instant) {
  const np = $('#mxNp');
  if (!MX.d3) return;
  MX.d3 = false;
  clearTimeout(d3HintTimer);
  const restore = () => { if (!MX.d3) np.classList.remove('d3'); };
  if (instant) { Disc3D.close(null, true); restore(); return; }
  Disc3D.close(restore);
}

/* ---------- side panels: queue or lyrics (one at a time) ---------- */
function setPanel(which) {
  const np = $('#mxNp');
  MX.qOpen = which === 'queue';
  MX.lOpen = which === 'lyrics';
  np.classList.toggle('q-open', MX.qOpen);
  np.classList.toggle('l-open', MX.lOpen);
  renderQueue(); renderLyrics(); updateModes();
}

/* ---------- lyrics: synced lines follow the song; tap a line to jump there ---------- */
const LYR = { id: null, lines: [], idx: -1, cache: new Map(), raf: 0, userScroll: 0 };
const LYR_SOURCE = { lrclib: 'Lyrics from LRCLIB', youtube: 'Captions from YouTube', 'youtube-auto': 'Auto-generated captions from YouTube' };
async function renderLyrics() {
  const np = $('#mxNp');
  const t = mxCur();
  if (!np || !MX.npOpen || !MX.lOpen || !t) { stopLyricSync(); return; }
  const box = $('.mx-lyr-scroll', np);
  if (LYR.id === t.id) { startLyricSync(); return; }
  stopLyricSync();
  LYR.id = t.id; LYR.lines = []; LYR.idx = -1;
  box.scrollTop = 0;
  let data = LYR.cache.get(t.id);
  if (!data) {
    box.innerHTML = '<p class="mx-lyr-msg">Looking for lyrics…</p>';
    try {
      const m = meta(t);
      data = await api('GET', `/api/lyrics/${encodeURIComponent(t.id)}?${new URLSearchParams({ title: m.title, artist: mainArtist(m.artist) })}`);
      if (data.found || !data.error) LYR.cache.set(t.id, data);
    } catch (e) { data = { found: false, msg: e.message }; }
    if (LYR.id !== t.id) return;               // the song changed while we were looking
  }
  const note = data.source ? `<p class="mx-lyr-src">${esc(LYR_SOURCE[data.source] || '')}</p>` : '';
  if (data.instrumental) box.innerHTML = '<p class="mx-lyr-msg">Instrumental — no lyrics.</p>';
  else if (data.synced?.length) {
    box.innerHTML = '<div class="mx-lyr-pad"></div>' + data.synced.map(([s, line], i) =>
      `<p class="mx-lyr-line${line ? '' : ' gap'}" data-i="${i}" data-t="${s}">${line ? esc(line) : '•••'}</p>`).join('') + note + '<div class="mx-lyr-pad"></div>';
    LYR.lines = $$('.mx-lyr-line', box);
  } else if (data.plain) {
    box.innerHTML = `<div class="mx-lyr-plain">${esc(data.plain).replace(/\n/g, '<br>')}</div>${note}`;
  } else box.innerHTML = `<p class="mx-lyr-msg">${esc(data.msg || 'No lyrics found for this song.')}</p>`;
  startLyricSync();
}
function startLyricSync() {
  if (LYR.raf || !LYR.lines.length) return;
  const tick = () => {
    LYR.raf = requestAnimationFrame(tick);
    const now = A.currentTime + 0.15;           // show a line just as it is sung
    let i = LYR.idx;
    if (i < 0 || +LYR.lines[i].dataset.t > now) i = -1;
    while (i + 1 < LYR.lines.length && +LYR.lines[i + 1].dataset.t <= now) i++;
    if (i === LYR.idx) return;
    LYR.lines[LYR.idx]?.classList.remove('on');
    LYR.idx = i;
    const el = LYR.lines[i];
    if (!el) return;
    el.classList.add('on');
    if (Date.now() - LYR.userScroll > 3500) {
      const box = el.parentElement;
      box.scrollTo({ top: el.offsetTop - box.clientHeight * .32, behavior: REDUCED_MOTION.matches ? 'auto' : 'smooth' });
    }
  };
  tick();
}
function stopLyricSync() { cancelAnimationFrame(LYR.raf); LYR.raf = 0; }

function updatePlayState() {
  const playing = !A.paused;
  $$('.mx-pp').forEach((b) => { b.innerHTML = ic(playing ? 'pause' : 'play'); b.setAttribute('aria-label', playing ? 'Pause' : 'Play'); });
  $('#mxNp')?.classList.toggle('paused', !playing);
  window.Disc3D?.setPlaying(playing);
  $$('[data-mxplay-ind]').forEach((b) => b.classList.toggle('on', playing));
}
function updateProgress() {
  const d = A.duration || mxCur()?.duration || 0;
  const p = d ? A.currentTime / d : 0;
  const dp = $('#mxDock .mx-dock-prog i'); if (dp) dp.style.width = p * 100 + '%';
  if (!MX.npOpen || MX.seeking) return;
  const np = $('#mxNp');
  $('.mx-np-ctl > .mx-scrub .fill', np).style.width = p * 100 + '%';
  $('.mx-np-ctl > .mx-scrub input', np).value = Math.round(p * 1000);
  if (A.buffered.length && d) $('.mx-np-ctl > .mx-scrub .buf', np).style.width = (A.buffered.end(A.buffered.length - 1) / d) * 100 + '%';
  $('.mx-times .cur', np).textContent = fmtDur(A.currentTime);
  $('.mx-times .rem', np).textContent = '-' + fmtDur(Math.max(0, d - A.currentTime));
}
function updateModes() {
  const np = $('#mxNp'); if (!np) return;
  const sh = $('[data-mx="shuffle"]', np), rp = $('[data-mx="repeat"]', np), qu = $('[data-mx="queue"]', np);
  sh.classList.toggle('on', MX.shuffle);
  rp.classList.toggle('on', MX.repeat !== 'off');
  rp.innerHTML = ic(MX.repeat === 'one' ? 'repeat1' : 'repeat');
  qu.classList.toggle('on', MX.qOpen);
  $('[data-mx="lyrics"]', np).classList.toggle('on', MX.lOpen);
}
function renderQueue() {
  const np = $('#mxNp');
  if (!np || !MX.npOpen || !MX.qOpen) return;
  const up = MX.order.slice(MX.pos + 1).map((qi, k) => [MX.pos + 1 + k, MX.queue[qi]]).filter(([, t]) => t);
  $('.mx-np-qh b', np).innerHTML = `Playing Next${MX.from ? ` <small>from ${esc(MX.from)}</small>` : ''}`;
  $('.mx-np-qlist', np).innerHTML = up.length ? up.slice(0, 200).map(([p, t]) => {
    const m = meta(t);
    return `<div class="mx-qi" data-qp="${p}">${artHTML(t, 'xs')}<div class="mx-row-t"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></div>
      <button class="mx-ibtn" data-qrm="${p}" aria-label="Remove from queue">${ic('x')}</button></div>`;
  }).join('') : `<p class="mx-q-empty">Nothing up next.${MX.repeat === 'all' ? ' Repeat is on — the queue will start over.' : ''}</p>`;
}
function markPlaying() {
  const id = mxCur()?.id;
  $$('.mx-row[data-id], .mx-card[data-id]').forEach((r) => r.classList.toggle('playing', r.dataset.id === id));
}
function setMediaSession() {
  const t = mxCur();
  if (!t || !('mediaSession' in navigator)) return;
  const m = meta(t);
  const art = t.thumb ? [{ src: new URL(t.thumb, location.href).href, sizes: '512x512', type: 'image/jpeg' }] : [];
  navigator.mediaSession.metadata = new MediaMetadata({ title: m.title, artist: m.artist, album: MX.from || 'Hometube Music', artwork: art });
  const set = (k, fn) => { try { navigator.mediaSession.setActionHandler(k, fn); } catch { /* unsupported */ } };
  set('play', () => A.play());
  set('pause', () => A.pause());
  set('previoustrack', mxPrev);
  set('nexttrack', () => mxNext());
  set('seekbackward', () => { A.currentTime = Math.max(0, A.currentTime - 10); });
  set('seekforward', () => { A.currentTime = Math.min(A.duration || 0, A.currentTime + 10); });
  set('seekto', (d) => { A.currentTime = d.seekTime; });
}

/* ==========================================================================
   Menus & dialogs
   ========================================================================== */
async function setMusicFlag(t, on) {
  if (!requireLogin('Sign in to manage your Music library')) return;
  await api('POST', `/api/music/${t.id}`, { music: on });
  t.is_music = on;
  toast(on ? 'Added to your Music library' : 'Removed from your Music library');
}

function songMenu(anchor, t, ctx = {}) {
  const r = anchor.getBoundingClientRect();
  const m = meta(t);
  openMenu({ top: r.bottom + 6, right: Math.max(8, innerWidth - r.right) }, `
    <div class="menu-head mx-menu-head">${artHTML(t, 'xs')}<div><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></div></div>
    ${ctx.np ? '' : `<button class="menu-item" data-act="next">${ic('playnext')}Play Next</button>
    <button class="menu-item" data-act="queue">${ic('queue')}Add to Queue</button><div class="menu-sep"></div>`}
    <button class="menu-item" data-act="pl">${ic('plus')}Add to Playlist…</button>
    ${ctx.playlist ? `<button class="menu-item" data-act="plrm">${ic('trash')}Remove from This Playlist</button>` : ''}
    <div class="menu-sep"></div>
    ${t.is_music === false ? `<button class="menu-item" data-act="lib">${ic('music')}Add to Music Library</button>`
      : t.is_music ? `<button class="menu-item" data-act="unlib">${ic('x')}Remove from Music Library</button>` : ''}
    <a class="menu-item" href="${artistHref(m.artist)}">${ic('userc')}Go to Artist</a>
    <a class="menu-item" href="#/watch/${t.id}">${ic('film')}Watch Video</a>`, {
    next: () => enqueue([t], true),
    queue: () => enqueue([t], false),
    pl: () => addToPlaylistDialog([t]),
    plrm: () => ctx.onRemove?.(),
    lib: async () => { await setMusicFlag(t, true); ctx.onChange?.(); },
    unlib: async () => { await setMusicFlag(t, false); ctx.onChange?.(); },
  });
  if (ctx.np) $('#openMenu').classList.add('mx-over-np');
  $('#openMenu').addEventListener('click', (e) => { if (e.target.closest('a') && MX.npOpen) closeNowPlaying(); });
}

async function addToPlaylistDialog(tracks) {
  if (!requireLogin('Sign in to make playlists')) return;
  let playlists = [];
  try { ({ playlists } = await api('GET', '/api/playlists')); } catch (e) { toast(e.message); return; }
  const ids = tracks.map((t) => t.id);
  const what = tracks.length === 1 ? `“${esc(meta(tracks[0]).title)}”` : `${tracks.length} songs`;
  const m = openModal(`<h2>Add to Playlist</h2><p class="sub">${what}</p>
    <div class="mx-pick-list">
      <button class="mx-pl-pick" data-new>${`<div class="mx-art xs mx-new-art">${ic('plus')}</div>`}<span><b>New Playlist…</b></span></button>
      ${playlists.map((p) => `<button class="mx-pl-pick" data-pid="${p.id}">${coverHTML(p, 'xs')}<span><b>${esc(p.name)}</b><small>${plural(p.count, 'song')}</small></span></button>`).join('')}
    </div>
    <div class="acts"><span></span><button class="btn ghost" data-do="close-modal">Cancel</button></div>`);
  m.classList.add('mx-modal');
  m.addEventListener('click', async (e) => {
    if (e.target.closest('[data-new]')) { newPlaylistDialog(ids); return; }
    const b = e.target.closest('[data-pid]'); if (!b) return;
    const p = playlists.find((x) => String(x.id) === b.dataset.pid);
    try {
      const r = await api('POST', `/api/playlist/${p.id}/items`, { video_ids: ids });
      closeModal();
      toast(r.added ? `Added to “${p.name}”` : `Already in “${p.name}”`, { label: 'View', href: `#/music/playlist/${p.id}` });
      refreshNavPlaylists();
    } catch (err) { toast(err.message); }
  });
}

function newPlaylistDialog(ids = [], go = false) {
  if (!requireLogin('Sign in to make playlists')) return;
  const m = openModal(`<h2>New Playlist</h2><p class="sub">${ids.length ? `With ${plural(ids.length, 'song')}` : 'Give it a name — you can add songs next.'}</p>
    <form id="plForm">
      <label class="field-lbl" for="plName">Name</label><input class="input" id="plName" maxlength="100" placeholder="My Playlist" required>
      <label class="field-lbl" for="plDesc">Description <span class="muted">(optional)</span></label><textarea class="input" id="plDesc" rows="2" maxlength="1000"></textarea>
      <div class="form-err" id="plErr"></div>
      <div class="acts"><button type="button" class="btn ghost" data-do="close-modal">Cancel</button><button class="btn mx-accent-btn">Create</button></div>
    </form>`);
  m.classList.add('mx-modal');
  $('#plName', m).focus();
  $('#plForm', m).onsubmit = async (e) => {
    e.preventDefault();
    try {
      const { playlist } = await api('POST', '/api/playlists', { name: $('#plName', m).value, description: $('#plDesc', m).value, items: ids });
      closeModal();
      refreshNavPlaylists();
      if (go || !ids.length) location.hash = `#/music/playlist/${playlist.id}`;
      else toast(`Created “${playlist.name}”`, { label: 'View', href: `#/music/playlist/${playlist.id}` });
    } catch (err) { $('#plErr', m).textContent = err.message; }
  };
}

function editPlaylistDialog(p, done) {
  const m = openModal(`<h2>Edit Playlist</h2>
    <form id="plForm">
      <label class="field-lbl" for="plName">Name</label><input class="input" id="plName" maxlength="100" value="${esc(p.name)}" required>
      <label class="field-lbl" for="plDesc">Description</label><textarea class="input" id="plDesc" rows="3" maxlength="1000">${esc(p.description)}</textarea>
      <div class="form-err" id="plErr"></div>
      <div class="acts"><button type="button" class="btn ghost" data-do="close-modal">Cancel</button><button class="btn mx-accent-btn">Save</button></div>
    </form>`);
  m.classList.add('mx-modal');
  $('#plForm', m).onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('PATCH', `/api/playlist/${p.id}`, { name: $('#plName', m).value, description: $('#plDesc', m).value });
      closeModal(); refreshNavPlaylists(); done?.();
    } catch (err) { $('#plErr', m).textContent = err.message; }
  };
}

async function addSongsDialog(p, done) {
  let tracks = [];
  try { ({ tracks } = await api('GET', '/api/music?scope=all')); } catch (e) { toast(e.message); return; }
  const inPl = new Set(p.tracks.map((t) => t.id));
  tracks.sort((a, b) => (b.is_music - a.is_music) || meta(a).title.localeCompare(meta(b).title));
  const picked = new Set();
  const m = openModal(`<h2>Add Songs</h2><p class="sub">to “${esc(p.name)}”</p>
    <div class="mx-search sm">${ic('search')}<input id="pkQ" placeholder="Filter your library" autocomplete="off"></div>
    <div class="mx-pick-list tall">${tracks.map((t, i) => {
      const mm = meta(t);
      return `<label class="mx-pick ${inPl.has(t.id) ? 'dis' : ''}" data-q="${esc((mm.title + ' ' + mm.artist + ' ' + t.title).toLowerCase())}">
        ${artHTML(t, 'xs')}<span class="mx-row-t"><b>${esc(mm.title)}</b><small>${esc(mm.artist)}${t.is_music ? '' : ' · Video'}</small></span>
        ${inPl.has(t.id) ? '<small class="muted">Added</small>' : `<input type="checkbox" data-i="${i}">`}</label>`;
    }).join('') || '<p class="muted">Nothing downloaded yet.</p>'}</div>
    <div class="acts"><button class="btn ghost" data-do="close-modal">Cancel</button><button class="btn mx-accent-btn" id="pkGo" disabled>Add</button></div>`);
  m.classList.add('mx-modal', 'wide');
  const go = $('#pkGo', m);
  m.addEventListener('change', (e) => {
    const cb = e.target.closest('input[type=checkbox]'); if (!cb) return;
    const id = tracks[+cb.dataset.i].id;
    if (cb.checked) picked.add(id); else picked.delete(id);
    go.disabled = !picked.size;
    go.textContent = picked.size ? `Add ${plural(picked.size, 'Song')}` : 'Add';
  });
  $('#pkQ', m).addEventListener('input', (e) => {
    const qv = e.target.value.trim().toLowerCase();
    $$('.mx-pick', m).forEach((l) => { l.hidden = qv && !l.dataset.q.includes(qv); });
  });
  go.onclick = async () => {
    go.disabled = true;
    try {
      await api('POST', `/api/playlist/${p.id}/items`, { video_ids: [...picked] });
      closeModal(); toast(`Added ${plural(picked.size, 'song')}`); refreshNavPlaylists(); done?.();
    } catch (err) { toast(err.message); go.disabled = false; }
  };
}

/* ==========================================================================
   Music pages  (#/music, #/music/songs, /artists, /artist/<name>, /playlist/<id>, /find)
   ========================================================================== */
let lists = {}, listSeq = 0;
const reg = (list) => { const k = 'l' + (++listSeq); lists[k] = list; return k; };

async function loadLib(scope = MX.scope) {
  const { tracks } = await api('GET', `/api/music?scope=${scope}`);
  return tracks;
}

function rowHTML(t, key, i, opts = {}) {
  const m = meta(t);
  return `<div class="mx-row" data-l="${key}" data-i="${i}" data-id="${t.id}" tabindex="0">
    ${opts.grip ? `<span class="mx-grip" title="Drag to reorder" aria-label="Drag to reorder">${ic('grip')}</span>` : ''}
    <div class="mx-art sm">${t.thumb ? `<img src="${esc(t.thumb)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ic('note')}
      <span class="mx-eq"><i></i><i></i><i></i></span><span class="mx-hov-play">${ic('play')}</span></div>
    <div class="mx-row-t"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></div>
    <a class="mx-row-a" href="${artistHref(m.artist)}">${esc(m.artist)}</a>
    <div class="mx-row-d">${t.duration ? fmtDur(t.duration) : ''}</div>
    <button class="mx-ibtn mx-more" data-mxmore aria-label="More">${ic('more')}</button>
  </div>`;
}
function songCard(t, key, i) {
  const m = meta(t);
  return `<div class="mx-card" data-l="${key}" data-i="${i}" data-id="${t.id}">
    <div class="mx-card-art">${artHTML(t)}<span class="mx-eq big"><i></i><i></i><i></i></span>
      <button class="mx-fab" data-mxcardplay aria-label="Play">${ic('play')}</button>
      <button class="mx-fab more" data-mxmore aria-label="More">${ic('more')}</button></div>
    <b>${esc(m.title)}</b><small>${esc(m.artist)}</small></div>`;
}
function playlistCard(p) {
  return `<a class="mx-card" href="#/music/playlist/${p.id}">
    <div class="mx-card-art">${coverHTML(p)}<button class="mx-fab" data-plplay="${p.id}" aria-label="Play ${esc(p.name)}">${ic('play')}</button></div>
    <b>${esc(p.name)}</b><small>${plural(p.count, 'song')}</small></a>`;
}
function artistsOf(tracks) {
  const by = new Map();
  for (const t of tracks) {
    const a = mainArtist(meta(t).artist);
    if (!by.has(a)) by.set(a, []);
    by.get(a).push(t);
  }
  return [...by.entries()].map(([name, ts]) => ({ name, tracks: ts })).sort((a, b) => a.name.localeCompare(b.name));
}
function artistCard(a) {
  const t = a.tracks.find((x) => x.thumb) || a.tracks[0];
  return `<a class="mx-card artist" href="#/music/artist/${encodeURIComponent(a.name)}">
    <div class="mx-card-art">${artHTML(t, 'round')}</div><b>${esc(a.name)}</b><small>${plural(a.tracks.length, 'song')}</small></a>`;
}
const playBtns = (key, extra = '') => `<div class="mx-actions">
  <button class="mx-btn primary" data-mxplay="${key}">${ic('play')}Play</button>
  <button class="mx-btn" data-mxshuffle="${key}">${ic('shuffle')}Shuffle</button>${extra}</div>`;
const mxEmpty = (icon, title, text, btns = '') => `<div class="mx-empty">${ic(icon)}<h2>${esc(title)}</h2><p>${text}</p>${btns}</div>`;

let navPlaylists = [];
let plPoll = null;
async function refreshNavPlaylists() {
  if (!S.me) { navPlaylists = []; } else {
    try { navPlaylists = (await api('GET', '/api/playlists')).playlists; } catch { navPlaylists = []; }
  }
  const el = $('#mxNavPl');
  if (el) el.innerHTML = navPlaylistsHTML();
}
function navPlaylistsHTML() {
  const cur = location.hash;
  if (!S.me) return `<p class="mx-nav-note">Sign in to make playlists.</p>`;
  return navPlaylists.map((p) => `<a class="mx-nav-item ${cur === `#/music/playlist/${p.id}` ? 'on' : ''}" href="#/music/playlist/${p.id}">${coverHTML(p, 'xxs')}<span>${esc(p.name)}</span></a>`).join('')
    || `<p class="mx-nav-note">No playlists yet.</p>`;
}

async function pageMusic(parts, params) {
  document.body.classList.add('music-page');
  cleanup(() => document.body.classList.remove('music-page'));
  document.title = 'Music - Hometube';
  lists = {};
  const view = parts[0] || 'home';
  const navItem = (href, icon, label, on) => `<a class="mx-nav-item ${on ? 'on' : ''}" href="${href}">${ic(icon)}<span>${label}</span></a>`;
  app.innerHTML = `<div class="mx-page">${bgHTML('mx-page-bg')}
    <aside class="mx-nav">
      <form class="mx-search" id="mxSearch">${ic('search')}<input placeholder="Search Library" value="${esc(view === 'songs' ? params.get('q') || '' : '')}" aria-label="Search your music"></form>
      <div class="mx-nav-sec">
        <div class="mx-nav-h">Library</div>
        ${navItem('#/music', 'recent', 'Recently Added', view === 'home')}
        ${navItem('#/music/songs', 'note', 'Songs', view === 'songs')}
        ${navItem('#/music/artists', 'mic', 'Artists', view === 'artists' || view === 'artist')}
        ${navItem('#/music/find', 'download', 'Find Music', view === 'find')}
      </div>
      <div class="mx-nav-sec">
        <div class="mx-nav-h">Playlists <button class="mx-ibtn sm" id="mxNewPl" title="New Playlist" aria-label="New Playlist">${ic('plus')}</button></div>
        ${navItem('#/music/import', 'spotify', 'Import from Spotify', view === 'import')}
        <div id="mxNavPl">${navPlaylistsHTML()}</div>
      </div>
      <label class="toggle mx-scope" id="mxScope" title="Show every downloaded video as a song">
        <span class="switch ${MX.scope === 'all' ? 'on' : ''}"></span>Include all videos</label>
    </aside>
    <section class="mx-main" id="mxMain"><div class="mx-spin"></div></section>
  </div>`;
  refreshNavPlaylists();
  $('#mxNewPl').onclick = () => newPlaylistDialog([], true);
  $('#mxScope').onclick = (e) => {
    e.preventDefault();
    MX.scope = MX.scope === 'all' ? 'music' : 'all';
    localStorage.setItem('ht-music-scope', MX.scope);
    route();
  };
  $('#mxSearch').onsubmit = (e) => {
    e.preventDefault();
    const v = $('input', e.currentTarget).value.trim();
    location.hash = `#/music/songs${v ? `?q=${encodeURIComponent(v)}` : ''}`;
  };
  const main = $('#mxMain');
  bindMusicClicks($('.mx-page'));

  switch (view) {
    case 'home': await viewHome(main); break;
    case 'songs': await viewSongs(main, params); break;
    case 'artists': await viewArtists(main); break;
    case 'artist': await viewArtist(main, parts.slice(1).join('/')); break;
    case 'playlist': await viewPlaylist(main, parts[1]); break;
    case 'find': await viewFind(main, params); break;
    case 'import': viewImport(main, params); break;
    default: main.innerHTML = mxEmpty('music', 'Not found', 'That page does not exist.');
  }
  markPlaying(); updatePlayState();
}

function bindMusicClicks(root) {
  root.addEventListener('click', async (e) => {
    if (e.target.closest('.mx-grip, .mx-nav, input, label')) return;
    const more = e.target.closest('[data-mxmore]');
    if (more) {
      e.preventDefault(); e.stopPropagation();
      const host = more.closest('[data-l]');
      const list = lists[host.dataset.l], t = list[+host.dataset.i];
      songMenu(more, t, host._ctx || root._ctx?.(t) || {});
      return;
    }
    const pl = e.target.closest('[data-plplay]');
    if (pl) {
      e.preventDefault(); e.stopPropagation();
      const p = await api('GET', `/api/playlist/${pl.dataset.plplay}`);
      if (p.tracks.length) playList(p.tracks, 0, { from: p.name }); else toast('This playlist is empty');
      return;
    }
    const pb = e.target.closest('[data-mxplay], [data-mxshuffle]');
    if (pb) {
      const key = pb.dataset.mxplay || pb.dataset.mxshuffle;
      const list = lists[key]; if (!list?.length) return;
      const shuffle = 'mxshuffle' in pb.dataset;
      playList(list, 0, { shuffle, random: shuffle, from: root._from || 'Library' });
      if (shuffle) toast('Shuffle on');
      return;
    }
    if (e.target.closest('a')) return;
    const item = e.target.closest('.mx-row[data-l], .mx-card[data-l]');
    if (item) {
      const list = lists[item.dataset.l];
      const t = list[+item.dataset.i];
      if (mxCur()?.id === t.id && !e.target.closest('[data-mxcardplay]')) { mxToggle(); return; }
      playList(list, +item.dataset.i, { from: root._from || 'Library' });
    }
  });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const row = e.target.closest('.mx-row[data-l]');
    if (row) { e.preventDefault(); row.click(); }
  });
}

function needSongsEmpty() {
  return mxEmpty('music', 'Your Music library is empty',
    'Songs you download from <b>Find Music</b> — and YouTube videos in the Music category — show up here.',
    `<div class="mx-actions center"><a class="mx-btn primary" href="#/music/find">${ic('download')}Find Music</a>
     ${MX.scope !== 'all' ? `<button class="mx-btn" data-do="click" data-target="mxScope">${ic('film')}Include all videos</button>` : ''}</div>`);
}

async function viewHome(main) {
  $('.mx-page')._from = 'Recently Added';
  const [tracks, recent] = await Promise.all([loadLib(), Promise.resolve(JSON.parse(localStorage.getItem('ht-music-recent') || '[]'))]);
  if (!main.isConnected) return;
  if (!tracks.length && !navPlaylists.length && !recent.length) {
    main.innerHTML = `<h1 class="mx-h1">Recently Added</h1>${needSongsEmpty()}`;
    return;
  }
  const k = reg(tracks.slice(0, 24));
  const rk = reg(recent);
  const artists = artistsOf(tracks).sort((a, b) => b.tracks.length - a.tracks.length).slice(0, 12);
  let h = `<h1 class="mx-h1">Recently Added</h1>`;
  if (tracks.length) {
    h += `${playBtns(reg(tracks))}<div class="mx-grid">${lists[k].map((t, i) => songCard(t, k, i)).join('')}</div>`;
    if (tracks.length > 24) h += `<a class="mx-see-all" href="#/music/songs">See all ${tracks.length} songs ${ic('chevright')}</a>`;
  } else h += needSongsEmpty();
  if (recent.length) {
    h += `<div class="mx-h2">Recently Played</div><div class="mx-shelf">${recent.slice(0, 12).map((t, i) => songCard(t, rk, i)).join('')}</div>`;
  }
  if (S.me) {
    if (!navPlaylists.length) await refreshNavPlaylists();
    h += `<div class="mx-h2">Playlists <a href="#" id="mxNewPl2">New Playlist</a></div>
      <div class="mx-shelf">${navPlaylists.map(playlistCard).join('')}
      <button class="mx-card mx-new-card" id="mxNewPl3"><div class="mx-card-art"><div class="mx-art blank">${ic('plus')}</div></div><b>New Playlist</b><small>&nbsp;</small></button></div>`;
  }
  if (artists.length > 1) h += `<div class="mx-h2">Artists <a href="#/music/artists">See All</a></div><div class="mx-shelf">${artists.map(artistCard).join('')}</div>`;
  main.innerHTML = h;
  $('#mxNewPl2')?.addEventListener('click', (e) => { e.preventDefault(); newPlaylistDialog([], true); });
  $('#mxNewPl3')?.addEventListener('click', () => newPlaylistDialog([], true));
}

async function viewSongs(main, params) {
  $('.mx-page')._from = 'Songs';
  const tracks = await loadLib();
  if (!main.isConnected) return;
  let sort = localStorage.getItem('ht-music-sort') || 'added';
  const sorted = () => {
    const l = tracks.slice();
    if (sort === 'title') l.sort((a, b) => meta(a).title.localeCompare(meta(b).title));
    else if (sort === 'artist') l.sort((a, b) => meta(a).artist.localeCompare(meta(b).artist) || meta(a).title.localeCompare(meta(b).title));
    return l;
  };
  const draw = () => {
    const qv = ($('#mxFilter')?.value ?? params.get('q') ?? '').trim().toLowerCase();
    let l = sorted();
    if (qv) l = l.filter((t) => `${meta(t).title} ${meta(t).artist} ${t.title}`.toLowerCase().includes(qv));
    const k = reg(l);
    $('#mxSongsBody').innerHTML = l.length ? `${playBtns(k)}<div class="mx-list">
      <div class="mx-list-h"><span></span><span>Title</span><span>Artist</span><span>Time</span><span></span></div>
      ${l.map((t, i) => rowHTML(t, k, i)).join('')}</div>`
      : qv ? mxEmpty('search', 'No results', `Nothing in your library matches “${esc(qv)}”. <a href="#/music/find?q=${encodeURIComponent(qv)}" style="color:var(--mx-accent)">Search YouTube instead</a>`)
        : needSongsEmpty();
    markPlaying();
  };
  main.innerHTML = `<h1 class="mx-h1">Songs <small>${plural(tracks.length, 'song')}</small></h1>
    <div class="mx-toolbar">
      <div class="mx-search sm">${ic('search')}<input id="mxFilter" placeholder="Filter songs" value="${esc(params.get('q') || '')}" autocomplete="off"></div>
      <select class="mx-select" id="mxSort" aria-label="Sort by">
        <option value="added">Recently Added</option><option value="title">Title</option><option value="artist">Artist</option></select>
    </div>
    <div id="mxSongsBody"></div>`;
  $('#mxSort').value = sort;
  $('#mxSort').onchange = (e) => { sort = e.target.value; localStorage.setItem('ht-music-sort', sort); draw(); };
  $('#mxFilter').addEventListener('input', debounce(draw, 120));
  $('.mx-page')._ctx = (t) => ({ onChange: () => route() });
  draw();
}

async function viewArtists(main) {
  const tracks = await loadLib();
  if (!main.isConnected) return;
  const artists = artistsOf(tracks);
  main.innerHTML = `<h1 class="mx-h1">Artists</h1>${artists.length
    ? `<div class="mx-grid artists">${artists.map(artistCard).join('')}</div>` : needSongsEmpty()}`;
}

async function viewArtist(main, name) {
  $('.mx-page')._from = name;
  const low = name.toLowerCase();
  const tracks = (await loadLib()).filter((t) => artistParts(meta(t).artist).some((x) => x.toLowerCase() === low));
  if (!main.isConnected) return;
  if (!tracks.length) { main.innerHTML = mxEmpty('mic', 'No songs', `Nothing by ${esc(name)} in your library.`); return; }
  const k = reg(tracks);
  const art = tracks.find((t) => t.thumb) || tracks[0];
  main.innerHTML = `<div class="mx-hero artist">${artHTML(art, 'round hero')}<div class="mx-hero-tx">
      <small class="mx-kicker">Artist</small><h1>${esc(name)}</h1><p class="muted">${plural(tracks.length, 'song')} · ${totalTime(tracks.reduce((s, t) => s + (t.duration || 0), 0))}</p>
      ${playBtns(k)}</div></div>
    <div class="mx-list">${tracks.map((t, i) => rowHTML(t, k, i)).join('')}</div>`;
}

async function viewPlaylist(main, id) {
  if (!S.me) { main.innerHTML = mxEmpty('music', 'Sign in to see your playlists', 'Playlists are saved to your Hometube account, so they follow you to every device.', `<button class="mx-btn primary" data-do="signin">Sign in</button>`); return; }
  let p;
  try { p = await api('GET', `/api/playlist/${id}`); } catch (e) { main.innerHTML = mxEmpty('music', 'Playlist unavailable', esc(e.message)); return; }
  if (!main.isConnected) return;
  document.title = `${p.name} - Hometube Music`;
  const page = $('.mx-page');
  page._from = p.name;
  const reload = () => viewPlaylist(main, id).then(markPlaying);
  const k = reg(p.tracks);
  main.innerHTML = `<div class="mx-hero">${coverHTML(p, 'hero')}<div class="mx-hero-tx">
      <small class="mx-kicker">Playlist</small><h1>${esc(p.name)}</h1>
      ${p.description ? `<p class="mx-desc">${esc(p.description)}</p>` : ''}
      <p class="muted">${plural(p.tracks.length, 'song')}${p.tracks.length ? ` · ${totalTime(p.duration)}` : ''} · Updated ${timeAgo(p.updated)}</p>
      ${playBtns(k, `<button class="mx-btn" id="plAdd">${ic('plus')}Add Songs</button><button class="mx-ibtn mx-round" id="plMore" aria-label="More">${ic('more')}</button>`)}
    </div></div>
    <div id="mxImportSlot">${importBanner(p)}</div>
    ${p.tracks.length ? `<div class="mx-list" id="plList">${p.tracks.map((t, i) => rowHTML(t, k, i, { grip: true })).join('')}</div>`
      : p.import?.status === 'running' || p.pending ? ''
      : mxEmpty('note', 'This playlist is empty', 'Add songs from your library, or use <b>…</b> → <b>Add to Playlist</b> on any song.', `<button class="mx-btn primary" id="plAdd2">${ic('plus')}Add Songs</button>`)}`;
  page._ctx = (t) => ({
    playlist: p,
    onRemove: async () => {
      await api('DELETE', `/api/playlist/${p.id}/items/${t.id}`);
      toast(`Removed from “${p.name}”`); refreshNavPlaylists(); reload();
    },
  });
  const addSongs = () => addSongsDialog(p, reload);
  $('#plAdd').onclick = addSongs;
  $('#plAdd2')?.addEventListener('click', addSongs);
  $('#plMore').onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    openMenu({ top: r.bottom + 6, left: r.left }, `
      <button class="menu-item" data-act="edit">${ic('edit')}Edit Details</button>
      <button class="menu-item" data-act="add">${ic('plus')}Add Songs</button>
      ${p.tracks.length ? `<button class="menu-item" data-act="queue">${ic('queue')}Add to Queue</button>` : ''}
      <div class="menu-sep"></div>
      <button class="menu-item danger" data-act="del">${ic('trash')}Delete Playlist</button>`, {
      edit: () => editPlaylistDialog(p, reload),
      add: addSongs,
      queue: () => enqueue(p.tracks, false),
      del: async () => {
        if (!confirm(`Delete the playlist “${p.name}”? The songs stay in your library.`)) return;
        await api('DELETE', `/api/playlist/${p.id}`);
        toast('Playlist deleted'); await refreshNavPlaylists(); location.hash = '#/music';
      },
    });
  };
  // keep the page live while an import / downloads are in progress
  clearInterval(plPoll);
  if (p.import?.status === 'running' || p.pending) {
    let shown = p.tracks.length;
    plPoll = setInterval(async () => {
      if (!main.isConnected) { clearInterval(plPoll); return; }
      let q2;
      try { q2 = await api('GET', `/api/playlist/${id}`); } catch { return; }
      const busy = q2.import?.status === 'running' || q2.pending;
      if (q2.tracks.length !== shown || !busy) {
        shown = q2.tracks.length;
        if (!$('.mx-row.dragging') && !$('#openMenu')) { clearInterval(plPoll); reload(); refreshNavPlaylists(); }
        return;
      }
      const slot = $('#mxImportSlot'); if (slot) slot.innerHTML = importBanner(q2);
    }, 3000);
    cleanup(() => clearInterval(plPoll));
  }
  const listEl = $('#plList');
  if (listEl) enableReorder(listEl, async (ids) => {
    const byId = Object.fromEntries(p.tracks.map((t) => [t.id, t]));
    p.tracks = ids.map((x) => byId[x]);
    lists[k] = p.tracks;
    $$('.mx-row', listEl).forEach((r, i) => { r.dataset.i = i; });
    try { await api('PATCH', `/api/playlist/${p.id}`, { order: ids }); refreshNavPlaylists(); } catch (e) { toast(e.message); }
  });
}

function enableReorder(container, onCommit) {
  container.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('.mx-grip'); if (!g) return;
    e.preventDefault();
    const rowEl = g.closest('.mx-row');
    const before = $$('.mx-row', container).map((r) => r.dataset.id).join();
    rowEl.classList.add('dragging');
    // listen on window: moving the row in the DOM would drop pointer capture on the handle
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const rows = $$('.mx-row', container).filter((r) => r !== rowEl);
      for (const r of rows) {
        const b = r.getBoundingClientRect();
        if (ev.clientY < b.top + b.height / 2) { if (rowEl.nextElementSibling !== r) container.insertBefore(rowEl, r); return; }
      }
      if (container.lastElementChild !== rowEl) container.appendChild(rowEl);
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      rowEl.classList.remove('dragging');
      const ids = $$('.mx-row', container).map((r) => r.dataset.id);
      if (ids.join() !== before) onCommit(ids);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}

/* ---------- Spotify import ---------- */
const isSpotifyLink = (s) => /open\.spotify\.com\/|^spotify:/i.test(String(s).trim());
async function startSpotifyImport(url, btn) {
  if (!requireLogin('Sign in to import playlists')) return;
  if (!/(playlist|album)[/:]/i.test(url)) { toast('Paste a Spotify playlist or album link'); return; }
  const label = btn?.innerHTML;
  if (btn) { btn.disabled = true; btn.textContent = 'Reading playlist…'; }
  try {
    const r = await api('POST', '/api/import/spotify', { url });
    toast(`Importing “${r.job.name}” — ${plural(r.job.total, 'song')}`);
    await refreshNavPlaylists();
    location.hash = `#/music/playlist/${r.playlist.id}`;
    setTimeout(pollJobs, 1500);
  } catch (e) {
    toast(e.message);
    if (btn) { btn.disabled = false; btn.innerHTML = label; }
  }
}

function viewImport(main, params) {
  main.innerHTML = `<div class="mx-import-page">
    <div class="mx-import-logo">${ic('spotify')}</div>
    <h1 class="mx-h1">Import from Spotify</h1>
    <p class="mx-lead">Paste a link to a <b>public</b> Spotify playlist or album. Hometube makes a playlist with the same name,
      finds each song on YouTube and downloads it to this server — songs appear as they finish.</p>
    <form class="mx-search big" id="mxImp">${ic('link')}<input placeholder="https://open.spotify.com/playlist/…" value="${esc(params.get('url') || '')}" autocomplete="off" inputmode="url" spellcheck="false" aria-label="Spotify link"><button class="mx-btn primary">Import</button></form>
    <ul class="mx-import-how">
      <li>In Spotify, open the playlist → <b>⋯</b> → <b>Share</b> → <b>Copy link to playlist</b>.</li>
      <li>Songs download as 480p music videos (or audio uploads) — set <code>MUSIC_MAX_HEIGHT</code> to change that.</li>
      <li>Spotify's public page shows up to about 100 songs, so very long playlists are cut off there.</li>
    </ul></div>`;
  const form = $('#mxImp'), input = $('input', form);
  input.focus();
  form.onsubmit = (e) => { e.preventDefault(); const v = input.value.trim(); if (v) startSpotifyImport(v, $('button', form)); };
  if (params.get('url') && params.get('go') === '1') form.requestSubmit();
}

function importBanner(p) {
  const job = p.import;
  const running = job && job.status === 'running';
  if (!running && !p.pending && !p.failed && !(job && job.missing.length)) return '';
  const ready = p.tracks.length;
  const pct = running ? (job.done / job.total) * 100 : (ready / Math.max(1, ready + p.pending)) * 100;
  const bits = [];
  if (job) bits.push(`${job.matched} of ${job.total} found on YouTube`);
  bits.push(`${ready} ready`);
  if (p.pending) bits.push(`${p.pending} downloading`);
  if (p.failed) bits.push(`${p.failed} failed`);
  return `<div class="mx-import" id="mxImport">
    <div class="mx-import-h">${ic(job ? 'spotify' : 'download')}<b>${running ? 'Importing from Spotify…' : p.pending ? 'Downloading songs…' : 'Import finished'}</b>
      ${running && job.current ? `<small>Looking for ${esc(job.current)}</small>` : ''}</div>
    ${running || p.pending ? `<div class="prog"><i style="width:${pct.toFixed(1)}%"></i></div>` : ''}
    <small class="muted">${bits.join(' · ')}${p.failed ? ' — retry them from <a href="#/downloads">Downloads</a>' : ''}</small>
    ${job && job.missing.length ? `<details><summary>${plural(job.missing.length, 'song')} not found on YouTube</summary>
      <ul>${job.missing.map((m) => `<li><a href="#/music/find?q=${encodeURIComponent(m.replace(' — ', ' '))}">${esc(m)}</a></li>`).join('')}</ul></details>` : ''}
  </div>`;
}

async function viewFind(main, params) {
  const qv = (params.get('q') || '').trim();
  main.innerHTML = `<h1 class="mx-h1">Find Music</h1>
    <p class="mx-lead">Search YouTube and save songs to this server. They'll play on every device on your network — even offline.</p>
    <form class="mx-search big" id="mxFind">${ic('search')}<input placeholder="Artists, songs, or paste a YouTube link" value="${esc(qv)}" autocomplete="off" aria-label="Search YouTube for music"><button class="mx-btn primary">Search</button></form>
    <div id="mxFindRes"></div>`;
  const form = $('#mxFind'), input = $('input', form);
  if (!qv) input.focus();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const v = input.value.trim(); if (!v) return;
    if (isSpotifyLink(v)) { startSpotifyImport(v, $('button', form)); return; }
    if (isYtLink(v)) {
      const vid = await startDownload({ url: v, music: true }, $('button', form));
      $('button', form).disabled = false;
      if (vid) { input.value = ''; pollJobs(); }
      return;
    }
    location.hash = `#/music/find?q=${encodeURIComponent(v)}`;
  };
  if (!qv) {
    main.insertAdjacentHTML('beforeend', `<a class="mx-import-cta" href="#/music/import">${ic('spotify')}<span><b>Have a Spotify playlist?</b><small>Paste its link and Hometube will find and download every song.</small></span>${ic('chevright')}</a><div class="mx-tips"><div>${ic('search')}<b>Search</b><span>for any artist or song</span></div>
      <div>${ic('download')}<b>Get</b><span>saves it to this server</span></div><div>${ic('music')}<b>Play</b><span>from Songs or a playlist</span></div></div>`);
    return;
  }
  const res = $('#mxFindRes');
  res.innerHTML = `<div class="mx-spin"></div>`;
  let results;
  try { ({ results } = await api('GET', `/api/ytsearch?q=${encodeURIComponent(qv)}`)); } catch (e) {
    res.innerHTML = mxEmpty('globe', 'Search failed', `${esc(e.message)}. Check this server's internet connection.`); return;
  }
  if (!res.isConnected) return;
  const asTrack = (r, id) => ({ id, title: r.title, channel: r.channel, channel_id: r.channel_id, duration: r.duration, thumb: r.thumb, audio: `/media/audio/${id}.m4a`, is_music: true });
  const act = (r, i) => {
    if (r.local_status === 'ready') return `<button class="mx-get play" data-fplay="${i}">${ic('play')}Play</button>`;
    if (r.local_status && r.local_status !== 'error') return jobBar({ id: r.local_id, status: r.local_status, progress: 0 });
    if (r.live) return `<small class="muted">Live</small>`;
    return `<button class="mx-get" data-fget="${i}">${ic('download')}Get</button>`;
  };
  res.innerHTML = `<div class="mx-list find">${results.map((r, i) => {
    const m = meta({ title: r.title, channel: r.channel });
    return `<div class="mx-row nf" data-fi="${i}">
      <div class="mx-art sm"><img src="${esc(r.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>
      <div class="mx-row-t"><b>${esc(m.title)}</b><small>${esc(m.artist)}${r.orig_views != null ? ` · ${fmtNum(r.orig_views)} plays` : ''}</small></div>
      <div class="mx-row-d">${r.duration ? fmtDur(r.duration) : ''}</div>
      <div class="mx-find-act" data-fact="${i}">${act(r, i)}</div></div>`;
  }).join('') || '<p class="muted">No results.</p>'}</div>`;
  res.onclick = async (e) => {
    const g = e.target.closest('[data-fget]');
    if (g) {
      const r = results[+g.dataset.fget];
      const v = await startDownload({ url: r.url, title: r.title, channel: r.channel, duration: r.duration, music: true }, g);
      if (!v) return;
      r.local_id = v.id; r.local_status = v.status;
      g.closest('.mx-find-act').innerHTML = act(r, g.dataset.fget);
      return;
    }
    const p = e.target.closest('[data-fplay]');
    if (p) {
      const r = results[+p.dataset.fplay];
      playList([asTrack(r, r.local_id)], 0, { from: 'Find Music' });
    }
  };
  const onReady = (e) => {
    const i = results.findIndex((r) => r.local_id === e.detail.id);
    if (i < 0) return;
    results[i].local_status = 'ready';
    if (e.detail.thumb) results[i].thumb = e.detail.thumb;
    const holder = $(`[data-fact="${i}"]`, res);
    if (holder) holder.innerHTML = act(results[i], i);
  };
  document.addEventListener('job-ready', onReady);
  cleanup(() => document.removeEventListener('job-ready', onReady));
  pollJobs();
}

/* ---------- boot ---------- */
buildChrome();
restoreState();
window.MX = MX;
window.musicAddToPlaylist = (tracks) => addToPlaylistDialog(tracks);

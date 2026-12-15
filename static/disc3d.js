/* Hometube – the playing record as a 3D object you can hold.
   Plain WebGL (no libraries): one disc mesh, one shader that draws the vinyl grooves,
   their light streaks, the album-art label and the centre hole.
     drag          tilt / turn the record (it keeps its momentum when flicked)
     pinch, wheel  zoom
     two-finger twist  turn it in place
     double-tap    flip it over
   It turns at 33⅓ rpm while the song plays and slows to a stop when paused.
   Exposes window.Disc3D; music.js decides when to show it. */
(() => {
'use strict';

const RPM33 = (100 / 3) / 60 * Math.PI * 2;          // 33⅓ rpm in rad/s
const FOV = 30 * Math.PI / 180;
const THICK = 0.026;                                   // disc thickness (radius = 1)
const SEGS = 160;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- quaternions [x, y, z, w] ---------- */
const qAxis = (ax, ay, az, a) => { const l = Math.hypot(ax, ay, az) || 1, s = Math.sin(a / 2) / l; return [ax * s, ay * s, az * s, Math.cos(a / 2)]; };
const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qNorm = (q) => { const l = Math.hypot(...q) || 1; return q.map((v) => v / l); };
function qSlerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map((v) => -v); d = -d; }
  if (d > .9995) return qNorm(a.map((v, i) => v + (b[i] - v) * t));
  const th = Math.acos(d), s = Math.sin(th);
  const wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
  return a.map((v, i) => v * wa + b[i] * wb);
}
function qMat(q) {   // column-major 4x4 rotation
  const [x, y, z, w] = q;
  return new Float32Array([
    1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
    0, 0, 0, 1]);
}
function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function mul4(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
const ease = (t) => 1 - Math.pow(1 - t, 3);
const easeIO = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ---------- shaders ---------- */
const VS = `
attribute vec3 aPos; attribute vec3 aNrm; attribute float aKind;
uniform mat4 uMVP; uniform mat4 uModel;
varying vec3 vN; varying vec3 vP; varying vec2 vUV; varying float vKind;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vP = wp.xyz; vN = mat3(uModel) * aNrm; vUV = aPos.xy; vKind = aKind;
  gl_Position = uMVP * vec4(aPos, 1.0);
}`;
const FS = (deriv) => `
${deriv ? '#extension GL_OES_standard_derivatives : enable' : ''}
precision highp float;
uniform sampler2D uLabel; uniform mat4 uModel; uniform vec3 uEye; uniform vec3 uTint; uniform float uSeed;
varying vec3 vN; varying vec3 vP; varying vec2 vUV; varying float vKind;
const vec3 L1 = vec3(-0.42, 0.62, 0.66);
const vec3 L2 = vec3(0.70, -0.25, 0.67);
float aa(float x) { ${deriv ? 'return max(fwidth(x), 1e-4);' : 'return 0.004;'} }
float hash(float n) { return fract(sin(n * 91.345 + uSeed) * 43758.5453); }
// Kajiya-Kay highlight: light catching grooves that run around the disc
float aniso(vec3 T, vec3 N, vec3 L, vec3 V, float e) {
  vec3 H = normalize(L + V); float th = dot(T, H);
  return pow(sqrt(max(0.0, 1.0 - th * th)), e) * smoothstep(0.0, 0.25, dot(N, L) + 0.15);
}
void main() {
  vec3 N = normalize(vN); vec3 V = normalize(uEye - vP);
  if (dot(N, V) < 0.0) N = -N;
  vec3 l1 = normalize(L1), l2 = normalize(L2);
  vec3 env = mix(vec3(1.0), uTint, 0.45);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 col;
  if (vKind < 1.5) {
    float r = length(vUV);
    if (r < 0.024) discard;                                  // spindle hole: you can see through it
    if (r < 0.335) {
      // label
      vec2 uv = vUV; if (vKind > 0.5) uv.x = -uv.x;           // reads the right way round from the back
      vec3 lab = texture2D(uLabel, vec2(uv.x, -uv.y) / 0.67 + 0.5).rgb;
      float dif = 0.62 + 0.38 * max(dot(N, l1), 0.0) + 0.12 * max(dot(N, l2), 0.0);
      float sp = pow(max(dot(N, normalize(l1 + V)), 0.0), 40.0) * 0.10;
      col = lab * dif + sp;
      col *= mix(0.55, 1.0, smoothstep(0.024, 0.034, r));      // worn ring round the hole
      col = mix(col, vec3(0.02), smoothstep(0.327 - aa(r), 0.333, r) * 0.85);
    } else {
      // vinyl: grooved bands, smooth gaps between "tracks", a smooth run-out and outer rim
      float grooved = smoothstep(0.372, 0.372 + aa(r) * 2.0, r) * (1.0 - smoothstep(0.958, 0.958 + aa(r) * 2.0, r));
      for (int i = 0; i < 5; i++) {
        float g = 0.40 + (float(i) + 1.0) * 0.092 + (hash(float(i)) - 0.5) * 0.05;
        if (hash(float(i) + 7.0) > 0.78) continue;           // not every record has the same number of tracks
        float w = 0.0045;
        grooved *= 1.0 - (smoothstep(g - w - aa(r), g - w, r) * (1.0 - smoothstep(g + w, g + w + aa(r), r)));
      }
      vec3 T = normalize(mat3(uModel) * vec3(-vUV.y, vUV.x, 0.0));
      float micro = 0.75 + 0.25 * sin(r * 1400.0) * clamp(1.0 - aa(r * 1400.0) * 0.6, 0.0, 1.0);
      float streak = (aniso(T, N, l1, V, 90.0) * 1.15 + aniso(T, N, l2, V, 70.0) * 0.45) * grooved * micro;
      float gloss = pow(max(dot(N, normalize(l1 + V)), 0.0), 140.0) * (1.0 - grooved) * 1.6
                  + pow(max(dot(N, normalize(l2 + V)), 0.0), 90.0) * (1.0 - grooved) * 0.5;
      vec3 base = vec3(0.018, 0.018, 0.021) + 0.03 * max(dot(N, l1), 0.0);
      col = base + env * (streak * 0.55 + gloss) + uTint * fres * 0.35;
    }
  } else {
    // edge of the disc
    float sp = pow(max(dot(N, normalize(l1 + V)), 0.0), 30.0);
    col = vec3(0.03) + 0.06 * max(dot(N, l1), 0.0) + env * sp * 0.35 + uTint * fres * 0.25;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

/* ---------- mesh: top face, bottom face, edge ---------- */
function buildMesh() {
  const v = [], idx = [];
  const push = (x, y, z, nx, ny, nz, k) => { v.push(x, y, z, nx, ny, nz, k); return v.length / 7 - 1; };
  for (const [z, nz, k] of [[THICK / 2, 1, 0], [-THICK / 2, -1, 1]]) {
    const c = push(0, 0, z, 0, 0, nz, k), first = v.length / 7;
    for (let i = 0; i <= SEGS; i++) {
      const a = (i / SEGS) * Math.PI * 2;
      push(Math.cos(a), Math.sin(a), z, 0, 0, nz, k);
    }
    for (let i = 0; i < SEGS; i++) nz > 0 ? idx.push(c, first + i, first + i + 1) : idx.push(c, first + i + 1, first + i);
  }
  const e0 = v.length / 7;
  for (let i = 0; i <= SEGS; i++) {
    const a = (i / SEGS) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
    push(x, y, THICK / 2, x, y, 0, 2); push(x, y, -THICK / 2, x, y, 0, 2);
  }
  for (let i = 0; i < SEGS; i++) { const a = e0 + i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  return { verts: new Float32Array(v), idx: new Uint16Array(idx) };
}

/* ---------- state ---------- */
const S = {
  canvas: null, gl: null, prog: null, u: {}, nIdx: 0, tex: null, ok: false,
  active: false, closing: false, raf: 0, last: 0,
  q: [0, 0, 0, 1], spin: 0, spinVel: 0, playing: false,
  omega: [0, 0, 0],                 // fling velocity (world axis * rad/s)
  zoom: 1, zoomTarget: 1, baseR: 0, maxZoom: 1.3,
  tween: null, flip: null, swapFlip: null,
  tint: [1, 1, 1], seed: 0, getArtbox: null,
  ptrs: new Map(), lastTap: 0, dirty: true, track: null, pendingTex: null,
};

function compile(gl, type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function init(canvas) {
  if (S.gl && S.canvas === canvas && !S.gl.isContextLost()) return true;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true });
  if (!gl) return false;
  try {
    const deriv = !!gl.getExtension('OES_standard_derivatives');
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FS(deriv)));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    const { verts, idx } = buildMesh();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    const at = (n, size, off) => { const l = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 28, off); };
    at('aPos', 3, 0); at('aNrm', 3, 12); at('aKind', 1, 24);
    for (const n of ['uMVP', 'uModel', 'uEye', 'uTint', 'uSeed', 'uLabel']) S.u[n] = gl.getUniformLocation(p, n);
    S.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, S.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([60, 60, 60, 255]));
    gl.enable(gl.DEPTH_TEST);
    S.nIdx = idx.length; S.prog = p;
  } catch (e) { console.warn('Disc3D:', e); return false; }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); S.gl = null; if (S.active) api.close(null, true); }, { once: true });
  S.canvas = canvas; S.gl = gl;
  bindInput(canvas);
  return true;
}

/* ---------- label texture (album art in a circle; colour + title when there is no art) ---------- */
function labelCanvas(img, hue, title) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = `hsl(${hue} 55% 42%)`; x.fillRect(0, 0, 512, 512);
  if (img) {
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 512, 512);
  } else {
    x.fillStyle = 'rgba(255,255,255,.92)'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '900 34px "Noto Sans", sans-serif';
    const words = String(title || '').split(/\s+/); let line = '', lines = [];
    for (const w of words) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > 300 && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line);
    lines = lines.slice(0, 3);
    lines.forEach((l, i) => x.fillText(l, 256, 150 + i * 40));
  }
  const g = x.createRadialGradient(256, 256, 30, 256, 256, 256);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.85, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(0,0,0,.3)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  return c;
}
function uploadLabel(cnv) {
  const gl = S.gl; if (!gl) return;
  gl.bindTexture(gl.TEXTURE_2D, S.tex);
  try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cnv); }
  catch { return; }                                    // a cross-origin image without CORS: keep the old label
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  S.dirty = true;
}
function loadLabel(t, cb) {
  const hue = t.hue ?? 350;
  const done = (img) => cb(labelCanvas(img, hue, t.title));
  if (!t.thumb) { done(null); return; }
  const img = new Image();
  try { if (new URL(t.thumb, location.href).origin !== location.origin) img.crossOrigin = 'anonymous'; } catch { /* */ }
  img.referrerPolicy = 'no-referrer'; img.decoding = 'async';
  img.onload = () => done(img); img.onerror = () => done(null);
  img.src = t.thumb;
}
function seedOf(s) { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.codePointAt(0)) % 9973; return h / 97.3; }

/* ---------- input ---------- */
function bindInput(c) {
  const rot = (ax, ay, az, a) => { if (a) S.q = qNorm(qMul(qAxis(ax, ay, az, a), S.q)); S.dirty = true; };
  let lastMove = 0, twist0 = null, pinch0 = null, zoom0 = 1;
  const two = () => { const [a, b] = [...S.ptrs.values()]; return { d: Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x) }; };
  c.addEventListener('pointerdown', (e) => {
    if (!S.active || S.closing) return;
    c.setPointerCapture(e.pointerId);
    S.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
    S.omega = [0, 0, 0]; S.tween = null;
    if (S.ptrs.size === 2) { const g = two(); pinch0 = g.d; twist0 = g.ang; zoom0 = S.zoomTarget; }
  });
  c.addEventListener('pointermove', (e) => {
    const p = S.ptrs.get(e.pointerId); if (!p) return;
    const now = performance.now(), dx = e.clientX - p.x, dy = e.clientY - p.y, dt = Math.max(1, now - p.t) / 1000;
    if (S.ptrs.size === 1) {
      const k = 1 / Math.max(80, S.baseR * S.zoom), d = Math.hypot(dx, dy);
      if (d > 0) {
        rot(dy, dx, 0, d * k);
        const w = d * k / dt, ax = dy / d, ay = dx / d;
        S.omega = S.omega.map((v, i) => v * .4 + [ax * w, ay * w, 0][i] * .6);   // smoothed fling speed
        lastMove = now;
      }
    }
    p.x = e.clientX; p.y = e.clientY; p.t = now;
    if (S.ptrs.size === 2 && pinch0) {
      const g = two();
      S.zoomTarget = Math.min(S.maxZoom, Math.max(.55, zoom0 * g.d / pinch0)); S.zoom = S.zoomTarget;
      let da = g.ang - twist0; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
      rot(0, 0, 1, -da); twist0 = g.ang;
    }
  });
  const up = (e) => {
    if (!S.ptrs.delete(e.pointerId)) return;
    if (S.ptrs.size < 2) pinch0 = null;
    if (performance.now() - lastMove > 90) S.omega = [0, 0, 0];         // held still before letting go: no fling
    if (reduced.matches) S.omega = [0, 0, 0];
  };
  c.addEventListener('pointerup', (e) => {
    const now = performance.now(), p = S.ptrs.get(e.pointerId);
    up(e);
    if (p && S.ptrs.size === 0 && Math.hypot(S.omega[0], S.omega[1]) < .5) {
      if (now - S.lastTap < 320) { S.lastTap = 0; api.flip(); } else S.lastTap = now;
    }
  });
  c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', (e) => {
    if (!S.active) return;
    e.preventDefault();
    S.zoomTarget = Math.min(S.maxZoom, Math.max(.55, S.zoomTarget * Math.exp(-e.deltaY * .0015)));
    S.dirty = true;
  }, { passive: false });
  c.addEventListener('dblclick', (e) => e.preventDefault());
}

/* ---------- frame ---------- */
function resize() {
  const c = S.canvas, dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; S.dirty = true; }
  const box = S.getArtbox?.();
  const fitR = Math.min(c.clientWidth, c.clientHeight) / 2;
  S.baseR = Math.min(fitR * .94, box && box.width ? box.width * .47 : fitR * .8);
  S.maxZoom = Math.max(1, (fitR * .98) / (S.baseR || 1));
  return w && h;
}
function frame(now) {
  S.raf = 0;
  if (!S.active || !S.gl) return;
  const dt = Math.min(.05, (now - (S.last || now)) / 1000); S.last = now;
  S.raf = requestAnimationFrame(frame);
  if (!resize()) return;

  // turntable: spin up / coast down like a real platter
  const target = S.playing && !reduced.matches ? RPM33 : 0;
  const k = target > S.spinVel ? 2.2 : 1.1;
  S.spinVel += (target - S.spinVel) * (1 - Math.exp(-k * dt));
  if (Math.abs(S.spinVel) > 1e-3) { S.spin = (S.spin + S.spinVel * dt) % (Math.PI * 2); S.dirty = true; }

  // fling momentum
  const w = Math.hypot(...S.omega);
  if (w > .02 && !S.ptrs.size) {
    S.q = qNorm(qMul(qAxis(S.omega[0], S.omega[1], S.omega[2], w * dt), S.q));
    const f = Math.exp(-1.8 * dt); S.omega = S.omega.map((v) => v * f); S.dirty = true;
  }
  if (Math.abs(S.zoom - S.zoomTarget) > 1e-3) { S.zoom += (S.zoomTarget - S.zoom) * (1 - Math.exp(-12 * dt)); S.dirty = true; }

  // scripted moves: entrance / exit pose, double-tap flip, new-song flip
  if (S.tween) {
    const tw = S.tween, t = Math.min(1, (now - tw.t0) / tw.ms), e = tw.ease(t);
    S.q = qSlerp(tw.from, tw.to, e);
    if (tw.zoomTo != null) S.zoom = S.zoomTarget = tw.zoom0 + (tw.zoomTo - tw.zoom0) * e;
    S.dirty = true;
    if (t >= 1) { S.tween = null; tw.done?.(); }
  }
  for (const key of ['flip', 'swapFlip']) {
    const f = S[key]; if (!f) continue;
    const t = Math.min(1, (now - f.t0) / f.ms), e = easeIO(t), da = (e - f.e) * f.angle; f.e = e;
    S.q = qNorm(qMul(qAxis(0, 1, 0, da), S.q)); S.dirty = true;
    if (f.mid && e >= .25) { f.mid(); f.mid = null; }    // a quarter turn in: edge-on
    if (t >= 1) S[key] = null;
  }
  if (!S.dirty) return;                                   // nothing moved: skip drawing (saves battery)
  S.dirty = false;
  draw();
}
function draw() {
  const gl = S.gl, c = S.canvas;
  gl.viewport(0, 0, c.width, c.height);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const f = 1 / Math.tan(FOV / 2);
  const dist = f * (c.clientHeight / 2) / Math.max(1, S.baseR * S.zoom);
  const model = qMat(qMul(S.q, qAxis(0, 0, 1, -S.spin)));
  const view = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -dist, 1]);
  const proj = perspective(FOV, c.width / c.height, Math.max(.05, dist - 3), dist + 3);
  gl.uniformMatrix4fv(S.u.uMVP, false, mul4(proj, mul4(view, model)));
  gl.uniformMatrix4fv(S.u.uModel, false, model);
  gl.uniform3f(S.u.uEye, 0, 0, dist);
  gl.uniform3fv(S.u.uTint, S.tint);
  gl.uniform1f(S.u.uSeed, S.seed);
  gl.uniform1i(S.u.uLabel, 0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, S.tex);
  gl.drawElements(gl.TRIANGLES, S.nIdx, gl.UNSIGNED_SHORT, 0);
}

const POSE = () => qNorm(qMul(qAxis(1, 0, 0, -.62), qAxis(0, 1, 0, .32)));

const api = {
  get active() { return S.active; },
  supported() {
    try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && c.getContext('webgl')); } catch { return false; }
  },
  /* opts: { track: {id, thumb, hue, title}, playing, tint:[r,g,b] 0..1, artbox: () => DOMRect } */
  open(canvas, opts) {
    if (S.active || !init(canvas)) return false;
    S.getArtbox = opts.artbox; S.playing = !!opts.playing; if (opts.tint) S.tint = opts.tint;
    S.active = true; S.closing = false; S.ptrs.clear(); S.omega = [0, 0, 0];
    S.q = [0, 0, 0, 1]; S.zoom = S.zoomTarget = 1; S.flip = S.swapFlip = null;
    S.spinVel = S.playing && !reduced.matches ? RPM33 : 0;   // it was already turning inside the sleeve
    api.setTrack(opts.track, true);
    S.tween = { from: [0, 0, 0, 1], to: POSE(), t0: performance.now(), ms: reduced.matches ? 1 : 900, ease };
    S.dirty = true; S.last = 0;
    resize(); draw();
    S.raf = requestAnimationFrame(frame);
    return true;
  },
  /* glide back to face-on, then call done(); instant skips the glide */
  close(done, instant) {
    if (!S.active) { done?.(); return; }
    const finish = () => { S.active = false; S.closing = false; cancelAnimationFrame(S.raf); S.raf = 0; S.ptrs.clear(); done?.(); };
    if (instant || reduced.matches || !S.gl) { finish(); return; }
    S.closing = true; S.omega = [0, 0, 0]; S.flip = null;
    // face-on, front side out, whichever way is nearer
    S.tween = { from: S.q, to: [0, 0, 0, 1], t0: performance.now(), ms: 480, ease: easeIO, zoom0: S.zoom, zoomTo: 1, done: finish };
  },
  flip() {
    if (!S.active || S.closing) return;
    S.flip = { t0: performance.now(), ms: reduced.matches ? 1 : 650, angle: Math.PI, e: 0 };
  },
  setTrack(t, first) {
    if (!t || !S.gl) return;
    S.track = t.id;
    const want = t.id;
    loadLabel(t, (cnv) => {
      if (S.track !== want) return;                       // a newer song came first
      const apply = () => { uploadLabel(cnv); S.seed = seedOf(t.id); };
      if (first || !S.active || reduced.matches) { apply(); return; }
      // new song while holding the record: a quick turn, swapping the label while it is edge-on
      S.swapFlip = { t0: performance.now(), ms: 800, angle: Math.PI * 2, e: 0, mid: apply };
    });
  },
  setPlaying(p) { S.playing = !!p; },
  setTint(rgb) { if (rgb) { S.tint = rgb; S.dirty = true; } },
};
window.Disc3D = api;
})();

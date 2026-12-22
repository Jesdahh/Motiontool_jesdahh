/* Coils and aura for Logo 3D: chains, a snake, thorns, wings, a crown and more, made to wrap or frame the logo.
   Everything is modelled here from simple maths (no downloaded models), so the site stays static.
   Each builder returns {group, update(p, n), ext, still}: p is the position in the loop (0..1), n whole cycles per
   loop, ext how far the object reaches from the middle (so the camera makes room), and still = true when the shape
   itself changes from frame to frame (Blender gets those as one frozen pose). */
import * as THREE from 'three';
import { mergeGeometries } from './BufferGeometryUtils.js';
import { surface, detail } from './models3d.js';

const TAU = Math.PI * 2, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = seed => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* what the slider does: from .5 up the usual sizes, below that all the way down to very thin */
const size = (a, b, k) => a >= .5 ? b + k * a : (b + k * .5) * (.12 + 1.76 * a);

export const AURA_GROUPS = [
  ['Chains and wraps', [['chain', 'Chain'], ['cuban', 'Cuban Link'], ['snake', 'Snake'], ['thorns', 'Thorns + Roses'], ['barbed', 'Barbed Wire'], ['ribbon', 'Liquid Metal'], ['tennis', 'Iced Tennis Chain'], ['pearls', 'Pearls + Stars'], ['cables', 'Cyber Cables']]],
  ['Around the logo', [['wings', 'Wings'], ['swords', 'Crossed Swords'], ['crown', 'Crown'], ['fangs', 'Fangs'], ['spikes', 'Tribal Spikes'], ['stars', 'Chrome Stars'], ['orbit', 'Y2K Orbit']]],
  ['Light and energy', [['lightning', 'Lightning'], ['flames', 'Flames'], ['rings', 'Rings'], ['halo', 'Halo'], ['eq', 'LED Equalizer'], ['hud', 'Sci-fi HUD'], ['lasers', 'Stage Lasers']]],
];
export const AURA_INFO = {
  wraps: ['chain', 'cuban', 'snake', 'thorns', 'barbed', 'ribbon', 'tennis', 'pearls', 'cables', 'orbit'], sits: ['crown', 'halo'],
  text: {chain: 'Steel links that wind round the name.', cuban: 'A heavy necklace that hangs in front of the logo. Try the Iced material.', snake: 'A snake with real scales that crawls round the name.', thorns: 'A thorny vine with roses.', barbed: 'Twisted wire with sharp barbs.', ribbon: 'Liquid metal that circles the logo.', tennis: 'Cut stones in a silver setting. They flash as they move.', pearls: 'A pearl string with chrome stars.', cables: 'Rubber cables with light running through them.', wings: 'Metal wings that beat.', swords: 'Two swords that clash.', crown: 'A gold crown with stones.', fangs: 'A metal jaw that bites.', spikes: 'Sharp tribal blades behind the logo.', stars: 'Chrome stars that turn and twinkle.', orbit: 'Sharp chrome orbits with a star, the classic Y2K logo look.', lightning: 'Electric arcs round the outline.', flames: 'Fire that rises from the letters.', rings: 'Neon tubes that circle the logo.', halo: 'A ring of light.', eq: 'An LED equalizer round the logo that follows the beat.', hud: 'Turning sci-fi rings and markers behind the logo.', lasers: 'Laser beams that sweep behind the logo.'},
};
export const AURA_METALS = [['auto', 'Natural'], ['silver', 'Silver'], ['gold', 'Gold'], ['black', 'Black chrome'], ['rose', 'Rose gold'], ['iced', 'Iced'], ['worn', 'Worn steel'], ['holo', 'Holo'], ['logo', 'Same as logo']];
const METAL = {silver: ['#eef0f5', .1], gold: ['#ffc65c', .14], black: ['#3a3c46', .12], rose: ['#f3a283', .12], iced: ['#eef2fa', .1], worn: ['#aeb3be', .3], holo: ['#eef1fa', .1]};

/* ---------------------------------------------------------------- paths */
/* a closed curve sampled at even steps, with a frame at every point: t along, n outwards, b across */
function makePath(fn, out, N = 1000, smooth = 7) {
  const raw = []; for (let i = 0; i < N * 2; i++) raw.push(fn(i / (N * 2)));
  const even = pts => {
    const L = [0], M = pts.length; for (let i = 0; i < M; i++) L.push(L[i] + pts[i].distanceTo(pts[(i + 1) % M]));
    const o = []; let k = 0; for (let i = 0; i < N; i++) { const d = L[M] * i / N; while (L[k + 1] < d) k++; o.push(pts[k].clone().lerp(pts[(k + 1) % M], (d - L[k]) / Math.max(1e-9, L[k + 1] - L[k]))); }
    return [o, L[M]];
  };
  let [P] = even(raw);
  for (let s = 0; s < 3; s++) P = P.map((_, i) => { const a = V3(); for (let j = -smooth; j <= smooth; j++) a.add(P[(i + j + N) % N]); return a.multiplyScalar(1 / (2 * smooth + 1)); });
  let len;[P, len] = even(P);
  const T = P.map((_, i) => P[(i + 1) % N].clone().sub(P[(i - 1 + N) % N]).normalize());
  const Nn = P.map((p, i) => { const o = out(p).normalize(); return o.addScaledVector(T[i], -o.dot(T[i])).normalize(); });
  const A = {p: V3(), t: V3(), n: V3(), b: V3()};
  return {len, N, at(u, o = A) {
    const f = fract(u) * N, i = Math.floor(f) % N, j = (i + 1) % N, k = f - Math.floor(f);
    o.p.lerpVectors(P[i], P[j], k); o.t.lerpVectors(T[i], T[j], k).normalize(); o.n.lerpVectors(Nn[i], Nn[j], k); o.n.addScaledVector(o.t, -o.n.dot(o.t)).normalize(); o.b.crossVectors(o.t, o.n); return o;
  }};
}
/* wraps round the name from left to right and back, so it crosses the front in loose X shapes and never cuts through the letters */
function wrapPath(c, m, turns, sag = 0, ph = 0) {
  if (c.v && c.v.path) return variedPath(c, m);
  const X = c.W / 2 + m * .6, K = Math.max(1, turns || clamp(Math.round(c.W / c.H * .95), 2, 5)), pw = v => Math.sign(v) * Math.pow(Math.abs(v), .55);
  return makePath(t => {
    const th = TAU * K * t + ph, C = Math.cos(th), Sn = Math.sin(th), mm = m * (1.25 + .45 * Math.sin(TAU * t));
    return V3(-X * Math.asin(.95 * Math.cos(TAU * t)) / Math.asin(.95), pw(C) * (c.H / 2 + mm) - sag * (1 - Math.abs(C)), pw(Sn) * (c.D / 2 + mm));
  }, p => V3(0, p.y / Math.pow(c.H / 2 + m, 2) * .15, p.z / Math.pow(c.D / 2 + m, 2)).add(V3(0, 1e-4, 1e-4)));
}

/* ---------------------------------------------------------------- shuffle: other places, sizes and motions */
export const AURA_MOVES = [['auto', 'Shuffled'], ['flow', 'Normal'], ['reverse', 'Reverse'], ['rock', 'Back and forth'], ['surge', 'Stop and go'], ['fast', 'Fast'], ['still', 'Hold still']];
const WRAPS = ['chain', 'cuban', 'snake', 'thorns', 'barbed', 'tennis', 'pearls', 'cables'], KINDS = ['wrap', 'frame', 'orbit', 'sash', 'side', 'wave'];
/* everything that differs from the standard pose, drawn from one number, so the same number always gives the same look */
function makeVar(id, o) {
  const sd = o.seed | 0, mv = o.move && o.move !== 'auto' ? o.move : ''; if (!sd && !mv) return null;
  let h = 2166136261; for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const r = rnd((h ^ Math.imul(sd, 2654435761)) >>> 0), pick = a => a[Math.floor(r() * a.length) % a.length], w = clamp(o.wild ?? .7, .1, 1), v = {r, w, k: 1, warp: 'flow', outer: 'none', ph: 0, size: 1};
  const kind = pick(KINDS), size = 1 + (r() - .42) * .75 * w, k = pick([1, 1, 2]), warp = pick(['flow', 'reverse', 'flow', 'reverse', 'surge', 'rock']), outer = r(), ph = r();
  if (sd && o.place !== false) { v.place = true; if (WRAPS.includes(id)) v.path = w < .3 ? 'wrap' : kind; }
  if (sd && o.scale !== false) v.size = size;
  if (sd && o.motion !== false) { v.motion = true; v.k = k; v.warp = warp; v.ph = ph; v.amp = 1 + (r() - .4) * 1.1 * w; v.outer = outer < .4 ? 'none' : outer < .62 ? 'breathe' : outer < .82 ? 'bob' : 'sway'; if (WRAPS.includes(id) && v.outer !== 'none') v.outer = 'breathe'; if (['flames', 'lightning'].includes(id)) { v.warp = 'flow'; v.outer = 'none'; v.k = 1; } }
  if (mv) { v.k = mv === 'fast' ? 3 : 1; v.warp = ['fast', 'flow'].includes(mv) ? 'flow' : mv; if (mv === 'still') v.outer = 'none'; if (['flames', 'lightning'].includes(id)) v.k = mv === 'fast' ? 2 : 1; }
  return v;
}
/* other routes round the logo. Every one of them stays outside the box the letters fill */
function variedPath(c, m) {
  const v = c.v, r = v.r, w = v.w, hx = c.W / 2, hy = c.H / 2, hz = c.D / 2, X = hx + m * 1.6, Y = hy + m * 1.25, Z = hz + m * 1.25, pw = (q, e) => Math.sign(q) * Math.pow(Math.abs(q), e), ph = r() * TAU, sg = r() < .5 ? -1 : 1, a = r(), b = r(); let fn;
  if (v.path === 'frame') { const n = a < .5 ? 1 : 2, g = m * 1.3 + (.04 + .16 * b) * w, za = Math.min(hz + m, .3), kz = 2 + (b * 3 | 0); fn = t => { const th = TAU * n * t, e = g + (n > 1 ? m * 1.25 * (1 + Math.cos(TAU * t)) : 0); return V3((hx + e) * pw(Math.cos(th), .42), (hy + e) * pw(Math.sin(th), .42), za * Math.sin(kz * TAU * t + ph)); }; }
  else if (v.path === 'orbit') { const n = 2 + (a * 2 | 0), A = hx + .28 + .15 * b * w, Rz = Math.max(hz + m * 2, A * .62), T = Math.asin(Math.min(.84, (hy + m * 1.6) / Rz)); fn = t => { const th = TAU * n * t + ph, q = T * Math.cos(TAU * t + a * 6), s = Math.sin(th) * Rz; return V3(A * Math.cos(th), s * Math.sin(q) * sg, s * Math.cos(q)); }; }
  else if (v.path === 'sash') { const n = 2 + (a * 3 | 0), sp = Math.min(c.W * .16, m * 1.5 * n) * (n > 1 ? 1 : 0), lean = Math.min(X, Math.max(hy * .8, X * (.35 + .6 * b))); fn = t => { const th = TAU * n * t, C = Math.cos(th); return V3(lean * C + sp * Math.cos(TAU * t), -sg * (Y + m * .5) * C, Z * pw(Math.sin(th), .36)); }; }
  else if (v.path === 'side') { const n = 2 + (a * 2 | 0), cx = sg * hx * (.5 + .2 * b), xr = Math.max(m * 2 * n, hx * .34); fn = t => { const th = TAU * n * t + ph; return V3(cx + xr * Math.cos(TAU * t), pw(Math.cos(th), .5) * (Y + m * .4 * Math.sin(TAU * t)), pw(Math.sin(th), .5) * (Z + m * .5 * Math.sin(TAU * t))); }; }
  else if (v.path === 'wave') { const n = 2 + (a * 2 | 0); fn = t => { const th = TAU * t; return V3(sg * X * Math.sin(th), Y * (.55 + .5 * b) * Math.sin(n * th + (n % 2 ? 0 : Math.PI / 2 * (b > .5 ? 1 : 0))), Z * pw(Math.cos(th), .3)); }; }
  else { const K = clamp(Math.round(c.W / c.H * (.5 + 1.1 * a)), 1, 6); fn = t => { const th = TAU * K * t + ph, C = Math.cos(th), S = Math.sin(th), mm = m * (1.25 + .45 * Math.sin(TAU * t)); return V3(-sg * X * Math.asin(.95 * Math.cos(TAU * t)) / Math.asin(.95), pw(C, .55) * (hy + mm) - c.H * .08 * b * (1 - Math.abs(C)), pw(S, .55) * (hz + mm)); }; }
  let bx = 0, by = 0; for (let i = 0; i < 200; i++) { const p = fn(i / 200); bx = Math.max(bx, Math.abs(p.x)); by = Math.max(by, Math.abs(p.y)); } v.ext = [bx + m, by + m];
  return makePath(fn, p => V3(p.x / (X * X) * (v.path === 'frame' || v.path === 'side' ? 1 : .15), p.y / (Y * Y) * (v.path === 'frame' ? 1 : .3), p.z / (Z * Z)).add(V3(0, 1e-4, 1e-4)));
}

/* ---------------------------------------------------------------- shapes */
/* a tube that can be rewritten every frame: R(i/n) gives its half height and half width */
class LiveTube {
  constructor(rings, sides) {
    this.rings = rings; this.sides = sides; const g = this.geo = new THREE.BufferGeometry(), n = (rings + 1) * (sides + 1), uv = new Float32Array(n * 2), ix = [];
    this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3);
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) { const k = (i * (sides + 1) + j) * 2; uv[k] = i / rings; uv[k + 1] = j / sides; if (i < rings && j < sides) { const a = i * (sides + 1) + j, b = a + sides + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    this.f = {p: V3(), t: V3(), n: V3(), b: V3()};
  }
  set(frame, radius) {
    const {rings, sides, pos, nor, f} = this; let k = 0;
    for (let i = 0; i <= rings; i++) {
      const u = i / rings; frame(u, f); const [rh, rw] = radius(u), du = .5 / rings, [r1] = radius(Math.min(1, u + du)), [r0] = radius(Math.max(0, u - du)), sl = (r1 - r0) / (this.len || 1) / (2 * du);
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * TAU, c = Math.cos(a), s = Math.sin(a);
        pos[k] = f.p.x + f.n.x * c * rh + f.b.x * s * rw; pos[k + 1] = f.p.y + f.n.y * c * rh + f.b.y * s * rw; pos[k + 2] = f.p.z + f.n.z * c * rh + f.b.z * s * rw;
        const nc = c * rw, ns = s * rh, l = 1 / Math.max(1e-9, Math.hypot(nc, ns)); let nx = (f.n.x * nc + f.b.x * ns) * l - f.t.x * sl, ny = (f.n.y * nc + f.b.y * ns) * l - f.t.y * sl, nz = (f.n.z * nc + f.b.z * ns) * l - f.t.z * sl;
        const q = 1 / Math.hypot(nx, ny, nz); nor[k] = nx * q; nor[k + 1] = ny * q; nor[k + 2] = nz * q; k += 3;
      }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; this.geo.boundingSphere = null;
  }
}
/* a surface from a function of (u, v); closed = the v direction joins up */
function surf(fn, nu, nv, flip = false) {
  const g = new THREE.BufferGeometry(), pos = [], uv = [], ix = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = fn(i / nu, j / nv); pos.push(p.x, p.y, p.z); uv.push(i / nu, j / nv); if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; flip ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/* a rounded chain link: a wire bent into an oval with straight sides; `flat` > 1 squares the wire off like a Cuban link */
function linkGeo(half, r, w, flat = 1, M = 56, K = 14) {
  const per = 4 * half + TAU * r, wx = w, wz = w * flat;
  const at = d => {
    d = fract(d) * per;
    if (d < 2 * half) return [-half + d, -r, 0, -1]; d -= 2 * half;
    if (d < Math.PI * r) { const a = -Math.PI / 2 + d / r; return [half + Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a)]; } d -= Math.PI * r;
    if (d < 2 * half) return [half - d, r, 0, 1]; d -= 2 * half;
    const a = Math.PI / 2 + d / r; return [-half + Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a)];
  };
  const pw = v => Math.sign(v) * Math.pow(Math.abs(v), flat > 1 ? .72 : 1);
  return surf((u, v) => { const [x, y, nx, ny] = at(u), a = v * TAU, c = pw(Math.cos(a)) * wx, s = pw(Math.sin(a)) * wz; return V3(x + nx * c, y + ny * c, s); }, M, K, true);
}
/* a blade: a pointed leaf with a sharp ridge down the middle. w(u) half width, h(u) half thickness, bend(u) sideways curve */
function bladeGeo(len, w, h, bend = () => 0, lift = () => 0, nu = 28) {
  const side = z => surf((u, v) => { const s = v * 2 - 1; return V3(u * len, bend(u) + s * w(u), lift(u) + z * h(u) * (1 - Math.abs(s))); }, nu, 2, z < 0);
  const crisp = g => { const n = g.toNonIndexed(); g.dispose(); const p = n.attributes.position; n.computeVertexNormals();
    /* smooth along the blade, sharp across the ridge */
    const m = new Map(), key = i => { const c = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(4)).join(), f = Math.floor(i / 6) % 2; return c + '|' + f; };
    const N = n.attributes.normal; for (let i = 0; i < p.count; i++) { const k = key(i), e = m.get(k) || V3(); e.add(V3(N.getX(i), N.getY(i), N.getZ(i))); m.set(k, e); }
    for (let i = 0; i < p.count; i++) { const e = m.get(key(i)).clone().normalize(); N.setXYZ(i, e.x, e.y, e.z); } return n; };
  return mergeGeometries([crisp(side(1)), crisp(side(-1))]);
}
function place(im, i, p, x, y, z, s = 1) { const m = place.m || (place.m = new THREE.Matrix4()); m.makeBasis(x, y, z); if (s !== 1) m.scale(place.v.setScalar(s)); m.setPosition(p); im.setMatrixAt(i, m); }
place.v = V3();

/* a puffy four-point star */
let STAR = null;
function starGeo() {
  if (STAR) return STAR.clone();
  const face = z => surf((u, v) => { const t = v * TAU, ct = Math.cos(t), st = Math.sin(t), rr = 1 / Math.pow(Math.pow(Math.abs(ct), .56) + Math.pow(Math.abs(st), .56), 1 / .56), k = Math.pow(u, .9); return V3(ct * rr * k, st * rr * k, z * .26 * Math.pow(1 - Math.pow(u, 1.4), .75) * (.25 + .75 * Math.pow(rr, .4))); }, 16, 96, z < 0);
  STAR = mergeGeometries([face(1), face(-1)]); return STAR.clone();
}

/* ---------------------------------------------------------------- pictures for skins */
function canvasOf(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tile(c, srgb) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
/* overlapping scales as a normal map: each scale is a raised, pointed leaf */
let SCALE_N = null;
function scaleNormal() {
  if (SCALE_N) return SCALE_N;
  const S = 128, h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let best = 0; for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]]) { const dx = (x / S - ox), dy = (y / S - oy), d = Math.abs(dx) * 1.02 + Math.abs(dy) * 1.02; best = Math.max(best, Math.pow(clamp(1 - d / .5, 0, 1), .45) * (1 + dx * .5)); }
    h[y * S + x] = best;
  }
  const c = canvasOf(S, S, x => { const id = x.createImageData(S, S); for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) { const a = h[y * S + (i + 1) % S] - h[y * S + (i + S - 1) % S], b = h[((y + 1) % S) * S + i] - h[((y + S - 1) % S) * S + i], n = V3(-a * 5, b * 5, 1).normalize(), k = (y * S + i) * 4; id.data[k] = (n.x * .5 + .5) * 255; id.data[k + 1] = (n.y * .5 + .5) * 255; id.data[k + 2] = (n.z * .5 + .5) * 255; id.data[k + 3] = 255; } x.putImageData(id, 0, 0); });
  return SCALE_N = c;
}
function snakeSkin() {
  /* dark diamonds with a pale rim along the back, lighter belly; u runs along the body, v round it (0 = back) */
  return canvasOf(256, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); for (const [s, c] of [[0, '#2f7d46'], [.22, '#256b3b'], [.38, '#7f9a4e'], [.5, '#d9d6a0'], [.62, '#7f9a4e'], [.78, '#256b3b'], [1, '#2f7d46']]) g.addColorStop(s, c);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const dia = (cy, s, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(w * (.5 - s), cy); x.lineTo(w * .5, cy - h * s * .42); x.lineTo(w * (.5 + s), cy); x.lineTo(w * .5, cy + h * s * .42); x.fill(); };
    for (const cy of [0, h]) { dia(cy, .5, '#c9b458'); dia(cy, .42, '#0d2316'); dia(cy, .2, '#2c6d3c'); }
    x.fillStyle = '#12301d'; for (const cy of [h * .27, h * .73]) for (const cx of [0, w]) { x.beginPath(); x.ellipse(cx, cy, w * .13, h * .06, 0, 0, TAU); x.fill(); }
  });
}

function headSkin() {
  /* u runs from the neck to the nose, v from one cheek over the top to the other */
  return canvasOf(256, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); for (const [s, c] of [[0, '#d2cf96'], [.09, '#a9b56a'], [.16, '#256b3b'], [.5, '#2f7d46'], [.84, '#256b3b'], [.91, '#a9b56a'], [1, '#d2cf96']]) g.addColorStop(s, c); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const arrow = (s, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(-9, h * (.5 - .2 * s)); x.lineTo(w * .34, h * (.5 - .16 * s)); x.lineTo(w * (.56 + .1 * s), h * .5); x.lineTo(w * .34, h * (.5 + .16 * s)); x.lineTo(-9, h * (.5 + .2 * s)); x.fill(); };
    arrow(1.15, '#c9b458'); arrow(1, '#0d2316'); arrow(.45, '#2c6d3c');
    for (const d of [-1, 1]) { x.strokeStyle = '#0d2316'; x.lineWidth = h * .055; x.beginPath(); x.moveTo(0, h * (.5 + d * .33)); x.quadraticCurveTo(w * .4, h * (.5 + d * .34), w * .58, h * (.5 + d * .27)); x.stroke(); }
  });
}

/* ---------------------------------------------------------------- the objects */
const B = {
  chain(c, a) {
    const s = c.S * size(a, .75, .75), w = .0135 * s, r = .033 * s, half = .026 * s, m = r + w + .02, P = wrapPath(c, m, 0, c.H * .1, 1.9);
    let n = Math.round(P.len / (2 * (half + r) - 2 * w)); n = Math.max(12, n - n % 2);
    const im = new THREE.InstancedMesh(linkGeo(half, r, w), c.metal('silver'), n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, y = V3(), z = V3(), K = Math.SQRT1_2;
    const set = q => { const sh = q * 2 * Math.max(2, Math.round(n / 24)); for (let i = 0; i < n; i++) { P.at((i + sh) / n, F); const e = i % 2 ? -K : K; y.copy(F.n).multiplyScalar(K).addScaledVector(F.b, e); z.crossVectors(F.t, y); place(im, i, F.p, F.t, y, z, i < cut * n ? 1 : 1e-5); } im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; };
    let cut = 1; set(0); return {o: im, draw: k => { cut = k; }, update: (p, k) => set(fract(p * k)), still: 1, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
  },
  cuban(c, a) {
    /* a heavy necklace: hangs in front of the logo and closes behind it */
    const s = c.S * size(a, .8, .7), w = .026 * s, r = .052 * s, half = .03 * s, X = c.W / 2 + .16 * s, drop = c.H / 2 + .2 * s + c.W * .07, Z = c.D / 2 + .16 * s;
    const v = c.v, neck = !v || !v.path || v.path === 'wrap' || v.path === 'orbit', lo = v && v.place ? .72 + .55 * v.r() : 1, dy = drop * lo; if (v && neck) v.ext = [X + r, Math.max(dy, c.H / 2) + r * 1.5];
    const P = !neck ? variedPath(c, r * .7 + w * 1.4) : makePath(t => { const th = TAU * t, x = Math.sin(th), f = Math.cos(th); return V3(X * x, f > 0 ? -dy * Math.pow(f, .62) + c.H * .22 * (1 - f) : c.H * .22 + .12 * s * -f, Z * Math.sign(f) * Math.pow(Math.abs(f), .6)); }, p => V3(p.x * .25, p.y * .6 - .1, p.z * 3 + 1e-3));
    const pitch = (half + r) * 1.02, n = Math.round(P.len / pitch), im = new THREE.InstancedMesh(linkGeo(half, r, w, 1.5, 40, 12), c.metal('gold'), n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, x = V3(), y = V3(), z = V3(), ca = Math.cos(.62), sa = Math.sin(.62);
    const set = q => { for (let i = 0; i < n; i++) { P.at((i + q * Math.max(1, Math.round(n / 14))) / n, F); /* every link leans the same way and lies across its neighbour */ x.copy(F.t).multiplyScalar(ca).addScaledVector(F.n, sa * .62).addScaledVector(F.b, sa * .5).normalize(); z.copy(F.n).addScaledVector(x, -F.n.dot(x)).normalize(); y.crossVectors(z, x); place(im, i, F.p, x, y, z, i < cut * n ? 1 : 1e-5); } im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; };
    let cut = 1; set(0); return {o: im, draw: k => { cut = k; }, update: (p, k) => set(fract(p * k)), still: 1, ext: [X + r, drop + r * 1.5]};
  },
  snake(c, a) {
    const s = c.S * size(a, .75, .7), rad = .062 * s, m = rad * 1.25 + .02, P = wrapPath(c, m, clamp(Math.round(c.W / c.H * .6), 1, 4), 0, 1.9), L = clamp(7.5 / P.len, .4, .72), g = new THREE.Group(), nat = c.metalId === 'auto';
    const rep = Math.round(P.len * L / (rad * 3.6)), nm = tile(scaleNormal()); nm.repeat.set(rep * 9, 14);
    const skin = nat ? new THREE.MeshPhysicalMaterial({map: tile(snakeSkin(), true), metalness: .25, roughness: .34, clearcoat: .7, clearcoatRoughness: .22, iridescence: .3, envMapIntensity: 1.1}) : c.metal('silver').clone();
    if (skin.map) skin.map.repeat.set(rep, 1); skin.normalMap = nm; skin.normalScale = new THREE.Vector2(.75, .75); skin.name = 'Snake skin';
    const T = new LiveTube(330, 22); T.len = P.len * L; const body = new THREE.Mesh(T.geo, skin); body.frustumCulled = false; g.add(body);
    const prof = v => { const e = Math.min(1, Math.pow(clamp(v / .42, 0, 1), .8) + .02), neck = 1 - .36 * sstep(.88, .97, v), r = rad * e * neck * (1 + .06 * Math.sin(v * 21)); return [r * .92, r * 1.04]; };
    /* head: an upper skull and a lower jaw, wide at the cheeks, with brow ridges, eyes, fangs and a forked tongue */
    const hs = rad * 1.18, head = new THREE.Group(), hm = nat ? new THREE.MeshPhysicalMaterial({map: tile(headSkin(), true), metalness: .25, roughness: .36, clearcoat: .8, clearcoatRoughness: .2, iridescence: .3}) : c.metal('silver').clone();
    const hn = tile(scaleNormal()); hn.repeat.set(9, 12); hm.normalMap = hn; hm.normalScale = new THREE.Vector2(.45, .45); hm.name = 'Snake head';
    const W = u => .62 + .62 * sstep(0, .36, u) - .52 * sstep(.42, .92, u) - .72 * Math.pow(sstep(.86, 1, u), 1.6), Hh = u => .66 + .2 * sstep(0, .34, u) - .42 * sstep(.4, .95, u) - .44 * Math.pow(sstep(.86, 1, u), 1.6);
    const Ln = 3.5, dome = (top) => surf((u, v) => { const t = v * Math.PI, cs = Math.cos(t), sn = Math.sin(t), w = Math.max(.001, W(u)), h = Math.max(.001, Hh(u)); let y = Math.pow(sn, .75) * h * (top ? 1 : -.52); if (top) y += .16 * Math.exp(-Math.pow((u - .5) / .13, 2)) * Math.exp(-Math.pow((Math.abs(cs) - .62) / .2, 2)); return V3(u * Ln - .1, y, cs * w * (top ? 1 : .9)); }, 34, 22, !top);
    const under = surf((u, v) => V3(u * Ln - .1, 0, (v * 2 - 1) * W(u) * .97), 20, 2, false), mouthM = new THREE.MeshStandardMaterial({color: '#7a1420', roughness: .5, side: THREE.DoubleSide});
    head.add(new THREE.Mesh(dome(true), hm), new THREE.Mesh(under, mouthM));
    const jaw = new THREE.Group(); jaw.add(new THREE.Mesh(dome(false), hm), new THREE.Mesh(under.clone(), mouthM)); head.add(jaw);
    const ivory = new THREE.MeshPhysicalMaterial({color: '#fff6e0', roughness: .2, clearcoat: 1}), eye = new THREE.MeshPhysicalMaterial({color: '#ffcf2e', emissive: nat ? '#ff9a00' : c.glow('#ff3020'), emissiveIntensity: 1.6, roughness: .15, clearcoat: 1}), dark = new THREE.MeshStandardMaterial({color: '#050505', roughness: .25});
    for (const sd of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(.21, 18, 14), eye); e.position.set(1.95, .53, sd * .8); const sl = new THREE.Mesh(new THREE.SphereGeometry(.17, 14, 10), dark); sl.scale.set(.24, .34, 1); sl.rotation.x = 0; const pv = new THREE.Group(); sl.scale.set(1, .26, .4); sl.position.z = .175; pv.add(sl); pv.lookAt(.25, .62 , sd); e.add(pv); head.add(e);
      const br = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 12), hm); br.scale.set(1.35, .42, .75); br.position.set(1.8, .72, sd * .66); br.rotation.x = sd * .5; head.add(br);
      const no = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), dark); no.position.set(3.0, .4, sd * .27); head.add(no);
      const f = new THREE.Mesh(surf((u, v) => { const q = v * TAU, r = .085 * (1 - u); return V3(Math.cos(q) * r - .22 * u * u, -u * .62, Math.sin(q) * r); }, 10, 10), ivory); f.position.set(2.72, .02, sd * .36); head.add(f);
    }
    const tM = new THREE.MeshPhysicalMaterial({color: '#e0213a', roughness: .3, clearcoat: .6}), tongue = new THREE.Group(), tube = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, r, 6), tM);
    tongue.add(tube([V3(0, 0, 0), V3(.6, .04, 0), V3(1.1, -.02, 0)], .045), tube([V3(1.1, -.02, 0), V3(1.4, 0, .09), V3(1.75, .1, .24)], .028), tube([V3(1.1, -.02, 0), V3(1.4, 0, -.09), V3(1.75, .1, -.24)], .028)); tongue.position.set(2.5, -.06, 0); head.add(tongue);
    head.scale.setScalar(hs); g.add(head);
    const F = {p: V3(), t: V3(), n: V3(), b: V3()}, M = new THREE.Matrix4(), z = V3(), side = rad * .55, wob = Math.round(P.len / .75);
    const fr = (u, o) => { P.at(u, o); const w = side * Math.sin(TAU * wob * u); o.p.addScaledVector(o.b, w); o.t.addScaledVector(o.b, side * TAU * wob / P.len * Math.cos(TAU * wob * u)).normalize(); o.b.crossVectors(o.t, o.n).normalize(); return o; };
    const set = (q, p) => {
      T.set((v, o) => fr(q - L * (1 - v), o), prof); fr(q, F); const A = fr(q + rad * 2.4 / P.len, {p: V3(), t: V3(), n: V3(), b: V3()});
      const x = A.p.clone().sub(F.p).normalize(), y = F.n.clone().addScaledVector(x, -F.n.dot(x)).normalize(); z.crossVectors(x, y); M.makeBasis(x, y, z); head.quaternion.setFromRotationMatrix(M); head.position.copy(F.p).addScaledVector(x, -rad * .2).addScaledVector(y, rad * .16);
      const fl = fract(p * 3), out = sstep(.05, .14, fl) * sstep(.5, .4, fl); tongue.scale.set(.06 + out, 1, 1); tongue.visible = out > .03; tongue.rotation.z = .16 * Math.sin(TAU * 12 * p) * out; jaw.rotation.z = -(.13 + .2 * sstep(.52, .62, fl) * sstep(.95, .8, fl));
    };
    let q0 = 0, best = -1e9; for (let i = 0; i < 200; i++) { P.at(i / 200, F); const v = (F.p.z > c.D * .4 ? 1 : -3) + F.t.y * .8 + F.p.y / c.H * 1.4 + Math.abs(F.p.x) / c.W * .6; if (v > best) { best = v; q0 = i / 200; } }
    set(q0, .1); return {o: g, update: (p, k) => set(fract(p * k) + q0, p), still: 1, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
  },
  thorns(c, a) {
    const s = c.S * size(a, .75, .7), rad = .021 * s, m = rad + .035, P = wrapPath(c, m, 0, 0, 1.1), g = new THREE.Group(), nat = c.metalId === 'auto', R = rnd(7);
    const stem = nat ? detail(new THREE.MeshPhysicalMaterial({color: '#2b4a22', roughness: .6, metalness: 0, clearcoat: .2, clearcoatRoughness: .5, envMapIntensity: .8}), 'bark', 2) : c.metal('black'), T = new LiveTube(900, 9); T.len = P.len;
    const kn = 46, two = [0, 1].map(k => { const t = new LiveTube(900, 8); t.len = P.len; t.set((u, o) => { P.at(u, o); const q = TAU * Math.round(P.len / .42) * u + k * Math.PI; o.p.addScaledVector(o.n, Math.cos(q) * rad * 1.1).addScaledVector(o.b, Math.sin(q) * rad * 1.1); return o; }, u => { const r = rad * (k ? .72 : 1) * (1 + .16 * Math.pow(Math.abs(Math.sin(kn * Math.PI * u)), 8)); return [r, r]; }); return t.geo; });
    g.add(new THREE.Mesh(mergeGeometries(two), stem)); T.geo.dispose();
    const F = {p: V3(), t: V3(), n: V3(), b: V3()}, x = V3(), y = V3(), z = V3();
    const thorn = surf((u, v) => { const q = v * TAU, r = rad * .8 * Math.pow(1 - u, 1.25); return V3(Math.cos(q) * r * 1.5 - rad * 1.6 * u * u, u * rad * 5, Math.sin(q) * r); }, 10, 9, true), nt = Math.round(P.len / (.085 * s)), tm = new THREE.InstancedMesh(thorn, nat ? new THREE.MeshPhysicalMaterial({color: '#5a2b22', roughness: .4, clearcoat: .5}) : stem, nt);
    for (let i = 0; i < nt; i++) { P.at((i + R() * .5) / nt, F); const q = R() * TAU; y.copy(F.n).multiplyScalar(Math.cos(q)).addScaledVector(F.b, Math.sin(q)); if (y.z * Math.sign(F.p.z) < -.2) y.negate(); z.crossVectors(F.t, y); place(tm, i, F.p, F.t, y, z, .7 + R() * .6); }
    g.add(tm);
    /* a rose: petals in a spiral, tight in the middle and opening outwards */
    const petals = [], NP = 17; for (let i = 0; i < NP; i++) {
      const k = i / (NP - 1), ang = i * 2.39996 + R() * .3, Rk = .05 + .66 * Math.pow(k, .9), wd = lerp(1.7, 1.02, Math.pow(k, .45)), hk = lerp(.82, .62, k), open = sstep(.45, 1, k);
      petals.push(surf((u, v) => {
        const t = (v - .5) * 2, e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6))), top = u * (.72 + .28 * e), bulge = Math.sin(Math.min(1, u * 1.35) * Math.PI * .5), lean = (1 - open) * -.1 * u * u * Rk + open * (.1 * u + .3 * Math.pow(u, 3)), rr = .05 + Rk * bulge * (1 + .05 * t * t) + lean, q = ang + t * wd * (.55 + .45 * Math.sin(Math.PI * Math.min(1, u * .7 + .15)));
        return V3(Math.cos(q) * rr, hk * top - open * .26 * Math.pow(u, 4) - .22 * k, Math.sin(q) * rr);
      }, 20, 20));
    }
    /* dark in the folds, brighter towards the rolled rims */
    petals.forEach((q, i) => { const n = q.attributes.position.count, uv = q.attributes.uv, C = new Float32Array(n * 3); for (let j = 0; j < n; j++) { const u = uv.getX(j), e = .16 + .84 * Math.pow(u, 1.5) * (.55 + .45 * i / (NP - 1)) + .25 * sstep(.9, 1, u); C[j * 3] = e; C[j * 3 + 1] = e * (.6 + .5 * u * u); C[j * 3 + 2] = e * (.7 + .4 * u * u); } q.setAttribute('color', new THREE.BufferAttribute(C, 3)); });
    const rose = mergeGeometries(petals); petals.forEach(q => q.dispose());
    const rM = nat ? detail(new THREE.MeshPhysicalMaterial({color: '#d30a24', vertexColors: true, roughness: .5, sheen: .55, sheenColor: new THREE.Color('#ff4a5e'), sheenRoughness: .45, envMapIntensity: .75, side: THREE.DoubleSide}), 'petal') : c.metal('silver'); rM.side = THREE.DoubleSide;
    const leaf = bladeGeo(1, u => .3 * Math.pow(Math.sin(Math.PI * Math.pow(u, .8)), .8) * (1 - .16 * fract(u * 11)) + .002, () => .02, () => 0, u => .22 * u * u - .1 * Math.sin(u * 9) * u, 66), lM = nat ? detail(new THREE.MeshPhysicalMaterial({color: '#1f4d22', roughness: .5, clearcoat: .35, clearcoatRoughness: .35, envMapIntensity: .8, side: THREE.DoubleSide}), 'leaf') : stem;
    const nr = clamp(Math.round(c.W / c.H * 1.3), 3, 6), ri = new THREE.InstancedMesh(rose, rM, nr), li = new THREE.InstancedMesh(leaf, lM, nr * 3), rs = .15 * s;
    /* roses sit where the vine runs along the top, bottom and ends, so the letters stay readable */
    const spots = []; for (let i = 0; i < 400; i++) { P.at(i / 400, F); spots.push([Math.abs(F.p.y) / (c.H / 2) + .55 * Math.abs(F.p.x) / (c.W / 2) + (F.p.z > 0 ? .1 : 0), i / 400, F.p.clone()]); } spots.sort((q, w) => w[0] - q[0]);
    const pick = []; for (const q of spots) { if (pick.every(w => w[2].distanceTo(q[2]) > Math.max(c.W / nr * .85, rs * 2.6))) pick.push(q); if (pick.length >= nr) break; }
    pick.forEach((q, i) => { P.at(q[1], F); y.set(F.p.x / c.W * .5, Math.sign(F.p.y) * .22, 1).normalize(); x.set(1, 0, 0).addScaledVector(y, -y.x).normalize(); z.crossVectors(x, y); const pp = F.p.clone(); pp.z = Math.max(pp.z, c.D * .3) + rad * 2.6; place(ri, i, pp, x, y, z, rs * (.85 + R() * .35)); for (let j = 0; j < 3; j++) { const an = j * 2.1 + R() + i, d = x.clone().multiplyScalar(Math.cos(an)).addScaledVector(z, Math.sin(an)), e = V3().crossVectors(y, d); place(li, i * 3 + j, pp, d, e, y, rs * 1.75); } });
    for (let i = pick.length; i < nr; i++) { place(ri, i, V3(), V3(), V3(), V3()); for (let j = 0; j < 3; j++) place(li, i * 3 + j, V3(), V3(), V3(), V3()); }
    g.add(ri, li);
    const vine = g.children[0].geometry, half = vine.index.count / 2; vine.setDrawRange(0, Infinity);
    const M0 = [tm, ri, li].map(q => q.instanceMatrix.array.slice()), at = [i => i / nt, i => (pick[i] || [0, 1])[1], i => (pick[i / 3 | 0] || [0, 1])[1]], ord = vine.index.array.slice(); let was = 1;
    const draw = k => { if (k === was) return; was = k; const w = Math.floor(900 * k) * 48, ix = vine.index.array; ix.set(ord); if (k < 1) { ix.fill(0, w, half); ix.fill(0, half + w); } vine.index.needsUpdate = true; [tm, ri, li].forEach((q, j) => { const A = q.instanceMatrix.array; A.set(M0[j]); for (let i = 0; i < q.count; i++) { const e = clamp((k - at[j](i)) / .06, 0, 1); if (k < 1 && e < 1) for (const n of [0, 1, 2, 4, 5, 6, 8, 9, 10]) A[i * 16 + n] *= Math.max(1e-4, e); } q.instanceMatrix.needsUpdate = true; }); };
    return {o: g, draw, update: (p, k) => { g.rotation.x = .02 * Math.sin(TAU * k * p); g.position.y = .008 * Math.sin(TAU * k * p + 1); }, ext: [c.W / 2 + m * 2 + rs * .6, c.H / 2 + m * 2 + rs]};
  },
  barbed(c, a) {
    const s = c.S * size(a, .75, .75), w = .0095 * s, m = .06 * s, P = wrapPath(c, m, 0, c.H * .05, 2), g = new THREE.Group(), steel = c.skin('silver', 'worn', 3, .26), tw = Math.round(P.len / (.13 * s));
    const st = [0, 1].map(() => { const t = new LiveTube(1500, 6); t.len = P.len; const q = new THREE.Mesh(t.geo, steel); q.frustumCulled = false; g.add(q); return t; });
    const coil = new THREE.CatmullRomCurve3(Array.from({length: 40}, (_, i) => { const u = i / 39, q = u * TAU * 2.6; return V3((u - .5) * w * 7, Math.cos(q) * w * 2.7, Math.sin(q) * w * 2.7); }));
    const parts = [new THREE.TubeGeometry(coil, 60, w * .95, 6)];
    for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + .5, d = V3((i % 2 ? 1 : -1) * .42, Math.cos(q), Math.sin(q)).normalize(), k = new THREE.CylinderGeometry(w * .12, w * .95, w * 10, 7, 1); k.translate(0, w * 6.4, 0); k.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d)); k.translate((i % 2 ? 1 : -1) * w * 2.4, 0, 0); parts.push(k); }
    const barb = mergeGeometries(parts.map(q => { const o = q.toNonIndexed(); q.dispose(); return o; })), n = Math.round(P.len / (.24 * s)), im = new THREE.InstancedMesh(barb, steel, n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, y = V3(), z = V3();
    const set = q => {
      const sh = q * Math.max(1, Math.round(n / 12)) / n;
      st.forEach((t, j) => t.set((u, o) => { P.at(u + sh, o); const e = TAU * tw * u + j * Math.PI; o.p.addScaledVector(o.n, Math.cos(e) * w * 1.02).addScaledVector(o.b, Math.sin(e) * w * 1.02); return o; }, () => [w, w]));
      for (let i = 0; i < n; i++) { P.at(i / n + sh, F); const e = i * 1.9; y.copy(F.n).multiplyScalar(Math.cos(e)).addScaledVector(F.b, Math.sin(e)); z.crossVectors(F.t, y); place(im, i, F.p, F.t, y, z, i < cut * n ? 1 : 1e-5); } im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; st.forEach(t => t.geo.setDrawRange(0, cut < 1 ? Math.floor(1500 * cut) * 36 : Infinity));
    };
    let cut = 1; g.add(im); set(0); return {o: g, draw: k => { cut = k; }, update: (p, k) => set(fract(p * k)), still: 1, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
  },
  ribbon(c, a) {
    /* two streams of liquid metal that circle the logo, thick and thin, with drops breaking off */
    const g = new THREE.Group(), s = c.S * size(a, .7, .7), mt = c.metal('silver', .04), R0 = Math.max(c.W, c.H * 1.4) * .5 + .14, U = [];
    const v = c.v, vp = v && v.place, NS = vp ? 1 + (v.r() * 3 | 0) : 2, lean = vp ? (v.r() - .5) * .7 * v.w : 0;
    for (let k = 0; k < NS; k++) {
      const til = Math.asin(Math.min(.9, (c.H / 2 + .1 * s) / R0)) * (k ? -1 : 1), Rr = R0 * (1 + k * .07), Rz = Math.max(c.D / 2 + .5, R0 * .62), e = new THREE.Euler(til * R0 / Rz * .82, 0, (k ? -.07 : .07) + lean), arc = vp ? .45 + .42 * v.r() : .74, T = new LiveTube(190, 18);
      T.len = Rr * TAU * arc; const me = new THREE.Mesh(T.geo, mt); me.frustumCulled = false; g.add(me);
      const at = u => V3(Math.cos(TAU * u) * Rr, .05 * s * Math.sin(TAU * 3 * u + k), Math.sin(TAU * u) * Rz).applyEuler(e), drops = [0, 1, 2, 3].map(i => { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), mt); g.add(d); return [d, i]; });
      U.push((q, p) => {
        const o0 = (k ? -q : q) + k * .4, dir = k ? -1 : 1;
        T.set((v, o) => { const u = o0 + dir * (v - 1) * arc; o.p.copy(at(u)); o.t.copy(at(u + dir * .002)).sub(o.p).normalize(); o.n.set(0, 1, 0).applyEuler(e); o.n.addScaledVector(o.t, -o.n.dot(o.t)).normalize(); o.b.crossVectors(o.t, o.n); return o; },
          v => { const r = .078 * s * Math.pow(Math.sin(Math.PI * Math.pow(v, 1.6)), .55) * (1 + .42 * Math.sin(TAU * (3 * v - 2 * p) + k * 2) * Math.sin(Math.PI * v)) + 1e-4; return [r * .82, r * 1.18]; });
        for (const [d, i] of drops) { d.position.copy(at(o0 + dir * (.018 + .03 * i + .006 * Math.sin(TAU * (p + i * .3))))); d.scale.setScalar(.042 * s * Math.pow(.74, i) * (1 + .15 * Math.sin(TAU * (2 * p + i * .4)))); }
      });
    }
    const set = (q, p) => U.forEach(f => f(q, p)); set(0, 0); return {o: g, update: (p, k) => set(fract(p * k), p), still: 1, ext: [R0 * (vp ? 1 + .07 * NS : 1.09), c.H / 2 + .22 * s + Math.abs(Math.sin(lean)) * R0 * .7]};
  },
  wings(c, a) {
    /* three rows of blade feathers on a bent arm; the tips follow a little later than the shoulder */
    const g = new THREE.Group(), mt = c.skin('silver', 'feather', 1, .16), bn = c.metal('silver'), sp = c.S * size(a, .85, .75) * clamp(c.H * 1.3, .85, 1.5) * clamp(.3 + c.W * .6, .5, 1), F = [];
    const feather = bladeGeo(1, u => .085 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u * .97 + .015, 0, 1), .62)), .7) + .001, u => .024 * (1 - u * .7), u => -.2 * u * u, u => .05 * u * u, 22);
    const bone = pts => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .03, 12);
    const v = c.v, vp = v && v.place, pose = vp ? v.r() * 4 | 0 : 0, two = vp && pose === 3, ry = vp ? [.05, .1, .45, .2][pose] * v.w + (v.r() - .5) * .2 * v.w : 0, rz = vp ? [.5, -.5, -1.05, .2][pose] * v.w + (v.r() - .5) * .3 * v.w : 0, sx = vp ? .3 + .2 * v.r() : .4, am = v && v.motion ? v.amp : 1;
    for (const [sd, lv] of two ? [[-1, 0], [1, 0], [-1, 1], [1, 1]] : [[-1, 0], [1, 0]]) {
      const root = new THREE.Group(), w = new THREE.Group(), q = lv ? .66 : 1; root.position.set(sd * c.W * sx, -c.H * .06 + c.H * ry - lv * c.H * .3, -c.D / 2 - .04 - lv * .05); root.scale.set(sd * sp * q, sp * q, sp * q); root.rotation.z = sd * (rz - lv * .55); root.add(w);
      const arm = [V3(-.1, -.08, 0), V3(.16, .42, .01), V3(.46, .72, .02), V3(.84, .84, 0)], cv = new THREE.CatmullRomCurve3(arm); w.add(new THREE.Mesh(bone(arm), bn));
      for (const q of [[.0, .042], [.33, .05], [.66, .046], [1, .034]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(q[1], 16, 12), bn); b.position.copy(cv.getPoint(q[0])); w.add(b); }
      [[13, .95, 0, -1.75, .42], [12, .66, .03, -1.78, .28], [10, .4, .055, -1.75, .2]].forEach(([n, len, dz, a0, a1], row) => { for (let i = 0; i < n; i++) { const u = (i + .5) / n, me = new THREE.Mesh(feather, mt); me.position.copy(cv.getPoint(.05 + u * .95)); me.position.z += dz - i * .0035; const l = len * (.62 + .5 * u); me.scale.set(l, 1.15 + .3 * len + (row ? .3 : 0), 1); me.userData = {a: lerp(a0, a1, Math.pow(u, 1.25)), u, row}; w.add(me); F.push(me); } });
      g.add(root); root.userData.w = w; root.userData.sd = sd;
    }
    return {o: g, update: (p, k) => { const n = 2 * k; g.children.forEach(r => { const f = Math.sin(TAU * n * p); r.userData.w.rotation.set(.05 * f * am, -.3 - .24 * f * Math.min(am, 1.5), .1 * f * am - .04); }); F.forEach(m => { const d = Math.sin(TAU * (n * p - .06 - m.userData.u * .13)); m.rotation.set(.12 * m.userData.row, 0, m.userData.a + .11 * am * d * (.4 + m.userData.u)); }); }, ext: vp ? [c.W * sx + sp * (rz < -.2 ? 1.98 : 1.76), Math.max(sp * (1.36 + Math.max(0, rz) * .9) + Math.abs(ry) * c.H, c.H / 2)] : [c.W * .4 + sp * 1.68, Math.max(sp * 1.36, c.H / 2)]};
  },
  swords(c, a) {
    const g = new THREE.Group(), s = c.S * size(a, .8, .5), up = c.H + .95 * s, wd = clamp(c.W * .82, up * .75, up * 2), len = Math.hypot(up, wd), st = c.metal('silver', .08), hi = c.metalId === 'auto' ? c.metal('gold') : st, grip = new THREE.MeshPhysicalMaterial({color: '#2a1512', roughness: .55, clearcoat: .3}), gem = new THREE.MeshPhysicalMaterial({color: c.glow('#d0142c'), emissive: c.glow('#d0142c'), emissiveIntensity: .7, roughness: .05, clearcoat: 1}), w = .066 * s;
    const bl = len * .76, blade = bladeGeo(bl, u => w * (1 - .22 * u) * (1 - Math.pow(sstep(.84, 1, u), 1.5)) + 1e-4, u => .017 * s * (1 - .3 * u), () => 0, () => 0, 40);
    const fuller = new THREE.CapsuleGeometry(w * .16, bl * .56, 4, 10); fuller.rotateZ(Math.PI / 2); fuller.scale(1, 1, 1.25); fuller.translate(bl * .33, 0, 0);
    const gu = surf((u, v) => { const t = u * 2 - 1, q = v * TAU, r = w * (.3 + .3 * Math.pow(Math.abs(t), 4) - .1 * Math.abs(t)) * (1 - Math.pow(Math.abs(t), 22)); return V3(.03 * s + .075 * s * t * t + Math.cos(q) * r, t * w * 3.7, Math.sin(q) * r); }, 44, 14, false);
    const gl = len * .17, gr = surf((u, v) => { const q = v * TAU, r = w * .36 * (1 + .1 * Math.sin(u * TAU * 9 + q)) * (1 + .18 * Math.sin(Math.PI * u)); return V3(-u * gl, Math.cos(q) * r, Math.sin(q) * r); }, 70, 14, true);
    [-1, 1].forEach((sd, i) => {
      const h = new THREE.Group(), o = new THREE.Group(); h.add(new THREE.Mesh(blade, st), new THREE.Mesh(fuller, st), new THREE.Mesh(gu, hi), new THREE.Mesh(gr, grip));
      const po = new THREE.Mesh(new THREE.SphereGeometry(w * .66, 22, 16), hi); po.position.x = -gl - w * .4; h.add(po); for (const z of [-1, 1]) { const ge = new THREE.Mesh(new THREE.OctahedronGeometry(w * .36, 1), gem); ge.position.set(.035 * s, 0, z * w * .32); ge.scale.z = .55; h.add(ge); }
      h.position.x = -(bl - gl) * .5; o.add(h); o.position.set(0, .06 * s, -c.D / 2 - .06 * s - i * .075 * s); o.userData.sd = sd; g.add(o);
    });
    /* flatter for wide names, so hilts and tips both show */
    const an = Math.atan2(up, wd), v = c.v;
    if (v && v.place) {
      const kind = ['cross', 'up', 'sides', 'spin', 'level', 'wide'][v.r() * 6 | 0], am = v.motion ? v.amp : 1, x0 = c.W / 2 + .12 * s, tip = v.r() < .5 ? 1 : -1, a2 = an * (.62 + .5 * v.r()), L2 = len * .56, y0 = c.H / 2 + .1 * s;
      const pose = {cross: (d, h) => [0, .06 * s, -Math.PI / 2 + d * (Math.PI / 2 - a2 + .13 * h)], up: (d, h) => [0, .02 * s, Math.PI / 2 + d * (Math.PI / 2 - an + .13 * h)], sides: (d, h) => [d * (x0 + .05 * s * h), 0, tip * Math.PI / 2 + d * .05 * h], spin: (d, h, u) => [0, 0, u + (d > 0 ? 0 : Math.PI / 2)], level: (d, h) => [0, d * (y0 + .04 * s * h), d > 0 ? 0 : Math.PI], wide: (d, h) => [d * c.W * .3, .04 * s, -Math.PI / 2 * tip + d * tip * (.32 + .16 * h)]}[kind];
      const ex = {cross: [Math.cos(a2) * L2, Math.sin(a2 + .13) * L2 + .06], up: [Math.cos(an) * L2, Math.sin(an + .13) * L2 + .06], sides: [x0 + .22 * s, L2], spin: [L2, L2], level: [L2, y0 + .24 * s], wide: [c.W * .3 + L2 * .5, L2]}[kind];
      return {o: g, update: (p, k) => { const u = fract(p * 2 * k), h = am * (u < .3 ? sstep(0, .3, u) : u < .36 ? 1 - (u - .3) / .06 : -.12 * Math.exp(-(u - .36) * 14) * Math.cos((u - .36) * 60)); g.children.forEach(o => { const [x, y, q] = pose(o.userData.sd, h, TAU * p * k); o.position.x = x; o.position.y = y; o.rotation.z = q; }); }, ext: [Math.max(c.W / 2, ex[0]), Math.max(c.H / 2, ex[1])]};
    }
    return {o: g, update: (p, k) => { const u = fract(p * 2 * k), hit = u < .3 ? sstep(0, .3, u) : u < .36 ? 1 - (u - .3) / .06 : -.12 * Math.exp(-(u - .36) * 14) * Math.cos((u - .36) * 60); g.children.forEach(o => { o.rotation.z = -Math.PI / 2 + o.userData.sd * (Math.PI / 2 - an + .13 * hit); }); g.position.y = .012 * Math.sin(TAU * k * p); }, ext: [Math.max(c.W / 2, Math.cos(an) * len * .56), Math.sin(an + .13) * len * .54 + .06]};
  },
  crown(c, a) {
    const g = new THREE.Group(), R = clamp(c.W * .13, .17, .42) * size(a, .75, .55), gold = c.metal('gold', .24), P = 7, hgt = R * 1.28, sh = u => { const t = Math.abs(fract(u * P) * 2 - 1); return .44 + .56 * Math.pow(t, 1.7); }, rr = (u, y) => R * (1 + .24 * Math.pow(y, 1.5));
    const shell = (d, fl) => surf((u, v) => { const y = v * sh(u), r = rr(u, y) - d; return V3(Math.cos(TAU * u) * r, y * hgt, Math.sin(TAU * u) * r); }, P * 28, 10, fl), th = R * .06, rim = surf((u, v) => { const y = sh(u), r = rr(u, y) - v * th; return V3(Math.cos(TAU * u) * r, y * hgt, Math.sin(TAU * u) * r); }, P * 28, 1, true);
    g.add(new THREE.Mesh(mergeGeometries([shell(0, false), shell(th, true), rim]), gold));
    for (const [y, t] of [[.02, .075], [.3, .05]]) { const o = new THREE.Mesh(new THREE.TorusGeometry(rr(0, y) + R * .01, R * t, 14, 90), gold); o.rotation.x = Math.PI / 2; o.position.y = y * hgt; g.add(o); }
    const col = c.glowSet ? [c.glow('#fff')] : ['#e0112b', '#1257ff', '#0fb35a'], gm = col.map(q => new THREE.MeshPhysicalMaterial({color: q, emissive: q, emissiveIntensity: .55, roughness: .04, clearcoat: 1, metalness: .1})), ball = new THREE.SphereGeometry(R * .115, 20, 14), oct = new THREE.OctahedronGeometry(R * .13, 2), bead = new THREE.SphereGeometry(R * .042, 12, 8);
    for (let i = 0; i < P; i++) { const u = i / P, an = TAU * u, r = rr(u, 1), b = new THREE.Mesh(ball, gold); b.position.set(Math.cos(an) * r, hgt * 1.05, Math.sin(an) * r); g.add(b); }
    for (let i = 0; i < P * 2; i++) { const an = TAU * i / (P * 2), r = rr(0, .16) + R * .015, e = new THREE.Mesh(i % 2 ? bead : oct, i % 2 ? gold : gm[(i / 2) % gm.length]); e.position.set(Math.cos(an) * r, hgt * .16, Math.sin(an) * r); if (!(i % 2)) e.scale.set(1, 1.15, 1); g.add(e); if (!(i % 2)) { const f = new THREE.Mesh(new THREE.TorusGeometry(R * .13, R * .024, 8, 24), gold); f.position.copy(e.position).multiplyScalar(1); f.lookAt(e.position.x * 3, e.position.y, e.position.z * 3); f.scale.y = 1.15; g.add(f); } }
    const velvet = new THREE.Mesh(new THREE.SphereGeometry(R * .93, 32, 16, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({color: c.metalId === 'auto' ? '#6b0f22' : '#141417', roughness: .85, sheen: 1, sheenColor: new THREE.Color('#ff8095'), sheenRoughness: .5})); velvet.scale.y = .72; velvet.position.y = hgt * .05; g.add(velvet);
    const o = new THREE.Group(), y0 = c.H / 2 + .07, v = c.v; g.rotation.y = .2; o.add(g); o.position.y = y0;
    if (v && v.place) { const sd = v.r() < .5 ? -1 : 1, at = v.r(), x = at < .25 ? 0 : sd * c.W * (.2 + .24 * v.r()), tl = at < .25 ? (v.r() - .5) * .3 : -sd * (.14 + .42 * v.r() * v.w), sz = .8 + .7 * v.r() * v.w, am = v.motion ? v.amp : 1, full = !v.motion || v.r() < .55, yb = c.H / 2 + .05 + Math.abs(Math.sin(tl)) * R * sz * .8; o.scale.setScalar(sz);
      return {o, update: (p, k) => { g.rotation.y = full ? TAU * k * p : .2 + .7 * Math.sin(TAU * k * p); o.position.set(x, yb + .035 * am * (1 + Math.sin(TAU * 2 * k * p)), 0); o.rotation.set(.2, 0, tl + .05 * am * Math.sin(TAU * k * p)); }, ext: [Math.max(c.W / 2, Math.abs(x) + R * sz * 1.4), yb + hgt * sz * 1.25 + .1]}; }
    return {o, update: (p, k) => { g.rotation.y = TAU * k * p; o.position.y = y0 + .035 * (1 + Math.sin(TAU * 2 * k * p)); o.rotation.set(.2, 0, -.07 + .03 * Math.sin(TAU * k * p)); }, ext: [c.W / 2, y0 + hgt * 1.25 + .07]};
  },
  fangs(c, a) {
    if (c.v && c.v.place && !c.v.turned) { c.v.turned = true; c.v.sd = 3 + (c.v.r() * 90 | 0); c.v.gap = 1 + c.v.r() * 1.1 * c.v.w; if (c.v.r() < .45) { const A = B.fangs({...c, W: c.H, H: c.W}, a), o = new THREE.Group(); A.o.rotation.z = Math.PI / 2; o.add(A.o); return {...A, o, ext: [A.ext[1], A.ext[0]]}; } }
    /* a metal jaw that frames the logo and bites */
    const g = new THREE.Group(), mt = c.metal('silver'), s = c.S * size(a, .8, .6), rx = c.W / 2 + .2 * s, ry = c.H / 2 + .33 * s, R = rnd(c.v && c.v.sd || 3), gp = c.v && c.v.gap || 1, parts = {t: [], b: []};
    const tooth = (l, w) => surf((u, v) => { const q = v * TAU, k = Math.pow(1 - u, .62), pinch = 1 + .16 * Math.sin(Math.PI * clamp(u * 2.4, 0, 1)); return V3(Math.sin(q) * w * k * pinch, u * l, Math.cos(q) * w * .72 * k * pinch + .16 * l * u * u); }, 16, 16, false);
    for (const [id, sg] of [['t', 1], ['b', -1]]) {
      const n = clamp(Math.round(rx * 2 / (.16 * s)), 9, 19) | 1, j = new THREE.Group(), pt = []; let gm = [];
      for (let i = 0; i <= 60; i++) { const an = lerp(.2, Math.PI - .2, i / 60); pt.push(V3(Math.cos(an) * rx, sg * ry * Math.pow(Math.sin(an), .55), .05 * Math.sin(an))); }
      const cv = new THREE.CatmullRomCurve3(pt), gum = new LiveTube(260, 14); gum.len = cv.getLength();
      gum.set((u, o) => { cv.getPointAt(u, o.p); cv.getTangentAt(u, o.t); o.n.set(0, 0, 1); o.b.crossVectors(o.t, o.n).normalize(); return o; }, u => { const e = Math.pow(Math.sin(Math.PI * clamp(u, .004, .996)), .3), k = .85 + .22 * Math.abs(Math.cos(Math.PI * n * u)); return [.062 * s * e * k, .05 * s * e * k]; }); gm.push(gum.geo);
      for (let i = 0; i < n; i++) { const u = (i + .5) / n, m = Math.abs(i - (n - 1) / 2), can = Math.abs(m - Math.round(n * .22)) < .5, l = (can ? .31 : .16 + .04 * R()) * s * (m > n * .4 ? .75 : 1), p = cv.getPointAt(u), t = tooth(l, (can ? .078 : .064) * s), d = V3(-p.x / rx * .5, -sg, 0).normalize(); t.applyMatrix4(new THREE.Matrix4().makeBasis(V3(-d.y * -sg, d.x * -sg, 0).multiplyScalar(1), d, V3(0, 0, -1).multiplyScalar(-1))); t.translate(p.x + d.x * .02, p.y + d.y * .02, p.z); gm.push(t); }
      gm = gm.map(q => { const o = q.toNonIndexed(); q.dispose(); return o; }); const all = mergeGeometries(gm), me = new THREE.Mesh(all, mt.clone()); me.material.side = THREE.DoubleSide; j.add(me); j.userData.sg = sg; g.add(j); parts[id] = j;
    }
    return {o: g, update: (p, k) => { const u = fract(p * 2 * k), open = u < .55 ? sstep(0, .55, u) : u < .64 ? 1 - Math.pow((u - .55) / .09, 2) : .1 * Math.exp(-(u - .64) * 16) * Math.abs(Math.cos((u - .64) * 40)); g.children.forEach(j => { j.position.y = j.userData.sg * .12 * s * gp * open; j.rotation.x = j.userData.sg * -.12 * open; }); }, ext: [rx + .06 * s, ry + .08 * s + .12 * s * gp]};
  },
  spikes(c, a) {
    /* curved blades that grow out from behind the logo, mirrored left and right like a tribal tattoo */
    const g = new THREE.Group(), mt = c.metal('silver', .14), v = c.v, vp = v && v.place, s = c.S * size(a, .65, .7), R = rnd(vp ? 11 + (v.r() * 9999 | 0) : 11), all = []; let ex = 0, ey = 0;
    const row = clamp(Math.round(c.W / c.H * 1.6) + (vp ? Math.round((v.r() - .4) * 4) : 0), 3, 8), lw = vp ? .5 + v.r() * 1.1 : 1, tw = vp ? (v.r() - .5) * .9 * v.w : 0, big = vp ? v.r() : 0, am = v && v.motion ? v.amp : 1, wh = vp ? v.r() * 1.6 : .7;
    for (let i = 0; i < row; i++) for (const up of [1, -1]) {
      const u = (i + .5) / row, x0 = u * c.W * .47, an = up * (lerp(1.42, .16, Math.pow(u, .85)) + tw * (1 - u)) + (R() - .5) * (vp ? .4 : .16), l = s * lw * (.34 + .34 * (big > .5 ? 1 - u : Math.pow(u, 2)) + .2 * (i % 2) + R() * .08) + .1, w = s * (.066 + R() * .016), cur = (i % 2 ? 1 : -1) * up * l * .3;
      const one = (l2, w2, cu, ox, oy, a2, z) => { const ge = bladeGeo(l2, q => w2 * Math.pow(1 - q, .8) * (.45 + .55 * sstep(0, .2, q)) + 5e-4, q => .034 * s * (1 - q * .85), q => cu * q * q, () => 0, 26); ge.rotateZ(a2); ge.translate(ox, oy, z); return ge; };
      const y0 = up * c.H * .3 * (1 - u * .5), z = -c.D * .3 - .02 * (i % 3); const G = [one(l + c.H * .22, w, cur, x0, y0, an, z)];
      /* thorn branching off the main blade */
      const q = .5, bx = q * (l + c.H * .22), by = cur * q * q; G.push(one(l * .44, w * .62, -cur * .5, x0 + Math.cos(an) * bx - Math.sin(an) * by, y0 + Math.sin(an) * bx + Math.cos(an) * by, an - Math.sign(cur) * .75, z - .006));
      for (const sd of [1, -1]) { const o = new THREE.Group(), ge = mergeGeometries(G); if (sd < 0) { ge.scale(-1, 1, 1); const p = ge.attributes.position, nn = ge.attributes.normal, uv = ge.attributes.uv; for (let t = 0; t < p.count; t += 3) for (const at of [p, nn, uv]) { const n = at.itemSize; for (let e = 0; e < n; e++) { const v = at.array[(t + 1) * n + e]; at.array[(t + 1) * n + e] = at.array[(t + 2) * n + e]; at.array[(t + 2) * n + e] = v; } } }
        ge.computeBoundingBox(); ex = Math.max(ex, ge.boundingBox.max.x); ey = Math.max(ey, ge.boundingBox.max.y, -ge.boundingBox.min.y); ge.translate(-sd * x0, -y0, 0); o.position.set(sd * x0, y0, 0); o.add(new THREE.Mesh(ge, mt)); o.userData.ph = u; g.add(o); all.push(o); }
      G.forEach(q => q.dispose());
    }
    return {o: g, update: (p, k) => all.forEach(o => { const w = Math.sin(TAU * (2 * k * p - o.userData.ph * wh)); o.scale.setScalar(1 + .07 * am * w); o.rotation.z = .035 * am * w * Math.sign(o.position.x) * Math.sign(o.position.y); }), ext: [ex + .03, ey + .03]};
  },
  stars(c, a) {
    /* puffy four-point stars, big and small, that hang around the logo, turn and twinkle */
    const g = new THREE.Group(), mt = c.metal('silver', .06), s = c.S * size(a, .7, .7), v = c.v, vp = v && v.place, R = rnd(vp ? 21 + (v.r() * 9999 | 0) : 21), lay = vp ? ['ring', 'ring', 'arc', 'corners', 'sky'][v.r() * 5 | 0] : 'ring', off = vp ? v.r() * TAU : .5, go = v && v.motion && lay === 'ring' && v.r() < .6 ? (v.r() < .5 ? -1 : 1) : 0, n = 9 + Math.round(a * 7) + (vp ? Math.round((v.r() - .3) * 8) : 0), X = c.W / 2 + .22 * s, Y = c.H / 2 + .2 * s;
    const face = z => surf((u, v) => { const t = v * TAU, ct = Math.cos(t), st = Math.sin(t), rr = 1 / Math.pow(Math.pow(Math.abs(ct), .64) + Math.pow(Math.abs(st), .64), 1 / .64), k = Math.pow(u, .9); return V3(ct * rr * k, st * rr * k, z * .3 * Math.pow(1 - Math.pow(u, 1.4), .75) * (.3 + .7 * Math.pow(rr, .4))); }, 16, 96, z < 0), geo = mergeGeometries([face(1), face(-1)]), L = [];
    for (let i = 0; i < n; i++) { let an = TAU * (i + .35 * R()) / n + off; if (lay === 'arc') an = Math.PI * (.02 + .96 * (i + .5 * R()) / n) + (off > Math.PI ? Math.PI : 0); if (lay === 'corners') an = Math.atan2((i & 1 ? 1 : -1) * (off > 3 ? -1 : 1) * Y, (i & 1 ? 1 : -1) * X) + (R() - .5) * 1.1; const me = new THREE.Mesh(geo, mt), o = new THREE.Group(), sz = s * (i % 3 === 0 ? .25 : .085 + R() * .075), r = 1 + R() * (lay === 'ring' ? .12 : .4); o.position.set(Math.cos(an) * X * r, Math.sin(an) * Y * r, (R() - .35) * (c.D + .5)); if (lay === 'sky') { o.position.set((R() * 2 - 1) * X * 1.1, (R() * 2 - 1) * Y * 1.25, -c.D / 2 - .12 - R() * .5); } o.add(me); g.add(o); L.push({an, r, o, me, sz, ph: R(), sp: 1 + (R() * 2 | 0), y: o.position.y, x: o.position.x, sg: R() < .5 ? -1 : 1}); }
    return {o: g, update: (p, k) => L.forEach(q => { q.me.rotation.set(.35 * Math.sin(TAU * (k * p + q.ph * 2)), .95 * Math.sin(TAU * (q.sp * k * p + q.ph)), 0); q.o.rotation.z = .18 * Math.sin(TAU * (k * p + q.ph)); if (go) { const e = q.an + go * TAU * k * p; q.o.position.x = Math.cos(e) * X * q.r; q.y = Math.sin(e) * Y * q.r; } q.o.position.y = q.y + .045 * Math.sin(TAU * (k * p + q.ph)); q.me.scale.setScalar(q.sz * (1 + .18 * Math.sin(TAU * (2 * k * p + q.ph * 3)))); }), ext: lay === 'ring' ? [X * 1.12 + .14 * s, Y * 1.12 + .14 * s] : [X * 1.25 + .14 * s, Y * 1.3 + .14 * s]};
  },
  lightning(c, a) {
    /* jagged arcs that jump round the outline; a new shape about twelve times a second */
    const g = new THREE.Group(), col = c.glow('#7fbcff'), s = c.S * size(a, .7, .6), n = 5 + Math.round(a * 6), PT = 32;
    const core = new THREE.MeshStandardMaterial({color: '#000000', emissive: new THREE.Color('#ffffff').lerp(new THREE.Color(col), .3), emissiveIntensity: 5}), hull = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uC: {value: new THREE.Color(col)}, uB: {value: 1}},
      vertexShader: 'varying vec3 vN,vV;void main(){vec4 q=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform vec3 uC;uniform float uB;varying vec3 vN,vV;void main(){float d=max(0.,dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(uC*uB*(pow(d,4.)*.8+pow(d,14.)*2.),1.);}'});
    core.name = 'Lightning'; const A = Array.from({length: n * 2}, (_, i) => { const t = new LiveTube(PT * 2, 5), h = new LiveTube(PT * 2, 12); t.len = h.len = 1; const m1 = new THREE.Mesh(t.geo, core), m2 = new THREE.Mesh(h.geo, hull); m1.frustumCulled = m2.frustumCulled = false; g.add(m1, m2); return {t, h, m1, m2}; });
    const per = d => { const X = c.W / 2 + .1, Y = c.H / 2 + .09, L = 4 * (X + Y); d = fract(d) * L; if (d < 2 * X) return V3(-X + d, Y, 0); d -= 2 * X; if (d < 2 * Y) return V3(X, Y - d, 0); d -= 2 * Y; if (d < 2 * X) return V3(X - d, -Y, 0); return V3(-X, -Y + d - 2 * X, 0); };
    let last = -1; const v = c.v, vp = v && v.place, sh = vp ? 1 + (v.r() * 9999 | 0) : 0, lay = vp ? ['round', 'strike', 'ends', 'strike', 'cage'][v.r() * 5 | 0] : 'round', from = vp ? (v.r() - .5) * c.W : 0;
    const spot = r => { const X = c.W / 2 + .1, Y = c.H / 2 + .09; if (lay === 'strike') { const x = (r() - .5) * c.W; return [V3(from + (r() - .5) * .5, Y + (.55 + .35 * r()) * s, -.1), V3(x, Y * (r() < .8 ? .95 : -.95), c.D * .3)]; } if (lay === 'ends') { const e = r() < .5 ? -1 : 1; return [V3(e * (X + (.3 + .3 * r()) * s), (r() * 2 - 1) * Y * 1.4, 0), V3(e * X * .98, (r() * 2 - 1) * Y * .8, 0)]; } const e = r() < .5 ? -1 : 1, x = (r() * 2 - 1) * X; return [V3(x, e * Y * 1.02, c.D * .2), V3(x + (r() - .5) * .5, -e * Y * 1.02, c.D / 2 + .1)]; };
    const jag = (r, A0, B0, amp) => { let q = [A0, B0]; for (let k = 0; k < 5; k++) { const o = [q[0]]; for (let i = 1; i < q.length; i++) { const m = q[i - 1].clone().lerp(q[i], .35 + r() * .3); m.x += (r() - .5) * amp; m.y += (r() - .5) * amp; m.z += (r() - .5) * amp; o.push(m, q[i]); } q = o; amp *= .58; } return q; };
    const draw = (o, q, w) => { const N = q.length - 1, fr = (u, f) => { const i = Math.min(N - 1, Math.floor(u * N)), k = u * N - i; f.p.lerpVectors(q[i], q[i + 1], k); f.t.subVectors(q[i + 1], q[i]).normalize(); f.n.set(0, 0, 1).addScaledVector(f.t, -f.t.z).normalize(); f.b.crossVectors(f.t, f.n); return f; }; o.t.set(fr, u => { const e = w * .62 * (1 - .75 * u) + 5e-4; return [e, e]; }); o.h.set(fr, u => { const e = w * 5.2 * (1 - .7 * u) + 1e-3; return [e, e]; }); };
    const set = (st, tot) => { const id = st % tot; if (id === last) return; last = id; for (let i = 0; i < n; i++) { const r = rnd(id * 131 + i * 977 + 5 + sh), main = A[i * 2], br = A[i * 2 + 1], on = r() < .72; main.m1.visible = main.m2.visible = br.m1.visible = br.m2.visible = on; if (!on) continue; const d = (i + r()) / n, sp = .09 + r() * .14, PP = lay === 'round' ? null : spot(r), P0 = PP ? PP[0] : per(d), P1 = PP ? PP[1] : per(d + sp * (r() < .5 ? -1 : 1)), out = P0.clone().normalize().multiplyScalar(.02 + r() * .1); if (!PP) { P0.add(out); P0.z = (r() - .3) * c.D; P1.z = (r() - .2) * (c.D + .1); } const q = jag(r, P0, P1, .3 * s), w = .0075 * s * (.7 + r() * .7); draw(main, q, w); const k = 8 + (r() * 14 | 0), e = q[k].clone().add(V3(q[k].x / c.W, q[k].y / c.H * 1.2, .2).normalize().multiplyScalar((.12 + r() * .22) * s)); draw(br, jag(r, q[k].clone(), e, .13 * s), w * .6); } };
    set(0, 9); return {o: g, update: (p, k, D) => { const tot = Math.max(8, Math.round(D * 12)); set(Math.floor(fract(p + 1e-6) * tot), tot); }, still: 1, ext: [c.W / 2 + (lay === 'ends' ? .7 : .22) * s, c.H / 2 + (lay === 'strike' ? 1.15 : .24) * s]};
  },
  flames(c, a) {
    /* fire that rises from the shape of the logo itself: the outline is dragged upwards through moving noise */
    const m = c.mask(); if (!m) return null; const fire = !c.glowSet && !c.two, base = new THREE.Color(c.glow('#ff6a12')), hi = fire ? new THREE.Color('#ffd070') : base.clone().lerp(new THREE.Color('#fff'), .62), g = new THREE.Group();
    const v = c.v, vp = v && v.place, wind = vp ? (v.r() - .5) * 1.1 * v.w : 0, px = .3 + Math.abs(wind) * .5, up = (.5 + a * .55) * (vp ? .65 + v.r() * .9 : 1), soft = canvasOf(Math.max(8, Math.round(m.canvas.width / 5)), Math.max(8, Math.round(m.canvas.height / 5)), (x, W, H) => { x.imageSmoothingQuality = 'high'; x.drawImage(m.canvas, 0, 0, W, H); }), tex = new THREE.CanvasTexture(soft); tex.colorSpace = THREE.NoColorSpace; const w = m.w + px * 2, h = m.h + px * .4 + up;
    const mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {tM: {value: tex}, uP: {value: 0}, uK: {value: 1}, uA: {value: a}, uLow: {value: base}, uHigh: {value: hi}, uSize: {value: new THREE.Vector2(w, h)}, uLogo: {value: new THREE.Vector4(px, px * .4, m.w, m.h)}, uUp: {value: up}, uSeed: {value: vp ? v.r() * 40 : 0}, uB: {value: 1}, uWind: {value: wind}},
      vertexShader: 'varying vec2 vQ;uniform vec2 uSize;void main(){vQ=uv*uSize;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tM;uniform float uP,uK,uA,uUp,uSeed,uB,uWind,uFront;uniform vec3 uLow,uHigh;uniform vec2 uSize;uniform vec4 uLogo;varying vec2 vQ;
float h(vec2 p){p=fract(p*vec2(123.34,456.21)+uSeed);p+=dot(p,p+45.32);return fract(p.x*p.y);}
/* noise that repeats every P cells upwards, so scrolling by whole periods loops */
float n(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);float a=h(vec2(i.x,mod(i.y,P))),b=h(vec2(i.x+1.,mod(i.y,P))),c=h(vec2(i.x,mod(i.y+1.,P))),d=h(vec2(i.x+1.,mod(i.y+1.,P)));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float mk(vec2 q){vec2 u=(q-uLogo.xy)/uLogo.zw;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return texture2D(tM,u).r;}
void main(){
  float r1=uP*uK*10.,r2=uP*uK*20.,r3=uP*uK*40.;vec2 q=vQ;
  /* slow big sway, then smaller and faster curls on top of it */
  float w1=n(vec2(q.x*2.1,q.y*1.5-r1),10.)-.5,w2=n(vec2(q.x*5.2+w1*1.8+7.,q.y*3.-r2),20.)-.5,w3=n(vec2(q.x*11.+w2*2.5+3.,q.y*5.5-r3),40.)-.5;
  float bend=w1*.55+w2*.34+w3*.13,tall=uUp*(.42+1.15*n(vec2(q.x*2.6+20.,q.y*.7-r1),10.));
  /* how far above the metal this point is: 1 on the letters, 0 at the tip of the tongue */
  float v=0.;float jt=h(floor(gl_FragCoord.xy)*.0137)/40.;for(int i=0;i<40;i++){float k=float(i)/40.+jt;v=max(v,smoothstep(.12,.75,mk(q-vec2(bend*k*(1.1+k)+uWind*k*k,k*tall)))*(1.-k));}
  /* long thin tongues: folded noise, stretched upwards */
  float t1=1.-abs(2.*n(vec2(q.x*7.5+bend*5.,q.y*1.9-r2),20.)-1.),t2=1.-abs(2.*n(vec2(q.x*17.+bend*8.,q.y*4.2-r3),40.)-1.);
  float tong=t1*.62+t2*.38,f=smoothstep(.0,.6,v*1.5-(1.02-v)*(1.5-tong*1.45)-.10);
  float heat=f*(.04+.42*v*v+.85*tong*tong*(.25+.75*v)+.3*w3+.22*w2);
  vec3 col=mix(uLow*vec3(.16,.03,.015),uLow*vec3(.78,.42,.3),smoothstep(.04,.34,heat));col=mix(col,uLow*1.05+uHigh*.12,smoothstep(.28,.56,heat));col=mix(col,uHigh*1.25,smoothstep(.54,1.05,heat));
  float edge=smoothstep(0.,.12,q.x)*smoothstep(0.,.12,uSize.x-q.x)*smoothstep(0.,.25,uSize.y-q.y);
  float hy=(q.y-uLogo.y)/uLogo.w;float low=uFront>.5?.5*(1.-smoothstep(.0,.6,hy))*smoothstep(.0,.16,hy)*smoothstep(.25,.9,tong):1.;
  gl_FragColor=vec4(col*f*edge*low*(.7+.5*uA)*uB,1.);
}`});
    mat.uniforms.uFront = {value: 0}; const y = h / 2 - m.h / 2 - px * .4, q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); q.position.set(0, y, -c.D / 2 - .03); q.renderOrder = 6; g.add(q);
    /* a second, lower fire that licks over the front of the letters */
    const m2 = mat.clone(); for (const k in mat.uniforms) m2.uniforms[k] = {value: mat.uniforms[k].value}; m2.uniforms.uFront.value = 1; m2.uniforms.uSeed.value += 3.7; m2.uniforms.uUp.value = up * .55; const q2 = new THREE.Mesh(q.geometry.clone(), m2); q2.position.set(0, y, c.D / 2 + .05); q2.renderOrder = 7; g.add(q2);
    /* sparks */
    const NE = 46, R = rnd(91), sg = new THREE.PlaneGeometry(1, 1), sm = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uC: {value: hi.clone().lerp(base, .45)}, uB: {value: 1}}, vertexShader: 'varying vec2 vQ;varying float vA;void main(){vQ=uv*2.-1.;vA=instanceColor.r;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 uC;uniform float uB;varying vec2 vQ;varying float vA;void main(){float d=max(0.,1.-length(vQ));gl_FragColor=vec4(uC*uB*vA*(d*d*1.2+pow(d,8.)*5.),1.);}'}), em = new THREE.InstancedMesh(sg, sm, NE), E = Array.from({length: NE}, () => [R(), (R() - .5) * c.W, 1 + (R() * 2 | 0), R() * TAU, .012 + .02 * R() * R(), (R() - .5) * (c.D + .3), .5 + R()]), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1), col = new THREE.Color();
    em.setColorAt(0, col); em.frustumCulled = false; em.renderOrder = 8; g.add(em);
    const sparks = (p, K) => { E.forEach(([ph, x, sp, a0, r, z, hh], i) => { const u = fract(p * sp * K + ph), al = sstep(0, .08, u) * Math.pow(1 - u, 1.4) * (.6 + .4 * Math.sin(TAU * (u * 9 + a0))); place(em, i, V3(x + .09 * Math.sin(TAU * u * 1.4 + a0) * (.4 + u) + wind * u * u, -c.H * .3 + u * (c.H * .7 + up * hh * 1.35), z), X, Y, Z, r); em.setColorAt(i, col.setScalar(al)); }); em.instanceMatrix.needsUpdate = true; em.instanceColor.needsUpdate = true; };
    g.userData.own = [tex]; return {o: g, update: (p, k, D) => { const K = Math.max(1, Math.round(D * .13)); for (const z of [q, q2]) { z.material.uniforms.uP.value = p; z.material.uniforms.uK.value = K; } sparks(p, K); }, ext: [c.W / 2 + .15 + Math.abs(wind) * .4, c.H / 2 + up * .7]};
  },
  rings(c, a) {
    /* open neon tubes that circle the logo; tilted so the front of each one passes above or below the name, never across it */
    const g = new THREE.Group(), R0 = Math.max(c.W, c.H) * .5 + .3, v = c.v, vp = v && v.place, pal = ['#56e8ff', '#ff4fd8', '#ffd25a', '#7dff8a', '#9a7bff'], n = vp ? 1 + (v.r() * 5 | 0) : 3, off = vp ? v.r() * 5 | 0 : 0, up = vp && v.r() < .3, Q = []; let ey = c.H / 2;
    for (let i = 0; i < n; i++) {
      const col = pal[(i + off) % 5], r = R0 * (1 + i * .1), low = Math.asin(Math.min(.92, (c.H / 2 + .1 + i * .07) / r)), tilt = vp ? (v.r() < .5 ? -1 : 1) * lerp(low, Math.min(1.25, low + .7), v.r() * v.w) : low * (i === 1 ? -1 : 1), arc = vp ? .45 + .55 * v.r() : .8;
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, (.008 + a * .008) * (vp ? .7 + v.r() : 1), 10, 160, TAU * arc), new THREE.MeshStandardMaterial({color: col, emissive: col, emissiveIntensity: 1 + a * 1.2, roughness: .3}));
      m.rotation.x = Math.PI / 2; const h = new THREE.Group(), o = new THREE.Group(); h.rotation.y = i * 2.1; h.add(m);
      if (up) { o.rotation.x = Math.PI / 2; o.position.z = -c.D / 2 - .12 - i * .05; } else o.rotation.x = tilt; if (vp && !up) o.rotation.z = (v.r() - .5) * .5 * v.w; o.add(h); g.add(o); Q.push([h, i * 2.1, (i % 2 ? -1 : 1) * (vp && v.motion && v.r() < .4 ? 2 : 1)]); ey = Math.max(ey, up ? r : r * Math.sin(Math.abs(tilt)) * .9 + r * Math.abs(Math.sin(o.rotation.z)));
    }
    return {o: g, update: (p, k) => Q.forEach(([h, s, d]) => { h.rotation.y = s + TAU * k * p * d; }), ext: vp ? [R0 * (1 + n * .1), ey + .05] : [0, 0]};
  },
  halo(c, a) {
    const g = new THREE.Group(), R0 = Math.min(c.W * .16, c.H * .9, .4) + .06, v = c.v, vp = v && v.place, lay = vp ? ['corner', 'behind', 'stack', 'base', 'corner'][v.r() * 5 | 0] : 'top', mat = new THREE.MeshStandardMaterial({color: '#ffe7a3', emissive: '#ffc85a', emissiveIntensity: 1.2 + a * 1.4, roughness: .2, metalness: .3}), am = v && v.motion ? v.amp : 1;
    const ring = (r, t) => new THREE.Mesh(new THREE.TorusGeometry(r, t, 16, 120), mat), w = .014 + a * .014; let ext = [0, 0], f;
    if (lay === 'top') { const m = ring(R0, w); m.rotation.x = Math.PI / 2 - .3; g.add(m); f = (p, k) => { g.position.y = c.H / 2 + .2 + .04 * Math.sin(TAU * 2 * k * p); g.rotation.y = TAU * k * p; }; }
    else if (lay === 'corner') { const sd = v.r() < .5 ? -1 : 1, x = sd * c.W * (.25 + .2 * v.r()), z = -sd * (.15 + .35 * v.r()), q = .8 + .6 * v.r(), m = ring(R0 * q, w); m.rotation.x = Math.PI / 2 - .3; g.add(m); f = (p, k) => { g.position.set(x, c.H / 2 + .2 + .05 * am * Math.sin(TAU * k * p), 0); g.rotation.set(.12 * am * Math.sin(TAU * k * p + 1), 0, z + .08 * am * Math.sin(TAU * k * p)); }; ext = [Math.abs(x) + R0 * q, c.H / 2 + .35 + R0 * .6]; }
    else if (lay === 'behind') { const r = Math.max(c.H * .8, Math.min(c.W * .42, c.H * 1.2)), m = ring(r, w * 1.2), m2 = ring(r * 1.13, w * .5); g.add(m, m2); g.position.z = -c.D / 2 - .12; f = (p, k) => { const s = 1 + .035 * am * Math.sin(TAU * 2 * k * p); m.scale.setScalar(s); m2.scale.setScalar(2 - s); }; ext = [r * 1.2, r * 1.2]; }
    else if (lay === 'stack') { const n = 3, L = Array.from({length: n}, (_, i) => { const m = ring(R0 * (1.25 - i * .3), w * (1 - i * .15)); m.rotation.x = Math.PI / 2 - .3; g.add(m); return m; }); f = (p, k) => { g.position.y = c.H / 2 + .16; L.forEach((m, i) => { m.position.y = i * .11 + .03 * am * Math.sin(TAU * (2 * k * p - i * .16)); m.rotation.z = .1 * Math.sin(TAU * (k * p - i * .1)); }); }; ext = [R0 * 1.3, c.H / 2 + .55]; }
    else { const r = c.W / 2 + .2, m = ring(r, w); m.scale.z = 1; m.rotation.x = Math.PI / 2; m.scale.y = Math.max(.45, (c.D / 2 + .3) / r); g.add(m); f = (p, k) => { g.position.y = -c.H / 2 - .06 + (c.H + .2) * (.5 - .5 * Math.cos(TAU * k * p)); }; ext = [r + .05, c.H / 2 + .2]; }
    return {o: g, update: f, ext};
  },
  tennis(c, a) {
    /* a row of cut stones, each in a small claw setting */
    const s = c.S * size(a, .7, .8), r = .034 * s, m = r * 1.5 + .02, P = wrapPath(c, m, 0, c.H * .08, .7), g = new THREE.Group(), set0 = c.metalId === 'auto' || c.metalId === 'iced' ? new THREE.MeshPhysicalMaterial({color: '#e6e9f0', metalness: 1, roughness: .12, envMapIntensity: 1.3}) : c.metal('silver'), n = Math.max(20, Math.round(P.len / (r * 2.22)));
    const cut = [], ring = (R, y, k, o) => Array.from({length: k}, (_, i) => V3(Math.cos(TAU * (i + o) / k) * R, Math.sin(TAU * (i + o) / k) * R, y)), T = ring(.56, .36, 8, 0), K = ring(.82, .2, 8, .5), G = ring(1, 0, 16, 0), G2 = ring(1, -.06, 16, 0), tip = V3(0, 0, -.8), tri = (...p) => p.forEach(q => cut.push(q.x, q.y, q.z));
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, q = i * 2; tri(V3(0, 0, .36), T[i], T[j]); tri(T[i], K[i], T[j]); tri(T[i], G[q], K[i]); tri(K[i], G[(q + 2) % 16], T[j]); tri(K[i], G[q], G[q + 1]); tri(K[i], G[q + 1], G[(q + 2) % 16]); }
    for (let i = 0; i < 16; i++) { const j = (i + 1) % 16; tri(G[i], G2[i], G2[j]); tri(G[i], G2[j], G[j]); tri(G2[i], tip, G2[j]); }
    const gem = new THREE.BufferGeometry(); gem.setAttribute('position', new THREE.Float32BufferAttribute(cut, 3)); gem.computeVertexNormals(); gem.scale(r, r, r); gem.translate(0, 0, r * .3);
    const cup = [new THREE.LatheGeometry([[.5, -.7], [.98, -.3], [1.06, .02], [.98, .06], [.86, -.2]].map(q => new THREE.Vector2(q[0] * r, q[1] * r)), 22).rotateX(Math.PI / 2)]; for (let i = 0; i < 4; i++) { const q = TAU * (i + .5) / 4, k = new THREE.CapsuleGeometry(r * .12, r * .7, 3, 7); k.rotateX(Math.PI / 2); k.translate(Math.cos(q) * r * .97, Math.sin(q) * r * .97, r * .02); cup.push(k); } const bar = new THREE.BoxGeometry(r * .8, r * .7, r * .5); bar.translate(r * 1.1, 0, -r * .45); cup.push(bar);
    const col = new THREE.Color(c.glowSet ? c.glow('#fff') : '#f4f8ff'), sm = new THREE.MeshPhysicalMaterial({color: col, metalness: .9, roughness: .03, iridescence: .6, iridescenceIOR: 1.9, envMapIntensity: 2.8, flatShading: true}), im = new THREE.InstancedMesh(gem, sm, n), ic = new THREE.InstancedMesh(mergeGeometries(cup.map(q => { const o = q.index ? q.toNonIndexed() : q; o.deleteAttribute('uv'); return o; })), set0, n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, z = V3(), tw = new THREE.Color(), R = rnd(17), ph = Array.from({length: n}, () => [R(), 1 + (R() * 3 | 0)]);
    let on = 1; const put = (q, p) => { const st = Math.max(1, Math.round(n / 16)); for (let i = 0; i < n; i++) { P.at((i + q * st) / n, F); z.crossVectors(F.t, F.n); const e = i < on * n ? 1 : 1e-5; place(im, i, F.p, F.t, z.negate(), F.n, e); place(ic, i, F.p, F.t, z, F.n, e); im.setColorAt(i, tw.setScalar(.8 + 7 * Math.pow(Math.max(0, Math.cos(TAU * (ph[i][1] * 2 * p + ph[i][0]))), 60))); } im.instanceColor.needsUpdate = im.instanceMatrix.needsUpdate = ic.instanceMatrix.needsUpdate = true; im.boundingSphere = ic.boundingSphere = null; };
    g.add(im, ic); put(0, 0); return {o: g, draw: k => { on = k; }, update: (p, k) => put(fract(p * k), p), still: 1, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
  },
  pearls(c, a) {
    const s = c.S * size(a, .7, .8), r = .037 * s, m = r * 1.4 + .02, P = wrapPath(c, m, 0, c.H * .12, 1.4), g = new THREE.Group(), n = Math.max(20, Math.round(P.len / (r * 1.98))), nat = c.metalId === 'auto', ev = 11;
    const pm = nat ? new THREE.MeshPhysicalMaterial({color: '#e6d6cf', metalness: .35, roughness: .16, envMapIntensity: 1.35, clearcoat: 1, clearcoatRoughness: .05, iridescence: .7, iridescenceIOR: 1.35, iridescenceThicknessRange: [200, 420], sheen: .25, sheenColor: new THREE.Color('#ffd9ec'), sheenRoughness: .3}) : c.metal('silver', .08), im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 26, 18), pm, n), st = new THREE.InstancedMesh(starGeo(), c.metalId === 'auto' ? c.metal('silver', .06) : pm, Math.ceil(n / ev)), F = {p: V3(), t: V3(), n: V3(), b: V3()}, y = V3(), x = V3(), z = V3(); let on = 1;
    const put = (q, p) => { const sh = q * ev * Math.max(1, Math.round(n / 14 / ev)); let k = 0; for (let i = 0; i < n; i++) { P.at((i + sh) / n, F); const e = i < on * n ? 1 : 1e-5, star = i % ev === 0 && i + ev <= n + 1; z.crossVectors(F.t, F.n); place(im, i, F.p, F.t, F.n, z, star ? 1e-5 : e * (.86 + .22 * Math.pow(Math.abs(((i % ev) / ev) * 2 - 1), 2))); if (star) { y.set(0, 1, 0); z.copy(F.n).lerp(V3(0, 0, Math.sign(F.p.z) || 1), .7).normalize(); x.crossVectors(y, z).normalize(); y.crossVectors(z, x); const w = .5 * Math.sin(TAU * (2 * p + i / n * 3)); z.addScaledVector(x, w).normalize(); x.crossVectors(y, z).normalize(); place(st, k++, F.p.clone().addScaledVector(F.n, r * .5), x, y, z, e * r * 2.9); } } for (; k < st.count; k++) place(st, k, F.p, F.t, F.n, F.b, 1e-5); im.instanceMatrix.needsUpdate = st.instanceMatrix.needsUpdate = true; im.boundingSphere = st.boundingSphere = null; };
    g.add(im, st); put(0, 0); return {o: g, draw: k => { on = k; }, update: (p, k) => put(fract(p * k), p), still: 1, ext: [c.W / 2 + m * 2.4, c.H / 2 + m * 2.4]};
  },
  cables(c, a) {
    /* a loom of three cables: two rubber hoses with ribs and collars, one clear line with light running through it */
    const s = c.S * size(a, .7, .8), rad = .021 * s, m = rad * 2.6 + .03, P = wrapPath(c, m, 0, c.H * .06, 2.4), g = new THREE.Group(), col = c.glow('#25e0ff'), tw = Math.max(2, Math.round(P.len / 1.1)), rib = Math.round(P.len / (rad * .75)), own = [];
    const off = (u, k, o) => { P.at(u, o); const q = TAU * tw * u + k * TAU / 3, w = rad * 1.28; o.p.addScaledVector(o.n, Math.cos(q) * w).addScaledVector(o.b, Math.sin(q) * w); return o; }, tubes = [];
    const mats = [c.metalId === 'auto' ? detail(new THREE.MeshPhysicalMaterial({color: '#1b1c21', roughness: .42, clearcoat: .5, clearcoatRoughness: .3}), 'rubber', 2) : c.metal('black'), c.metal(c.metalId === 'auto' ? 'silver' : 'black', .16)];
    [0, 1].forEach(k => { const t = new LiveTube(1500, 10); t.len = P.len; t.set((u, o) => off(u, k, o), u => { const r = rad * (k ? .8 : 1) * (1 + (k ? .1 : .13) * Math.sign(Math.sin(TAU * rib * (k ? 1.6 : 1) * u)) * .5); return [r, r]; }); const me = new THREE.Mesh(t.geo, mats[k]); g.add(me); tubes.push([t.geo, 1500 * 60]); });
    const strip = tile(canvasOf(256, 4, (x, W, H) => { const q = x.createLinearGradient(0, 0, W, 0); q.addColorStop(0, '#0a0a0a'); q.addColorStop(.55, '#161616'); q.addColorStop(.9, '#ffffff'); q.addColorStop(.97, '#ffffff'); q.addColorStop(1, '#0a0a0a'); x.fillStyle = q; x.fillRect(0, 0, W, H); })), np = Math.max(3, Math.round(P.len / .9)); strip.repeat.set(np, 1); own.push(strip);
    const lt = new LiveTube(1100, 8); lt.len = P.len; lt.set((u, o) => off(u, 2, o), () => [rad * .52, rad * .52]); const lm = new THREE.MeshStandardMaterial({color: '#04070a', emissive: col, emissiveMap: strip, emissiveIntensity: 5, roughness: .2}); g.add(new THREE.Mesh(lt.geo, lm)); tubes.push([lt.geo, 1100 * 48]);
    const nc = Math.max(6, Math.round(P.len / .62)), prof = [[2.15, -1.5], [2.5, -1.3], [2.5, -.5], [2.28, -.4], [2.28, .4], [2.5, .5], [2.5, 1.3], [2.15, 1.5]].map(q => new THREE.Vector2(q[0] * rad, q[1] * rad)), cl = new THREE.InstancedMesh(new THREE.LatheGeometry(prof, 28), c.metal('silver', .12), nc), band = new THREE.InstancedMesh(new THREE.CylinderGeometry(rad * 2.33, rad * 2.33, rad * .5, 28, 1, true), new THREE.MeshStandardMaterial({color: '#000', emissive: col, emissiveIntensity: 2.4}), nc), F = {p: V3(), t: V3(), n: V3(), b: V3()}; cl.material.side = THREE.DoubleSide;
    let on = 1, was = -1; const put = () => { if (on === was) return; was = on; tubes.forEach(([q, k], i) => q.setDrawRange(0, on < 1 ? Math.floor((i < 2 ? 1500 : 1100) * on) * (i < 2 ? 60 : 48) : Infinity)); for (let i = 0; i < nc; i++) { P.at((i + .5) / nc, F); const e = (i + .5) / nc < on ? 1 : 1e-5; place(cl, i, F.p, F.n, F.t, F.b, e); place(band, i, F.p, F.n, F.t, F.b, e); } cl.instanceMatrix.needsUpdate = band.instanceMatrix.needsUpdate = true; };
    g.add(cl, band); g.userData.own = own; put(); return {o: g, draw: k => { on = k; put(); }, update: (p, k, D) => { strip.offset.x = -fract(p * Math.max(2, Math.round(D * .8)) * k); g.rotation.x = .015 * Math.sin(TAU * k * p); }, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
  },
  orbit(c, a) {
    /* two razor-sharp chrome orbits that swell and thin out, with a big four-point star on the leading tip */
    const g = new THREE.Group(), s = c.S * size(a, .7, .7), mt = c.metal('silver', .05), R0 = Math.max(c.W, c.H * 1.4) * .5 + .16, v = c.v, vp = v && v.place, sg = vp && v.r() < .5 ? -1 : 1, st = starGeo(), Q = [];
    [[1, .24, .93, 1, 0], [1.13, .36, .8, .62, .45]].forEach(([k, roll, arc, w, off], j) => {
      const Rr = R0 * k, Rz = Math.max(c.D / 2 + .45, Rr * .55), til = Math.asin(Math.min(.9, (c.H / 2 + .07 * s) / Rz)) * .82, o = new THREE.Group(); o.rotation.set(til * (j ? -1 : 1), 0, sg * (j ? -roll : roll) * (vp ? .6 + v.r() : 1) * .7); g.add(o);
      const T = new LiveTube(260, 16); T.len = Rr * TAU * arc; const me = new THREE.Mesh(T.geo, mt); me.frustumCulled = false; o.add(me); const pt = u => V3(Math.cos(TAU * u) * Rr, 0, Math.sin(TAU * u) * Rz), star = new THREE.Mesh(st, mt); o.add(star); const bits = [0, 1, 2].map(i => { const b = new THREE.Mesh(st, mt); o.add(b); return b; });
      Q.push((q, p) => { const h0 = (j ? -q : q) + off, d = j ? -1 : 1; T.set((u, f) => { const e = h0 + d * (u - 1) * arc; f.p.copy(pt(e)); f.t.copy(pt(e + d * .002)).sub(f.p).normalize(); f.n.set(0, 1, 0); f.b.crossVectors(f.t, f.n).normalize(); return f; }, u => { const e = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 2.1))), .8), r = .05 * s * w * e + 6e-4; return [r * 1.25, r * .42]; });
        star.position.copy(pt(h0 + d * .012)); star.rotation.set(-o.rotation.x, 0, -o.rotation.z); star.rotation.z += .15 * Math.sin(TAU * 2 * p); star.scale.setScalar(.2 * s * w * (1 + .12 * Math.sin(TAU * (3 * p + j * .4)))); bits.forEach((b, i) => { b.position.copy(pt(h0 - d * (.1 + .16 * i))).add(V3(0, (i % 2 ? 1 : -1) * .1 * s, 0)); b.rotation.set(-o.rotation.x, .8 * Math.sin(TAU * (2 * p + i * .3)), 0); b.scale.setScalar(.055 * s * w * (.6 + .6 * Math.pow(Math.sin(TAU * (2 * p + i * .27)), 2))); }); });
    });
    const put = (q, p) => Q.forEach(f => f(q, p)); put(.08, 0); return {o: g, update: (p, k) => put(fract(p * k + .08), p), still: 1, ext: [R0 * 1.12, c.H / 2 + .3 * s + c.W * .08]};
  },
  eq(c, a) {
    /* columns of LEDs all round the logo; low notes at the bottom, high notes at the top, peaks fall slowly */
    const s = c.S * size(a, .7, .7), g = new THREE.Group(), hx = c.W / 2 + .13 * s, hy = c.H / 2 + .13 * s, rc = Math.min(hy, .3), L = 2 * (2 * (hx - rc) + 2 * (hy - rc)) + TAU * rc, SEGS = 8, st = .042 * s, n = Math.round(L / (.056 * s) / 2) * 2, two = c.glowSet || c.two, c1 = new THREE.Color(c.glow('#17e6ff')), c2 = two ? c1.clone().lerp(new THREE.Color('#ffffff'), .5) : new THREE.Color('#ff2fc3'), dark = new THREE.Color(.012, .012, .016);
    const per = d => { d = fract(d) * L; const run = [[2 * (hx - rc), -(hx - rc), -hy, 1, 0, 0, -1, hx - rc, -(hy - rc), -Math.PI / 2], [2 * (hy - rc), hx, -(hy - rc), 0, 1, 1, 0, hx - rc, hy - rc, 0], [2 * (hx - rc), hx - rc, hy, -1, 0, 0, 1, -(hx - rc), hy - rc, Math.PI / 2], [2 * (hy - rc), -hx, hy - rc, 0, -1, -1, 0, -(hx - rc), -(hy - rc), Math.PI]]; for (const [l, x, y, dx, dy, nx, ny, cx, cy, a0] of run) { if (d < l) return [x + dx * d, y + dy * d, nx, ny]; d -= l; const q = Math.PI / 2 * rc; if (d < q) { const e = a0 + d / rc; return [cx + Math.cos(e) * rc, cy + Math.sin(e) * rc, Math.cos(e), Math.sin(e)]; } d -= q; } return [hx, 0, 1, 0]; };
    const cell = new THREE.BoxGeometry(st * .72, .034 * s, .03 * s), mt = new THREE.MeshBasicMaterial({color: '#ffffff'}), im = new THREE.InstancedMesh(cell, mt, n * SEGS), x = V3(), y = V3(), z = V3(0, 0, 1), R = rnd(5), B = Array.from({length: n}, (_, i) => { const u = i < n / 2 ? i : n - 1 - i; return {u: u / (n / 2), a: R(), b: R(), k: 2 + (R() * 5 | 0)}; });
    for (let i = 0; i < n; i++) { const [px, py, nx, ny] = per((i + .5) / n + .25 * 0 - (hx - rc) / L * -1); x.set(-ny, nx, 0); y.set(nx, ny, 0); for (let j = 0; j < SEGS; j++) place(im, i * SEGS + j, V3(px + nx * (j + .5) * st, py + ny * (j + .5) * st, 0), x, y, z); }
    const col = new THREE.Color(); im.frustumCulled = false; g.add(im);
    const upd = p => { const bt = Math.max(1, Math.round(c.beats || 20)); B.forEach((q, i) => { const e = fract(p * bt), kick = Math.exp(-e * 5), hat = Math.exp(-fract(p * bt * 2 + .5) * 7), w = .5 + .5 * Math.sin(TAU * (q.k * 2 * p + q.a)), w2 = .5 + .5 * Math.sin(TAU * ((q.k + 5) * p + q.b)), lo = Math.exp(-q.u * 3.2), hi2 = sstep(.45, 1, q.u), lv = clamp(.1 + kick * (.85 * lo + .25) * (.65 + .35 * w) + hat * hi2 * .55 * w2 + .28 * w * w2, 0, 1) * SEGS; for (let j = 0; j < SEGS; j++) { const on = lv > j + .5; if (on) col.copy(c1).lerp(c2, j / (SEGS - 1)).multiplyScalar(1.5 + j * .12); else col.copy(dark); im.setColorAt(i * SEGS + j, col); } }); im.instanceColor.needsUpdate = true; };
    upd(0); return {o: g, update: upd, ext: [hx + SEGS * st, hy + SEGS * st]};
  },
  hud(c, a) {
    /* thin glowing rings, scales and markers in several layers behind the logo, like the cockpit of a spaceship */
    const g = new THREE.Group(), col = c.glow('#39dcff'), R0 = Math.max(c.H * .95, Math.min(c.W * .5, c.H * 1.7)) * size(a, .86, .35), lit = k => new THREE.MeshStandardMaterial({color: '#000000', emissive: col, emissiveIntensity: k, side: THREE.DoubleSide}), m1 = lit(2.2), m2 = lit(.75), m3 = lit(.32), hot = new THREE.MeshStandardMaterial({color: '#000', emissive: c.glowSet || c.two ? col : '#ff4d2e', emissiveIntensity: 2.6, side: THREE.DoubleSide}), L = [], arc = (r, w, a0, a1, m) => new THREE.Mesh(new THREE.RingGeometry(r - w / 2, r + w / 2, Math.max(6, Math.round(160 * (a1 - a0) / TAU)), 1, a0, a1 - a0), m);
    const lay = (z, sp, f) => { const o = new THREE.Group(); o.position.z = -c.D / 2 - .06 - z; f(o); g.add(o); L.push([o, sp]); }, ticks = (o, r, n, l, w, m, skip) => { const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(l, w), m, n), z = V3(0, 0, 1); for (let i = 0; i < n; i++) { const q = TAU * i / n; place(im, i, V3(Math.cos(q) * r, Math.sin(q) * r, 0), V3(Math.cos(q), Math.sin(q), 0), V3(-Math.sin(q), Math.cos(q), 0), z, skip && skip(i) ? 1e-5 : 1); } o.add(im); };
    lay(0, 0, o => { o.add(arc(R0 * .8, .004, 0, TAU, m2)); ticks(o, R0 * .765, 120, R0 * .03, .0035, m2); ticks(o, R0 * .75, 12, R0 * .06, .007, m1); });
    lay(.08, 1, o => { for (let i = 0; i < 3; i++) { const q = i * TAU / 3; o.add(arc(R0 * .9, R0 * .035, q, q + 1.25, m2), arc(R0 * .9, R0 * .035, q + 1.33, q + 1.5, m1), arc(R0 * .935, .004, q, q + 1.5, m1)); } });
    lay(.16, -1, o => { o.add(arc(R0 * 1.02, .005, .2, 2.7, m1), arc(R0 * 1.02, .005, 3.3, 5.9, m1)); ticks(o, R0 * 1.05, 180, R0 * .025, .003, m2, i => i % 30 < 5); for (const q of [.2, 2.7, 3.3, 5.9]) { const t = new THREE.Mesh(new THREE.CircleGeometry(R0 * .02, 3), hot); t.position.set(Math.cos(q) * R0 * 1.02, Math.sin(q) * R0 * 1.02, .002); t.rotation.z = q; o.add(t); } });
    lay(.24, 2, o => { ticks(o, R0 * 1.14, 72, R0 * .012, R0 * .012, m2); for (let i = 0; i < 4; i++) o.add(arc(R0 * 1.18, R0 * .014, i * TAU / 4 + .2, i * TAU / 4 + .75, m1)); });
    lay(.3, -1, o => { o.add(arc(R0 * 1.27, .0035, 0, TAU, m3)); ticks(o, R0 * 1.3, 24, R0 * .05, .004, m3); for (let i = 0; i < 2; i++) o.add(arc(R0 * 1.27, .013, i * Math.PI, i * Math.PI + .5, hot)); });
    /* brackets that lock on to the logo */
    const br = new THREE.Group(), X = c.W / 2 + .1, Y = c.H / 2 + .1, l = Math.min(c.H * .3, .16); for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const h = new THREE.Mesh(new THREE.PlaneGeometry(l, .011), m1), v = new THREE.Mesh(new THREE.PlaneGeometry(.011, l), m1); h.position.set(sx * (X - l / 2), sy * Y, 0); v.position.set(sx * X, sy * (Y - l / 2), 0); br.add(h, v); } br.position.z = c.D / 2 + .02; g.add(br);
    const scan = new THREE.Mesh(new THREE.PlaneGeometry(X * 2 - .04, .005), hot); br.add(scan);
    return {o: g, update: (p, k) => { L.forEach(([o, sp], i) => { o.rotation.z = TAU * sp * k * p + (sp ? .12 * Math.sin(TAU * (3 * k * p + i * .2)) : 0); }); const u = .5 - .5 * Math.cos(TAU * 2 * k * p); scan.position.y = lerp(-Y, Y, u); br.scale.setScalar(1 + .025 * Math.pow(Math.max(0, Math.sin(TAU * 4 * k * p)), 6)); }, ext: [Math.max(c.W / 2 + .12, R0 * 1.02), Math.max(c.H / 2 + .12, R0 * 1.0)]};
  },
  lasers(c, a) {
    /* two laser units behind the logo; every beam is a long thin glow that fades with distance */
    const g = new THREE.Group(), n = 7, len = Math.max(c.W, 1.6) * 1.5, w = .05 * size(a, .6, .8), pal = c.glowSet || c.two ? [c.glow('#fff')] : ['#19ff7a', '#19d4ff', '#ff2fb4'], q = new THREE.PlaneGeometry(1, 1); q.translate(0, .5, 0); const M = pal.map(k => new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {uC: {value: new THREE.Color(k)}, uB: {value: 1}, uT: {value: 0}}, vertexShader: 'varying vec2 vQ;void main(){vQ=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 uC;uniform float uB,uT;varying vec2 vQ;void main(){float d=abs(vQ.x-.5)*2.,e=max(0.,1.-d),core=pow(e,18.)*4.,halo=pow(e,3.)*.34,f=pow(1.-vQ.y,1.25)*smoothstep(0.,.02,vQ.y);float sm=.72+.28*sin(vQ.y*26.-uT*6.28318)*sin(vQ.y*11.+uT*12.56637);gl_FragColor=vec4((uC*(halo+core)+vec3(1.)*pow(e,40.)*2.)*f*sm*uB,1.);}'})), F = [], box = c.metal('black', .3), y0 = -c.H / 2 - .16;
    for (const sd of [-1, 1]) { const o = new THREE.Group(); o.position.set(sd * c.W * .42, y0, -c.D / 2 - .3); const b = new THREE.Mesh(new THREE.BoxGeometry(.2, .1, .12), box), e = new THREE.Mesh(new THREE.BoxGeometry(.15, .012, .06), new THREE.MeshStandardMaterial({color: '#000', emissive: pal[0], emissiveIntensity: 3})); e.position.y = .052; o.add(b, e); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(q, M[(i + (sd > 0 ? 1 : 0)) % M.length]); m.scale.set(w, len, 1); m.position.set((i / (n - 1) - .5) * .13, .05, 0); m.renderOrder = 5; o.add(m); F.push([m, sd, i / (n - 1) - .5]); } g.add(o); }
    return {o: g, update: (p, k) => { M.forEach(m => { m.uniforms.uT.value = fract(p * 2 * k) ; }); F.forEach(([m, sd, u]) => { const op = .55 + .45 * Math.sin(TAU * 2 * k * p + (sd > 0 ? 1.2 : 0)); m.rotation.z = -u * 1.5 * op - sd * -.28 * Math.sin(TAU * k * p + .6) + sd * .12; m.rotation.x = -.12 + .1 * Math.sin(TAU * (k * p + u * .3)); }); }, ext: [c.W / 2 + .35, c.H / 2 + .55]};
  },
};
/* brightness and glow for finished objects: 1 and 0 leave them as they are. Glow uses the chosen colour, or the object's own */
export function tuneAura(group, bright, glow, col) {
  if (bright === 1 && !glow) return; const seen = new Set(), c = new THREE.Color();
  group.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) {
    if (seen.has(m)) continue; seen.add(m);
    if (m.uniforms) { if (m.uniforms.uB) m.uniforms.uB.value = bright * (1 + glow * .8); continue; }
    if (!m.emissive) { m.color.multiplyScalar(bright * (1 + glow * .8)); continue; }
    if (m.envMapIntensity !== undefined) m.envMapIntensity *= bright; m.color.multiplyScalar(Math.pow(bright, .7));
    const lit = m.emissiveIntensity > .5 && m.emissive.r + m.emissive.g + m.emissive.b > .02; if (lit) { m.emissiveIntensity *= bright * (1 + glow); continue; }   /* gems, eyes, neon: already glowing */
    if (glow) { m.emissive.copy(col ? c.set(col) : m.map ? c.set('#ffffff') : m.color); if (m.map && !col) m.emissiveMap = m.map; m.emissiveIntensity = glow * (m.map && !col ? 2.6 : 1); m.needsUpdate = true; } else m.emissiveIntensity *= bright;
  } });
}
export const hasAura = id => !!B[id];
/* c: {W, H, D, metalId, logoCol, glowCol (or ''), sideCol (or ''), mask()} */
export function buildAura(id, amt, c, opt = {}) {
  const v = makeVar(id, opt); if (v) amt = clamp(amt * v.size, .05, 1.4);
  const mats = {}; c = {...c, v, S: clamp(c.H * .55 + .42, .55, 1.25), glowSet: !!c.glowCol, two: !!c.sideCol};
  c.glow = def => c.glowCol || c.sideCol || def;
  c.metal = (def, rough) => { const id = c.metalId === 'auto' ? def : c.metalId, k = id + (rough || ''); if (mats[k]) return mats[k]; const [col, r] = METAL[id] || [c.logoCol || '#eef0f5', .12]; const m = new THREE.MeshPhysicalMaterial({color: col, metalness: 1, roughness: rough ?? r, clearcoat: .5, clearcoatRoughness: .06, envMapIntensity: 1.25, emissive: col, emissiveIntensity: .06}); if (id === 'logo' && c.logoMat) { m.roughness = c.logoMat.rough; m.metalness = c.logoMat.metal; m.clearcoat = c.logoMat.shine; } m.name = 'Aura ' + id;
    if (id === 'iced') { m.iridescence = .45; m.iridescenceIOR = 1.7; m.envMapIntensity = 1.9; detail(m, 'pave', c.grain || 2.4); } else if (id === 'worn') detail(m, 'worn', 3); else if (id === 'holo') { m.iridescence = 1; m.iridescenceIOR = 1.9; m.iridescenceThicknessRange = [180, 620]; }
    return mats[k] = m; };
  /* the same metal with a fine surface of its own (feather barbs, wear ...) unless the metal already has one */
  c.skin = (def, kind, scale = 1, rough) => { const id = c.metalId === 'auto' ? def : c.metalId, b = c.metal(def, rough); return id === 'iced' || id === 'worn' ? b : detail(b.clone(), kind, scale); };
  const o = B[id](c, amt); if (!o) return null; const g = new THREE.Group(); g.add(o.o); o.update(0, 1, 10);
  g.traverse(q => { if (q.material && !q.material.name) q.material.name = 'Aura ' + id; });
  if (!v) return {group: g, update: o.update, draw: o.draw, still: !!o.still, ext: o.ext, own: o.o.userData.own || []};
  /* the shuffled version bends time and adds a movement of its own; everything still ends where it began */
  const E = v.ext || o.ext, kz = v.w * (v.amp || 1), inner = o.o, wrap = new THREE.Group(); g.remove(inner); wrap.add(inner); g.add(wrap);
  const warp = (p, n) => v.warp === 'reverse' ? fract(v.ph + 1 - p) : v.warp === 'rock' ? v.ph + .1 / v.k * Math.sin(TAU * n * p) : v.warp === 'surge' ? fract(v.ph + p - .92 * Math.sin(TAU * 2 * n * p) / (TAU * 2 * n)) : v.warp === 'still' ? v.ph : fract(v.ph + p);
  return {group: g, draw: o.draw, still: !!o.still, own: inner.userData.own || [], ext: [E[0] * (v.outer === 'none' ? 1 : 1.05), E[1] * (v.outer === 'none' ? 1 : 1.05)], update: (p, n, D) => {
    const live = ['flames', 'lightning', 'eq'].includes(id), s = Math.sin(TAU * n * p); o.update(live ? p : warp(p, n), n * v.k, D);
    if (v.outer === 'breathe') wrap.scale.setScalar(1 + .035 * kz * (1 - Math.cos(TAU * 2 * n * p)) / 2); else if (v.outer === 'bob') wrap.position.y = .05 * kz * s; else if (v.outer === 'sway') { wrap.rotation.z = .045 * kz * s; wrap.position.x = .03 * kz * Math.sin(TAU * n * p + 1); }
  }};
}

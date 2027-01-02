/* Coils and aura for Logo 3D: chains, a snake, thorns, wings, a crown and more, made to wrap or frame the logo.
   Everything is modelled here from simple maths (no downloaded models), so the site stays static.
   Each builder returns {group, update(p, n), ext, still}: p is the position in the loop (0..1), n whole cycles per
   loop, ext how far the object reaches from the middle (so the camera makes room), and still = true when the shape
   itself changes from frame to frame (Blender gets those as one frozen pose). */
import * as THREE from 'three';
import { mergeGeometries } from './BufferGeometryUtils.js';
import { surface, detail, rawParts } from './models3d.js';
import { cuteCoils, fairyWing, CUTE_AURA_GROUP, CUTE_AURA_TEXT, CUTE_AURA_NEED } from './cuteaura.js';
import {FEST_AURA_GROUP, FEST_AURA_TEXT, festCoils} from './fest.js';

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
  CUTE_AURA_GROUP, FEST_AURA_GROUP,
];
export const FEST_COIL = FEST_AURA_GROUP[1].map(a => a[0]);
export const AURA_INFO = {
  wraps: ['chain', 'cuban', 'snake', 'thorns', 'barbed', 'ribbon', 'tennis', 'pearls', 'cables', 'orbit', 'hearts', 'satin', 'boa', 'kandi', 'crackers', 'jasmine', 'lights'], sits: ['crown', 'halo'],
  text: {...CUTE_AURA_TEXT, ...FEST_AURA_TEXT, chain: 'Steel links that wind round the name.', cuban: 'A heavy necklace that hangs in front of the logo. Try the Iced material.', snake: 'A snake with real scales that crawls round the name.', thorns: 'A thorny vine with roses.', barbed: 'Twisted wire with sharp barbs.', ribbon: 'Liquid metal that circles the logo.', tennis: 'Cut stones in a silver setting. They flash as they move.', pearls: 'A pearl string with chrome stars.', cables: 'Rubber cables with light running through them.', wings: 'Metal wings that beat.', swords: 'Two swords that clash.', crown: 'A gold crown with stones.', fangs: 'A metal jaw that bites.', spikes: 'Sharp tribal blades behind the logo.', stars: 'Chrome stars that turn and twinkle.', orbit: 'Sharp chrome orbits with a star, the classic Y2K logo look.', lightning: 'Electric arcs round the outline.', flames: 'Fire that rises from the letters.', rings: 'Neon tubes that circle the logo.', halo: 'A ring of light.', eq: 'An LED equalizer round the logo that follows the beat.', hud: 'Turning sci-fi rings and markers behind the logo.', lasers: 'Laser beams that sweep behind the logo.'},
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
/* how high and how low the logo really reaches at every x, widened by the thickness of the wrap, so wraps lie on the letters and not on a box */
export function outline(c, m) {
  const M = c.mask && c.mask(), hy = c.H / 2, box = {top: () => hy, bot: () => hy}; if (!M) return box;
  const n = 128, h = clamp(Math.round(n * M.canvas.height / M.canvas.width), 24, 256), cv = document.createElement('canvas'); cv.width = n; cv.height = h; const x = cv.getContext('2d', {willReadFrequently: true}); x.drawImage(M.canvas, 0, 0, n, h); const d = x.getImageData(0, 0, n, h).data;
  let t = new Array(n).fill(-1e9), b = new Array(n).fill(-1e9), any = 0; for (let i = 0; i < n; i++) for (let j = 0; j < h; j++) if (d[(j * n + i) * 4] > 90) { const y = (.5 - (j + .5) / h) * M.h; t[i] = Math.max(t[i], y); b[i] = Math.max(b[i], -y); any = 1; }
  if (!any) return box; const r = Math.max(2, Math.ceil(m * 1.6 / (M.w / n))), wide = q => q.map((_, i) => { let v = -1e9; for (let k = -r; k <= r; k++) v = Math.max(v, q[clamp(i + k, 0, n - 1)]); return Math.max(v, hy * .16); }), soft = q => { for (let s = 0; s < 3; s++) q = q.map((_, i) => { let v = 0; for (let k = -r; k <= r; k++) v += q[clamp(i + k, 0, n - 1)]; return v / (2 * r + 1); }); return q; };
  t = soft(wide(t)); b = soft(wide(b)); const at = q => v => { const u = clamp((v / M.w + .5) * n - .5, 0, n - 1.001), i = Math.floor(u); return Math.min(hy, lerp(q[i], q[i + 1], u - i) + .01); }; return {top: at(t), bot: at(b)};
}
/* the setting Distance from the logo. Below 1 the wraps come closer, down to touching; above 1 c.gap adds room */
const near = c => lerp(.72, 1, Math.min(1, c.dist ?? 1));
/* rounds the tight turns of a closed route (where it goes over the top from front to back), so a thick body bends there and never pinches.
   Even steps along the route, then a soft average about as wide as the body */
function softRoute(fn, w) {
  if (!w) return fn; const n = 1200, q = Array.from({length: n}, (_, i) => fn(i / n)), at = [0]; for (let i = 1; i <= n; i++) at.push(at[i - 1] + q[i % n].distanceTo(q[i - 1]));
  const L = at[n], ev = []; for (let i = 0, j = 0; i < n; i++) { const d = i / n * L; while (at[j + 1] < d) j++; ev.push(q[j].clone().lerp(q[(j + 1) % n], (d - at[j]) / Math.max(1e-9, at[j + 1] - at[j]))); }
  let a = ev; const k = Math.max(1, Math.round(w / (L / n))); for (let s = 0; s < 3; s++) { const o = [], z = V3(0, 0, 0); for (let i = -k; i <= k; i++) z.add(a[(i + n) % n]); for (let i = 0; i < n; i++) { o.push(z.clone().multiplyScalar(1 / (2 * k + 1))); z.add(a[(i + k + 1) % n]).sub(a[(i - k + n) % n]); } a = o; }
  return t => { const u = ((t % 1) + 1) % 1 * n, i = Math.floor(u); return a[i % n].clone().lerp(a[(i + 1) % n], u - i); };
}
function wrapPath(c, m, turns, sag = 0, ph = 0) {
  if (c.v && c.v.path) return variedPath(c, m);
  const X = c.W / 2 + m * .6, K = Math.max(1, turns || clamp(Math.round(c.W / c.H * .95), 2, 5)), pw = (v, e = .55) => Math.sign(v) * Math.pow(Math.abs(v), e), ez = c.soft ? 1.15 : .55;   /* a thick body glides over the top instead of snapping to the back */
  const E = outline(c, m);
  return makePath(softRoute(t => {
    const th = TAU * K * t + ph, C = Math.cos(th), Sn = Math.sin(th), mm = m * (1.25 + .45 * Math.sin(TAU * t)) * near(c), x = -X * Math.asin(.95 * Math.cos(TAU * t)) / Math.asin(.95);
    return V3(x, pw(C) * ((C > 0 ? E.top(x) : E.bot(x)) + mm + (c.gap || 0)) - sag * (1 - Math.abs(C)), pw(Sn, ez) * (c.D / 2 + mm * (c.soft ? 1.15 : 1)));
  }, c.soft), p => V3(0, p.y / Math.pow(c.H / 2 + m, 2) * .15, p.z / Math.pow(c.D / 2 + m, 2)).add(V3(0, 1e-4, 1e-4)));
}

/* ---------------------------------------------------------------- shuffle: other places, sizes and motions */
export const AURA_MOVES = [['auto', 'Shuffled'], ['flow', 'Normal'], ['reverse', 'Reverse'], ['rock', 'Back and forth'], ['surge', 'Stop and go'], ['fast', 'Fast'], ['still', 'Hold still']];
const WRAPS = ['chain', 'cuban', 'snake', 'thorns', 'barbed', 'tennis', 'pearls', 'cables', 'hearts', 'satin', 'boa'], KINDS = ['wrap', 'frame', 'orbit', 'sash', 'side', 'wave'];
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
  if (v.path === 'frame') { const n = a < .5 ? 1 : 2, g = m * 1.3 * near(c) + (.04 + .16 * b) * w * Math.min(1, c.dist ?? 1), za = Math.min(hz + m, .3), kz = 2 + (b * 3 | 0); fn = t => { const th = TAU * n * t, e = g + (n > 1 ? m * 1.25 * (1 + Math.cos(TAU * t)) : 0); return V3((hx + e) * pw(Math.cos(th), .42), (hy + e) * pw(Math.sin(th), .42), za * Math.sin(kz * TAU * t + ph)); }; }
  else if (v.path === 'orbit') { const n = 2 + (a * 2 | 0), dn = Math.min(1, c.dist ?? 1), A = hx + Math.max(m * 1.1, (.28 + .15 * b * w) * dn), Rz = Math.max(hz + m * 2, A * .62 * lerp(.35, 1, dn)), T = Math.asin(Math.min(.84, (hy + m * 1.6) / Rz)); fn = t => { const th = TAU * n * t + ph, q = T * Math.cos(TAU * t + a * 6), s = Math.sin(th) * Rz; return V3(A * Math.cos(th), s * Math.sin(q) * sg, s * Math.cos(q)); }; }
  else if (v.path === 'sash') { const n = 2 + (a * 3 | 0), sp = Math.min(c.W * .16, m * 1.5 * n) * (n > 1 ? 1 : 0), lean = Math.min(X, Math.max(hy * .8, X * (.35 + .6 * b))); fn = t => { const th = TAU * n * t, C = Math.cos(th); return V3(lean * C + sp * Math.cos(TAU * t), -sg * (Y + m * .5) * C, Z * pw(Math.sin(th), .36)); }; }
  else if (v.path === 'side') { const n = 2 + (a * 2 | 0), cx = sg * hx * (.5 + .2 * b), xr = Math.max(m * 2 * n, hx * .34); fn = t => { const th = TAU * n * t + ph; return V3(cx + xr * Math.cos(TAU * t), pw(Math.cos(th), .5) * (Y + m * .4 * Math.sin(TAU * t)), pw(Math.sin(th), .5) * (Z + m * .5 * Math.sin(TAU * t))); }; }
  else if (v.path === 'wave') { const n = 2 + (a * 2 | 0); fn = t => { const th = TAU * t; return V3(sg * X * Math.sin(th), Y * (.55 + .5 * b) * Math.sin(n * th + (n % 2 ? 0 : Math.PI / 2 * (b > .5 ? 1 : 0))), Z * pw(Math.cos(th), .3)); }; }
  else { const K = clamp(Math.round(c.W / c.H * (.5 + 1.1 * a)), 1, 6), E = outline(c, m); fn = t => { const th = TAU * K * t + ph, C = Math.cos(th), S = Math.sin(th), mm = m * (1.25 + .45 * Math.sin(TAU * t)) * near(c), x = -sg * X * Math.asin(.95 * Math.cos(TAU * t)) / Math.asin(.95); return V3(x, pw(C, .55) * ((C > 0 ? E.top(x) : E.bot(x)) + mm + (c.gap || 0)) - c.H * .08 * b * (1 - Math.abs(C)), pw(S, .55) * (hz + mm)); }; }
  fn = softRoute(fn, c.soft); let bx = 0, by = 0; for (let i = 0; i < 200; i++) { const p = fn(i / 200); bx = Math.max(bx, Math.abs(p.x)); by = Math.max(by, Math.abs(p.y)); } v.ext = [bx + m, by + m];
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
  const g = surf((u, v) => { const [x, y, nx, ny] = at(u), a = v * TAU, c = pw(Math.cos(a)) * wx, s = pw(Math.sin(a)) * wz; return V3(x + nx * c, y + ny * c, s); }, M, K, true), C = new Float32Array(g.attributes.uv.count * 3);
  for (let i = 0; i < C.length / 3; i++) { const [x] = at(g.attributes.uv.getX(i)), inn = sstep(.35, -1, Math.cos(g.attributes.uv.getY(i) * TAU)), end = sstep(half * .3, half + r * .9, Math.abs(x)), k = 1 - inn * (.55 + .35 * end) - .10 * end; C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = k * k; }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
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
export function starGeo() {
  if (STAR) return STAR.clone();
  const face = z => surf((u, v) => { const t = v * TAU, ct = Math.cos(t), st = Math.sin(t), rr = 1 / Math.pow(Math.pow(Math.abs(ct), .56) + Math.pow(Math.abs(st), .56), 1 / .56), k = Math.pow(u, .9); return V3(ct * rr * k, st * rr * k, z * .26 * Math.pow(1 - Math.pow(u, 1.4), .75) * (.25 + .75 * Math.pow(rr, .4))); }, 16, 96, z < 0);
  STAR = mergeGeometries([face(1), face(-1)]); return STAR.clone();
}

/* ---------------------------------------------------------------- light */
/* a glass tube full of light: a white-hot core in a saturated skin, a soft halo of the same colour round it, and bright spots that run along it.
   base = how bright the tube is between the spots, n = how many spots */
const TUBE_V = 'varying vec3 vN,vV;varying vec2 vQ;void main(){vQ=uv;vec4 q=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-q.xyz;gl_Position=projectionMatrix*q;}';
const TUBE_F = 'uniform vec3 uC;uniform float uB,uP,uN,uE;varying vec3 vN,vV;varying vec2 vQ;float run(){float x=fract((vQ.x-uP)*uN)-1.;x=min(-x,1.+x);float t=fract((uP-vQ.x)*uN);return uE+(1.-uE)*(exp(-t*5.)*.75+exp(-x*x*260.)*.9);}';
function neon(col, n = 2, base = .5) {
  const C = new THREE.Color(col), mx = Math.max(C.r, C.g, C.b, .01); C.multiplyScalar(1 / mx); const U = {uC: {value: C}, uB: {value: 1}, uP: {value: 0}, uN: {value: n}, uE: {value: base}};
  const core = new THREE.ShaderMaterial({uniforms: U, vertexShader: TUBE_V, fragmentShader: TUBE_F + 'void main(){float d=abs(dot(normalize(vN),normalize(vV))),e=run();vec3 c=mix(uC*uC*.75,uC*.9+vec3(.55)*e,smoothstep(.35,.95,d));gl_FragColor=vec4(c*(.45+1.5*e)*uB,1.);}'});
  const halo = new THREE.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: TUBE_V, fragmentShader: TUBE_F + 'void main(){float d=max(0.,dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(uC*uC*(pow(d,3.)*.16+pow(d,9.)*.34)*run()*uB,1.);}'});
  core.name = 'Neon tube'; halo.name = 'Neon halo'; return {core, halo, run: p => { U.uP.value = p; }};
}

/* one tongue of fire from birth to the last wisp, 36 pictures in one square. Drawn once, with noise that streams upwards faster than the flame */
let BEAM = null, FIRE = null;
export function fireBook() {
  if (FIRE) return FIRE; const Q = 6, S = 96, W = Q * S, D = new Uint8Array(W * W * 4), P = new Float32Array(65536), r = rnd(4); for (let i = 0; i < 65536; i++) P[i] = r();
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const h = (a, b) => P[((a & 255) + (b & 255) * 256) & 65535]; return lerp(lerp(h(i, j), h(i + 1, j), f), lerp(h(i, j + 1), h(i + 1, j + 1), f), g); };
  for (let k = 0; k < Q * Q; k++) { const u = k / (Q * Q - 1), ox = (k % Q) * S, oy = Math.floor(k / Q) * S;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const y = (j + .5) / S, x0 = (i + .5) / S * 2 - 1, s1 = n2(y * 1.7 - u * 3.2 + 40, 7.3) - .5, s2 = n2(x0 * 1.6 + 20, y * 3.1 - u * 5.6 + 60) - .5, s3 = n2(x0 * 4.2 + 80, y * 6.4 - u * 9.5 + 90) - .5, x = x0 + s1 * 1.15 * y + s2 * .75 * (.25 + y) + s3 * .30 * (.2 + y);
      const lo = .06 + .34 * sstep(.45, 1, u), yy = clamp((y - lo) / (.94 - lo), 0, 1), w = .40 * Math.pow(Math.sin(Math.PI * Math.pow(yy, .52)), .85) * (1 - .55 * yy) + 1e-3, body = Math.max(0, 1 - Math.pow(Math.abs(x) / w, 1.6)), er = n2(x0 * 3.1 + 11, y * 3.6 - u * 6.5 + 33) * .62 + n2(x0 * 7.5 + 51, y * 8 - u * 11 + 13) * .38;
      let d = y > lo ? body * (1.25 - .35 * yy) - er * lerp(.28, 1.25, Math.pow(u, 1.25)) - .10 * yy : 0; d *= sstep(lo, lo + .10, y) * sstep(1, .9, y) * sstep(1, .82, Math.abs(x0)) * sstep(1, .86, u);
      const e = ((oy + j) * W + ox + i) * 4; D[e] = clamp(d, 0, 1) * 255; D[e + 3] = 255; } }
  FIRE = new THREE.DataTexture(D, W, W); FIRE.minFilter = FIRE.magFilter = THREE.LinearFilter; FIRE.needsUpdate = true; return FIRE;
}

/* ---------------------------------------------------------------- pictures for skins */
function canvasOf(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tile(c, srgb) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
/* The skins of the snake. Every scale is one colour, taken from the pattern in its middle, and overlaps the one behind it: that is what makes a skin look real.
   pat(u along 0..1, v round it 0..1 with the back at 0, or on the head from cheek to cheek) gives [r, g, b, light] */
const mixc = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k), hexc = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const SNAKES = {
  '': {belly: '#dcd59c', base: '#1f7f3d', dark: '#07150c', rim: '#e8c145', in2: '#38b45c', flank: '#8fae52'},
  coral: {belly: '#e9d9a8', rings: ['#d3131b', '#f6e7b4', '#0a090b'], base: '#0a090b', rim: '#f6e7b4', dark: '#0a090b', in2: '#d3131b', flank: '#d3131b'},
  y2k: {belly: '#ffffff', base: '#ffffff', dark: '#ffffff', rim: '#ffffff', in2: '#ffffff', flank: '#ffffff'},
  neon: {belly: '#16161f', base: '#0b0b12', dark: '#040407', rim: '#1b1b28', in2: '#12121c', flank: '#0d0d15'},
};
const SNK = {};
function snakeMaps(kd) {
  if (SNK[kd]) return SNK[kd]; const K = SNAKES[kd], C = {}; for (const k of ['belly', 'base', 'dark', 'rim', 'in2', 'flank']) C[k] = hexc(K[k]); const rg = K.rings && K.rings.map(hexc);
  const back = (u, v) => { const d = Math.min(v, 1 - v), be = sstep(.375, .405, d); let q, l = 0;
    if (rg) { const x = fract(u * 2); q = x < .40 ? rg[0] : x < .50 ? rg[1] : x < .84 ? rg[2] : x < .94 ? rg[1] : rg[0]; return [...mixc(q, mixc(q, C.belly, .35), be), 0]; }
    const e = Math.abs(fract(u) - .5) * 2 / .98 + d / .215, f = Math.abs(fract(u + .5) - .5) * 2 / .55 + Math.abs(d - .29) / .075; q = e < .36 ? C.in2 : e < .80 ? C.dark : e < 1.04 ? C.rim : f < 1 ? C.dark : mixc(C.base, C.flank, sstep(.20, .36, d)); l = e > .78 && e < 1.06 ? 1 : f < 1 ? .5 : .05; return [...mixc(q, C.belly, be), l * (1 - be)]; };
  const top = (u, v) => { const d = Math.abs(v - .5) * 2, x = u * 3.75 - .35; let q = mixc(C.base, C.flank, sstep(.6, .95, d)), l = .05; if (rg) { q = x < .35 ? rg[1] : x < 1.7 ? rg[2] : x < 2.2 ? rg[1] : rg[2]; return [...q, 0]; }
    const w = x < .9 ? .36 + .10 * x : .45 - .30 * (x - .9) / 1.5, a = x < 2.4 ? d / Math.max(.02, w) : 9; if (a < .5) q = C.in2; else if (a < .92) q = C.dark; else if (a < 1.15) { q = C.rim; l = 1; } const st = Math.abs(d - (.80 - .14 * sstep(.4, 1.9, x))); if (x < 1.95 && st < .055) { q = C.dark; } else if (x < 1.95 && st < .095) { q = C.rim; l = .8; } return [...q, l]; };
  /* scales in rows, every second row moved by half; nu, nv = how many half steps along and round */
  const book = (W, H, nu, nv, pat, wrap, bellyAt) => {
    const h = new Float32Array(W * H), co = new Uint8ClampedArray(W * H * 4), li = new Uint8ClampedArray(W * H * 4), hash = (i, j) => { const q = Math.sin(i * 127.1 + j * 311.7) * 43758.5; return q - Math.floor(q); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const U = (x + .5) / W * nu, V = (y + .5) / H * nv, v = V / nv, d = Math.min(v, 1 - v), k = y * W + x; let ht, ed, ci, cj, tip;
      if (bellyAt && d > bellyAt) { const i = Math.floor(U / 2), f = U / 2 - i; ht = .30 + .5 * Math.pow(1 - f, .6); ed = Math.min(1, Math.min(f, 1 - f) * 7) * Math.min(1, (d - bellyAt) * 60); ci = i * 2 + 1; cj = nv / 2; tip = 1 - f; }
      else { let bi = -1e9; const i0 = Math.floor(U), j0 = Math.floor(V); ht = 0; ed = 0; ci = i0; cj = j0; tip = 0;
        for (let i = i0 - 1; i <= i0 + 2; i++) for (let j = j0 - 1; j <= j0 + 2; j++) { if ((i + j) & 1 || i < bi) continue; const dx = U - i, dy = V - j, a = (dx + .28) / 1.16, w2 = 1 - a * a; if (w2 <= 0) continue; const w = 1.02 * Math.sqrt(w2), e = 1 - Math.abs(dy) / w; if (e <= 0) continue; if (i > bi) { bi = i; const r = sstep(.9, -1.35, dx); ht = .22 + .62 * r - dy * dy * .30 + .15 * Math.exp(-dy * dy * 95) * r; ed = Math.min(1, Math.min(e, w2) * 3.2); ci = i; cj = j; tip = r; } } }
      h[k] = ht * (.55 + .45 * ed); const q = pat(((ci / nu) % 1 + 1) % 1, clamp(wrap ? ((cj / nv) % 1 + 1) % 1 : cj / nv, 0, 1)), s = (.40 + .60 * Math.pow(ed, .6)) * (.86 + .24 * tip) * (.90 + .20 * hash(((ci % nu) + nu) % nu, ((cj % nv) + nv) % nv)), z = k * 4; co[z] = q[0] * s * 255; co[z + 1] = q[1] * s * 255; co[z + 2] = q[2] * s * 255; co[z + 3] = 255;
      const g = q[3] * (.25 + .75 * ed) + .55 * Math.pow(1 - ed, 3) * (q[3] > .3 ? 1 : .22); li[z] = li[z + 1] = li[z + 2] = clamp(g, 0, 1) * 255; li[z + 3] = 255; }
    const put = D => canvasOf(W, H, x => x.putImageData(new ImageData(D, W, H), 0, 0)), N = new Uint8ClampedArray(W * H * 4), px = nu / W * 5.2, py = nv / H * 5.2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (h[y * W + (x + 1) % W] - h[y * W + (x + W - 1) % W]) / px, b = (h[((y + 1) % H) * W + x] - h[((y + H - 1) % H) * W + x]) / py, l = 1 / Math.hypot(a, b, 1), z = (y * W + x) * 4; N[z] = (-a * l * .5 + .5) * 255; N[z + 1] = (b * l * .5 + .5) * 255; N[z + 2] = (l * .5 + .5) * 255; N[z + 3] = 255; }
    return {col: put(co), nor: put(N), lit: put(li)};
  };
  return SNK[kd] = {body: book(512, 512, 18, 26, back, true, .39), head: book(384, 512, 34, 26, top, false, 0)};
}
let EYE = null;
const eyeSkin = () => EYE || (EYE = canvasOf(128, 128, (x, w) => { x.fillStyle = '#120a02'; x.fillRect(0, 0, w, w); const g = x.createRadialGradient(64, 64, 4, 64, 64, 60); g.addColorStop(0, '#fff2a0'); g.addColorStop(.35, '#ffc21e'); g.addColorStop(.75, '#e8720a'); g.addColorStop(.92, '#5a1d02'); g.addColorStop(1, '#0d0501'); x.fillStyle = g; x.beginPath(); x.arc(64, 64, 60, 0, TAU); x.fill(); x.strokeStyle = 'rgba(70,20,0,.35)'; x.lineWidth = 1.2; for (let i = 0; i < 60; i++) { const a = TAU * i / 60; x.beginPath(); x.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14); x.lineTo(64 + Math.cos(a + .05) * 56, 64 + Math.sin(a + .05) * 56); x.stroke(); } x.fillStyle = '#020101'; x.beginPath(); x.ellipse(64, 64, 9, 50, 0, 0, TAU); x.fill(); }));

/* ---------------------------------------------------------------- sculpted parts and sparks */
/* the crown, the sword and the head of the snake come from files; auraNeeds says which ones are still missing for an object */
const PARTS = {}, SWORDS = {knight: 'sword', y2k: 'sword2', katana: 'sword3', neon: 'sword3'}, NEED = {crown: {'': 'crown', y2k: 'crown2', neon: null}, swords: {'': 'sword', ...SWORDS}, snake: {'': 'snake'}, wings: {'': null, y2k: 'wing2'}, ...CUTE_AURA_NEED};
/* the types an object comes in; the first one is the standard */
export const AURA_KINDS = {fangs: [['', 'Chrome'], ['monster', 'Monster']], wings: [['', 'Angel'], ['y2k', 'Y2K chrome'], ['bat', 'Demon'], ['fairy', 'Fairy']], snake: [['', 'Python'], ['coral', 'Coral snake'], ['y2k', 'Liquid chrome'], ['neon', 'Neon']], crown: [['', 'Royal gold'], ['y2k', 'Y2K chrome'], ['neon', 'Neon']], swords: [['', 'Knight'], ['y2k', 'Y2K chrome'], ['katana', 'Katana'], ['neon', 'Neon katana']]};
export const auraNeeds = (id, kind = '') => { const q = NEED[id], n = q && (kind in q ? q[kind] : q['']); return n && !PARTS[n] ? [n] : []; };
export async function loadAuraPart(n) { if (!PARTS[n]) PARTS[n] = await rawParts(n); }
/* one group of such a part with its materials; mt(surface name) gives the material */
function partGroup(n, k, mt) { const o = new THREE.Group(), q = PARTS[n][k]; for (const [nm, geo] of q.list) o.add(new THREE.Mesh(geo, mt(nm))); o.position.copy(q.home); return o; }
/* sparks that fly from a point, slow down and fall. draw(place, seconds since, strength); after about a second nothing is left */
const SPK_V = `attribute vec4 aD;uniform float uT,uG,uR,uS;uniform vec3 uO;varying vec2 vQ;varying float vA;void main(){float l=.45+.75*fract(aD.w*7.31),t=min(uT,l),u=t/l,k=2.6+aD.w*2.,e=(1.-exp(-k*t))/k;vec3 v=aD.xyz*uR,p=uO+v*e*k*.42-vec3(0.,uG*t*t*.5,0.),d=v*exp(-k*t)*.42*k-vec3(0.,uG*t,0.);
vec4 a=modelViewMatrix*vec4(p,1.);vec2 w=(modelViewMatrix*vec4(d,0.)).xy;float n=length(w)+1e-5;w/=n;float s=uS*(.45+.55*aD.w)*(1.-u*.6),len=s*(1.+min(22.,n*9.));vQ=uv*2.-1.;vA=uT<0.||uT>l?0.:pow(1.-u,.8);a.xy+=w*position.y*len*2.+vec2(w.y,-w.x)*position.x*s*2.;gl_Position=vA>0.?projectionMatrix*a:vec4(2.,2.,2.,1.);}`;
function sparks(n, seed, col = '#ffb45a', o = {}) {
  const R = rnd(seed), g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1), D = new Float32Array(n * 4), f = o.flat ?? 1, up = o.up ?? .35; g.index = pl.index; g.attributes.position = pl.attributes.position; g.attributes.uv = pl.attributes.uv; g.instanceCount = n;
  for (let i = 0; i < n; i++) { const a = R() * TAU, z = R() * 2 - 1, q = Math.sqrt(1 - z * z), k = .35 + .9 * Math.pow(R(), 1.6); D.set([Math.cos(a) * q * k, (Math.sin(a) * q + up) * k, z * k * f, R()], i * 4); } g.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 4));
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uT: {value: -1}, uG: {value: o.g ?? 1.7}, uR: {value: o.r ?? 1}, uS: {value: o.s ?? .012}, uO: {value: V3()}, uC: {value: new THREE.Color(col)}, uB: {value: 1}, uK: {value: 1}}, vertexShader: SPK_V, fragmentShader: 'uniform vec3 uC;uniform float uB,uK;varying vec2 vQ;varying float vA;void main(){float d=max(0.,1.-length(vQ));gl_FragColor=vec4((uC*(d*1.6+pow(d,3.)*2.)+vec3(1.,.85,.6)*pow(d,5.)*4.*vA)*vA*uB*uK,1.);}'}), me = new THREE.Mesh(g, m); m.name = 'Sparks'; me.frustumCulled = false; me.renderOrder = 8; me.visible = false;
  return {mesh: me, draw(p, t, k = 1) { me.visible = t >= 0 && t < 1.25 && k > .01; if (!me.visible) return; m.uniforms.uO.value.copy(p); m.uniforms.uT.value = t; m.uniforms.uK.value = k; }};
}
/* the light round a glowing edge: a flat soft streak along x */
const EDGE = col => { const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {uC: {value: new THREE.Color(col)}, uB: {value: 1}}, vertexShader: 'varying vec2 vQ;void main(){vQ=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 uC;uniform float uB;varying vec2 vQ;void main(){float y=vQ.y-.5-.30*vQ.x*vQ.x+.02,d=abs(y)*2.2,e=smoothstep(0.,.05,vQ.x)*smoothstep(1.,.93,vQ.x);gl_FragColor=vec4(uC*(exp(-d*d*26.)*.9+exp(-d*7.)*.35)*e*uB,1.);}'}); m.name = 'Edge glow'; return m; };
/* four-pointed glints that always face the camera, for polished tips, stones and stars. put(i, place, size, strength, turn) */
function glints(n, col = '#eaf2ff') {
  const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1), A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), K = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.index = pl.index; g.attributes.position = pl.attributes.position; g.attributes.uv = pl.attributes.uv; g.setAttribute('aP', A); g.setAttribute('aK', K); g.instanceCount = n; A.usage = K.usage = THREE.DynamicDrawUsage;
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uC: {value: new THREE.Color(col)}, uB: {value: 1}}, vertexShader: 'attribute vec4 aP;attribute vec2 aK;varying vec2 vQ;varying float vA;void main(){vQ=uv*2.-1.;vA=aK.x;vec4 a=modelViewMatrix*vec4(aP.xyz,1.);float s=aP.w*length(modelViewMatrix[0].xyz),c=cos(aK.y),n=sin(aK.y);a.xy+=mat2(c,n,-n,c)*position.xy*s*2.;a.z+=s*.12;gl_Position=aK.x>.004?projectionMatrix*a:vec4(2.,2.,2.,1.);}', fragmentShader: 'uniform vec3 uC;uniform float uB;varying vec2 vQ;varying float vA;void main(){vec2 d=abs(vQ);float r=length(vQ),e=max(0.,1.-r),x=exp(-d.y*34.)*pow(max(0.,1.-d.x),2.2)+exp(-d.x*34.)*pow(max(0.,1.-d.y),2.2),k=x*1.5+exp(-r*r*70.)*2.4+pow(e,5.)*.22;gl_FragColor=vec4(mix(uC,vec3(1.),clamp(exp(-r*r*40.),0.,1.))*k*vA*uB,1.);}'}); m.name = 'Glint';
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 9; return {mesh: me, put(i, p, s, k, r = 0) { A.setXYZW(i, p.x, p.y, p.z, s); K.setXY(i, k, r); }, done() { A.needsUpdate = K.needsUpdate = true; }};
}
/* the hits of an object that was turned a quarter to the left */
const turnHit = h => { const t = q => V3(-q.y, q.x, q.z); return {...h, push: (x, y, z) => h.push(-y, x, z), turn: (x, y, z) => h.turn(-y, x, z), squash: q => h.squash(-q * .6), shock: (p, d, a, b) => h.shock(t(p), t(d), a, b), heat: (p, a, b) => h.heat(t(p), a, b), light: (p, a, b, d) => h.light(t(p), a, b, d)}; };
/* one feather along +x, length 1, half width 1 at its widest: a shaft with barbs that slant to the tip, split in a few places, a little hollow and bent */
const FEA = {};
export function featherGeo(n, m, splits) {
  const key = n + '-' + m; if (FEA[key]) return FEA[key].clone(); const R = rnd(n * 7 + 3), pos = [], uv = [], col = [], ix = [], prof = (u, sd) => (sd > 0 ? 1 : .66) * Math.pow(sstep(-.02, .16, u), .8) * Math.pow(Math.max(0, 1 - Math.pow(u, 5.5)), .55) * (.80 + .20 * Math.sin(Math.PI * Math.min(1, u * 1.1))), bend = u => -.085 * u * u, cut = new Set(); for (let i = 0; i < splits; i++) cut.add((R() < .5 ? 1 : -1) * (3 + Math.floor(R() * (n - 5))));
  for (const sd of [1, -1]) { const b0 = pos.length / 3; for (let i = 0; i <= n; i++) { const u = .10 + .90 * i / n, w = prof((i / n), sd), sl = .085 * (1 - i / n) + .010, tooth = cut.has(sd * i) ? .80 : 1; for (let j = 0; j <= m; j++) { const y = j / m, sp = (cut.has(sd * i) ? -1 : cut.has(sd * (i - 1)) ? 1 : 0) * .016 * sstep(.3, 1, y); pos.push(Math.min(1, u + sl * y * w + sp), sd * y * w * (j === m ? tooth : 1), bend(u) - .040 * y * y * w); uv.push(u, .5 + sd * y * .5); const k = (.62 + .38 * sstep(0, .5, i / n)) * (.86 + .14 * y); col.push(k, k, k); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = b0 + i * (m + 1) + j, b = a + m + 1; sd > 0 ? ix.push(a, b, a + 1, b, b + 1, a + 1) : ix.push(a, a + 1, b, b, a + 1, b + 1); } }
  const b0 = pos.length / 3, K = 5, ns = Math.max(6, n >> 1); for (let i = 0; i <= ns; i++) { const u = i / ns * .985, r = .013 * (1 - u) + .0016; for (let j = 0; j <= K; j++) { const t = j / K * TAU; pos.push(u, Math.cos(t) * r * 6.5, bend(u) + .004 + Math.sin(t) * r); uv.push(.001, .5); const k = .80; col.push(k, k * .97, k * .9); if (i < ns && j < K) { const q = b0 + i * (K + 1) + j, e = q + K + 1; ix.push(q, e, q + 1, e, e + 1, q + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
  /* normals as if the feather had its real width */ g.scale(1, .08, 1); g.computeVertexNormals(); g.scale(1, 12.5, 1); FEA[key] = g; return g.clone();
}
let BARB = null, VEIN = null;
/* the fine lines of the barbs and the veins of a wing skin, as normal maps */
export const barbs = () => BARB || (BARB = canvasOf(32, 64, (x, w, h) => { const d = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const y = Math.abs(j / h - .5) * 2, a = Math.cos(TAU * (i / w - y * 1.0)) * .55, k = (j * w + i) * 4, s = j < h / 2 ? 1 : -1, l = 1 / Math.hypot(a, a * .5, 1); d.data[k] = (a * l * .5 + .5) * 255; d.data[k + 1] = (s * a * .5 * l * .5 + .5) * 255; d.data[k + 2] = (l * .5 + .5) * 255; d.data[k + 3] = 255; } x.putImageData(d, 0, 0); }));
const veins = () => VEIN || (VEIN = canvasOf(256, 256, (x, w) => {
  const R = rnd(17), H = new Float32Array(w * w), dot = (px, py, r, k) => { for (let j = Math.floor(py - r); j <= py + r; j++) for (let i = Math.floor(px - r); i <= px + r; i++) { const d = Math.hypot(i - px, j - py) / r; if (d < 1) { const q = (((j % w) + w) % w) * w + (((i % w) + w) % w); H[q] = Math.max(H[q], k * (1 - d * d)); } } }, grow = (px, py, a, r, n) => { for (let i = 0; i < n; i++) { dot(px, py, r, r * .35); px += Math.cos(a) * 1.4; py += Math.sin(a) * 1.4; a += (R() - .5) * .34; r *= .992; if (r > 1.3 && R() < .035) grow(px, py, a + (R() < .5 ? 1 : -1) * (.5 + .4 * R()), r * .66, n * .6 | 0); } };
  for (let i = 0; i < 9; i++) grow(0, (i + .5) / 9 * w, (R() - .5) * .3, 4.2, 180); for (let i = 0; i < w * w; i++) H[i] += .22 * R(); const d = x.createImageData(w, w); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const a = H[j * w + (i + 1) % w] - H[j * w + (i + w - 1) % w], b = H[((j + 1) % w) * w + i] - H[((j + w - 1) % w) * w + i], l = 1 / Math.hypot(a, b, 1), k = (j * w + i) * 4; d.data[k] = (-a * l * .5 + .5) * 255; d.data[k + 1] = (b * l * .5 + .5) * 255; d.data[k + 2] = (l * .5 + .5) * 255; d.data[k + 3] = 255; } x.putImageData(d, 0, 0); }));
/* a spring that starts at 0, kicks to 1 and dies away: for things that ring after a hit */
const ring = (t, f = 9, d = 6) => t < 0 ? 0 : Math.sin(TAU * f * t) * Math.exp(-d * t);

/* ---------------------------------------------------------------- the objects */
const B = {
  chain(c, a) {
    /* steel links that are pulled round the name in two strong tugs; at every tug the chain bites into the letters */
    const s = c.S * size(a, .75, .75), w = .0145 * s, r = .034 * s, half = .026 * s, m = r + w + .02, P = wrapPath(c, m, 0, c.H * .1, 1.9);
    let n = Math.round(P.len / (2 * (half + r) - 2 * w)); n = Math.max(12, n - n % 2);
    const im = new THREE.InstancedMesh(linkGeo(half, r, w), c.metal('silver', .13, 1), n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, y = V3(), z = V3(), K = Math.SQRT1_2;
    const set = (q, g = 0) => { const sh = q * 2 * Math.max(2, Math.round(n / 24)), e0 = 1 - .055 * g; for (let i = 0; i < n; i++) { P.at((i + sh) / n, F); F.p.y *= e0; F.p.z = Math.sign(F.p.z) * Math.max(Math.min(Math.abs(F.p.z), c.D / 2 + w), Math.abs(F.p.z) * e0); const e = i % 2 ? -K : K, j = .10 * (1 - g) * Math.sin(i * 2.4); y.copy(F.n).multiplyScalar(K + j).addScaledVector(F.b, e).normalize(); z.crossVectors(F.t, y); place(im, i, F.p, F.t, y, z, i < cut * n ? 1 : 1e-5); } im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; };
    let cut = 1; set(0); return {o: im, draw: k => { cut = k; }, update: (p, k, D, hit) => { const f = .5 - .5 * Math.cos(TAU * 2 * k * p), g = Math.pow(f, 3); set(fract(p * k - .9 * Math.sin(TAU * 2 * k * p) / (TAU * 2)), g); if (hit) { hit.squash(.045 * g); hit.turn(0, 0, .012 * g * Math.sin(TAU * 9 * k * p)); } }, still: 1, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
  },
  cuban(c, a) {
    /* a heavy necklace: hangs in front of the logo and closes behind it */
    const s = c.S * size(a, .8, .7), w = .026 * s, r = .052 * s, half = .03 * s, X = c.W / 2 + .16 * s, drop = c.H / 2 + .2 * s + c.W * .07, Z = c.D / 2 + .16 * s;
    const v = c.v, neck = !v || !v.path || v.path === 'wrap' || v.path === 'orbit', lo = v && v.place ? .72 + .55 * v.r() : 1, dy = drop * lo; if (v && neck) v.ext = [X + r, Math.max(dy, c.H / 2) + r * 1.5];
    const P = !neck ? variedPath(c, r * .7 + w * 1.4) : makePath(t => { const th = TAU * t, x = Math.sin(th), f = Math.cos(th); return V3(X * x, f > 0 ? -dy * Math.pow(f, .62) + c.H * .22 * (1 - f) : c.H * .22 + .12 * s * -f, Z * Math.sign(f) * Math.pow(Math.abs(f), .6)); }, p => V3(p.x * .25, p.y * .6 - .1, p.z * 3 + 1e-3));
    const pitch = (half + r) * 1.02, n = Math.round(P.len / pitch), im = new THREE.InstancedMesh(linkGeo(half, r, w, 1.5, 40, 12), c.metal('gold', .13, 1), n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, x = V3(), y = V3(), z = V3(), ca = Math.cos(.62), sa = Math.sin(.62);
    const set = q => { for (let i = 0; i < n; i++) { P.at((i + q * Math.max(1, Math.round(n / 14))) / n, F); /* every link leans the same way and lies across its neighbour */ x.copy(F.t).multiplyScalar(ca).addScaledVector(F.n, sa * .62).addScaledVector(F.b, sa * .5).normalize(); z.copy(F.n).addScaledVector(x, -F.n.dot(x)).normalize(); y.crossVectors(z, x); place(im, i, F.p, x, y, z, i < cut * n ? 1 : 1e-5); } im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; };
    const o = new THREE.Group(), pv = new THREE.Group(), yp = c.H * .22; pv.position.y = yp; im.position.y = -yp; pv.add(im); o.add(pv);
    let cut = 1; set(0); return {o, draw: k => { cut = k; }, update: (p, k, D, hit) => { set(fract(p * k)); /* it swings from the back of the neck, and the logo rocks a little against it */
      const s1 = Math.sin(TAU * 2 * k * p), s2 = Math.sin(TAU * (k * p + .2)); pv.rotation.set(.10 * s1 - .05, .05 * s2, .035 * s2); if (hit) { hit.turn(-.022 * s1, 0, -.012 * s2); hit.push(0, -.010 * Math.cos(TAU * 4 * k * p)); } }, still: 1, ext: [X + r, drop + r * 1.5]};
  },
  snake(c, a) {
    /* it winds round the logo, slows down in front, lifts its neck off the letters, looks round and strikes. Behind the logo it pulls tight and squeezes */
    if (!PARTS.snake) return null; const kd = SNAKES[c.kind] ? c.kind : '', K = SNAKES[kd], met = c.metalId !== 'auto' || kd === 'y2k', lit = kd === 'neon' && !met;
    const s = c.S * size(a, .75, .7), rad = .067 * s, m = rad * 1.2 + .015, P = wrapPath({...c, soft: rad * 1.5}, m, clamp(Math.round(c.W / c.H * .6), 1, 4), 0, 1.9), L = clamp(7.6 / P.len, .4, .70), g = new THREE.Group(), rep = Math.max(2, Math.round(P.len * L / (rad * 5.2))), SK = snakeMaps(kd), glow = lit ? new THREE.Color(c.glow('#19e3ff')) : null;
    const skin = (T2, r) => { let q; if (met) { q = c.metal('silver', .07).clone(); q.envMapIntensity = 1.6; if (c.metalId === 'auto') { q.iridescence = .4; q.iridescenceIOR = 1.6; } q.normalScale = new THREE.Vector2(.42, .42); } else { q = new THREE.MeshPhysicalMaterial({map: tile(T2.col, true), metalness: lit ? .5 : .12, roughness: lit ? .26 : .36, clearcoat: .65, clearcoatRoughness: .24, iridescence: .35, iridescenceIOR: 1.45, envMapIntensity: 1.25}); q.map.repeat.set(r, 1); q.normalScale = new THREE.Vector2(.85, .85); if (lit) { q.emissive = glow; q.emissiveMap = tile(T2.lit); q.emissiveMap.repeat.set(r, 1); q.emissiveIntensity = 2.6; } } q.normalMap = tile(T2.nor); q.normalMap.repeat.set(r, 1); q.name = 'Snake skin'; return q; };
    const T = new LiveTube(360, 24), N = T.rings; T.len = P.len * L; const body = new THREE.Mesh(T.geo, skin(SK.body, rep)); body.frustumCulled = false; g.add(body);
    const prof = v => { const e = Math.min(1, Math.pow(clamp(v / .46, 0, 1), .72) + .012), r = rad * e * (1 - .34 * sstep(.84, .965, v)) * (1 + .05 * Math.sin(v * 23)); return [r * .93, r * 1.05]; };
    /* the head: skull and jaw from the file. The picture is laid round it like round the body */
    const hs = rad * 1.16, head = new THREE.Group(), eyeG = new THREE.Color(lit ? glow : c.glow('#ff8a00')), hm = skin(SK.head, 1); hm.vertexColors = true; hm.normalScale.multiplyScalar(.75);
    const jm = met ? hm : new THREE.MeshPhysicalMaterial({color: K.belly, roughness: .4, clearcoat: .5, vertexColors: true}), mt = {Skin: hm, SkinJaw: jm, Mouth: new THREE.MeshPhysicalMaterial({color: lit ? '#3a0d2a' : '#c4606c', roughness: .32, clearcoat: .8, vertexColors: true}), Ivory: new THREE.MeshPhysicalMaterial({color: '#fff3dc', roughness: .2, clearcoat: 1, vertexColors: true}), Eye: new THREE.MeshPhysicalMaterial({map: tile(eyeSkin(), true), emissive: eyeG, emissiveMap: tile(eyeSkin()), emissiveIntensity: lit ? 2.4 : .9, roughness: .06, clearcoat: 1, envMapIntensity: 1.6})};
    const up = partGroup('snake', 'head', n => mt[n] || hm), jaw = partGroup('snake', 'jaw', n => mt[n] || hm); up.position.set(0, 0, 0);
    for (const q of up.children.concat(jaw.children)) { const n = q.material, o = q.geometry = q.geometry.clone(), p = o.attributes.position, uv = new Float32Array(p.count * 2), eye = n === mt.Eye, j = jaw.children.includes(q), u = V3(), ax = V3(), x1 = V3(), y1 = V3();
      for (let i = 0; i < p.count; i++) { u.fromBufferAttribute(p, i); if (eye) { const z = Math.sign(u.z); ax.set(.34, .30, z).normalize(); x1.set(1, 0, -.34 * z).normalize(); y1.crossVectors(ax, x1).multiplyScalar(z > 0 ? 1 : -1); u.sub(V3(1.985, .335, z * .735)); uv[i * 2] = .5 + u.dot(x1) * 2.9; uv[i * 2 + 1] = u.dot(ax) < 0 ? 0 : .5 + u.dot(y1) * 2.9; } else { const y = j ? Math.max(.01, -u.y) : Math.max(.01, u.y + .05); uv[i * 2] = (u.x + (j ? .55 : 0) + .35) / 3.75; uv[i * 2 + 1] = Math.atan2(y, u.z) / Math.PI; } } o.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    head.add(up, jaw); const tM = new THREE.MeshPhysicalMaterial({color: lit ? glow : '#c8152c', emissive: lit ? glow : '#400', emissiveIntensity: lit ? 2 : .4, roughness: .3, clearcoat: .6}), tongue = new THREE.Group(), tube = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, r, 6), tM);
    tongue.add(tube([V3(0, 0, 0), V3(.5, .03, 0), V3(.95, -.03, 0)], .042), tube([V3(.95, -.03, 0), V3(1.25, 0, .08), V3(1.6, .12, .24)], .024), tube([V3(.95, -.03, 0), V3(1.25, 0, -.08), V3(1.6, .12, -.24)], .024)); tongue.position.set(2.75, -.05, 0); head.add(tongue); head.scale.setScalar(hs); g.add(head);
    const F = {p: V3(), t: V3(), n: V3(), b: V3()}, M = new THREE.Matrix4(), z = V3(), side = rad * .6, wob = Math.max(1, Math.round(P.len / .8)), C = [], Nn = [], Tn = []; for (let i = 0; i <= N; i++) { C.push(V3()); Nn.push(V3()); Tn.push(V3()); }
    const fr = (u, o) => { P.at(u, o); const w = side * Math.sin(TAU * wob * u); o.p.addScaledVector(o.b, w); return o; };
    /* the front part that can leave the letters: a curve from the body up and out towards the camera */
    const lam = clamp(1.15 * s / (P.len * L), .10, .24), i0 = Math.floor(N * (1 - lam)), ell = lam * P.len * L, H0 = V3(), H1 = V3(), H2 = V3(), H3 = V3(), look = V3(), UP = V3(0, 1, 0), q3 = V3();
    const set = (q, o) => {
      const sq = 1 - .05 * o.tight;
      for (let i = 0; i <= N; i++) { fr(q - L * (1 - i / N), F); F.p.y *= sq; F.p.z = Math.sign(F.p.z) * Math.max(Math.min(Math.abs(F.p.z), c.D / 2 + rad), Math.abs(F.p.z) * sq); C[i].copy(F.p); Nn[i].copy(F.n); Tn[i].copy(F.t); }
      if (o.lift > .001) {
        const inw = -Math.sign(C[i0].x || 1); H0.copy(C[i0]); q3.set(Tn[i0].x, Tn[i0].y, 0); look.set(inw * .62 + o.sway, -.16, .85).lerp(q3.set(inw * .12, -.05, 1), o.front).normalize();
        H3.copy(H0).addScaledVector(Tn[i0], ell * .30).add(q3.set(inw * ell * .10, ell * (.24 + .08 * o.pull - .30 * o.out), ell * (.50 - .24 * o.pull))).addScaledVector(look, ell * .42 * o.out); H1.copy(H0).addScaledVector(Tn[i0], ell * .42).add(q3.set(0, 0, ell * .06)); H2.copy(H3).addScaledVector(look, -ell * (.46 - .12 * o.out)).add(q3.set(0, ell * (.10 + .16 * o.pull), 0));
        for (let i = i0; i <= N; i++) { const e = (i - i0) / (N - i0), f = 1 - e, k = o.lift * Math.min(1, e * 6); q3.set(0, 0, 0).addScaledVector(H0, f * f * f).addScaledVector(H1, 3 * f * f * e).addScaledVector(H2, 3 * f * e * e).addScaledVector(H3, e * e * e); C[i].lerp(q3, k); Nn[i].lerp(UP, k * sstep(.05, .5, e)); }
      }
      for (let i = 0; i <= N; i++) { Tn[i].copy(C[Math.min(N, i + 1)]).sub(C[Math.max(0, i - 1)]).normalize(); Nn[i].addScaledVector(Tn[i], -Nn[i].dot(Tn[i])).normalize(); }
      T.set((v, f) => { const i = Math.min(N, Math.round(v * N)); f.p.copy(C[i]); f.t.copy(Tn[i]); f.n.copy(Nn[i]); f.b.crossVectors(f.t, f.n); }, prof);
      const x = Tn[N].clone(), y = Nn[N].clone(); z.crossVectors(x, y); M.makeBasis(x, y, z); head.quaternion.setFromRotationMatrix(M); head.position.copy(C[N]).addScaledVector(x, rad * .18);
      jaw.rotation.z = -o.open * .78; up.rotation.z = o.open * .30; tongue.scale.set(.04 + o.lick, 1, 1); tongue.visible = o.lick > .03; tongue.rotation.z = .2 * Math.sin(o.wave) * o.lick;
    };
    /* the start: its neck stands on the front, near the top and to one side */
    let q0 = 0, best = -1e9; for (let i = 0; i < 240; i++) { P.at(i / 240 - lam * L, F); const v = (F.p.z > c.D * .4 ? 1 : -4) + F.t.y * .5 + F.p.y / c.H * 1.1 + Math.abs(F.p.x) / c.W * .9 - (Math.sign(F.p.x) === Math.sign(F.t.x) ? .35 : 0); if (v > best) { best = v; q0 = i / 240; } }
    const O = {lift: 0, out: 0, pull: 0, open: .1, lick: 0, wave: 0, sway: 0, front: 0, tight: 0}, sh = V3(0, 0, -.03);
    const pose = (pk, D, hit) => {
      const T0 = D, x = pk > .5 ? pk - 1 : pk, k = Math.min(1, T0 / 7), t = x * T0 / k, hitT = .75, u = t - hitT;   /* t = seconds from the moment it looks at you, u = seconds after the strike */
      O.lift = sstep(-.25, -.12, x) * sstep(.27, .16, x); O.pull = sstep(-.55, -.12, u) * sstep(.03, -.02, u) + .25 * sstep(.15, .9, u) * sstep(2.2, 1.2, u); O.out = u < 0 ? 0 : u < .10 ? Math.pow(u / .10, .6) : sstep(.85, .24, u); O.front = sstep(-.7, -.2, u) * sstep(1.3, .7, u); O.open = .10 + .9 * sstep(-.22, .02, u) * sstep(.75, .32, u) + .08 * Math.sin(TAU * 3 * pk);
      O.sway = .55 * Math.sin(TAU * 4 * x) * O.lift; const l = fract(pk * T0 / 1.6 / k); O.lick = Math.abs(u) < 1 ? 0 : sstep(.05, .16, l) * sstep(.55, .42, l); O.wave = TAU * 9 * l; const w = clamp((Math.abs(x) - .27) / .23, 0, 1); O.tight = Math.pow(Math.sin(Math.PI * w), 2);
      set(q0 + pk - .78 * Math.sin(TAU * pk) / TAU, O); if (!hit) return;
      hit.squash(.055 * O.tight); hit.turn(0, 0, .014 * O.tight * Math.sin(TAU * 7 * pk)); if (u > 0 && u < 1.4) { hit.push(0, 0, -.05 * Math.exp(-u * 5) * Math.sin(Math.min(1, u * 9) * Math.PI)); hit.turn(.02 * Math.exp(-u * 4) * Math.cos(u * 22), 0, 0); } if (lit) { hit.light(head.position, glow, .5, .9); hit.light(C[N >> 1], glow, .6, .7); hit.light(C[N >> 2], glow, .6, .7); }
    };
    pose(.02, 10); return {o: g, update: (p, k, D, hit) => pose(fract(p * k), (D || 10) / Math.abs(k || 1), hit), still: 1, ext: [c.W / 2 + m * 2 + .10 * s, c.H / 2 + m * 2 + .27 * s]};
  },
  thorns(c, a) {
    /* a rose vine that holds the logo: the roses breathe open and shut, petals come loose, and the vine tightens a little */
    const s = c.S * size(a, .75, .7), rad = .022 * s, m = rad + .035, P = wrapPath(c, m, 0, 0, 1.1), g = new THREE.Group(), nat = c.metalId === 'auto', R = rnd(7);
    const stem = nat ? detail(new THREE.MeshPhysicalMaterial({color: '#2f5226', roughness: .6, metalness: 0, clearcoat: .25, clearcoatRoughness: .45, envMapIntensity: 1}), 'bark', 2) : c.metal('black'), kn = 46;
    const two = [0, 1].map(k => { const t = new LiveTube(900, 8); t.len = P.len; t.set((u, o) => { P.at(u, o); const q = TAU * Math.round(P.len / .42) * u + k * Math.PI; o.p.addScaledVector(o.n, Math.cos(q) * rad * 1.1).addScaledVector(o.b, Math.sin(q) * rad * 1.1); return o; }, u => { const r = rad * (k ? .72 : 1) * (1 + .16 * Math.pow(Math.abs(Math.sin(kn * Math.PI * u)), 8)); return [r, r]; }); return t.geo; });
    g.add(new THREE.Mesh(mergeGeometries(two), stem)); const F = {p: V3(), t: V3(), n: V3(), b: V3()}, x = V3(), y = V3(), z = V3();
    const thorn = surf((u, v) => { const q = v * TAU, r = rad * .8 * Math.pow(1 - u, 1.25); return V3(Math.cos(q) * r * 1.5 - rad * 1.6 * u * u, u * rad * 5, Math.sin(q) * r); }, 10, 9, true), nt = Math.round(P.len / (.085 * s)), tm = new THREE.InstancedMesh(thorn, nat ? new THREE.MeshPhysicalMaterial({color: '#6a3126', roughness: .34, clearcoat: .7}) : stem, nt);
    for (let i = 0; i < nt; i++) { P.at((i + R() * .5) / nt, F); const q = R() * TAU; y.copy(F.n).multiplyScalar(Math.cos(q)).addScaledVector(F.b, Math.sin(q)); if (y.z * Math.sign(F.p.z) < -.2) y.negate(); z.crossVectors(F.t, y); place(tm, i, F.p, F.t, y, z, .7 + R() * .6); }
    g.add(tm);
    /* a rose: petals in a spiral, tight in the middle and opening outwards. It is made twice, as a bud and in full bloom, and moves between the two */
    const NP = 19, an = Array.from({length: NP}, (_, i) => i * 2.39996 + R() * .3), wv = Array.from({length: NP}, () => R() * TAU);
    const flower = O => { const L = []; for (let i = 0; i < NP; i++) {
      const k = i / (NP - 1), ang = an[i] + (1 - O) * .5 * k, Rk = .05 + lerp(.40, .74, O) * Math.pow(k, .9), wd = lerp(1.7, 1.06, Math.pow(k, .45)), hk = lerp(.82, lerp(.80, .60, O), k), open = lerp(.12, 1, O) * sstep(.40, 1, k);
      const q0 = surf((u, v) => {
        const t = (v - .5) * 2, e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6))), top = u * (.72 + .28 * e), bulge = Math.sin(Math.min(1, u * 1.35) * Math.PI * .5), ruf = .030 * open * u * u * Math.sin(t * 5 + wv[i]), lean = (1 - open) * -.1 * u * u * Rk + open * (.1 * u + .34 * Math.pow(u, 3)) + ruf, rr = .05 + Rk * bulge * (1 + .05 * t * t) + lean, q = ang + t * wd * (.55 + .45 * Math.sin(Math.PI * Math.min(1, u * .7 + .15)));
        return V3(Math.cos(q) * rr, hk * top - open * .30 * Math.pow(u, 4) - .22 * k, Math.sin(q) * rr);
      }, 18, 16), n = q0.attributes.position.count, uv = q0.attributes.uv, C = new Float32Array(n * 3);
      /* dark in the folds, brighter towards the rolled rims */
      for (let j = 0; j < n; j++) { const u = uv.getX(j), e = .13 + .80 * Math.pow(u, 1.5) * (.50 + .50 * k) + .38 * sstep(.86, 1, u); C[j * 3] = e; C[j * 3 + 1] = e * (.55 + .6 * u * u); C[j * 3 + 2] = e * (.66 + .5 * u * u); } q0.setAttribute('color', new THREE.BufferAttribute(C, 3)); L.push(q0);
    } const o = mergeGeometries(L); L.forEach(q => q.dispose()); return o; };
    const rose = flower(1), bud = flower(0); rose.morphAttributes.position = [bud.attributes.position]; rose.morphAttributes.normal = [bud.attributes.normal];
    const rM = nat ? detail(new THREE.MeshPhysicalMaterial({color: '#dd0a26', vertexColors: true, roughness: .56, sheen: .8, sheenColor: new THREE.Color('#ff5a6e'), sheenRoughness: .4, envMapIntensity: 1, side: THREE.DoubleSide}), 'petal') : c.metal('silver', null, 1).clone(); rM.side = THREE.DoubleSide;
    const leaf = bladeGeo(1, u => .3 * Math.pow(Math.sin(Math.PI * Math.pow(u, .8)), .8) * (1 - .15 * Math.pow(Math.abs(Math.sin(Math.PI * u * 9)), 1.4)) + .004, () => .02, () => 0, u => .22 * u * u - .1 * Math.sin(u * 9) * u, 90), lM = nat ? detail(new THREE.MeshPhysicalMaterial({color: '#2c6b2e', roughness: .55, clearcoat: .25, clearcoatRoughness: .5, envMapIntensity: 1, side: THREE.DoubleSide}), 'leaf') : stem;
    const nr = clamp(Math.round(c.W / c.H * 1.3), 3, 6), rs = .155 * s, spots = [];
    /* roses sit where the vine runs along the top, bottom and ends, so the letters stay readable */
    for (let i = 0; i < 400; i++) { P.at(i / 400, F); spots.push([Math.abs(F.p.y) / (c.H / 2) + .55 * Math.abs(F.p.x) / (c.W / 2) + (F.p.z > 0 ? .1 : 0), i / 400, F.p.clone()]); } spots.sort((q, w) => w[0] - q[0]);
    const pick = []; for (const q of spots) { if (pick.every(w => w[2].distanceTo(q[2]) > Math.max(c.W / nr * .85, rs * 2.6))) pick.push(q); if (pick.length >= nr) break; }
    const li = new THREE.InstancedMesh(leaf, lM, pick.length * 3), Q = pick.map((q, i) => { P.at(q[1], F); y.set(F.p.x / c.W * .5, Math.sign(F.p.y) * .22, 1).normalize(); x.set(1, 0, 0).addScaledVector(y, -y.x).normalize(); z.crossVectors(x, y); const pp = F.p.clone(); pp.z = Math.max(pp.z, c.D * .3) + rad * 2.6; const o = new THREE.Group(), r = new THREE.Mesh(rose, rM); o.position.copy(pp); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); r.morphTargetInfluences = [0]; r.frustumCulled = false; o.add(r); g.add(o);
      for (let j = 0; j < 3; j++) { const an2 = j * 2.1 + R() + i, d = x.clone().multiplyScalar(Math.cos(an2)).addScaledVector(z, Math.sin(an2)), e = V3().crossVectors(y, d); place(li, i * 3 + j, pp, d, e, y, rs * 1.75); } return {o, r, s: rs * (.90 + R() * .35), at: q[1], ph: R(), n: y.clone(), e: 1}; }); g.add(li);
    /* loose petals */
    const pet = surf((u, v) => { const t = v * 2 - 1, w = Math.sin(Math.PI * Math.pow(clamp(u, .001, .999), .8)); return V3(u - .5, .16 * t * t * w + .22 * (u - .5) * (u - .5), t * .5 * Math.pow(w, .6)); }, 10, 8), pc = new Float32Array(pet.attributes.position.count * 3).fill(.8); pet.setAttribute('color', new THREE.BufferAttribute(pc, 3)); const NL = nat ? 11 : 0, fall = new THREE.InstancedMesh(pet, rM, Math.max(1, NL)), FL = Array.from({length: NL}, (_, i) => ({q: Q[i % Q.length], o: R(), x: (R() - .5) * .5, z: .05 + .2 * R(), n: 2 + (R() * 2 | 0), w: R() * TAU, s: rs * (.42 + .3 * R())})), E = new THREE.Euler(), QN = new THREE.Quaternion(), M = new THREE.Matrix4(), SV = V3(), PP = V3(); fall.frustumCulled = false; fall.visible = NL > 0; g.add(fall);
    const vine = g.children[0].geometry, half = vine.index.count / 2, M0 = [tm, li].map(q => q.instanceMatrix.array.slice()), at = [i => i / nt, i => (pick[i / 3 | 0] || [0, 1])[1]], ord = vine.index.array.slice(); let was = 1;
    const draw = k => { if (k === was) return; was = k; const w = Math.floor(900 * k) * 48, ix = vine.index.array; ix.set(ord); if (k < 1) { ix.fill(0, w, half); ix.fill(0, half + w); } vine.index.needsUpdate = true; Q.forEach(q => { q.e = k < 1 ? clamp((k - q.at) / .06, 0, 1) : 1; }); fall.visible = NL > 0 && k >= 1; [tm, li].forEach((q, j) => { const A = q.instanceMatrix.array; A.set(M0[j]); for (let i = 0; i < q.count; i++) { const e = clamp((k - at[j](i)) / .06, 0, 1); if (k < 1 && e < 1) for (const n of [0, 1, 2, 4, 5, 6, 8, 9, 10]) A[i * 16 + n] *= Math.max(1e-4, e); } q.instanceMatrix.needsUpdate = true; }); };
    const top = c.H / 2 + m * 2 + rs * 1.2;
    return {o: g, draw, update: (p, k, D, hit) => {
      const br = Math.sin(TAU * k * p); g.rotation.x = .02 * br; g.position.y = .008 * Math.sin(TAU * k * p + 1);
      Q.forEach((q, i) => { const b = .5 + .5 * Math.cos(TAU * (k * p + q.ph * .5)); q.r.morphTargetInfluences[0] = .85 * (1 - sstep(.05, .75, b)); q.r.rotation.y = .35 * Math.sin(TAU * (k * p + q.ph)); q.r.scale.setScalar(Math.max(1e-4, q.s * q.e * (.92 + .16 * b))); });
      FL.forEach((f, i) => { const u = fract(f.o + p * k), th = Math.sin(TAU * f.n * u + f.w), e = sstep(0, .08, u) * sstep(1, .86, u), y0 = f.q.o.position.y; E.set(1.1 * th + f.w, .9 * Math.cos(TAU * f.n * u + f.w), f.w + 1.3 * th); PP.set(f.q.o.position.x + f.x * u + .11 * th * s * Math.min(1, u * 5), lerp(y0, -top - .2, Math.pow(u, 1.25)), f.q.o.position.z + f.z * Math.min(1, u * 4)); fall.setMatrixAt(i, M.compose(PP, QN.setFromEuler(E), SV.setScalar(Math.max(1e-4, f.s * e)))); }); if (NL) fall.instanceMatrix.needsUpdate = true;
      if (hit) { const t = Math.pow(.5 - .5 * Math.cos(TAU * 2 * k * p), 3); hit.squash(.03 * t); hit.turn(0, 0, .008 * t * Math.sin(TAU * 8 * k * p)); }
    }, ext: [c.W / 2 + m * 2 + rs * .7, c.H / 2 + m * 2 + rs * 1.05]};
  },
  barbed(c, a) {
    const s = c.S * size(a, .75, .75), w = .0095 * s, m = .06 * s, P = wrapPath(c, m, 0, c.H * .05, 2), g = new THREE.Group(), steel = c.skin('silver', 'worn', 3, .26), tw = Math.round(P.len / (.13 * s));
    const st = [0, 1].map(() => { const t = new LiveTube(1500, 6); t.len = P.len; const q = new THREE.Mesh(t.geo, steel); q.frustumCulled = false; g.add(q); return t; });
    const coil = new THREE.CatmullRomCurve3(Array.from({length: 40}, (_, i) => { const u = i / 39, q = u * TAU * 2.6; return V3((u - .5) * w * 7, Math.cos(q) * w * 2.7, Math.sin(q) * w * 2.7); }));
    const parts = [new THREE.TubeGeometry(coil, 60, w * .95, 6)];
    for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + .5, d = V3((i % 2 ? 1 : -1) * .42, Math.cos(q), Math.sin(q)).normalize(), k = new THREE.CylinderGeometry(w * .12, w * .95, w * 10, 7, 1); k.translate(0, w * 6.4, 0); k.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d)); k.translate((i % 2 ? 1 : -1) * w * 2.4, 0, 0); parts.push(k); }
    const barb = mergeGeometries(parts.map(q => { const o = q.toNonIndexed(); q.dispose(); return o; })), n = Math.round(P.len / (.24 * s)), im = new THREE.InstancedMesh(barb, steel, n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, y = V3(), z = V3();
    const near = (o, k) => { if (k) { const q = 1 - .055 * k; o.p.y *= q; o.p.z = Math.sign(o.p.z) * Math.max(Math.min(Math.abs(o.p.z), c.D / 2 + w * 2), Math.abs(o.p.z) * (1 - .12 * k)); } }, set = (q, tg = 0) => {
      const sh = q * Math.max(1, Math.round(n / 12)) / n;
      st.forEach((t, j) => t.set((u, o) => { P.at(u + sh, o); near(o, tg); const e = TAU * tw * u + j * Math.PI; o.p.addScaledVector(o.n, Math.cos(e) * w * 1.02).addScaledVector(o.b, Math.sin(e) * w * 1.02); return o; }, () => [w, w]));
      for (let i = 0; i < n; i++) { P.at(i / n + sh, F); near(F, tg); const e = i * 1.9; y.copy(F.n).multiplyScalar(Math.cos(e)).addScaledVector(F.b, Math.sin(e)); z.crossVectors(F.t, y); place(im, i, F.p, F.t, y, z, i < cut * n ? 1 : 1e-5); } im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; st.forEach(t => t.geo.setDrawRange(0, cut < 1 ? Math.floor(1500 * cut) * 36 : Infinity));
    };
    let cut = 1; g.add(im); set(0); return {o: g, draw: k => { cut = k; }, update: (p, k, D, hit) => { const f = Math.pow(.5 - .5 * Math.cos(TAU * 2 * k * p), 3); set(fract(p * k - .8 * Math.sin(TAU * 2 * k * p) / (TAU * 2)), f); if (hit) { hit.squash(.05 * f); hit.turn(0, 0, .014 * f * Math.sin(TAU * 11 * k * p)); } }, still: 1, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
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
    const set = (q, p) => U.forEach(f => f(q, p)); set(0, 0); return {o: g, update: (p, k, D, hit) => { const q = fract(p * k); set(q, p); if (hit) { const e = TAU * (q - .12); hit.turn(-.03 * Math.sin(e), .05 * Math.cos(e), .012 * Math.sin(TAU * 2 * q)); hit.push(.012 * Math.cos(e), 0, .012 * Math.sin(e)); } }, still: 1, ext: [R0 * (vp ? 1 + .07 * NS : 1.09), c.H / 2 + .22 * s + Math.abs(Math.sin(lean)) * R0 * .7]};
  },
  wings(c, a) {
    /* wings that grow from behind the logo and beat: a quick stroke down that lifts the logo, a slow one up, with the outer parts following later */
    const kd = c.kind === 'y2k' || c.kind === 'bat' || c.kind === 'fairy' ? c.kind : ''; if (kd === 'y2k' && !PARTS.wing2) return null; const v = c.v, vp = v && v.place, g = new THREE.Group(), R = .72 * c.S * size(a, .78, .28), am = v && v.motion ? clamp(v.amp, .4, 1.8) : 1, lean = vp ? (v.r() - .5) * .5 * v.w : 0, sw = vp ? .2 + .5 * v.r() * v.w : .34, y0 = c.H * (vp ? (v.r() - .45) * .5 * v.w : -.02), S2 = [-1, 1].map(sd => { const h = new THREE.Group(), y = new THREE.Group(), q = new THREE.Group(); h.scale.x = sd; h.position.set(sd * (c.W / 2 - (kd === 'y2k' ? -.02 : .03) * c.S), y0, -c.D / 2 - .05); y.add(q); h.add(y); g.add(h); return {sd, h, y, q}; });
    /* one beat: ph 0..1. down is fast */
    const beat = ph => { const x = fract(ph); return x < .36 ? Math.cos(Math.PI * x / .36) : -Math.cos(Math.PI * (x - .36) / .64); }; let parts;
    if (kd === 'fairy') {
      const f = fairyWing(c, R, neon); S2.forEach(s => { s.p = f.make(); s.q.add(...s.p); }); g.userData.loose = p => f.run(p, 1); parts = (s, ph) => { const b0 = beat(ph), b1 = beat(ph - .08); s.p[0].rotation.set(0, .34 * b0 * am, .05 * b0 * am); s.p[1].rotation.set(0, .26 * b1 * am, -.05 * b1 * am); };
    } else if (kd === 'y2k') {
      const ch = c.metal('silver', .045, 1).clone(), pk = c.glow('#ff2f96'); ch.envMapIntensity = 1.8; ch.clearcoat = 1; if (c.metalId === 'auto') { ch.iridescence = .4; ch.iridescenceIOR = 1.6; } const gm = new THREE.MeshPhysicalMaterial({color: pk, emissive: pk, emissiveIntensity: .9, roughness: .03, clearcoat: 1, vertexColors: true});
      S2.forEach(s => { s.p = ['a', 'b', 'd'].map(k => { const q = partGroup('wing2', k, n => n === 'GemA' ? gm : ch); s.q.add(q); return q; }); s.q.scale.setScalar(R * .98); });
      parts = (s, ph) => { const b0 = beat(ph), b1 = beat(ph - .06), b2 = beat(ph - .12); s.p[0].rotation.set(0, .30 * b1, .10 * b0 * am); s.p[1].rotation.set(0, .16 * b1, .13 * b1 * am); s.p[2].rotation.set(0, .05 * b2, .15 * b2 * am); s.q.rotation.z = .04 + .15 * b0 * am; };
    } else if (kd === 'bat') {
      /* bones and a skin between them that folds when the wing closes */
      const NF = 5, NU = 16, NV = 8, sk = new THREE.MeshPhysicalMaterial({color: c.metalId === 'auto' ? '#5a0a14' : c.metal('silver').color, metalness: c.metalId === 'auto' ? .1 : 1, roughness: c.metalId === 'auto' ? .46 : .22, clearcoat: .7, clearcoatRoughness: .3, envMapIntensity: 1.3, vertexColors: true, sheen: .5, sheenColor: new THREE.Color('#ff3a2a'), side: THREE.DoubleSide, emissive: new THREE.Color(c.glow('#8a0a08')), emissiveIntensity: .05}), bn = c.metalId === 'auto' ? new THREE.MeshPhysicalMaterial({color: '#1c0a0c', roughness: .32, clearcoat: .8, metalness: .2}) : c.metal('silver', .15); sk.normalMap = tile(veins()); sk.normalScale = new THREE.Vector2(1.3, 1.3); sk.name = 'Wing skin';
      S2.forEach(s => { s.sk = []; s.bn = []; for (let i = 0; i < NF; i++) { if (i < NF - 1) { const o = surf((u, w) => V3(u, w, 0), NU, NV); o.attributes.position.usage = THREE.DynamicDrawUsage; { const C = []; for (let x = 0; x <= NU; x++) for (let w = 0; w <= NV; w++) { const u = x / NU, y = w / NV, e = Math.min(y, 1 - y) * 2, k = (.35 + .65 * Math.pow(e, .6)) * (.55 + .6 * u); C.push(k * 1.15, k * (.9 + .25 * u), k * .9); } o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); } const m = new THREE.Mesh(o, sk); m.frustumCulled = false; s.q.add(m); s.sk.push(o); } const t = new LiveTube(26, 8), m = new THREE.Mesh(t.geo, bn); m.frustumCulled = false; t.len = R; s.q.add(m); s.bn.push(t); } s.arm = new LiveTube(24, 10); s.arm.len = R; const m = new THREE.Mesh(s.arm.geo, bn); m.frustumCulled = false; s.q.add(m);
        const cl = new THREE.Mesh(surf((u, w) => { const q = w * TAU, r = .030 * (1 - u); return V3(Math.cos(q) * r + .05 * u * u, u * .17, Math.sin(q) * r); }, 10, 10), new THREE.MeshPhysicalMaterial({color: '#efe3c8', roughness: .25, clearcoat: 1})); cl.scale.setScalar(R); s.q.add(cl); s.cl = cl; });
      const Z = V3(0, 0, 1), frame = P => { const F = V3(); return (u, f) => { const n = P.length - 1, x = Math.min(n - .0001, u * n), i = Math.floor(x), k = x - i; f.p.copy(P[i]).lerp(P[i + 1], k); f.t.copy(P[Math.min(n, i + 1)]).sub(P[Math.max(0, i - 1 + (k > .5 ? 1 : 0))]).normalize(); f.b.crossVectors(f.t, Z).normalize(); f.n.crossVectors(f.b, f.t); }; };
      parts = (s, ph) => {
        const b0 = beat(ph) * am, b1 = beat(ph - .07) * am, b2 = beat(ph - .13) * am, a1 = 1.05 + .14 * b0, a2 = .52 + .20 * b1, E = V3(Math.cos(a1) * .30 * R, Math.sin(a1) * .30 * R, 0), W = V3(E.x + Math.cos(a2) * .44 * R, E.y + Math.sin(a2) * .44 * R, -.04 * R), arm = [V3(0, -.02, 0), E.clone().multiplyScalar(.5).add(V3(-.02 * R, .02 * R, 0)), E, E.clone().lerp(W, .5).add(V3(0, .025 * R, 0)), W], sp = .86 + .14 * b1;
        const F = Array.from({length: NF}, (_, i) => { const k = i / (NF - 1), d = lerp(a2 + .50, -1.75, Math.pow(k, .9) * sp), L = R * [1.02, 1.10, 1.04, .88, .58][i], cv = (.34 - .16 * k) * (1 + .3 * b2), P = [], root = i === NF - 1 ? V3(.02 * R, -.03 * R, 0) : W; for (let j = 0; j <= 14; j++) { const u = j / 14, q = d - cv * u * u * 1.2 + .10 * Math.sin(Math.PI * u); P.push(V3(root.x + Math.cos(q) * L * u, root.y + Math.sin(q) * L * u, root.z - .16 * R * u * u * (1 - .6 * k) * (1 + .5 * b2) + .05 * R * Math.sin(Math.PI * u))); } return P; });
        s.arm.set(frame(arm), u => { const r = R * (.046 - .014 * u + .010 * Math.exp(-Math.pow((u - .5) / .06, 2))); return [r, r]; }); s.bn.forEach((t, i) => t.set(frame(F[i]), u => { const r = R * (.026 * Math.pow(1 - u, .7) + .0012 + .008 * Math.exp(-Math.pow((u - .42) / .035, 2)) + .009 * Math.exp(-u * u * 200)); return [r, r]; })); s.cl.position.copy(W); s.cl.rotation.z = a2 - .5;
        s.sk.forEach((o, i) => { const A = F[i], B = F[i + 1], p = o.attributes.position, q = V3(), n = 14; for (let x = 0; x <= NU; x++) { const u = x / NU, h = Math.min(n - .001, u * n * .90), j = Math.floor(h), f = h - j; for (let w = 0; w <= NV; w++) { const y = w / NV, pt = q.copy(A[j]).lerp(A[j + 1], f), X = pt.x, Y = pt.y, Zz = pt.z; pt.copy(B[j]).lerp(B[j + 1], f); const m = 4 * y * (1 - y), sc = 1 - .27 * m * Math.pow(u, 2.2), e = 1 - y; const x3 = (X * e + pt.x * y), y3 = (Y * e + pt.y * y); p.setXYZ(x * (NV + 1) + w, W.x + (x3 - W.x) * sc, W.y + (y3 - W.y) * sc, Zz * e + pt.z * y - (.10 + .05 * b2) * R * m * Math.sin(Math.PI * Math.min(1, u * 1.05)) + .010 * R * Math.sin(y * 19 + i) * u); } } p.needsUpdate = true; o.computeVertexNormals(); });
        s.q.rotation.z = .02 + .06 * b0;
      };
    } else {
      /* feathers: long flight feathers, two rows of covers and small ones along the bone. White, or the chosen metal */
      const auto = c.metalId === 'auto', fm = auto ? new THREE.MeshPhysicalMaterial({color: new THREE.Color(1.30, 1.30, 1.31), roughness: .52, metalness: 0, envMapIntensity: 1.5, sheen: 1, sheenRoughness: .5, sheenColor: new THREE.Color('#cfdcff'), side: THREE.DoubleSide, vertexColors: true, emissive: '#dfe6ff', emissiveIntensity: .035}) : c.metal('silver', .2, 1).clone(); fm.side = THREE.DoubleSide; fm.normalMap = tile(barbs()); fm.normalMap.repeat.set(26, 1); fm.normalScale = new THREE.Vector2(.26, .26); fm.name = 'Feather';
      const Q = [], add = (seg, t, d, L, w, z, rl, small) => Q.push({seg, t, d, L, w, z, rl, small, j: Q.length}), N1 = 10, N2 = 12, N3 = 6;
      for (let i = 0; i < N1; i++) { const t = i / (N1 - 1); add(2, 1 - t, ['p', t], lerp(.98, .80, t) - .10 * Math.pow(1 - t, 6), .088 + .016 * t, -.0045 * i, .20, 0); }
      for (let i = 0; i < N2; i++) { const t = (i + .5) / N2; add(1, 1 - t, ['s', t], lerp(.76, .56, t), .108, -.045 - .003 * i, .20, 0); }
      for (let i = 0; i < N3; i++) { const t = (i + .5) / N3; add(0, 1 - t, ['t', t], lerp(.54, .36, t), .108, -.08 - .002 * i, .16, 0); }
      for (const [k, n, L, w, z, off] of [[0, 20, .47, .084, .024, .00], [1, 22, .29, .068, .044, .02], [2, 24, .17, .050, .060, .028], [3, 26, .10, .036, .070, .050]]) for (let i = 0; i < n; i++) { const t = (i + .5) / n; add(3, 1 - t, ['c', t, off], L * lerp(1.12, .72, t), w, z + .0016 * Math.sin(i * 2.1), .15, 1); }
      const nB = Q.filter(q => !q.small).length, nS = Q.length - nB, gB = featherGeo(26, 3, 3), gS = featherGeo(12, 2, 1), X = V3(), Y = V3(), Z = V3(), P0 = V3(), M = new THREE.Matrix4(), col = new THREE.Color(), rr = rnd(11);
      S2.forEach(s => { s.b = new THREE.InstancedMesh(gB, fm, nB); s.s = new THREE.InstancedMesh(gS, fm, nS); s.b.frustumCulled = s.s.frustumCulled = false; let i = 0, j = 0; for (const q of Q) { const k = .90 + .10 * rr(); col.setRGB(k, k, k * 1.01); (q.small ? s.s : s.b).setColorAt(q.small ? j++ : i++, col); } s.q.add(s.b, s.s); });
      parts = (s, ph) => {
        const b0 = beat(ph) * am, b1 = beat(ph - .07) * am, b2 = beat(ph - .14) * am, a1 = .98 + .12 * b0, a2 = .56 + .20 * b1, a3 = .72 + .30 * b2, J = [V3(0, 0, 0)], len = [.28, .42, .25]; [a1, a2, a3].forEach((q, i) => J.push(V3(J[i].x + Math.cos(q) * len[i] * R, J[i].y + Math.sin(q) * len[i] * R, J[i].z - (.02 + .03 * i) * R)));
        const wide = 1 + .10 * b1, d0 = a3 + .16, d1 = a3 - 1.45 * wide, d2 = -1.10 + .10 * b1, d3 = -1.55 + .05 * b0, along = t => { const L = .95, x = t * L; let q = x < .28 ? [0, x / .28] : x < .70 ? [1, (x - .28) / .42] : [2, (x - .70) / .25]; return P0.copy(J[q[0]]).lerp(J[q[0] + 1], q[1]); };
        const dirAt = t => t < .27 ? lerp(d0, d1, t / .27) : t < .72 ? lerp(d1, d2, (t - .27) / .45) : lerp(d2, d3, (t - .72) / .28); let i = 0, j = 0;
        for (const q of Q) {
          let d, off = 0; if (q.seg < 3) { P0.copy(J[q.seg]).lerp(J[q.seg + 1], q.t); d = q.d[0] === 'p' ? lerp(d0, d1, q.d[1]) : q.d[0] === 's' ? lerp(d1, d2, q.d[1]) : lerp(d2, d3, q.d[1]); } else { along(q.t); d = dirAt(q.d[1]); off = q.d[2]; }
          d += .030 * Math.sin(q.j * 2.3); const bend = -.10 * b2 * (q.small ? .3 : 1), rl = q.rl; X.set(Math.cos(d), Math.sin(d), bend).normalize(); Z.set(-Math.sin(d) * -Math.sin(rl), Math.cos(d) * -Math.sin(rl), Math.cos(rl)); Z.addScaledVector(X, -Z.dot(X)).normalize(); Y.crossVectors(Z, X);
          P0.addScaledVector(X, -.03 * R).add(place.v.set(Math.sin(d) * off * R * .3, -Math.cos(d) * off * R * .3 + off * R * .8, q.z * R * 1.2)); M.makeBasis(X.multiplyScalar(q.L * R), Y.multiplyScalar(q.w * R), Z.multiplyScalar(q.L * R)); M.setPosition(P0); (q.small ? s.s : s.b).setMatrixAt(q.small ? j++ : i++, M);
        } s.b.instanceMatrix.needsUpdate = s.s.instanceMatrix.needsUpdate = true;
      };
      /* a few loose feathers rock down round the logo */
      const NL = 7, loose = new THREE.InstancedMesh(gB, fm, NL), r3 = rnd(29), LF = Array.from({length: NL}, (_, i) => ({x: (r3() * 2 - 1) * (c.W / 2 + R * .6), z: (r3() < .5 ? 1 : -1) * (c.D / 2 + .12 + .22 * r3()), o: r3(), s: .15 + .10 * r3(), w: r3() * TAU, n: 2 + (r3() * 2 | 0)})), E = new THREE.Euler(), QN = new THREE.Quaternion(), SV = V3(); loose.frustumCulled = false; g.add(loose);
      g.userData.loose = (p, k) => { LF.forEach((f, i) => { const u = fract(f.o + p * k), th = Math.sin(TAU * f.n * u + f.w), top = c.H / 2 + R * 1.2, y = lerp(top, -top, u), e = sstep(0, .10, u) * sstep(1, .90, u); E.set(1.25 + .35 * th, .5 * Math.cos(TAU * f.n * u + f.w), f.w + .9 * th); QN.setFromEuler(E); M.compose(P0.set(f.x + .16 * th * c.S, y + .03 * Math.abs(th), f.z), QN, SV.set(f.s * c.S, f.s * .26 * c.S, f.s * c.S).multiplyScalar(Math.max(e, 1e-4))); loose.setMatrixAt(i, M); }); loose.instanceMatrix.needsUpdate = true; };
    }
    const rx = {'': 1.26, y2k: 1.10, bat: 1.42, fairy: 1.28}[kd] * R, ry = {'': 1.50, y2k: 1.24, bat: 1.30, fairy: 1.32}[kd] * R;
    return {o: g, update: (p, k, D, hit) => {
      const n = Math.max(1, Math.round((D || 10) / 2.6)) * k, ph = fract(n * p + .02), b = beat(ph), T = (D || 10) / n;
      for (const s of S2) { s.y.rotation.set(0, sw + .16 * b * am, lean + .05 * b); parts(s, ph + (vp ? s.sd * .03 : 0)); } if (g.userData.loose) g.userData.loose(p, k);
      if (hit) { const l = Math.sin(TAU * (ph - .16)); hit.push(0, .030 * l * am, .012 * l); hit.turn(-.018 * Math.cos(TAU * (ph - .16)), 0, 0); }
    }, ext: [c.W / 2 - .03 * c.S + rx, Math.abs(y0) + ry]};
  },
  swords(c, a) {
    /* two swords that slash together over the logo, clash, throw sparks and ring; the blow runs down through the letters */
    const kn = SWORDS[c.kind] ? c.kind : 'knight', part = SWORDS[kn]; if (!PARTS[part]) return null; const g = new THREE.Group(), all = new THREE.Group(), v = c.v, vp = v && v.place, sz = size(a, .84, .20), auto = c.metalId === 'auto', st = c.metal('silver', .24, 1).clone(), gold = auto ? c.metal('gold', .18, 1) : st, red = c.glow(kn === 'y2k' ? '#ff2f96' : '#d0142c'), gm = new THREE.MeshPhysicalMaterial({color: red, emissive: red, emissiveIntensity: .5, roughness: .03, clearcoat: 1, metalness: .2, vertexColors: true, envMapIntensity: 2}); st.envMapIntensity = 2.1; st.emissiveIntensity = .05; const chr = auto ? c.metal('silver', .045, 1).clone() : gold; if (auto) { chr.envMapIntensity = 1.8; chr.clearcoat = 1; chr.iridescence = .35; chr.iridescenceIOR = 1.6; }
    const lit = kn === 'neon' ? c.glow('#ff1fb0') : '', LC = lit ? new THREE.Color(lit) : null, blk = lit ? new THREE.MeshPhysicalMaterial({color: '#0c0d13', metalness: 1, roughness: .22, clearcoat: 1, vertexColors: true, envMapIntensity: 1.5}) : null;
    const mt = {Steel: blk || st, Chrome: chr, Frost: lit ? new THREE.MeshStandardMaterial({color: lit, emissive: lit, emissiveIntensity: 5, roughness: .4}) : new THREE.MeshPhysicalMaterial({color: '#f6f8fc', metalness: .7, roughness: .5, envMapIntensity: 2}), Ivory: new THREE.MeshPhysicalMaterial({color: lit ? '#15151c' : '#efe4cc', roughness: .6, vertexColors: true}), Gold: lit ? blk : gold, GemA: gm, Leather: new THREE.MeshPhysicalMaterial({color: kn === 'knight' ? '#3a1712' : lit ? '#17171f' : auto ? '#141a2c' : '#17171b', roughness: .5, clearcoat: .3, vertexColors: true})};
    const kind = vp ? ['cross', 'down', 'sides', 'spin', 'level'][v.r() * 5 | 0] : 'cross', am = v && v.motion ? clamp(v.amp, .5, 1.6) : 1, W2 = c.W / 2, H2 = c.H / 2, Cy = H2 + .15 * sz, hx = W2 + .05 * sz, hy = Math.min(-c.H * .20, Cy - hx * .56), th = Math.atan2(Cy - hy, hx), ds = Math.hypot(hx, Cy - hy), K = (ds + .40 * sz) / 1.62;
    const S2 = [-1, 1].map((sd, i) => { const q = partGroup(part, 'body', n => mt[n] || gold), h = new THREE.Group(); q.scale.setScalar(K); h.rotation.order = 'YZX'; h.add(q); if (lit) q.add(new THREE.Mesh(new THREE.PlaneGeometry(1.76, .34).translate(.84, -.012, 0), EDGE(lit))); all.add(h); return {h, q, sd, z: -c.D / 2 - .04 - (i ? .034 : 0) * K}; });
    g.add(all); const SP = sparks(90, 8, '#ffb060', {g: 1.9, up: .25, s: .0085, r: 1.25}), SQ = sparks(40, 21, '#ffd9a0', {g: 2.4, up: -.1, s: .006, r: .7}); all.add(SP.mesh, SQ.mesh);
    const P = V3(), dn = V3(), wm = new THREE.Color('#ffc27a'), X0 = W2 + .14 * sz, L = 1.62 * K, Q = V3();
    /* they are drawn back into the depth, tips behind the logo, and come forward in one slash */
    const pose = kind === 'sides' ? (u, o, r) => { u.h.position.set(u.sd * (X0 + .10 * o), -L * .36, u.z + .12); u.h.rotation.set(0, 0, Math.PI / 2 - u.sd * (.06 + .34 * o) + r * u.sd); } : kind === 'level' ? (u, o, r) => { u.h.position.set(-u.sd * (L * .40 + .22 * o), u.sd * (H2 + .16 * sz + .05 * o), u.z + .1); u.h.rotation.set(0, 0, (u.sd > 0 ? 0 : Math.PI) + r); } : (u, o, r) => { u.h.position.set(u.sd * (hx + .06 * sz * o), hy + .02 * o, u.z); u.h.rotation.set(0, -u.sd * .62 * o * am, (u.sd > 0 ? Math.PI - th : th) + u.sd * (r - .10 * o * am)); };
    if (kind === 'down') all.rotation.z = Math.PI;
    const tip = hy + Math.sin(th) * L, low = -hy + (.62 * Math.sin(th) + .05) * K, wide = hx + (.60 * Math.cos(th) + .05) * K, ex = kind === 'sides' ? [X0 + .42 * K + .1, L * .66] : kind === 'level' ? [L * .64, H2 + .5 * K] : kind === 'spin' ? [Math.max(tip, low, wide), Math.max(tip, low, wide)] : [wide, Math.max(tip, low)];
    return {o: g, update: (p, k, D, hit) => {
      const T = (D || 10) / (2 * k), t = fract(p * 2 * k) * T, ts = Math.min(.17, T * .1), a0 = T * .42, open = t < a0 ? 0 : t < T - ts ? sstep(a0, T - ts - Math.min(.25, T * .08), t) : 1 - Math.pow((t - T + ts) / ts, 2.2), r = .035 * ring(t, 11, 5) + .010 * ring(t, 23, 4);
      for (const u of S2) { pose(u, open, r); u.q.rotation.x = (u.sd > 0 ? Math.PI : 0) + (.34 + .5 * Math.sin(Math.PI * open) + .06 * Math.sin(TAU * 2 * k * p)) * u.sd; } if (kind === 'spin') all.rotation.z = TAU * k * p;   /* the turn of the blade makes a light run along it */
      const clash = kind !== 'sides' && kind !== 'level'; P.set(0, clash ? Cy : 0, -c.D / 2 - .02); if (clash) { SP.draw(P, t); SQ.draw(P, t - .09, .8); } if (!hit) return; const f = Math.exp(-t * 7); if (LC) for (const u of S2) hit.light(Q.set(.9, 0, 0).applyEuler(u.h.rotation).multiplyScalar(K).add(u.h.position).applyEuler(all.rotation).setZ(c.D / 2 + .05), LC, .6, .8);
      Q.copy(P).applyEuler(all.rotation); if (clash) { hit.light(Q.clone().setZ(c.D / 2 + .12), wm, .5, 2.4 * f); hit.heat(Q.clone().multiplyScalar(.9).setZ(0), .16, .75 * Math.exp(-t * 2.4) * (1 - open)); dn.set(0, -.055, -.02).applyEuler(all.rotation); hit.shock(Q.clone().setZ(c.D / 2), dn.clone(), t, .9); hit.push(-Q.x * .02 * ring(t, 5, 6), -Math.sign(Q.y || 1) * .028 * f * Math.cos(t * 26)); hit.squash(.03 * f * Math.cos(t * 26)); }
      else { hit.squash(.02 * f * Math.cos(t * 26)); hit.shock(V3(0, 0, c.D / 2), V3(0, 0, -.03), t, .8); }
    }, ext: [Math.max(W2, ex[0]), Math.max(H2, ex[1])]};
  },
  crown(c, a) {
    /* sits on the letters, ducks, jumps, turns once in the air and lands: the logo gives way under it */
    const kd = c.kind === 'y2k' || c.kind === 'neon' ? c.kind : 'royal', part = kd === 'y2k' ? 'crown2' : 'crown'; if (kd !== 'neon' && !PARTS[part]) return null;
    const R = clamp(c.W * .135, .17, .44) * size(a, .75, .55), v = c.v, vp = v && v.place, g = new THREE.Group(), tl0 = new THREE.Group(), o = new THREE.Group(), auto = c.metalId === 'auto', gold = kd === 'royal' || !auto ? c.metal('gold', .17, 1) : null; let cr, NE = null;
    const gem = (col, e = .35) => { const q = c.glowSet ? c.glow('#fff') : col; return new THREE.MeshPhysicalMaterial({color: q, emissive: q, emissiveIntensity: e, roughness: .03, clearcoat: 1, metalness: .2, iridescence: .35, vertexColors: true, envMapIntensity: 2}); };
    if (kd === 'neon') {   /* five points drawn with light, on a chrome band */
      cr = new THREE.Group(); const c1 = c.glow('#ff1fb0'), c2 = c.two || c.glowSet ? c1 : '#18c8ff', at = (n, f) => new THREE.CatmullRomCurve3(Array.from({length: n}, (_, i) => { const u = i / n, [r, y] = f(u); return V3(Math.sin(TAU * u) * r, y, Math.cos(TAU * u) * r); }), true, 'catmullrom', .35);
      const zig = at(100, u => { const q = Math.abs(fract(u * 5) * 2 - 1), h = .30 + .74 * Math.pow(q, 1.25); return [1 + .17 * Math.pow(h, 1.6), h]; }), hoop = at(48, () => [1, .14]); NE = [neon(c1, 5, .55), neon(c2, 2, .5)]; NE.col = new THREE.Color(c1);
      [[zig, NE[0], .042, 420], [hoop, NE[1], .034, 160]].forEach(([q, N, w, n]) => { const h = new THREE.Mesh(new THREE.TubeGeometry(q, n >> 1, w * 5.5, 14, true), N.halo); h.renderOrder = 5; cr.add(new THREE.Mesh(new THREE.TubeGeometry(q, n, w, 12, true), N.core), h); });
      const bd = new THREE.Mesh(new THREE.LatheGeometry([[.95, 0], [1.03, 0], [1.055, .02], [1.055, .05], [1.03, .07], [1.03, .21], [1.055, .23], [1.055, .26], [1.03, .28], [.95, .28]].map(q => new THREE.Vector2(...q)), 90), c.metal('black', .12)); bd.material.side = THREE.DoubleSide; bd.scale.set(.93, 1, .93); cr.add(bd);
      const sg = new THREE.SphereGeometry(.078, 20, 14); for (let i = 0; i < 5; i++) { const u = TAU * (i + .5) / 5, q = new THREE.Mesh(sg, NE[1].core); q.position.set(Math.sin(u) * 1.185, 1.13, Math.cos(u) * 1.185); cr.add(q); }
    } else { const ch = kd === 'y2k' && auto ? c.metal('silver', .045, 1) : null; if (ch) { ch.envMapIntensity = 1.7; ch.iridescence = .35; ch.iridescenceIOR = 1.6; ch.clearcoat = 1; }
      const mt = kd === 'y2k' ? {Chrome: ch || gold, GemA: gem('#ff2f96', .9)} : {Gold: gold, GemA: gem('#e0112b'), GemB: gem('#1450ff'), Diamond: gem('#eaf4ff', .08), Pearl: new THREE.MeshPhysicalMaterial({color: '#fff3ea', roughness: .16, metalness: .1, clearcoat: 1, clearcoatRoughness: .05, iridescence: .5, vertexColors: true}), Velvet: new THREE.MeshPhysicalMaterial({color: auto ? '#8a0c26' : '#17171b', roughness: .85, sheen: 1, sheenColor: new THREE.Color(auto ? '#ff6f88' : '#8a8a98'), sheenRoughness: .45, vertexColors: true})};
      cr = partGroup(part, 'body', n => mt[n] || ch || gold); }
    const drop = kd === 'y2k' ? .13 : 0, top = kd === 'y2k' ? 1.62 : 1.45; cr.scale.setScalar(R); cr.position.y = drop * R; o.add(cr); tl0.add(o); g.add(tl0); const SP = sparks(54, 5, c.glowSet ? c.glow('#fff') : kd === 'royal' ? '#ffcf6a' : kd === 'y2k' ? '#bfe2ff' : '#ff5cc4', {g: .8, up: .3, s: .008, r: .75}); g.add(SP.mesh);
    const sd = vp && v.r() < .5 ? -1 : 1, at = vp ? v.r() : 0, x = !vp || at < .25 ? 0 : sd * c.W * (.2 + .22 * v.r()), tilt = !vp ? -.05 : at < .25 ? (v.r() - .5) * .3 : -sd * (.10 + .34 * v.r() * v.w), sz = vp ? .8 + .6 * v.r() * v.w : 1, am = v && v.motion ? v.amp : 1, P = V3(), d0 = V3(0, -.05, 0), base = c.H / 2 + .015 + Math.abs(Math.sin(tilt)) * R * sz * .85, hj = (.30 + .32 * R) * am; tl0.scale.setScalar(sz);
    return {o: g, update: (p, k, D, hit) => {
      const T = (D || 10) / (2 * k), tj = Math.min(1.15, T * .5), t = fract(p * 2 * k) * T, air = clamp((t - T + tj) / tj, 0, 1), up = 4 * air * (1 - air), duck = sstep(T - tj - .34, T - tj - .05, t) * (1 - sstep(0, .14, air)), sp = Math.exp(-t * 8) * Math.cos(t * 30), hop = t < .52 ? .05 * Math.abs(Math.sin(Math.PI * t / .26)) * Math.exp(-t * 6) : 0, gi = hit ? hit.k : 0, q = .085 * sp + .035 * duck, e = air * air * (3 - 2 * air);
      tl0.position.set(x, base + up * hj + hop - q * gi * c.H * .5, 0); tl0.rotation.set(.17 - .16 * up, 0, tilt * (1 - up) + .10 * Math.sin(t * 9) * Math.exp(-t * 2.6)); o.rotation.y = TAU * e * sd + .16 * Math.sin(TAU * k * p) * (1 - up); const y = 1 - .17 * sp * (air > 0 ? 0 : 1) - .13 * duck + .10 * Math.sin(Math.PI * air); o.scale.set(1 / Math.sqrt(y), y, 1 / Math.sqrt(y));
      if (NE) { NE[0].run(fract(k * p)); NE[1].run(fract(-2 * k * p)); } SP.draw(P.set(x, base, c.D * .3), t); if (!hit) return; if (NE) hit.light(P.set(x, base + up * hj + .1, c.D / 2 + .1), NE.col, .7, 1.5); hit.squash(q); hit.shock(P.set(x, c.H / 2, c.D / 2), d0, t, .55); if (x) hit.turn(0, 0, -.05 * Math.sign(x) * Math.exp(-t * 5) * Math.cos(t * 16));
    }, ext: [Math.max(c.W / 2, Math.abs(x) + R * sz * 1.35), base + R * sz * top + hj * .45]};
  },
  fangs(c, a) {
    /* jaws that frame the logo. They open slowly and snap shut: the teeth land on the letters, sparks fly and the logo is squeezed */
    if (c.v && c.v.place && !c.v.turned) { c.v.turned = true; c.v.sd = 3 + (c.v.r() * 90 | 0); c.v.gap = 1 + c.v.r() * 1.1 * c.v.w; if (c.v.r() < .45) { const A = B.fangs({...c, W: c.H, H: c.W}, a), o = new THREE.Group(); A.o.rotation.z = Math.PI / 2; o.add(A.o); return {...A, o, update: (p, k, D, h) => A.update(p, k, D, h && turnHit(h)), ext: [A.ext[1], A.ext[0]]}; } }
    const kd = c.kind === 'monster' ? 'monster' : '', flesh = kd && c.metalId === 'auto', g = new THREE.Group(), s = c.S * size(a, .8, .6), rx = c.W / 2 + .2 * s, ry = c.H / 2 + .33 * s, R = rnd(c.v && c.v.sd || 3), gp = c.v && c.v.gap || 1, jaws = [], X1 = V3(), Y1 = V3(), Z1 = V3();
    const gM = flesh ? detail(new THREE.MeshPhysicalMaterial({color: '#7d101c', roughness: .22, clearcoat: 1, clearcoatRoughness: .08, vertexColors: true, envMapIntensity: 1.4}), 'lips', .6) : c.metal('silver', null, 1), tM = flesh ? new THREE.MeshPhysicalMaterial({color: '#fff6e2', roughness: .20, clearcoat: .9, clearcoatRoughness: .12, vertexColors: true, envMapIntensity: 1.5}) : c.metal('silver', .06, 1).clone(); tM.side = THREE.DoubleSide;
    /* a tooth: fat at the root, a ridge down the front, bent a little inwards, sharp */
    const tooth = (l, w, hook) => { const o = surf((u, v) => { const q = v * TAU, k = Math.pow(1 - u, .58) * (1 + .20 * Math.sin(Math.PI * clamp(u * 2.2, 0, 1))), cs = Math.cos(q), rg = 1 + .10 * Math.pow(Math.max(0, cs), 6) - .05 * Math.cos(q * 5) * (1 - u); return V3(Math.sin(q) * w * k * rg + hook * l * .16 * u * u, u * l, cs * w * .78 * k * rg + .15 * l * u * u - .05 * l * u); }, 20, 20), n = o.attributes.position.count, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = o.attributes.uv.getX(i), e = .34 + .66 * sstep(0, .42, u); C[i * 3] = e; C[i * 3 + 1] = e * (flesh ? .80 + .20 * sstep(.1, .6, u) : 1); C[i * 3 + 2] = e * (flesh ? .58 + .42 * sstep(.1, .7, u) : 1); } o.setAttribute('color', new THREE.BufferAttribute(C, 3)); return o; };
    for (const sg of [1, -1]) {
      const n = clamp(Math.round(rx * 2 / (.155 * s)), 9, 21) | 1, j = new THREE.Group(), pt = [], T = [], G = []; for (let i = 0; i <= 60; i++) { const an = lerp(.2, Math.PI - .2, i / 60); pt.push(V3(Math.cos(an) * rx, sg * ry * Math.pow(Math.sin(an), .55), .05 * Math.sin(an))); }
      const cv = new THREE.CatmullRomCurve3(pt), gum = new LiveTube(280, 18); gum.len = cv.getLength(); const fr = (u, o) => { cv.getPointAt(u, o.p); cv.getTangentAt(u, o.t); o.n.set(0, 0, 1); o.b.crossVectors(o.t, o.n).normalize(); return o; };
      gum.set(fr, u => { const e = Math.pow(Math.sin(Math.PI * clamp(u, .004, .996)), .3), k = .84 + .26 * Math.pow(Math.abs(Math.cos(Math.PI * n * u)), .8); return [.066 * s * e * k, .056 * s * e * k]; }); const gc = new Float32Array(gum.geo.attributes.position.count * 3); for (let i = 0; i < gc.length / 3; i++) { const u = gum.geo.attributes.uv.getX(i), e = .55 + .45 * Math.pow(Math.abs(Math.cos(Math.PI * n * u)), .7); gc[i * 3] = e; gc[i * 3 + 1] = gc[i * 3 + 2] = flesh ? e * e : e; } gum.geo.setAttribute('color', new THREE.BufferAttribute(gc, 3)); G.push(gum.geo);
      const cn = []; for (let i = 0; i < n; i++) { const u = (i + .5) / n, m = Math.abs(i - (n - 1) / 2), can = Math.abs(m - Math.round(n * .22)) < .5, l = (can ? .325 : .165 + .045 * R()) * s * (m > n * .4 ? .75 : 1), p = cv.getPointAt(u), hk = -Math.sign(i - (n - 1) / 2) * sg * (can ? 1 : .5), t = tooth(l, (can ? .080 : .066) * s, hk); Y1.set(-p.x / rx * .5, -sg, 0).normalize(); Z1.set(0, 0, 1); X1.crossVectors(Y1, Z1); t.applyMatrix4(new THREE.Matrix4().makeBasis(X1, Y1, Z1)); t.translate(p.x, p.y, p.z + .004 * s); T.push(t); if (can) cn.push(V3(p.x + Y1.x * l, sg * c.H / 2, c.D * .4));
        if (flesh && i % 2) { const b = tooth(.10 * s, .042 * s, 0); b.applyMatrix4(new THREE.Matrix4().makeBasis(X1, Y1, Z1)); b.translate(p.x + (R() - .5) * .05 * s, p.y, p.z - .055 * s); T.push(b); } }
      j.add(new THREE.Mesh(mergeGeometries(G), gM), new THREE.Mesh(mergeGeometries(T), tM)); g.add(j); jaws.push({j, sg, cn, sp: cn.map((_, i) => { const q = sparks(26, 31 + i + sg, flesh ? '#ff6a4a' : '#ffc27a', {g: 1.6, up: -.2 * sg, s: .0065, r: .62}); if (!flesh) g.add(q.mesh); return q; })});
    }
    const up = V3(0, c.H / 2, c.D / 2), dn = V3(0, -c.H / 2, c.D / 2), d1 = V3(0, -.05, -.01), d2 = V3(0, .05, -.01);
    return {o: g, update: (p, k, D, hit) => {
      const T = (D || 10) / (2 * k), t = fract(p * 2 * k) * T, t0 = Math.min(.45, T * .12), t1 = T - .15, open = t < t0 ? 0 : t < t1 ? sstep(t0, Math.min(T - .5, T * .72), t) + .06 * sstep(T - .5, t1, t) : 1.06 * (1 - Math.pow((t - t1) / .15, 2.4)), jit = .018 * ring(t, 13, 9);
      for (const {j, sg, cn, sp} of jaws) { j.position.y = sg * (.17 * s * gp * open - .010 * s * Math.exp(-t * 9) + jit * s); j.rotation.x = sg * (-.20 * open - .02 * Math.exp(-t * 6)); if (!flesh) sp.forEach((q, i) => q.draw(cn[i], t)); }
      if (!hit) return; const f = Math.exp(-t * 6.5); hit.squash(.095 * f * Math.cos(t * 24)); hit.shock(up, d1, t, .9); hit.shock(dn, d2, t, .9); if (!flesh) for (const {cn} of jaws) for (const q of cn) hit.heat(q, .07, .6 * Math.exp(-t * 2.2) * (1 - open));
    }, ext: [rx + .07 * s, ry + .08 * s + .17 * s * gp]};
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
    const O0 = V3(0, 0, c.D / 2), D0 = V3(0, 0, .035);
    /* they draw back, then shoot out from behind the letters one after the other and ring */
    return {o: g, update: (p, k, D, hit) => { const T = (D || 10) / (2 * k), grow = t => t < .07 ? lerp(.60, 1.10, Math.pow(t / .07, .7)) : 1 + .10 * Math.exp(-(t - .07) * 5) * Math.cos((t - .07) * 26) - .40 * sstep(T - Math.min(1.1, T * .4), T - .04, t); all.forEach(o => { const w = Math.sin(TAU * (2 * k * p - o.userData.ph * wh)), t = fract(p * 2 * k - o.userData.ph * .10 / T) * T; o.scale.setScalar((grow(t) + .025 * w) * (.94 + .06 * am)); o.rotation.z = .035 * am * w * Math.sign(o.position.x) * Math.sign(o.position.y); });
      if (hit) { const t = fract(p * 2 * k) * T, f = Math.exp(-t * 6); hit.squash(-.045 * f * Math.cos(t * 22)); hit.push(0, 0, .06 * f); hit.shock(O0, D0, t, 1); } }, ext: [ex * 1.04 + .03, ey * 1.04 + .03]};
  },
  stars(c, a) {
    /* puffy four-point stars, big and small, that hang around the logo, turn and twinkle */
    const g = new THREE.Group(), mt = c.metal('silver', .06), s = c.S * size(a, .7, .7), v = c.v, vp = v && v.place, R = rnd(vp ? 21 + (v.r() * 9999 | 0) : 21), lay = vp ? ['ring', 'ring', 'arc', 'corners', 'sky'][v.r() * 5 | 0] : 'ring', off = vp ? v.r() * TAU : .5, go = v && v.motion && lay === 'ring' && v.r() < .6 ? (v.r() < .5 ? -1 : 1) : 0, n = 9 + Math.round(a * 7) + (vp ? Math.round((v.r() - .3) * 8) : 0), X = c.W / 2 + .22 * s, Y = c.H / 2 + .2 * s;
    const face = z => surf((u, v) => { const t = v * TAU, ct = Math.cos(t), st = Math.sin(t), rr = 1 / Math.pow(Math.pow(Math.abs(ct), .64) + Math.pow(Math.abs(st), .64), 1 / .64), k = Math.pow(u, .9); return V3(ct * rr * k, st * rr * k, z * .3 * Math.pow(1 - Math.pow(u, 1.4), .75) * (.3 + .7 * Math.pow(rr, .4))); }, 16, 96, z < 0), geo = mergeGeometries([face(1), face(-1)]), L = [];
    for (let i = 0; i < n; i++) { let an = TAU * (i + .35 * R()) / n + off; if (lay === 'arc') an = Math.PI * (.02 + .96 * (i + .5 * R()) / n) + (off > Math.PI ? Math.PI : 0); if (lay === 'corners') an = Math.atan2((i & 1 ? 1 : -1) * (off > 3 ? -1 : 1) * Y, (i & 1 ? 1 : -1) * X) + (R() - .5) * 1.1; const me = new THREE.Mesh(geo, mt), o = new THREE.Group(), sz = s * (i % 3 === 0 ? .25 : .085 + R() * .075), r = 1 + R() * (lay === 'ring' ? .12 : .4); o.position.set(Math.cos(an) * X * r, Math.sin(an) * Y * r, (R() - .35) * (c.D + .5)); if (lay === 'sky') { o.position.set((R() * 2 - 1) * X * 1.1, (R() * 2 - 1) * Y * 1.25, -c.D / 2 - .12 - R() * .5); } o.add(me); g.add(o); L.push({an, r, o, me, sz, ph: R(), sp: 1 + (R() * 2 | 0), y: o.position.y, x: o.position.x, sg: R() < .5 ? -1 : 1}); }
    const GL = glints(L.length), GP = V3(), GC = new THREE.Color(c.glow('#cfe2ff')); g.add(GL.mesh);
    return {o: g, update: (p, k, D, hit) => { L.forEach((q, i) => { q.me.rotation.set(.35 * Math.sin(TAU * (k * p + q.ph * 2)), .95 * Math.sin(TAU * (q.sp * k * p + q.ph)), 0); q.o.rotation.z = .18 * Math.sin(TAU * (k * p + q.ph)); if (go) { const e = q.an + go * TAU * k * p; q.o.position.x = Math.cos(e) * X * q.r; q.y = Math.sin(e) * Y * q.r; } q.o.position.y = q.y + .045 * Math.sin(TAU * (k * p + q.ph)); q.me.scale.setScalar(q.sz * (1 + .18 * Math.sin(TAU * (2 * k * p + q.ph * 3)))); const tw = Math.pow(Math.max(0, Math.sin(TAU * (2 * k * p + q.ph * 3))), 9); GP.copy(q.o.position).add(place.v.set(-.10 * q.sz, .16 * q.sz, .2 * q.sz)); GL.put(i, GP, q.sz * (.8 + 1.1 * tw), tw * .9, .3 * Math.sin(TAU * (k * p + q.ph))); if (hit && q.sz > .12 * s) hit.light(q.o.position, GC, .32, .15 + .7 * tw); }); GL.done(); }, ext: lay === 'ring' ? [X * 1.12 + .14 * s, Y * 1.12 + .14 * s] : [X * 1.25 + .14 * s, Y * 1.3 + .14 * s]};
  },
  lightning(c, a) {
    /* jagged arcs that jump round the outline; a new shape about twelve times a second */
    const g = new THREE.Group(), col = c.glow('#7fbcff'), s = c.S * size(a, .7, .6), n = 5 + Math.round(a * 6), PT = 32;
    const core = new THREE.MeshStandardMaterial({color: '#000000', emissive: new THREE.Color('#ffffff').lerp(new THREE.Color(col), .3), emissiveIntensity: 5, depthWrite: false}), hull = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uC: {value: new THREE.Color(col)}, uB: {value: 1}},
      vertexShader: 'varying vec3 vN,vV;void main(){vec4 q=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform vec3 uC;uniform float uB;varying vec3 vN,vV;void main(){float d=max(0.,dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(uC*uB*(pow(d,4.)*.8+pow(d,14.)*2.),1.);}'});
    core.name = 'Lightning'; const A = Array.from({length: n * 2}, (_, i) => { const t = new LiveTube(PT * 2, 5), h = new LiveTube(PT * 2, 12); t.len = h.len = 1; const m1 = new THREE.Mesh(t.geo, core), m2 = new THREE.Mesh(h.geo, hull); m1.frustumCulled = m2.frustumCulled = false; g.add(m1, m2); return {t, h, m1, m2}; });
    const per = d => { const X = c.W / 2 + .1, Y = c.H / 2 + .09, L = 4 * (X + Y); d = fract(d) * L; if (d < 2 * X) return V3(-X + d, Y, 0); d -= 2 * X; if (d < 2 * Y) return V3(X, Y - d, 0); d -= 2 * Y; if (d < 2 * X) return V3(X - d, -Y, 0); return V3(-X, -Y + d - 2 * X, 0); };
    let last = -1; const v = c.v, vp = v && v.place, sh = vp ? 1 + (v.r() * 9999 | 0) : 0, lay = vp ? ['round', 'strike', 'ends', 'strike', 'cage'][v.r() * 5 | 0] : 'round', from = vp ? (v.r() - .5) * c.W : 0;
    const spot = r => { const X = c.W / 2 + .1, Y = c.H / 2 + .09; if (lay === 'strike') { const x = (r() - .5) * c.W; return [V3(from + (r() - .5) * .5, Y + (.55 + .35 * r()) * s, -.1), V3(x, Y * (r() < .8 ? .95 : -.95), c.D * .3)]; } if (lay === 'ends') { const e = r() < .5 ? -1 : 1; return [V3(e * (X + (.3 + .3 * r()) * s), (r() * 2 - 1) * Y * 1.4, 0), V3(e * X * .98, (r() * 2 - 1) * Y * .8, 0)]; } const e = r() < .5 ? -1 : 1, x = (r() * 2 - 1) * X; return [V3(x, e * Y * 1.02, c.D * .2), V3(x + (r() - .5) * .5, -e * Y * 1.02, c.D / 2 + .1)]; };
    const jag = (r, A0, B0, amp) => { let q = [A0, B0]; for (let k = 0; k < 5; k++) { const o = [q[0]]; for (let i = 1; i < q.length; i++) { const m = q[i - 1].clone().lerp(q[i], .35 + r() * .3); m.x += (r() - .5) * amp; m.y += (r() - .5) * amp; m.z += (r() - .5) * amp; o.push(m, q[i]); } q = o; amp *= .58; } return q; };
    const draw = (o, q, w) => { const N = q.length - 1, fr = (u, f) => { const i = Math.min(N - 1, Math.floor(u * N)), k = u * N - i; f.p.lerpVectors(q[i], q[i + 1], k); f.t.subVectors(q[i + 1], q[i]).normalize(); f.n.set(0, 0, 1).addScaledVector(f.t, -f.t.z).normalize(); f.b.crossVectors(f.t, f.n); return f; }; o.t.set(fr, u => { const e = w * .62 * (1 - .75 * u) + 5e-4; return [e, e]; }); o.h.set(fr, u => { const e = w * 5.2 * (1 - .7 * u) * Math.min(1, Math.sqrt(Math.min(u, 1 - u) * 9)) + 1e-4; return [e, e]; }); };
    const ends = [], set = (st, tot) => { const id = st % tot; if (id === last) return; last = id; ends.length = 0; for (let i = 0; i < n; i++) { const r = rnd(id * 131 + i * 977 + 5 + sh), main = A[i * 2], br = A[i * 2 + 1], on = r() < .72; main.m1.visible = main.m2.visible = br.m1.visible = br.m2.visible = on; if (!on) continue; const d = (i + r()) / n, sp = .09 + r() * .14, PP = lay === 'round' ? null : spot(r), P0 = PP ? PP[0] : per(d), P1 = PP ? PP[1] : per(d + sp * (r() < .5 ? -1 : 1)), out = P0.clone().normalize().multiplyScalar(.02 + r() * .1); if (!PP) { P0.add(out); P0.z = (r() - .3) * c.D; P1.z = (r() - .2) * (c.D + .1); } const q = jag(r, P0, P1, .3 * s), w = .0075 * s * (.7 + r() * .7); ends.push(P1.clone().setZ(Math.max(P1.z, c.D * .5))); draw(main, q, w); const k = 8 + (r() * 14 | 0), e = q[k].clone().add(V3(q[k].x / c.W, q[k].y / c.H * 1.2, .2).normalize().multiplyScalar((.12 + r() * .22) * s)); draw(br, jag(r, q[k].clone(), e, .13 * s), w * .6); } };
    const LC = new THREE.Color(col), mid = V3(), big = Math.max(1, Math.round(n * .8));
    set(0, 9); return {o: g, update: (p, k, D, hit) => { const tot = Math.max(8, Math.round(D * 12)), st = Math.floor(fract(p + 1e-6) * tot), since = (fract(p + 1e-6) * tot - st) / 12; set(st, tot);
      if (!hit) return; const r = rnd(st * 77 + 5 + sh); for (let i = 0; i < 3; i++) { const e = ends[i]; if (!e) continue; const f = (.55 + .9 * r()) * (1 - since * 5); hit.light(e, LC, .36, 1.5 * f); hit.heat(e, .07, .55 * f); } const q = Math.max(1, Math.round(tot / 14)), at = fract(p * q), hot = ends[0]; if (hot) { hit.shock(mid.copy(hot), V3(0, 0, -.035), at * D / q, .5); const e = Math.exp(-at * D / q * 9); hit.push(.012 * e * Math.sin(at * 190), .012 * e * Math.cos(at * 170), 0); } }, still: 1, ext: [c.W / 2 + (lay === 'ends' ? .7 : .22) * s, c.H / 2 + (lay === 'strike' ? 1.15 : .24) * s]};
  },
  flames(c, a) {
    /* fire made of many separate tongues that are born on the edges of the letters, rise, curl and break up. They burn behind, on top of and in front of the logo, light it and make its edges glow */
    const m = c.mask(); if (!m) return null; const fire = !c.glowSet && !c.two, base = new THREE.Color(c.glow('#ff5a0a')), hi = fire ? new THREE.Color('#ffc24a') : base.clone().lerp(new THREE.Color('#fff'), .6), g = new THREE.Group(), v = c.v, vp = v && v.place, wind = vp ? (v.r() - .5) * .8 * v.w : 0, up = (.34 + a * .42) * (vp ? .7 + v.r() * .8 : 1) * (.6 + .5 * c.S), R = rnd(vp ? 1 + (v.r() * 9999 | 0) : 91);
    /* where the letters have an upper edge */
    const kw = m.canvas.width, kh = m.canvas.height, id = m.canvas.getContext('2d').getImageData(0, 0, kw, kh).data, sol = (x, y) => x >= 0 && y >= 0 && x < kw && y < kh && id[(y * kw + x) * 4] > 128, tops = [], lows = [], st = Math.max(1, Math.round(kh / 90));
    for (let x = 1; x < kw; x += st) for (let y = 0; y < kh; y += st) if (sol(x, y)) { if (!sol(x, y - st)) tops.push([x, y]); if (!sol(x, y + st)) lows.push([x, y]); } if (!tops.length) return null;
    const at = q => [(q[0] / kw - .5) * m.w, (.5 - q[1] / kh) * m.h], N = Math.round(170 + 110 * a), geo = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); pl.translate(0, .5, 0); geo.index = pl.index; geo.attributes.position = pl.attributes.position; geo.attributes.uv = pl.attributes.uv; geo.instanceCount = N;
    const A = new Float32Array(N * 4), Bb = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const kind = i % 10 < 5 ? 0 : i % 10 < 8 ? 1 : 2, q = at(kind === 2 ? lows[lows.length * R() | 0] || tops[0] : tops[tops.length * R() | 0]), h = up * (kind === 0 ? .42 + .78 * Math.pow(R(), 1.8) : kind === 1 ? .28 + .42 * R() : .24 + .24 * R()); A.set([q[0], q[1] - h * (kind === 2 ? .05 : .16), kind === 0 ? -c.D / 2 - .02 - .1 * R() : kind === 1 ? (R() - .5) * c.D * .7 : c.D / 2 + .03 + .05 * R(), h], i * 4); Bb.set([R(), 1 + (R() < .35 ? 1 : 0), (R() < .5 ? -1 : 1) * (.55 + .4 * R()), kind === 2 ? .55 : 1], i * 4); }
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('aQ', new THREE.InstancedBufferAttribute(Bb, 4));
    const mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {tF: {value: fireBook()}, uP: {value: 0}, uK: {value: 1}, uW: {value: wind}, uLow: {value: fire ? new THREE.Color(1, .15, .015) : base.clone()}, uMid: {value: fire ? new THREE.Color(1, .42, .05) : base.clone().lerp(hi, .35)}, uHigh: {value: fire ? new THREE.Color(1, .74, .30) : hi}, uB: {value: 1}},
      vertexShader: `attribute vec4 aP,aQ;uniform float uP,uK,uW;varying vec2 vQ;varying vec3 vU;void main(){float u=fract(uP*uK*aQ.y+aQ.x),h=aP.w*(.55+.75*u)*smoothstep(0.,.12,u);vec3 c=aP.xyz;c.y+=aP.w*.32*u*u;c.x+=(uW*u*u+.10*sin(6.2832*(u*1.1+aQ.x*7.))*u)*aP.w;vec4 q=modelViewMatrix*vec4(c,1.);vec2 o=vec2(position.x*aQ.z*h*1.05,position.y*h*1.25);float t=.16*sin(6.2832*(aQ.x*5.+u))+uW*.5*u;q.xy+=vec2(o.x*cos(t)+o.y*sin(t),o.y*cos(t)-o.x*sin(t))*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*q;vQ=uv;vU=vec3(u,aQ.w,aQ.x);}`,
      fragmentShader: `uniform sampler2D tF;uniform vec3 uLow,uMid,uHigh;uniform float uB;varying vec2 vQ;varying vec3 vU;
float fr(float n){vec2 c=vec2(mod(n,6.),floor(n/6.));return texture2D(tF,(c+clamp(vQ,.01,.99))/6.).r;}
void main(){float f=vU.x*34.99,i=floor(f),d=mix(fr(i),fr(i+1.),f-i);float t=d*mix(1.15,.62,vU.x);vec3 c=uLow*.34*smoothstep(.02,.38,t)+uMid*.55*smoothstep(.25,.62,t)+uHigh*.75*smoothstep(.5,.95,t)*smoothstep(1.,.3,vU.x);gl_FragColor=vec4(c*vU.y*uB*.6,1.);}`}); mat.name = 'Fire';
    const q = new THREE.Mesh(geo, mat); q.frustumCulled = false; q.renderOrder = 6; g.add(q);
    /* sparks */
    const NE = 60, sm = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uC: {value: hi.clone().lerp(base, .4)}, uB: {value: 1}}, vertexShader: 'varying vec2 vQ;varying float vA;void main(){vQ=uv*2.-1.;vA=instanceColor.r;vec4 q=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[0].xyz);q.xy+=position.xy*vec2(s,s*instanceColor.g);gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform vec3 uC;uniform float uB;varying vec2 vQ;varying float vA;void main(){float d=max(0.,1.-length(vQ));gl_FragColor=vec4(uC*uB*vA*(d*d*1.4+pow(d,6.)*6.),1.);}'}), em = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), sm, NE), E = Array.from({length: NE}, () => { const p = at(tops[tops.length * R() | 0]); return [R(), p[0], p[1], 1 + (R() * 2 | 0), R() * TAU, .010 + .020 * R() * R(), (R() - .5) * (c.D + .3), .6 + R()]; }), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1), col = new THREE.Color(), P = V3();
    em.setColorAt(0, col); em.frustumCulled = false; em.renderOrder = 8; g.add(em);
    const sparks = (p, K) => { E.forEach(([ph, x, y, sp, a0, r, z, hh], i) => { const u = fract(p * sp * K + ph), al = sstep(0, .06, u) * Math.pow(1 - u, 1.3) * (.65 + .35 * Math.sin(TAU * (u * 9 + a0))); place(em, i, P.set(x + (.07 * Math.sin(TAU * u * 1.4 + a0) + .05 * Math.sin(TAU * u * 3.1 + a0 * 2)) * (.3 + u) + wind * u * u, y + u * (up * hh * 2.1), z), X, Y, Z, r); em.setColorAt(i, col.setRGB(al, 1.6 + 1.2 * hh, 0)); }); em.instanceMatrix.needsUpdate = true; em.instanceColor.needsUpdate = true; };
    const L = V3(), C1 = base.clone().lerp(hi, .35), xs = c.W > c.H * 1.4 ? [-.36, 0, .36] : [-.2, .25];
    return {o: g, update: (p, k, D, hit) => { const K = Math.max(1, Math.round((D || 10) * .62)), KS = Math.max(1, Math.round((D || 10) * .22)); mat.uniforms.uP.value = p; mat.uniforms.uK.value = K; sparks(p, KS);
      if (hit) xs.forEach((x, i) => { const n = .72 + .18 * Math.sin(TAU * (K * 3 * p + i * .37)) + .10 * Math.sin(TAU * (K * 7 * p + i * .61)); hit.light(L.set(x * c.W, c.H * .42, c.D / 2 + .22), C1, .42, .75 * n); hit.light(L.set(x * c.W, -c.H * .45, c.D / 2 + .2), C1, .34, .5 * n); hit.heat(L.set(x * c.W, c.H * .56, 0), c.H * .30, .42 * n); }); }, ext: [c.W / 2 + .12 + Math.abs(wind) * .3, c.H / 2 + up * 1.05]};
  },
  rings(c, a) {
    /* neon tubes that circle the logo. Each one is tilted so its front passes above or below the name, never across it; light runs through them and falls on the letters */
    const g = new THREE.Group(), v = c.v, vp = v && v.place, pal = ['#18c8ff', '#ff1fb0', '#ff9a14', '#38ff6a', '#7a3cff'], n = vp ? 1 + (v.r() * 4 | 0) : 3, off = vp ? v.r() * 5 | 0 : 0, up = vp && v.r() < .3, Q = [], wd = (.011 + .012 * a) * c.S; let ey = c.H / 2, ex = c.W / 2;
    for (let i = 0; i < n; i++) {
      const col = c.glowSet || c.two ? c.glow('#fff') : pal[(i + off) % 5], rx = c.W / 2 + (.17 + .13 * i) * c.S, need = c.H / 2 + .09 + i * .05, rz = Math.max(c.D / 2 + .34, rx * .46, need / .86), low = Math.asin(Math.min(.9, need / rz)), sg = i % 2 ? -1 : 1, tilt = up ? 0 : vp ? (v.r() < .5 ? -1 : 1) * lerp(low, Math.min(1.2, low + .5), v.r() * v.w) : low * sg, w = wd * (vp ? .7 + .6 * v.r() : 1 - i * .12), roll = vp && !up ? (v.r() - .5) * .5 * v.w : sg * .05 * (i + 1);
      const ry = up ? (c.H / 2 + .16 + .1 * i) : 0, at = u => up ? V3(Math.cos(TAU * u) * rx, Math.sin(TAU * u) * ry, 0) : V3(Math.cos(TAU * u) * rx, 0, Math.sin(TAU * u) * rz), P = makePath(at, p => up ? p.clone() : V3(p.x / (rx * rx), 0, p.z / (rz * rz)), 500, 1), N = neon(col, 2 + i, .30);
      const T = new LiveTube(260, 12), H = new LiveTube(200, 14); T.len = H.len = P.len; T.set((u, f) => P.at(u, f), () => [w, w]); H.set((u, f) => P.at(u, f), () => [w * 6.5, w * 6.5]);
      const o = new THREE.Group(), m = new THREE.Mesh(T.geo, N.core), h = new THREE.Mesh(H.geo, N.halo); h.renderOrder = 5; o.add(m, h); if (up) o.position.z = -c.D / 2 - .12 - i * .05;
      /* chrome clamps hold the glass */
      const cl = new THREE.LatheGeometry([[1.02, -1.5], [1.5, -1.3], [1.62, -.8], [1.35, -.5], [1.35, .5], [1.62, .8], [1.5, 1.3], [1.02, 1.5]].map(q => new THREE.Vector2(q[0] * w, q[1] * w * 1.5)), 20), nc = 6, im = new THREE.InstancedMesh(cl, c.metal('silver', .14), nc), F = {p: V3(), t: V3(), n: V3(), b: V3()}; im.material.side = THREE.DoubleSide; for (let k = 0; k < nc; k++) { P.at((k + .5 * i) / nc, F); place(im, k, F.p, F.n, F.t, F.b); } o.add(im);
      g.add(o); Q.push({o, N, at, tilt, roll, sg, i, col: new THREE.Color(col), sp: (vp && v.motion && v.r() < .4 ? 2 : 1) * (i % 2 ? -1 : 1)}); ey = Math.max(ey, up ? ry + .05 : rz * Math.sin(Math.abs(tilt)) + rx * Math.abs(Math.sin(roll)) * .7); ex = Math.max(ex, rx);
    }
    const L = V3();
    return {o: g, update: (p, k, D, hit) => Q.forEach(q => {
      const s = Math.sin(TAU * (k * p + q.i * .31)), t = q.tilt * (1 + .07 * s); if (!up) q.o.rotation.set(t, 0, q.roll + .045 * Math.sin(TAU * (k * p + q.i * .2 + .1)) * q.sg); q.N.run(fract(q.sp * 2 * k * p + q.i * .37));
      if (!hit) return; const hd = fract(q.sp * 2 * k * p + q.i * .37); hit.light(L.copy(q.at(hd)).applyEuler(q.o.rotation).add(q.o.position), q.col, .55, 1.15); hit.light(L.copy(q.at(.25)).applyEuler(q.o.rotation).add(q.o.position), q.col, .6, .5);
    }), ext: [ex + .03, ey + .03]};
  },
  halo(c, a) {
    /* a ring of light with a white-hot rim, a fine second ring and slow sparks of light that rise from it */
    const g = new THREE.Group(), R0 = clamp(Math.min(c.W * .17, c.H * .75), .16, .46), v = c.v, vp = v && v.place, lay = vp ? ['corner', 'behind', 'stack', 'base', 'corner'][v.r() * 5 | 0] : 'top', am = v && v.motion ? v.amp : 1, col = c.glow('#ffe08a'), C1 = new THREE.Color(col), N = neon(col, 3, .8), w = (.013 + a * .011) * (.7 + .3 * c.S), L = V3();
    const ring = (rx, rz, t) => { const o = new THREE.Group(), P = makePath(u => V3(Math.cos(TAU * u) * rx, 0, Math.sin(TAU * u) * rz), p => p.clone(), 400, 1), T = new LiveTube(180, 12), H = new LiveTube(140, 14); T.len = H.len = P.len; T.set((u, f) => P.at(u, f), () => [t * 1.5, t * .8]); H.set((u, f) => P.at(u, f), () => [t * 8, t * 8]); const h = new THREE.Mesh(H.geo, N.halo); h.renderOrder = 5; o.add(new THREE.Mesh(T.geo, N.core), h); return o; };
    /* light specks */
    const NS = 26, R = rnd(vp ? 1 + (v.r() * 999 | 0) : 9), mt = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uC: {value: C1.clone().lerp(new THREE.Color('#fff'), .3)}, uB: {value: 1}}, vertexShader: 'varying vec2 vQ;varying float vA;void main(){vQ=uv*2.-1.;vA=instanceColor.r;vec4 q=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);q.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform vec3 uC;uniform float uB;varying vec2 vQ;varying float vA;void main(){float d=length(vQ),s=max(0.,1.-d);gl_FragColor=vec4(uC*uB*vA*(s*s*.8+pow(s,9.)*6.),1.);}'});
    const mote = (rx, rz, hgt) => { const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mt, NS), E = Array.from({length: NS}, () => [R(), R(), 1 + (R() * 2 | 0), .012 + .03 * R() * R(), R()]), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1), q = new THREE.Color(), P = V3(); im.setColorAt(0, q); im.frustumCulled = false; im.renderOrder = 6; g.add(im);
      return (p, k) => { E.forEach(([an, ph, sp, r, z], i) => { const u = fract(sp * k * p + ph), e = TAU * (an + .12 * u), rr = 1 + .12 * Math.sin(TAU * (u + z)); place(im, i, P.set(Math.cos(e) * rx * rr, u * hgt * (.4 + z), Math.sin(e) * rz * rr), X, Y, Z, r * c.S); im.setColorAt(i, q.setScalar(Math.sin(Math.PI * u) * (.55 + .45 * Math.sin(TAU * (u * 5 + z))))); }); im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }; };
    let ext, f, lights;
    if (lay === 'top' || lay === 'corner') {
      const sd = vp && v.r() < .5 ? -1 : 1, x = vp ? sd * c.W * (.2 + .22 * v.r()) : 0, z = vp ? -sd * (.12 + .3 * v.r()) : -.05, q = vp ? .8 + .6 * v.r() : 1, o = ring(R0 * q, R0 * q * .92, w), o2 = ring(R0 * q * 1.2, R0 * q * 1.1, w * .28), mo = mote(R0 * q, R0 * q, .3), y0 = c.H / 2 + .13 + R0 * .28; g.add(o, o2);
      f = (p, k) => { const s = Math.sin(TAU * 2 * k * p); g.position.set(x, y0 + .028 * am * s, 0); g.rotation.set(.34 + .05 * Math.sin(TAU * k * p + 1), 0, z + .05 * am * Math.sin(TAU * k * p)); o2.position.y = .02 + .02 * Math.sin(TAU * 2 * k * p + 1.5); o2.scale.setScalar(1 + .04 * Math.sin(TAU * (2 * k * p + .3))); N.run(fract(k * p)); mo(p, k); };
      lights = hit => { const q = 1 + .12 * Math.sin(0); for (const x of [-.7, .7]) hit.light(L.set(x * R0, -.02, R0 * .7), C1, .42 + R0 * .5, .8 * q); }; ext = [Math.max(c.W / 2, Math.abs(x) + R0 * q * 1.3), y0 + R0 * q * .5 + .28];
    } else if (lay === 'behind') { const r = Math.max(c.H * .8, Math.min(c.W * .42, c.H * 1.2)), m = ring(r, r, w * 1.2), m2 = ring(r * 1.13, r * 1.13, w * .4), o = new THREE.Group(); o.add(m, m2); o.rotation.x = Math.PI / 2; g.add(o); g.position.z = -c.D / 2 - .12; f = (p, k) => { const s = 1 + .035 * am * Math.sin(TAU * 2 * k * p); m.scale.setScalar(s); m2.scale.setScalar(2 - s); N.run(fract(2 * k * p)); }; lights = hit => { for (const e of [.2, 1.4, 2.9]) hit.light(L.set(Math.cos(e) * r, Math.sin(e) * r, .1), C1, .5, .55); }; ext = [r * 1.2, r * 1.2]; }
    else if (lay === 'stack') { const Z = Array.from({length: 3}, (_, i) => { const m = ring(R0 * (1.25 - i * .3), R0 * (1.15 - i * .28), w * (1 - i * .2)); g.add(m); return m; }), mo = mote(R0, R0, .4); f = (p, k) => { g.position.y = c.H / 2 + .16; g.rotation.x = .3; Z.forEach((m, i) => { m.position.y = i * .12 + .03 * am * Math.sin(TAU * (2 * k * p - i * .16)); m.rotation.z = .1 * Math.sin(TAU * (k * p - i * .1)); }); N.run(fract(k * p)); mo(p, k); }; lights = hit => { for (const x of [-.8, .8]) hit.light(L.set(x * R0, 0, R0 * .8), C1, .6, .8); }; ext = [R0 * 1.3, c.H / 2 + .6]; }
    else { const r = c.W / 2 + .16 * c.S, rz = Math.max(c.D / 2 + .26, r * .3), m = ring(r, rz, w); g.add(m); f = (p, k) => { g.position.y = -c.H / 2 - .06 + (c.H + .16) * (.5 - .5 * Math.cos(TAU * k * p)); m.rotation.x = .1 * Math.sin(TAU * k * p); N.run(fract(2 * k * p)); }; lights = hit => { for (const x of [-.62, 0, .62]) hit.light(L.set(x * r, 0, rz * .8), C1, .4, .9); }; ext = [r + .05, c.H / 2 + .2]; }
    return {o: g, update: (p, k, D, hit) => { f(p, k); if (hit) lights(hit); }, ext};
  },
  tennis(c, a) {
    /* a row of cut stones, each in a small claw setting */
    const s = c.S * size(a, .7, .8), r = .034 * s, m = r * 1.5 + .02, P = wrapPath(c, m, 0, c.H * .08, .7), g = new THREE.Group(), set0 = c.metalId === 'auto' || c.metalId === 'iced' ? new THREE.MeshPhysicalMaterial({color: '#e6e9f0', metalness: 1, roughness: .12, envMapIntensity: 1.3}) : c.metal('silver'), n = Math.max(20, Math.round(P.len / (r * 2.22)));
    const cut = [], ring = (R, y, k, o) => Array.from({length: k}, (_, i) => V3(Math.cos(TAU * (i + o) / k) * R, Math.sin(TAU * (i + o) / k) * R, y)), T = ring(.56, .36, 8, 0), K = ring(.82, .2, 8, .5), G = ring(1, 0, 16, 0), G2 = ring(1, -.06, 16, 0), tip = V3(0, 0, -.8), tri = (...p) => p.forEach(q => cut.push(q.x, q.y, q.z));
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, q = i * 2; tri(V3(0, 0, .36), T[i], T[j]); tri(T[i], K[i], T[j]); tri(T[i], G[q], K[i]); tri(K[i], G[(q + 2) % 16], T[j]); tri(K[i], G[q], G[q + 1]); tri(K[i], G[q + 1], G[(q + 2) % 16]); }
    for (let i = 0; i < 16; i++) { const j = (i + 1) % 16; tri(G[i], G2[i], G2[j]); tri(G[i], G2[j], G[j]); tri(G2[i], tip, G2[j]); }
    const gem = new THREE.BufferGeometry(); gem.setAttribute('position', new THREE.Float32BufferAttribute(cut, 3)); gem.computeVertexNormals(); gem.scale(r, r, r); gem.translate(0, 0, r * .3);
    const cup = [new THREE.LatheGeometry([[.5, -.7], [.98, -.3], [1.06, .02], [.98, .06], [.86, -.2]].map(q => new THREE.Vector2(q[0] * r, q[1] * r)), 22).rotateX(Math.PI / 2)]; for (let i = 0; i < 4; i++) { const q = TAU * (i + .5) / 4, k = new THREE.CapsuleGeometry(r * .12, r * .7, 3, 7); k.rotateX(Math.PI / 2); k.translate(Math.cos(q) * r * .97, Math.sin(q) * r * .97, r * .02); cup.push(k); } const bar = new THREE.BoxGeometry(r * .8, r * .7, r * .5); bar.translate(r * 1.1, 0, -r * .45); cup.push(bar);
    const col = new THREE.Color(c.glowSet ? c.glow('#fff') : '#f4f8ff'), sm = detail(new THREE.MeshPhysicalMaterial({color: col, metalness: 0, roughness: .03, envMapIntensity: 1.5, flatShading: true}), 'gem', 1 / r), im = new THREE.InstancedMesh(gem, sm, n), ic = new THREE.InstancedMesh(mergeGeometries(cup.map(q => { const o = q.index ? q.toNonIndexed() : q; o.deleteAttribute('uv'); return o; })), set0, n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, z = V3(), tw = new THREE.Color(), GL = glints(Math.min(n, 60)), R = rnd(17), ph = Array.from({length: n}, () => [R(), 1 + (R() * 3 | 0)]);
    let on = 1; const put = (q, p) => { const st = Math.max(1, Math.round(n / 16)); for (let i = 0; i < n; i++) { P.at((i + q * st) / n, F); z.crossVectors(F.t, F.n); const e = i < on * n ? 1 : 1e-5; place(im, i, F.p, F.t, z.negate(), F.n, e); place(ic, i, F.p, F.t, z, F.n, e); const fl = Math.pow(Math.max(0, Math.cos(TAU * (ph[i][1] * 2 * p + ph[i][0]))), 60); im.setColorAt(i, tw.setScalar(.8 + 7 * fl)); if (i < 60) GL.put(i, F.p.addScaledVector(F.n, r * .6), r * (1.2 + 2.8 * fl), F.n.z > -.2 || Math.abs(F.p.y) > c.H * .5 ? fl * e : 0, .4); } GL.done(); im.instanceColor.needsUpdate = im.instanceMatrix.needsUpdate = ic.instanceMatrix.needsUpdate = true; im.boundingSphere = ic.boundingSphere = null; };
    g.add(im, ic, GL.mesh); put(0, 0); return {o: g, draw: k => { on = k; }, update: (p, k) => put(fract(p * k), p), still: 1, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
  },
  pearls(c, a) {
    const s = c.S * size(a, .7, .8), r = .037 * s, m = r * 1.4 + .02, P = wrapPath(c, m, 0, c.H * .12, 1.4), g = new THREE.Group(), n = Math.max(20, Math.round(P.len / (r * 1.98))), nat = c.metalId === 'auto', ev = 11;
    const pm = nat ? detail(new THREE.MeshPhysicalMaterial({color: '#fff1e6', roughness: .14, envMapIntensity: 1.1, clearcoat: .6, clearcoatRoughness: .05}), 'pearl') : c.metal('silver', .08), im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 26, 18), pm, n), st = new THREE.InstancedMesh(starGeo(), c.metalId === 'auto' ? c.metal('silver', .06) : pm, Math.ceil(n / ev)), F = {p: V3(), t: V3(), n: V3(), b: V3()}, y = V3(), x = V3(), z = V3(); let on = 1;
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
    g.add(cl, band); g.userData.own = own; put(); const LC = new THREE.Color(col); return {o: g, draw: k => { on = k; put(); }, update: (p, k, D, hit) => { strip.offset.x = -fract(p * Math.max(2, Math.round((D || 10) * .8)) * k); g.rotation.x = .015 * Math.sin(TAU * k * p); if (hit) for (let i = 0; i < np; i++) { P.at((i + .935 - strip.offset.x) / np, F); if (F.p.z > 0) hit.light(F.p, LC, .30, .9 * sstep(0, c.D / 2, F.p.z)); } }, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
  },
  orbit(c, a) {
    /* two razor-sharp chrome orbits that swell and thin out, with a big four-point star on the leading tip */
    const g = new THREE.Group(), s = c.S * size(a, .7, .7), mt = c.metal('silver', .05), R0 = Math.max(c.W, c.H * 1.4) * .5 + .16, v = c.v, vp = v && v.place, sg = vp && v.r() < .5 ? -1 : 1, st = starGeo(), Q = [], heads = [V3(), V3()], GL = glints(2), LC = new THREE.Color(c.glow('#d6e6ff')); g.add(GL.mesh);
    [[1, .24, .93, 1, 0], [1.13, .36, .8, .62, .45]].forEach(([k, roll, arc, w, off], j) => {
      const Rr = R0 * k, Rz = Math.max(c.D / 2 + .45, Rr * .55), til = Math.asin(Math.min(.9, (c.H / 2 + .07 * s) / Rz)) * .82, o = new THREE.Group(); o.rotation.set(til * (j ? -1 : 1), 0, sg * (j ? -roll : roll) * (vp ? .6 + v.r() : 1) * .7); g.add(o);
      const T = new LiveTube(260, 16); T.len = Rr * TAU * arc; const me = new THREE.Mesh(T.geo, mt); me.frustumCulled = false; o.add(me); const pt = u => V3(Math.cos(TAU * u) * Rr, 0, Math.sin(TAU * u) * Rz), star = new THREE.Mesh(st, mt); o.add(star); const bits = [0, 1, 2].map(i => { const b = new THREE.Mesh(st, mt); o.add(b); return b; });
      Q.push((q, p) => { const h0 = (j ? -q : q) + off, d = j ? -1 : 1; heads[j].copy(pt(h0 + d * .012)).applyEuler(o.rotation); GL.put(j, heads[j], s * w * (.21 + .05 * Math.sin(TAU * (3 * p + j * .4))), .5, 0); T.set((u, f) => { const e = h0 + d * (u - 1) * arc; f.p.copy(pt(e)); f.t.copy(pt(e + d * .002)).sub(f.p).normalize(); f.n.set(0, 1, 0); f.b.crossVectors(f.t, f.n).normalize(); return f; }, u => { const e = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 2.1))), .8), r = .05 * s * w * e + 6e-4; return [r * 1.25, r * .42]; });
        star.position.copy(pt(h0 + d * .012)); star.rotation.set(-o.rotation.x, 0, -o.rotation.z); star.rotation.z += .15 * Math.sin(TAU * 2 * p); star.scale.setScalar(.2 * s * w * (1 + .12 * Math.sin(TAU * (3 * p + j * .4)))); bits.forEach((b, i) => { b.position.copy(pt(h0 - d * (.1 + .16 * i))).add(V3(0, (i % 2 ? 1 : -1) * .1 * s, 0)); b.rotation.set(-o.rotation.x, .8 * Math.sin(TAU * (2 * p + i * .3)), 0); b.scale.setScalar(.055 * s * w * (.6 + .6 * Math.pow(Math.sin(TAU * (2 * p + i * .27)), 2))); }); });
    });
    const put = (q, p) => { Q.forEach(f => f(q, p)); GL.done(); }; put(.08, 0); return {o: g, update: (p, k, D, hit) => { put(fract(p * k + .08), p); if (!hit) return; heads.forEach((h, j) => { const f = sstep(-.1, .5, h.z / R0); hit.light(h, LC, .42, (j ? .6 : 1) * (.25 + .75 * f)); }); hit.turn(-.035 * heads[0].y / c.H, .055 * heads[0].x / R0, 0); }, still: 1, ext: [R0 * 1.12, c.H / 2 + .3 * s + c.W * .08]};
  },
  eq(c, a) {
    /* columns of rounded LED blocks all round the logo; low notes at the bottom, high notes at the top. A white cap rides on every column and the kick pushes the logo */
    const s = c.S * size(a, .7, .7), g = new THREE.Group(), hx = c.W / 2 + .12 * s, hy = c.H / 2 + .12 * s, rc = Math.min(hy, .3), L = 2 * (2 * (hx - rc) + 2 * (hy - rc)) + TAU * rc, SEGS = 9, st = .040 * s, n = Math.round(L / (.062 * s) / 2) * 2, two = c.glowSet || c.two, c1 = new THREE.Color(c.glow('#00d8ff')), c2 = two ? c1.clone().lerp(new THREE.Color('#ffffff'), .5) : new THREE.Color('#ff1fa8'), c3 = two ? c1 : new THREE.Color('#7a35ff');
    const per = d => { d = fract(d) * L; const run = [[2 * (hx - rc), -(hx - rc), -hy, 1, 0, 0, -1, hx - rc, -(hy - rc), -Math.PI / 2], [2 * (hy - rc), hx, -(hy - rc), 0, 1, 1, 0, hx - rc, hy - rc, 0], [2 * (hx - rc), hx - rc, hy, -1, 0, 0, 1, -(hx - rc), hy - rc, Math.PI / 2], [2 * (hy - rc), -hx, hy - rc, 0, -1, -1, 0, -(hx - rc), -(hy - rc), Math.PI]]; for (const [l, x, y, dx, dy, nx, ny, cx, cy, a0] of run) { if (d < l) return [x + dx * d, y + dy * d, nx, ny]; d -= l; const q = Math.PI / 2 * rc; if (d < q) { const e = a0 + d / rc; return [cx + Math.cos(e) * rc, cy + Math.sin(e) * rc, Math.cos(e), Math.sin(e)]; } d -= q; } return [hx, 0, 1, 0]; };
    /* a block with rounded edges: a squashed ball */
    const cell = surf((u, w) => { const f = (u - .5) * Math.PI, t = w * TAU, q = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e), k = q(Math.cos(f), .28); return V3(q(Math.cos(t), .28) * k * st * .36, q(Math.sin(f), .28) * st * .29 * 1.25, q(Math.sin(t), .28) * k * st * .5); }, 8, 16, true);
    const mt = new THREE.ShaderMaterial({uniforms: {uB: {value: 1}}, vertexShader: 'varying vec3 vN,vV,vC;void main(){vC=instanceColor;vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalMatrix*mat3(instanceMatrix)*normal;vV=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform float uB;varying vec3 vN,vV,vC;void main(){vec3 n=normalize(vN),v=normalize(vV);float d=max(0.,dot(n,v)),lit=max(max(vC.r,vC.g),vC.b);float sp=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.3,.8,.5)))),14.);vec3 c=vC*(.35+.95*d*d)+vec3(.35)*pow(d,6.)*smoothstep(.5,1.4,lit)+vec3(.10,.11,.14)*sp;gl_FragColor=vec4(c*uB,1.);}'}); mt.name = 'LED';
    const im = new THREE.InstancedMesh(cell, mt, n * SEGS), cap = new THREE.InstancedMesh(cell, mt, n), x = V3(), y = V3(), z = V3(0, 0, 1), R = rnd(5), Q = Array.from({length: n}, (_, i) => { const u = i < n / 2 ? i : n - 1 - i; return {u: u / (n / 2), a: R(), b: R(), k: 2 + (R() * 5 | 0), q: per((i + .5) / n + (hx - rc) / L)}; }), dark = new THREE.Color(.018, .019, .026), col = new THREE.Color(), P = V3();
    Q.forEach(({q: [px, py, nx, ny]}, i) => { x.set(-ny, nx, 0); y.set(nx, ny, 0); for (let j = 0; j < SEGS; j++) place(im, i * SEGS + j, P.set(px + nx * (j + .5) * st, py + ny * (j + .5) * st, 0), x, y, z); });
    im.frustumCulled = cap.frustumCulled = false; g.add(im, cap); const C1 = V3();
    const level = (q, p, bt) => { const e = fract(p * bt), kick = Math.exp(-e * 5), hat = Math.exp(-fract(p * bt * 2 + .5) * 7), w = .5 + .5 * Math.sin(TAU * (q.k * 2 * p + q.a)), w2 = .5 + .5 * Math.sin(TAU * ((q.k + 5) * p + q.b)), lo = Math.exp(-q.u * 3.2), hi = sstep(.45, 1, q.u); return clamp(.12 + kick * (.95 * lo + .25) * (.65 + .35 * w) + hat * hi * .6 * w2 + .32 * w * w2, 0, 1); };
    const upd = (p, k, D, hit) => { const bt = Math.max(1, Math.round(c.beats || 20)); Q.forEach((q, i) => { const lv = level(q, p, bt) * SEGS, [px, py, nx, ny] = q.q; let pk = lv; for (let t = 1; t < 7; t++) pk = Math.max(pk, level(q, p - t * .05 / Math.max(2, D || 10) * 2, bt) * SEGS - t * t * .12); for (let j = 0; j < SEGS; j++) { const on = clamp(lv - j, 0, 1), t = j / (SEGS - 1); if (on > .02) { col.copy(c1).lerp(c3, sstep(0, .55, t)).lerp(c2, sstep(.45, 1, t)).multiplyScalar(on * (1.75 + t * .9)); col.r += dark.r; col.g += dark.g; col.b += dark.b; } else col.copy(dark); im.setColorAt(i * SEGS + j, col); } const d = Math.min(SEGS + .4, pk + .35) * st; x.set(-ny, nx, 0); y.set(nx, ny, 0); place(cap, i, P.set(px + nx * d, py + ny * d, 0), x, y, z, .8); cap.setColorAt(i, col.setRGB(1.7, 1.74, 1.85)); }); im.instanceColor.needsUpdate = cap.instanceColor.needsUpdate = cap.instanceMatrix.needsUpdate = true;
      if (!hit) return; const e = Math.exp(-fract(p * bt) * 6); hit.squash(-.035 * e); hit.push(0, 0, .05 * e); for (const sx of [-.32, .32]) { hit.light(C1.set(sx * c.W, -hy, .1), c1, .34, .35 + .9 * e); hit.light(C1.set(sx * c.W, hy, .1), c2, .3, .3 + .4 * e); } };
    upd(0, 1, 10); return {o: g, update: upd, ext: [hx + SEGS * st, hy + SEGS * st]};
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
    const HC = hot.emissive, HP = V3(); return {o: g, update: (p, k, D, hit) => { L.forEach(([o, sp], i) => { o.rotation.z = TAU * sp * k * p + (sp ? .12 * Math.sin(TAU * (3 * k * p + i * .2)) : 0); }); const u = .5 - .5 * Math.cos(TAU * 2 * k * p); scan.position.y = lerp(-Y, Y, u); br.scale.setScalar(1 + .025 * Math.pow(Math.max(0, Math.sin(TAU * 4 * k * p)), 6)); if (hit) for (const q of [-.36, 0, .36]) hit.light(HP.set(q * c.W, scan.position.y, c.D / 2 + .05), HC, .17, .55); }, ext: [Math.max(c.W / 2 + .12, R0 * 1.02), Math.max(c.H / 2 + .12, R0 * 1.0)]};
  },
  lasers(c, a) {
    /* four moving heads that swing fans of light through the haze behind the logo; two single beams from above sweep over the front of the letters */
    const g = new THREE.Group(), s = c.S * size(a, .7, .7), len = Math.max(c.W, 1.8) * 1.35, pal = (c.glowSet || c.two ? [c.glow('#fff')] : ['#00ff6a', '#1e8bff', '#ff1f9c']).map(k => { const C = new THREE.Color(k), m = Math.max(C.r, C.g, C.b); return C.multiplyScalar(1 / m); }), n = 6, v = c.v, vp = v && v.place, R = rnd(vp ? 1 + (v.r() * 999 | 0) : 3), y0 = -c.H / 2 - .20 * s, F = [], U = {uP: {value: 0}, uB: {value: 1}};
    const beam = (k, w) => { const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {uC: {value: pal[k % pal.length]}, uP: U.uP, uB: U.uB, uS: {value: R() * 9}, uL: {value: len}, uW: {value: w}, uA: {value: 1}},
      vertexShader: 'uniform float uL,uW;varying vec2 vQ;void main(){vQ=uv;vec3 o=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz,d=(modelViewMatrix*vec4(0.,1.,0.,0.)).xyz,c=o+d*uv.y*uL,sd=normalize(cross(d,vec3(0.,0.,1.)));c+=sd*(uv.x-.5)*uW*(.55+uv.y*1.5);gl_Position=projectionMatrix*vec4(c,1.);}',
      fragmentShader: `uniform vec3 uC;uniform float uP,uB,uS,uA;varying vec2 vQ;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(vec2(mod(i.x,P),i.y)),h(vec2(mod(i.x+1.,P),i.y)),f.x),mix(h(vec2(mod(i.x,P),i.y+1.)),h(vec2(mod(i.x+1.,P),i.y+1.)),f.x),f.y);}
void main(){float d=abs(vQ.x-.5)*2.,e=max(0.,1.-d),w=mix(.10,.05,vQ.y),core=smoothstep(w,0.,d),halo=pow(e,3.2),hz=.45+.9*n(vec2(vQ.y*7.-uP*8.,uS),8.)*n(vec2(vQ.y*17.-uP*24.,uS+3.),24.)*1.6,f=pow(1.-vQ.y,.85)*smoothstep(0.,.015,vQ.y);gl_FragColor=vec4((uC*halo*.55*hz+uC*core*1.15+vec3(.75)*core*core*core*smoothstep(.75,0.,vQ.y))*f*uA*uB,1.);}`}), q = new THREE.Mesh(BEAM || (BEAM = new THREE.PlaneGeometry(1, 1, 1, 12)), m); m.name = 'Laser'; q.renderOrder = 5; q.frustumCulled = false; return q; };
    /* the lamp: a yoke and a round head with a glass front */
    const bk = c.metal('black', .32), lathe = p => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0] * s, q[1] * s)), 28), head = lathe([[0, -.075], [.04, -.072], [.058, -.05], [.062, .02], [.066, .03], [.066, .055], [.054, .06], [.05, .046], [0, .046]]), base = lathe([[0, 0], [.075, 0], [.08, .01], [.08, .035], [.06, .045], [0, .045]]), arm = new THREE.BoxGeometry(.012 * s, .11 * s, .05 * s), glass = new THREE.CircleGeometry(.05 * s, 24); glass.rotateX(-Math.PI / 2); glass.translate(0, .048 * s, 0);
    const xs = vp ? [-.46, -.16, .16, .46].map(q => q + (R() - .5) * .1) : [-.46, -.17, .17, .46];
    xs.forEach((x, i) => { const o = new THREE.Group(), y = new THREE.Group(); o.position.set(x * c.W, y0, -c.D / 2 - .26 * s); const b = new THREE.Mesh(base, bk); o.add(b); for (const e of [-1, 1]) { const q = new THREE.Mesh(arm, bk); q.position.set(e * .074 * s, .09 * s, 0); o.add(q); } y.position.y = .13 * s; const col = pal[i % pal.length]; y.add(new THREE.Mesh(head, bk), new THREE.Mesh(glass, new THREE.MeshBasicMaterial({color: col.clone().multiplyScalar(2.2)})));
      const L = []; for (let j = 0; j < n; j++) { const q = beam(i, .085 * s); q.position.y = .05 * s; y.add(q); L.push([q, j / (n - 1) - .5]); } o.add(y); g.add(o); F.push({y, L, x, i, col}); });
    const top = [-1, 1].map((sd, i) => { const q = beam(i + 1, .07 * s); q.position.set(sd * c.W * .42, c.H / 2 + .5 * s, c.D / 2 + .55 * s); q.material.uniforms.uL.value = len * .9; g.add(q); return [q, sd, pal[(i + 1) % pal.length]]; }), P = V3(), Y = V3(0, 1, 0), O = V3();
    return {o: g, update: (p, k, D, hit) => { U.uP.value = p; const bt = Math.max(1, Math.round((c.beats || 20) / 2)), e = fract(p * bt);
      F.forEach(f => { const w = Math.sin(TAU * (k * p + f.i * .25)), op = .18 + .82 * Math.pow(.5 + .5 * Math.sin(TAU * (2 * k * p + f.i * .13)), 1.3); f.y.rotation.set(-.10 + .16 * Math.sin(TAU * (2 * k * p + f.i * .3)), 0, -f.x * .55 + .42 * w); f.L.forEach(([q, u]) => { q.rotation.z = -u * 1.15 * op; q.material.uniforms.uA.value = .62 + .6 * Math.exp(-fract(p * bt + f.i * .25) * 4); }); });
      top.forEach(([q, sd, C], i) => { P.set(c.W * .46 * Math.sin(TAU * (k * p + i * .5) + .4), c.H * .22 * Math.sin(TAU * (2 * k * p + i * .3)), c.D / 2); q.quaternion.setFromUnitVectors(Y, O.copy(P).sub(q.position).normalize()); q.material.uniforms.uL.value = P.distanceTo(q.position) + .02; q.material.uniforms.uA.value = .95; if (hit) { hit.light(P.clone().setZ(c.D / 2 + .07), C, .20, 2.2); hit.heat(P, .035, .25); } });
      if (hit) F.forEach((f, i) => { if (i % 2 === 0) hit.light(O.set(f.x * c.W, y0 + .12, .15), f.col, .5, .45 + .5 * Math.exp(-e * 4)); }); }, ext: [c.W / 2 + .30, c.H / 2 + .5]};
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
Object.assign(B, cuteCoils({makePath, wrapPath, LiveTube, place, size, neon, glints, starGeo, detail, outline, partGroup, PARTS, canvasOf, tile, rnd}), festCoils({wrapPath, place, size, glints, detail, sparks, rnd}));
export function buildAura(id, amt, c, opt = {}) {
  const v = makeVar(id, opt); if (v) amt = clamp(amt * v.size, .05, 1.4);
  const mats = {}; c = {...c, v, S: clamp(c.H * .55 + .42, .55, 1.25), glowSet: !!c.glowCol, two: !!c.sideCol};
  c.glow = def => c.glowCol || c.sideCol || def;
  c.metal = (def, rough, vc) => { const id = c.metalId === 'auto' ? def : c.metalId, k = id + (rough || '') + (vc ? 'v' : ''); if (mats[k]) return mats[k]; const [col, r] = METAL[id] || [c.logoCol || '#eef0f5', .12]; const m = new THREE.MeshPhysicalMaterial({color: col, metalness: 1, roughness: rough ?? r, clearcoat: .5, clearcoatRoughness: .06, envMapIntensity: 1.25, emissive: col, emissiveIntensity: vc ? 0 : .02, vertexColors: !!vc}); if (id === 'logo' && c.logoMat) { m.roughness = c.logoMat.rough; m.metalness = c.logoMat.metal; m.clearcoat = c.logoMat.shine; } m.name = 'Aura ' + id;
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
  return {group: g, draw: o.draw, still: !!o.still, own: inner.userData.own || [], ext: [E[0] * (v.outer === 'none' ? 1 : 1.05), E[1] * (v.outer === 'none' ? 1 : 1.05)], update: (p, n, D, hit) => {
    const live = ['flames', 'lightning', 'eq'].includes(id), s = Math.sin(TAU * n * p); o.update(live ? p : warp(p, n), n * v.k, D, hit);
    if (v.outer === 'breathe') wrap.scale.setScalar(1 + .035 * kz * (1 - Math.cos(TAU * 2 * n * p)) / 2); else if (v.outer === 'bob') wrap.position.y = .05 * kz * s; else if (v.outer === 'sway') { wrap.rotation.z = .045 * kz * s; wrap.position.x = .03 * kz * Math.sin(TAU * n * p + 1); }
  }};
}

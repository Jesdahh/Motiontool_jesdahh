/* Coils and aura for Logo 3D: chains, a snake, thorns, wings, a crown and more, made to wrap or frame the logo.
   Everything is modelled here from simple maths (no downloaded models), so the site stays static.
   Each builder returns {group, update(p, n), ext, still}: p is the position in the loop (0..1), n whole cycles per
   loop, ext how far the object reaches from the middle (so the camera makes room), and still = true when the shape
   itself changes from frame to frame (Blender gets those as one frozen pose). */
import * as THREE from 'three';
import { mergeGeometries } from './BufferGeometryUtils.js';

const TAU = Math.PI * 2, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = seed => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export const AURA_GROUPS = [
  ['Chains and wraps', [['chain', 'Chain'], ['cuban', 'Cuban Link'], ['snake', 'Snake'], ['thorns', 'Thorns + Roses'], ['barbed', 'Barbed Wire'], ['ribbon', 'Liquid Metal']]],
  ['Around the logo', [['wings', 'Wings'], ['swords', 'Crossed Swords'], ['crown', 'Crown'], ['fangs', 'Fangs'], ['spikes', 'Tribal Spikes'], ['stars', 'Chrome Stars']]],
  ['Light and energy', [['lightning', 'Lightning'], ['flames', 'Flames'], ['rings', 'Rings'], ['halo', 'Halo']]],
];
export const AURA_METALS = [['auto', 'Natural'], ['silver', 'Silver'], ['gold', 'Gold'], ['black', 'Black chrome'], ['logo', 'Same as logo']];
const METAL = {silver: ['#eef0f5', .1], gold: ['#ffc65c', .14], black: ['#3a3c46', .12]};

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
  const X = c.W / 2 + m * .6, K = Math.max(1, turns || clamp(Math.round(c.W / c.H * .95), 2, 5)), pw = v => Math.sign(v) * Math.pow(Math.abs(v), .55);
  return makePath(t => {
    const th = TAU * K * t + ph, C = Math.cos(th), Sn = Math.sin(th), mm = m * (1.25 + .45 * Math.sin(TAU * t));
    return V3(-X * Math.asin(.95 * Math.cos(TAU * t)) / Math.asin(.95), pw(C) * (c.H / 2 + mm) - sag * (1 - Math.abs(C)), pw(Sn) * (c.D / 2 + mm));
  }, p => V3(0, p.y / Math.pow(c.H / 2 + m, 2) * .15, p.z / Math.pow(c.D / 2 + m, 2)).add(V3(0, 1e-4, 1e-4)));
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
    const s = c.S * (.75 + a * .75), w = .0135 * s, r = .033 * s, half = .026 * s, m = r + w + .02, P = wrapPath(c, m, 0, c.H * .1, 1.9);
    let n = Math.round(P.len / (2 * (half + r) - 2 * w)); n = Math.max(12, n - n % 2);
    const im = new THREE.InstancedMesh(linkGeo(half, r, w), c.metal('silver'), n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, y = V3(), z = V3(), K = Math.SQRT1_2;
    const set = q => { const sh = q * 2 * Math.max(2, Math.round(n / 24)); for (let i = 0; i < n; i++) { P.at((i + sh) / n, F); const e = i % 2 ? -K : K; y.copy(F.n).multiplyScalar(K).addScaledVector(F.b, e); z.crossVectors(F.t, y); place(im, i, F.p, F.t, y, z); } im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; };
    set(0); return {o: im, update: (p, k) => set(fract(p * k)), still: 1, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
  },
  cuban(c, a) {
    /* a heavy necklace: hangs in front of the logo and closes behind it */
    const s = c.S * (.8 + a * .7), w = .026 * s, r = .052 * s, half = .03 * s, X = c.W / 2 + .16 * s, drop = c.H / 2 + .2 * s + c.W * .07, Z = c.D / 2 + .16 * s;
    const P = makePath(t => { const th = TAU * t, x = Math.sin(th), f = Math.cos(th); return V3(X * x, f > 0 ? -drop * Math.pow(f, .62) + c.H * .22 * (1 - f) : c.H * .22 + .12 * s * -f, Z * Math.sign(f) * Math.pow(Math.abs(f), .6)); }, p => V3(p.x * .25, p.y * .6 - .1, p.z * 3 + 1e-3));
    const pitch = (half + r) * 1.02, n = Math.round(P.len / pitch), im = new THREE.InstancedMesh(linkGeo(half, r, w, 1.5, 40, 12), c.metal('gold'), n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, x = V3(), y = V3(), z = V3(), ca = Math.cos(.62), sa = Math.sin(.62);
    const set = q => { for (let i = 0; i < n; i++) { P.at((i + q * Math.max(1, Math.round(n / 14))) / n, F); /* every link leans the same way and lies across its neighbour */ x.copy(F.t).multiplyScalar(ca).addScaledVector(F.n, sa * .62).addScaledVector(F.b, sa * .5).normalize(); z.copy(F.n).addScaledVector(x, -F.n.dot(x)).normalize(); y.crossVectors(z, x); place(im, i, F.p, x, y, z); } im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; };
    set(0); return {o: im, update: (p, k) => set(fract(p * k)), still: 1, ext: [X + r, drop + r * 1.5]};
  },
  snake(c, a) {
    const s = c.S * (.75 + a * .7), rad = .062 * s, m = rad * 1.25 + .02, P = wrapPath(c, m, clamp(Math.round(c.W / c.H * .6), 1, 4), 0, 1.9), L = clamp(7.5 / P.len, .4, .72), g = new THREE.Group(), nat = c.metalId === 'auto';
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
    const s = c.S * (.75 + a * .7), rad = .021 * s, m = rad + .035, P = wrapPath(c, m, 0, 0, 1.1), g = new THREE.Group(), nat = c.metalId === 'auto', R = rnd(7);
    const stem = nat ? new THREE.MeshPhysicalMaterial({color: '#27502a', roughness: .5, metalness: .1, clearcoat: .4}) : c.metal('black'), T = new LiveTube(900, 9); T.len = P.len;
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
      }, 12, 12));
    }
    const rose = mergeGeometries(petals); petals.forEach(q => q.dispose());
    const rM = nat ? new THREE.MeshPhysicalMaterial({color: '#c30f26', roughness: .42, sheen: 1, sheenColor: new THREE.Color('#ff7a86'), sheenRoughness: .4, side: THREE.DoubleSide}) : c.metal('silver'); rM.side = THREE.DoubleSide;
    const leaf = bladeGeo(1, u => .3 * Math.pow(Math.sin(Math.PI * Math.pow(u, .8)), .8) + .002, () => .02, () => 0, u => .18 * u * u, 14), lM = nat ? new THREE.MeshPhysicalMaterial({color: '#2f6b31', roughness: .45, clearcoat: .4, side: THREE.DoubleSide}) : stem;
    const nr = clamp(Math.round(c.W / c.H * 1.3), 3, 6), ri = new THREE.InstancedMesh(rose, rM, nr), li = new THREE.InstancedMesh(leaf, lM, nr * 3), rs = .15 * s;
    /* roses sit where the vine runs along the top, bottom and ends, so the letters stay readable */
    const spots = []; for (let i = 0; i < 400; i++) { P.at(i / 400, F); spots.push([Math.abs(F.p.y) / (c.H / 2) + .55 * Math.abs(F.p.x) / (c.W / 2) + (F.p.z > 0 ? .1 : 0), i / 400, F.p.clone()]); } spots.sort((q, w) => w[0] - q[0]);
    const pick = []; for (const q of spots) { if (pick.every(w => w[2].distanceTo(q[2]) > Math.max(c.W / nr * .85, rs * 2.6))) pick.push(q); if (pick.length >= nr) break; }
    pick.forEach((q, i) => { P.at(q[1], F); y.set(F.p.x / c.W * .5, Math.sign(F.p.y) * .22, 1).normalize(); x.set(1, 0, 0).addScaledVector(y, -y.x).normalize(); z.crossVectors(x, y); const pp = F.p.clone(); pp.z = Math.max(pp.z, c.D * .3) + rad * 2.6; place(ri, i, pp, x, y, z, rs * (.85 + R() * .35)); for (let j = 0; j < 3; j++) { const an = j * 2.1 + R() + i, d = x.clone().multiplyScalar(Math.cos(an)).addScaledVector(z, Math.sin(an)), e = V3().crossVectors(y, d); place(li, i * 3 + j, pp, d, e, y, rs * 1.75); } });
    for (let i = pick.length; i < nr; i++) { place(ri, i, V3(), V3(), V3(), V3()); for (let j = 0; j < 3; j++) place(li, i * 3 + j, V3(), V3(), V3(), V3()); }
    g.add(ri, li);
    return {o: g, update: (p, k) => { g.rotation.x = .02 * Math.sin(TAU * k * p); g.position.y = .008 * Math.sin(TAU * k * p + 1); }, ext: [c.W / 2 + m * 2 + rs * .6, c.H / 2 + m * 2 + rs]};
  },
  barbed(c, a) {
    const s = c.S * (.75 + a * .75), w = .0095 * s, m = .06 * s, P = wrapPath(c, m, 0, c.H * .05, 2), g = new THREE.Group(), steel = c.metal('silver', .26), tw = Math.round(P.len / (.13 * s));
    const st = [0, 1].map(() => { const t = new LiveTube(1500, 6); t.len = P.len; const q = new THREE.Mesh(t.geo, steel); q.frustumCulled = false; g.add(q); return t; });
    const coil = new THREE.CatmullRomCurve3(Array.from({length: 40}, (_, i) => { const u = i / 39, q = u * TAU * 2.6; return V3((u - .5) * w * 7, Math.cos(q) * w * 2.7, Math.sin(q) * w * 2.7); }));
    const parts = [new THREE.TubeGeometry(coil, 60, w * .95, 6)];
    for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + .5, d = V3((i % 2 ? 1 : -1) * .42, Math.cos(q), Math.sin(q)).normalize(), k = new THREE.CylinderGeometry(w * .12, w * .95, w * 10, 7, 1); k.translate(0, w * 6.4, 0); k.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d)); k.translate((i % 2 ? 1 : -1) * w * 2.4, 0, 0); parts.push(k); }
    const barb = mergeGeometries(parts.map(q => { const o = q.toNonIndexed(); q.dispose(); return o; })), n = Math.round(P.len / (.24 * s)), im = new THREE.InstancedMesh(barb, steel, n), F = {p: V3(), t: V3(), n: V3(), b: V3()}, y = V3(), z = V3();
    const set = q => {
      const sh = q * Math.max(1, Math.round(n / 12)) / n;
      st.forEach((t, j) => t.set((u, o) => { P.at(u + sh, o); const e = TAU * tw * u + j * Math.PI; o.p.addScaledVector(o.n, Math.cos(e) * w * 1.02).addScaledVector(o.b, Math.sin(e) * w * 1.02); return o; }, () => [w, w]));
      for (let i = 0; i < n; i++) { P.at(i / n + sh, F); const e = i * 1.9; y.copy(F.n).multiplyScalar(Math.cos(e)).addScaledVector(F.b, Math.sin(e)); z.crossVectors(F.t, y); place(im, i, F.p, F.t, y, z); } im.instanceMatrix.needsUpdate = true; im.boundingSphere = null;
    };
    g.add(im); set(0); return {o: g, update: (p, k) => set(fract(p * k)), still: 1, ext: [c.W / 2 + m * 2, c.H / 2 + m * 2]};
  },
  ribbon(c, a) {
    /* two streams of liquid metal that circle the logo, thick and thin, with drops breaking off */
    const g = new THREE.Group(), s = c.S * (.7 + a * .7), mt = c.metal('silver', .04), R0 = Math.max(c.W, c.H * 1.4) * .5 + .14, U = [];
    for (let k = 0; k < 2; k++) {
      const til = Math.asin(Math.min(.9, (c.H / 2 + .1 * s) / R0)) * (k ? -1 : 1), Rr = R0 * (1 + k * .07), Rz = Math.max(c.D / 2 + .5, R0 * .62), e = new THREE.Euler(til * R0 / Rz * .82, 0, k ? -.07 : .07), arc = .74, T = new LiveTube(190, 18);
      T.len = Rr * TAU * arc; const me = new THREE.Mesh(T.geo, mt); me.frustumCulled = false; g.add(me);
      const at = u => V3(Math.cos(TAU * u) * Rr, .05 * s * Math.sin(TAU * 3 * u + k), Math.sin(TAU * u) * Rz).applyEuler(e), drops = [0, 1, 2, 3].map(i => { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), mt); g.add(d); return [d, i]; });
      U.push((q, p) => {
        const o0 = (k ? -q : q) + k * .4, dir = k ? -1 : 1;
        T.set((v, o) => { const u = o0 + dir * (v - 1) * arc; o.p.copy(at(u)); o.t.copy(at(u + dir * .002)).sub(o.p).normalize(); o.n.set(0, 1, 0).applyEuler(e); o.n.addScaledVector(o.t, -o.n.dot(o.t)).normalize(); o.b.crossVectors(o.t, o.n); return o; },
          v => { const r = .078 * s * Math.pow(Math.sin(Math.PI * Math.pow(v, 1.6)), .55) * (1 + .42 * Math.sin(TAU * (3 * v - 2 * p) + k * 2) * Math.sin(Math.PI * v)) + 1e-4; return [r * .82, r * 1.18]; });
        for (const [d, i] of drops) { d.position.copy(at(o0 + dir * (.018 + .03 * i + .006 * Math.sin(TAU * (p + i * .3))))); d.scale.setScalar(.042 * s * Math.pow(.74, i) * (1 + .15 * Math.sin(TAU * (2 * p + i * .4)))); }
      });
    }
    const set = (q, p) => U.forEach(f => f(q, p)); set(0, 0); return {o: g, update: (p, k) => set(fract(p * k), p), still: 1, ext: [R0 * 1.09, c.H / 2 + .22 * s]};
  },
  wings(c, a) {
    /* three rows of blade feathers on a bent arm; the tips follow a little later than the shoulder */
    const g = new THREE.Group(), mt = c.metal('silver'), sp = c.S * (.85 + a * .75) * clamp(c.H * 1.3, .85, 1.5) * clamp(.3 + c.W * .6, .5, 1), F = [];
    const feather = bladeGeo(1, u => .085 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u * .97 + .015, 0, 1), .62)), .7) + .001, u => .024 * (1 - u * .7), u => -.2 * u * u, u => .05 * u * u, 22);
    const bone = pts => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .03, 12);
    for (const sd of [-1, 1]) {
      const root = new THREE.Group(), w = new THREE.Group(); root.position.set(sd * c.W * .4, -c.H * .06, -c.D / 2 - .04); root.scale.set(sd * sp, sp, sp); root.add(w);
      const arm = [V3(-.1, -.08, 0), V3(.16, .42, .01), V3(.46, .72, .02), V3(.84, .84, 0)], cv = new THREE.CatmullRomCurve3(arm); w.add(new THREE.Mesh(bone(arm), mt));
      for (const q of [[.0, .042], [.33, .05], [.66, .046], [1, .034]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(q[1], 16, 12), mt); b.position.copy(cv.getPoint(q[0])); w.add(b); }
      [[13, .95, 0, -1.75, .42], [12, .66, .03, -1.78, .28], [10, .4, .055, -1.75, .2]].forEach(([n, len, dz, a0, a1], row) => { for (let i = 0; i < n; i++) { const u = (i + .5) / n, me = new THREE.Mesh(feather, mt); me.position.copy(cv.getPoint(.05 + u * .95)); me.position.z += dz - i * .0035; const l = len * (.62 + .5 * u); me.scale.set(l, 1.15 + .3 * len + (row ? .3 : 0), 1); me.userData = {a: lerp(a0, a1, Math.pow(u, 1.25)), u, row}; w.add(me); F.push(me); } });
      g.add(root); root.userData.w = w; root.userData.sd = sd;
    }
    return {o: g, update: (p, k) => { const n = 2 * k; g.children.forEach(r => { const f = Math.sin(TAU * n * p); r.userData.w.rotation.set(.05 * f, -.3 - .24 * f, .1 * f - .04); }); F.forEach(m => { const d = Math.sin(TAU * (n * p - .06 - m.userData.u * .13)); m.rotation.set(.12 * m.userData.row, 0, m.userData.a + .11 * d * (.4 + m.userData.u)); }); }, ext: [c.W * .4 + sp * 1.68, Math.max(sp * 1.36, c.H / 2)]};
  },
  swords(c, a) {
    const g = new THREE.Group(), s = c.S * (.8 + a * .5), up = c.H + .95 * s, wd = clamp(c.W * .82, up * .75, up * 2), len = Math.hypot(up, wd), st = c.metal('silver', .08), hi = c.metalId === 'auto' ? c.metal('gold') : st, grip = new THREE.MeshPhysicalMaterial({color: '#2a1512', roughness: .55, clearcoat: .3}), gem = new THREE.MeshPhysicalMaterial({color: c.glow('#d0142c'), emissive: c.glow('#d0142c'), emissiveIntensity: .7, roughness: .05, clearcoat: 1}), w = .066 * s;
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
    const an = Math.atan2(up, wd);
    return {o: g, update: (p, k) => { const u = fract(p * 2 * k), hit = u < .3 ? sstep(0, .3, u) : u < .36 ? 1 - (u - .3) / .06 : -.12 * Math.exp(-(u - .36) * 14) * Math.cos((u - .36) * 60); g.children.forEach(o => { o.rotation.z = -Math.PI / 2 + o.userData.sd * (Math.PI / 2 - an + .13 * hit); }); g.position.y = .012 * Math.sin(TAU * k * p); }, ext: [Math.max(c.W / 2, Math.cos(an) * len * .56), Math.sin(an + .13) * len * .54 + .06]};
  },
  crown(c, a) {
    const g = new THREE.Group(), R = clamp(c.W * .13, .17, .42) * (.75 + a * .55), gold = c.metal('gold', .24), P = 7, hgt = R * 1.28, sh = u => { const t = Math.abs(fract(u * P) * 2 - 1); return .44 + .56 * Math.pow(t, 1.7); }, rr = (u, y) => R * (1 + .24 * Math.pow(y, 1.5));
    const shell = (d, fl) => surf((u, v) => { const y = v * sh(u), r = rr(u, y) - d; return V3(Math.cos(TAU * u) * r, y * hgt, Math.sin(TAU * u) * r); }, P * 28, 10, fl), th = R * .06, rim = surf((u, v) => { const y = sh(u), r = rr(u, y) - v * th; return V3(Math.cos(TAU * u) * r, y * hgt, Math.sin(TAU * u) * r); }, P * 28, 1, true);
    g.add(new THREE.Mesh(mergeGeometries([shell(0, false), shell(th, true), rim]), gold));
    for (const [y, t] of [[.02, .075], [.3, .05]]) { const o = new THREE.Mesh(new THREE.TorusGeometry(rr(0, y) + R * .01, R * t, 14, 90), gold); o.rotation.x = Math.PI / 2; o.position.y = y * hgt; g.add(o); }
    const col = c.glowSet ? [c.glow('#fff')] : ['#e0112b', '#1257ff', '#0fb35a'], gm = col.map(q => new THREE.MeshPhysicalMaterial({color: q, emissive: q, emissiveIntensity: .55, roughness: .04, clearcoat: 1, metalness: .1})), ball = new THREE.SphereGeometry(R * .115, 20, 14), oct = new THREE.OctahedronGeometry(R * .13, 2), bead = new THREE.SphereGeometry(R * .042, 12, 8);
    for (let i = 0; i < P; i++) { const u = i / P, an = TAU * u, r = rr(u, 1), b = new THREE.Mesh(ball, gold); b.position.set(Math.cos(an) * r, hgt * 1.05, Math.sin(an) * r); g.add(b); }
    for (let i = 0; i < P * 2; i++) { const an = TAU * i / (P * 2), r = rr(0, .16) + R * .015, e = new THREE.Mesh(i % 2 ? bead : oct, i % 2 ? gold : gm[(i / 2) % gm.length]); e.position.set(Math.cos(an) * r, hgt * .16, Math.sin(an) * r); if (!(i % 2)) e.scale.set(1, 1.15, 1); g.add(e); if (!(i % 2)) { const f = new THREE.Mesh(new THREE.TorusGeometry(R * .13, R * .024, 8, 24), gold); f.position.copy(e.position).multiplyScalar(1); f.lookAt(e.position.x * 3, e.position.y, e.position.z * 3); f.scale.y = 1.15; g.add(f); } }
    const velvet = new THREE.Mesh(new THREE.SphereGeometry(R * .93, 32, 16, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({color: c.metalId === 'auto' ? '#6b0f22' : '#141417', roughness: .85, sheen: 1, sheenColor: new THREE.Color('#ff8095'), sheenRoughness: .5})); velvet.scale.y = .72; velvet.position.y = hgt * .05; g.add(velvet);
    const o = new THREE.Group(), y0 = c.H / 2 + .07; g.rotation.y = .2; o.add(g); o.position.y = y0; return {o, update: (p, k) => { g.rotation.y = TAU * k * p; o.position.y = y0 + .035 * (1 + Math.sin(TAU * 2 * k * p)); o.rotation.set(.2, 0, -.07 + .03 * Math.sin(TAU * k * p)); }, ext: [c.W / 2, y0 + hgt * 1.25 + .07]};
  },
  fangs(c, a) {
    /* a metal jaw that frames the logo and bites */
    const g = new THREE.Group(), mt = c.metal('silver'), s = c.S * (.8 + a * .6), rx = c.W / 2 + .2 * s, ry = c.H / 2 + .33 * s, R = rnd(3), parts = {t: [], b: []};
    const tooth = (l, w) => surf((u, v) => { const q = v * TAU, k = Math.pow(1 - u, .62), pinch = 1 + .16 * Math.sin(Math.PI * clamp(u * 2.4, 0, 1)); return V3(Math.sin(q) * w * k * pinch, u * l, Math.cos(q) * w * .72 * k * pinch + .16 * l * u * u); }, 16, 16, false);
    for (const [id, sg] of [['t', 1], ['b', -1]]) {
      const n = clamp(Math.round(rx * 2 / (.16 * s)), 9, 19) | 1, j = new THREE.Group(), pt = []; let gm = [];
      for (let i = 0; i <= 60; i++) { const an = lerp(.2, Math.PI - .2, i / 60); pt.push(V3(Math.cos(an) * rx, sg * ry * Math.pow(Math.sin(an), .55), .05 * Math.sin(an))); }
      const cv = new THREE.CatmullRomCurve3(pt), gum = new LiveTube(260, 14); gum.len = cv.getLength();
      gum.set((u, o) => { cv.getPointAt(u, o.p); cv.getTangentAt(u, o.t); o.n.set(0, 0, 1); o.b.crossVectors(o.t, o.n).normalize(); return o; }, u => { const e = Math.pow(Math.sin(Math.PI * clamp(u, .004, .996)), .3), k = .85 + .22 * Math.abs(Math.cos(Math.PI * n * u)); return [.062 * s * e * k, .05 * s * e * k]; }); gm.push(gum.geo);
      for (let i = 0; i < n; i++) { const u = (i + .5) / n, m = Math.abs(i - (n - 1) / 2), can = Math.abs(m - Math.round(n * .22)) < .5, l = (can ? .31 : .16 + .04 * R()) * s * (m > n * .4 ? .75 : 1), p = cv.getPointAt(u), t = tooth(l, (can ? .078 : .064) * s), d = V3(-p.x / rx * .5, -sg, 0).normalize(); t.applyMatrix4(new THREE.Matrix4().makeBasis(V3(-d.y * -sg, d.x * -sg, 0).multiplyScalar(1), d, V3(0, 0, -1).multiplyScalar(-1))); t.translate(p.x + d.x * .02, p.y + d.y * .02, p.z); gm.push(t); }
      gm = gm.map(q => { const o = q.toNonIndexed(); q.dispose(); return o; }); const all = mergeGeometries(gm), me = new THREE.Mesh(all, mt.clone()); me.material.side = THREE.DoubleSide; j.add(me); j.userData.sg = sg; g.add(j); parts[id] = j;
    }
    return {o: g, update: (p, k) => { const u = fract(p * 2 * k), open = u < .55 ? sstep(0, .55, u) : u < .64 ? 1 - Math.pow((u - .55) / .09, 2) : .1 * Math.exp(-(u - .64) * 16) * Math.abs(Math.cos((u - .64) * 40)); g.children.forEach(j => { j.position.y = j.userData.sg * .12 * s * open; j.rotation.x = j.userData.sg * -.12 * open; }); }, ext: [rx + .06 * s, ry + .2 * s]};
  },
  spikes(c, a) {
    /* curved blades that grow out from behind the logo, mirrored left and right like a tribal tattoo */
    const g = new THREE.Group(), mt = c.metal('silver', .14), s = c.S * (.65 + a * .7), R = rnd(11), all = []; let ex = 0, ey = 0;
    const row = clamp(Math.round(c.W / c.H * 1.6), 3, 7);
    for (let i = 0; i < row; i++) for (const up of [1, -1]) {
      const u = (i + .5) / row, x0 = u * c.W * .47, an = up * lerp(1.42, .16, Math.pow(u, .85)) + (R() - .5) * .16, l = s * (.34 + .34 * Math.pow(u, 2) + .2 * (i % 2) + R() * .08) + .1, w = s * (.066 + R() * .016), cur = (i % 2 ? 1 : -1) * up * l * .3;
      const one = (l2, w2, cu, ox, oy, a2, z) => { const ge = bladeGeo(l2, q => w2 * Math.pow(1 - q, .8) * (.45 + .55 * sstep(0, .2, q)) + 5e-4, q => .034 * s * (1 - q * .85), q => cu * q * q, () => 0, 26); ge.rotateZ(a2); ge.translate(ox, oy, z); return ge; };
      const y0 = up * c.H * .3 * (1 - u * .5), z = -c.D * .3 - .02 * (i % 3); const G = [one(l + c.H * .22, w, cur, x0, y0, an, z)];
      /* thorn branching off the main blade */
      const q = .5, bx = q * (l + c.H * .22), by = cur * q * q; G.push(one(l * .44, w * .62, -cur * .5, x0 + Math.cos(an) * bx - Math.sin(an) * by, y0 + Math.sin(an) * bx + Math.cos(an) * by, an - Math.sign(cur) * .75, z - .006));
      for (const sd of [1, -1]) { const o = new THREE.Group(), ge = mergeGeometries(G); if (sd < 0) { ge.scale(-1, 1, 1); const p = ge.attributes.position, nn = ge.attributes.normal, uv = ge.attributes.uv; for (let t = 0; t < p.count; t += 3) for (const at of [p, nn, uv]) { const n = at.itemSize; for (let e = 0; e < n; e++) { const v = at.array[(t + 1) * n + e]; at.array[(t + 1) * n + e] = at.array[(t + 2) * n + e]; at.array[(t + 2) * n + e] = v; } } }
        ge.computeBoundingBox(); ex = Math.max(ex, ge.boundingBox.max.x); ey = Math.max(ey, ge.boundingBox.max.y, -ge.boundingBox.min.y); ge.translate(-sd * x0, -y0, 0); o.position.set(sd * x0, y0, 0); o.add(new THREE.Mesh(ge, mt)); o.userData.ph = u; g.add(o); all.push(o); }
      G.forEach(q => q.dispose());
    }
    return {o: g, update: (p, k) => all.forEach(o => { const w = Math.sin(TAU * (2 * k * p - o.userData.ph * .7)); o.scale.setScalar(1 + .07 * w); o.rotation.z = .035 * w * Math.sign(o.position.x) * Math.sign(o.position.y); }), ext: [ex + .03, ey + .03]};
  },
  stars(c, a) {
    /* puffy four-point stars, big and small, that hang around the logo, turn and twinkle */
    const g = new THREE.Group(), mt = c.metal('silver', .06), s = c.S * (.7 + a * .7), R = rnd(21), n = 9 + Math.round(a * 7), X = c.W / 2 + .22 * s, Y = c.H / 2 + .2 * s;
    const face = z => surf((u, v) => { const t = v * TAU, ct = Math.cos(t), st = Math.sin(t), rr = 1 / Math.pow(Math.pow(Math.abs(ct), .64) + Math.pow(Math.abs(st), .64), 1 / .64), k = Math.pow(u, .9); return V3(ct * rr * k, st * rr * k, z * .3 * Math.pow(1 - Math.pow(u, 1.4), .75) * (.3 + .7 * Math.pow(rr, .4))); }, 16, 96, z < 0), geo = mergeGeometries([face(1), face(-1)]), L = [];
    for (let i = 0; i < n; i++) { const an = TAU * (i + .35 * R()) / n + .5, me = new THREE.Mesh(geo, mt), o = new THREE.Group(), sz = s * (i % 3 === 0 ? .25 : .085 + R() * .075), r = 1 + R() * .12; o.position.set(Math.cos(an) * X * r, Math.sin(an) * Y * r, (R() - .35) * (c.D + .5)); o.add(me); g.add(o); L.push({o, me, sz, ph: R(), sp: 1 + (R() * 2 | 0), y: o.position.y, x: o.position.x, sg: R() < .5 ? -1 : 1}); }
    return {o: g, update: (p, k) => L.forEach(q => { q.me.rotation.set(.35 * Math.sin(TAU * (k * p + q.ph * 2)), .95 * Math.sin(TAU * (q.sp * k * p + q.ph)), 0); q.o.rotation.z = .18 * Math.sin(TAU * (k * p + q.ph)); q.o.position.y = q.y + .045 * Math.sin(TAU * (k * p + q.ph)); q.me.scale.setScalar(q.sz * (1 + .18 * Math.sin(TAU * (2 * k * p + q.ph * 3)))); }), ext: [X * 1.12 + .14 * s, Y * 1.12 + .14 * s]};
  },
  lightning(c, a) {
    /* jagged arcs that jump round the outline; a new shape about twelve times a second */
    const g = new THREE.Group(), col = c.glow('#7fbcff'), s = c.S * (.7 + a * .6), n = 5 + Math.round(a * 6), PT = 32;
    const core = new THREE.MeshStandardMaterial({color: '#000000', emissive: new THREE.Color('#ffffff').lerp(new THREE.Color(col), .3), emissiveIntensity: 5}), hull = new THREE.MeshBasicMaterial({color: new THREE.Color(col).multiplyScalar(1.6), transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false});
    core.name = 'Lightning'; const A = Array.from({length: n * 2}, (_, i) => { const t = new LiveTube(PT * 2, 5), h = new LiveTube(PT * 2, 6); t.len = h.len = 1; const m1 = new THREE.Mesh(t.geo, core), m2 = new THREE.Mesh(h.geo, hull); m1.frustumCulled = m2.frustumCulled = false; g.add(m1, m2); return {t, h, m1, m2}; });
    const per = d => { const X = c.W / 2 + .1, Y = c.H / 2 + .09, L = 4 * (X + Y); d = fract(d) * L; if (d < 2 * X) return V3(-X + d, Y, 0); d -= 2 * X; if (d < 2 * Y) return V3(X, Y - d, 0); d -= 2 * Y; if (d < 2 * X) return V3(X - d, -Y, 0); return V3(-X, -Y + d - 2 * X, 0); };
    let last = -1;
    const jag = (r, A0, B0, amp) => { let q = [A0, B0]; for (let k = 0; k < 5; k++) { const o = [q[0]]; for (let i = 1; i < q.length; i++) { const m = q[i - 1].clone().lerp(q[i], .35 + r() * .3); m.x += (r() - .5) * amp; m.y += (r() - .5) * amp; m.z += (r() - .5) * amp; o.push(m, q[i]); } q = o; amp *= .58; } return q; };
    const draw = (o, q, w) => { const N = q.length - 1, fr = (u, f) => { const i = Math.min(N - 1, Math.floor(u * N)), k = u * N - i; f.p.lerpVectors(q[i], q[i + 1], k); f.t.subVectors(q[i + 1], q[i]).normalize(); f.n.set(0, 0, 1).addScaledVector(f.t, -f.t.z).normalize(); f.b.crossVectors(f.t, f.n); return f; }; o.t.set(fr, u => { const e = w * (1 - .75 * u) + 6e-4; return [e, e]; }); o.h.set(fr, u => { const e = w * 4.2 * (1 - .7 * u) + 1e-3; return [e, e]; }); };
    const set = (st, tot) => { const id = st % tot; if (id === last) return; last = id; for (let i = 0; i < n; i++) { const r = rnd(id * 131 + i * 977 + 5), main = A[i * 2], br = A[i * 2 + 1], on = r() < .72; main.m1.visible = main.m2.visible = br.m1.visible = br.m2.visible = on; if (!on) continue; const d = (i + r()) / n, sp = .09 + r() * .14, P0 = per(d), P1 = per(d + sp * (r() < .5 ? -1 : 1)), out = P0.clone().normalize().multiplyScalar(.02 + r() * .1); P0.add(out); P0.z = (r() - .3) * c.D; P1.z = (r() - .2) * (c.D + .1); const q = jag(r, P0, P1, .3 * s), w = .0075 * s * (.7 + r() * .7); draw(main, q, w); const k = 8 + (r() * 14 | 0), e = q[k].clone().add(V3(q[k].x / c.W, q[k].y / c.H * 1.2, .2).normalize().multiplyScalar((.12 + r() * .22) * s)); draw(br, jag(r, q[k].clone(), e, .13 * s), w * .6); } };
    set(0, 9); return {o: g, update: (p, k, D) => { const tot = Math.max(8, Math.round(D * 12)); set(Math.floor(fract(p + 1e-6) * tot), tot); }, still: 1, ext: [c.W / 2 + .22 * s, c.H / 2 + .24 * s]};
  },
  flames(c, a) {
    /* fire that rises from the shape of the logo itself: the outline is dragged upwards through moving noise */
    const m = c.mask(); if (!m) return null; const fire = !c.glowSet && !c.two, base = new THREE.Color(c.glow('#ff6a12')), hi = fire ? new THREE.Color('#ffd070') : base.clone().lerp(new THREE.Color('#fff'), .62), g = new THREE.Group();
    const px = .3, up = .5 + a * .55, tex = new THREE.CanvasTexture(m.canvas); tex.colorSpace = THREE.NoColorSpace; const w = m.w + px * 2, h = m.h + px * .4 + up;
    const mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {tM: {value: tex}, uP: {value: 0}, uK: {value: 1}, uA: {value: a}, uLow: {value: base}, uHigh: {value: hi}, uSize: {value: new THREE.Vector2(w, h)}, uLogo: {value: new THREE.Vector4(px, px * .4, m.w, m.h)}, uUp: {value: up}, uSeed: {value: 0}, uB: {value: 1}},
      vertexShader: 'varying vec2 vQ;uniform vec2 uSize;void main(){vQ=uv*uSize;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tM;uniform float uP,uK,uA,uUp,uSeed,uB;uniform vec3 uLow,uHigh;uniform vec2 uSize;uniform vec4 uLogo;varying vec2 vQ;
float h(vec2 p){p=fract(p*vec2(123.34,456.21)+uSeed);p+=dot(p,p+45.32);return fract(p.x*p.y);}
/* noise that repeats every P cells upwards, so scrolling by whole periods loops */
float n(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h(vec2(i.x,mod(i.y,P))),b=h(vec2(i.x+1.,mod(i.y,P))),c=h(vec2(i.x,mod(i.y+1.,P))),d=h(vec2(i.x+1.,mod(i.y+1.,P)));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float mk(vec2 q){vec2 u=(q-uLogo.xy)/uLogo.zw;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return texture2D(tM,u).r;}
void main(){
  float r1=uP*uK*12.,r2=uP*uK*24.;
  float a=n(vec2(vQ.x*3.2,vQ.y*2.2-r1),12.),b=n(vec2(vQ.x*7.5+3.,vQ.y*4.6-r2),24.),c=n(vec2(vQ.x*15.,vQ.y*8.-r2),24.);
  float wx=(a-.5)*.34+(b-.5)*.16,v=0.;
  float tall=uUp*(.3+.9*a)*(.7+.6*b),j=h(gl_FragCoord.xy*.013);
  for(int i=0;i<28;i++){float k=(float(i)+j)/28.;float s=mk(vQ-vec2(wx*k,k*tall));v=max(v,s*(1.-k));}
  float body=b*.55+c*.45,f=clamp(v*1.75-(1.25-v)*(1.05-body)*1.15,0.,1.);
  /* darker veins inside, brightest just above the letters */
  float heat=f*(.3+.6*v)*(.1+1.5*body);
  float edge=smoothstep(0.,.12,vQ.x)*smoothstep(0.,.12,uSize.x-vQ.x)*smoothstep(0.,.2,uSize.y-vQ.y);
  vec3 col=mix(uLow*vec3(.5,.28,.25),uLow,smoothstep(.02,.4,heat));col=mix(col,uHigh*1.15,smoothstep(.42,.95,heat));
  gl_FragColor=vec4(col*smoothstep(.02,.4,f)*edge*(.6+.5*uA)*uB,1.);
}`});
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); q.position.set(0, h / 2 - m.h / 2 - px * .4, -c.D / 2 - .03); q.renderOrder = 6; g.add(q);
    g.userData.own = [tex]; return {o: g, update: (p, k, D) => { const K = Math.max(1, Math.round(D * .14)); g.children.forEach(q => { q.material.uniforms.uP.value = p; q.material.uniforms.uK.value = K; }); }, ext: [c.W / 2 + .15, c.H / 2 + up * .62]};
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
export function buildAura(id, amt, c) {
  const mats = {}; c = {...c, S: clamp(c.H * .55 + .42, .55, 1.25), glowSet: !!c.glowCol, two: !!c.sideCol};
  c.glow = def => c.glowCol || c.sideCol || def;
  c.metal = (def, rough) => { const id = c.metalId === 'auto' ? def : c.metalId, k = id + (rough || ''); if (mats[k]) return mats[k]; const [col, r] = METAL[id] || [c.logoCol || '#eef0f5', .12]; const m = new THREE.MeshPhysicalMaterial({color: col, metalness: 1, roughness: rough ?? r, clearcoat: .5, clearcoatRoughness: .06, envMapIntensity: 1.25, emissive: col, emissiveIntensity: .06}); if (id === 'logo' && c.logoMat) { m.roughness = c.logoMat.rough; m.metalness = c.logoMat.metal; m.clearcoat = c.logoMat.shine; } m.name = 'Aura ' + id; return mats[k] = m; };
  const o = B[id](c, amt); if (!o) return null; const g = new THREE.Group(); g.add(o.o); o.update(0, 1, 10);
  g.traverse(q => { if (q.material && !q.material.name) q.material.name = 'Aura ' + id; });
  return {group: g, update: o.update, still: !!o.still, ext: o.ext, own: o.o.userData.own || []};
}

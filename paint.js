/* Colours and surfaces for the 3D logo: gradients, a picture as the logo's colour, detailed textures that are made
   in the browser (colour, height, roughness, metal and glow, like the maps in a 3D program), and texture files of your own. */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, fract = v => v - Math.floor(v), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hex = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h)); const v = m ? parseInt(m[1], 16) : 0x888888; return [v >> 16, v >> 8 & 255, v & 255]; };

/* ---------------------------------------------------------------- gradients */
/* name, [colour, place]…, type, angle */
export const GRADS = [
  ['sunset', 'Sunset', [['#ffd36b', 0], ['#ff5f6d', .5], ['#7b2ff7', 1]], 'straight', 90],
  ['neon', 'Neon', [['#ff2fb3', 0], ['#8b5cff', .5], ['#18d5ff', 1]], 'straight', 0],
  ['ocean', 'Ocean', [['#c9fbff', 0], ['#21b6ff', .45], ['#0b2a8f', 1]], 'straight', 90],
  ['fire', 'Fire', [['#fff3a0', 0], ['#ff9d1f', .35], ['#e5160c', .75], ['#4a0505', 1]], 'straight', 90],
  ['goldbar', 'Gold bar', [['#fff6cf', 0], ['#e9b33f', .42], ['#8a5410', .52], ['#ffe08a', .62], ['#a8701c', 1]], 'straight', 90],
  ['chromebar', 'Chrome bar', [['#ffffff', 0], ['#a9b6c8', .44], ['#1d222b', .5], ['#8d99aa', .6], ['#f6f9ff', 1]], 'straight', 90],
  ['rose', 'Rose gold', [['#ffe9df', 0], ['#eda48f', .5], ['#9c4a45', 1]], 'straight', 90],
  ['y2k', 'Y2K pastel', [['#ffb3e6', 0], ['#c9b8ff', .35], ['#a6ecff', .7], ['#eaffd0', 1]], 'liquid', 30],
  ['ice', 'Ice', [['#ffffff', 0], ['#a8e4ff', .5], ['#3a78ff', 1]], 'edge', 90],
  ['toxic', 'Toxic', [['#f3ff5a', 0], ['#39ff14', .45], ['#02502c', 1]], 'straight', 90],
  ['royal', 'Royal', [['#f2c8ff', 0], ['#a044ff', .5], ['#250a5e', 1]], 'straight', 90],
  ['rainbow', 'Rainbow', [['#ff4d5e', 0], ['#ffc53d', .25], ['#4be37a', .5], ['#3da9ff', .75], ['#b05cff', 1]], 'straight', 0],
  ['blood', 'Red rim', [['#ff2a2a', 0], ['#3b0206', .35], ['#0a0a0c', 1]], 'edge', 90],
  ['bluerim', 'Blue rim', [['#39a7ff', 0], ['#0a2a6b', .35], ['#07080d', 1]], 'edge', 90],
  ['hologram', 'Hologram', [['#8ff8ff', 0], ['#ff9df3', .3], ['#fff6a8', .55], ['#9dffc9', .78], ['#a7a4ff', 1]], 'liquid', 60],
  /* the colours heat leaves on titanium: straw, purple, blue */
  ['lotusg', 'Lotus', [['#ff5f9e', 0], ['#ffc2d8', .45], ['#fffaf2', 1]], 'straight', 90],
  ['riverg', 'River lights', [['#ffcf5a', 0], ['#ff7a3c', .3], ['#3a2a9c', .66], ['#06123f', 1]], 'straight', 90],
  ['burnt', 'Burnt titanium', [['#cbbfa6', 0], ['#d79a3e', .28], ['#9c3f86', .5], ['#3a3fd0', .7], ['#58b4ea', 1]], 'straight', 20],
  ['mono', 'Black to white', [['#ffffff', 0], ['#17181c', 1]], 'straight', 90],
];
export const gradCss = (stops, angle = 90) => `linear-gradient(${Math.round(angle + 90)}deg,${stops.map(s => [s.c ?? s[0], s.p ?? s[1]]).sort((a, b) => a[1] - b[1]).map(([c, p]) => `${/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888'} ${Math.round(p * 100)}%`).join(',')})`;
/* the colours between two stops are mixed the way the eye sees them, so the middle does not turn grey */
function ramp(stops, n = 1024) {
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, un = v => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.max(v, 0) ** (1 / 2.4) - .055);
  const lab = c => { const [r, g, b] = hex(c).map(lin), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
  const S = stops.map(s => ({p: clamp(+s.p || 0, 0, 1), l: lab(s.c)})).sort((a, b) => a.p - b.p), out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1); let k = 0; while (k < S.length - 2 && t > S[k + 1].p) k++; const a = S[k], b = S[k + 1] || a, f = clamp((t - a.p) / Math.max(1e-4, b.p - a.p), 0, 1), [L, A, B] = a.l.map((v, j) => lerp(v, b.l[j], f));
    const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    out[i * 3] = clamp(un(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), 0, 255); out[i * 3 + 1] = clamp(un(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), 0, 255); out[i * 3 + 2] = clamp(un(-.0041960863 * l - .7034186147 * m + 1.707614701 * s), 0, 255);
  }
  return out;
}
/* paints the colours of the whole logo.
   P: settings. w, h: size. dt: distance to the edge {v, w, h, max}. tone: the light and dark of the artwork {L, w, h, lo, hi}.
   units: {lab, w, h, boxes: Map(id → [x0, y0, x1, y1])} when every letter gets the colours by itself. img: a picture instead of a gradient */
const bil = (f, fw, fh, u, v) => { u = clamp(u * fw - .5, 0, fw - 1.001); v = clamp(v * fh - .5, 0, fh - 1.001); const a = u | 0, b = v | 0, fu = u - a, fv = v - b, i = b * fw + a; return lerp(lerp(f[i], f[i + 1], fu), lerp(f[i + fw], f[i + fw + 1], fu), fv); };
export function paintArt({P, w, h, dt, tone, units, img}) {
  const c = canvas(w, h), x = c.getContext('2d', {willReadFrequently: true}); let src = null;
  const whole = [0, 0, w, h], boxes = units ? new Map([...units.boxes].map(([k, b]) => [k, [b[0] / units.w * w, b[1] / units.h * h, (b[2] + 1) / units.w * w, (b[3] + 1) / units.h * h]])) : null;
  const boxAt = (px, py) => boxes ? boxes.get(units.lab[Math.min(units.h - 1, py * units.h / h | 0) * units.w + Math.min(units.w - 1, px * units.w / w | 0)]) || whole : whole;
  if (img) {
    /* the picture covers its box; outside it continues mirrored, so there is never an empty corner */
    const iw = img.width, ih = img.height, m = canvas(iw * 2, ih * 2), mx = m.getContext('2d'); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { mx.setTransform(a ? -1 : 1, 0, 0, b ? -1 : 1, a ? iw * 2 : 0, b ? ih * 2 : 0); mx.drawImage(img, 0, 0); }
    const put = ([x0, y0, x1, y1]) => { const bw = x1 - x0, bh = y1 - y0, k = Math.max(bw / iw, bh / ih) * clamp(+P.zoom || 1, .1, 8), pt = x.createPattern(m, 'repeat'); pt.setTransform(new DOMMatrix().translate(x0 + bw * (.5 + (+P.x || 0)), y0 + bh * (.5 + (+P.y || 0))).rotate(+P.turn || 0).scale(k).translate(-iw / 2, -ih / 2)); x.fillStyle = pt; };
    x.imageSmoothingQuality = 'high'; put(whole); x.fillRect(0, 0, w, h);
    if (boxes) { const base = x.getImageData(0, 0, w, h); for (const [id, b] of boxes) { put(b); const X = Math.floor(b[0]) - 12, Y = Math.floor(b[1]) - 12, X1 = Math.min(w, Math.ceil(b[2]) + 12), Y1 = Math.min(h, Math.ceil(b[3]) + 12), bx = Math.max(0, X), by = Math.max(0, Y); x.fillRect(bx, by, X1 - bx, Y1 - by); const q = x.getImageData(bx, by, X1 - bx, Y1 - by).data; for (let y = by; y < Y1; y++) for (let xx = bx; xx < X1; xx++) if (boxAt(xx, y) === b) { const s = ((y - by) * (X1 - bx) + xx - bx) * 4, o = (y * w + xx) * 4; for (let j = 0; j < 3; j++) base.data[o + j] = q[s + j]; } } src = base; } else src = x.getImageData(0, 0, w, h);
  } else src = x.createImageData(w, h);
  const D = src.data, G = img ? null : ramp(P.stops), ang = (+P.angle || 0) * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang), type = P.type, mix = tone ? clamp(+P.mix || 0, 0, 1) : 0;
  const n1 = type === 'liquid' ? fbm(256, 3, 2, 5) : null, n2 = n1 ? fbm(256, 2, 1, 41) : null, nz = (n, u, v) => { u = fract(u) * 256; v = fract(v) * 256; const a = u | 0, b = v | 0, fu = u - a, fv = v - b, a1 = (a + 1) & 255, b1 = (b + 1) & 255; return lerp(lerp(n[b * 256 + a], n[b * 256 + a1], fu), lerp(n[b1 * 256 + a], n[b1 * 256 + a1], fu), fv); };
  let seed = 9;
  for (let y = 0; y < h; y++) for (let px = 0; px < w; px++) {
    const o = (y * w + px) * 4; let r, g, b;
    if (G) {
      const B = boxAt(px, y), bw = B[2] - B[0], bh = B[3] - B[1], dx = px + .5 - (B[0] + B[2]) / 2, dy = y + .5 - (B[1] + B[3]) / 2; let t;
      if (type === 'edge') t = Math.sqrt(clamp(bil(dt.v, dt.w, dt.h, (px + .5) / w, (y + .5) / h) / dt.max, 0, 1));
      else if (type === 'round') t = Math.hypot(dx / bw, dy / bh) * 1.6;
      else if (type === 'sweep') { const a = fract((Math.atan2(dy, dx) - ang) / (Math.PI * 2)); t = a < .5 ? a * 2 : 2 - a * 2; }
      else if (type === 'liquid') { const s = Math.max(bw, bh), u = dx / s, v = dy / s, q = nz(n1, u * .8 + .3, v * .8 + .1) - .5, q2 = nz(n2, u * 1.1 + q * .5 + .7, v * 1.1 - q * .6 + .4) - .5, a = fract((u * ca + v * sa) * 1.5 + q2 * 1.9 + q * .8 + .5); t = a < .5 ? a * 2 : 2 - a * 2; }
      else t = .5 + (dx * ca + dy * sa) / (Math.abs(ca) * bw + Math.abs(sa) * bh);
      if (P.flip) t = 1 - t; const k = (clamp(t, 0, 1) * 1023 + .5 | 0) * 3; r = G[k]; g = G[k + 1]; b = G[k + 2];
    } else { r = D[o]; g = D[o + 1]; b = D[o + 2]; }
    if (mix) { const q = sstep(tone.lo, tone.hi, bil(tone.L, tone.w, tone.h, (px + .5) / w, (y + .5) / h)), s = lerp(1, .12 + 1 * q, mix), l = sstep(.72, 1, q) * mix * .6; r = lerp(Math.min(255, r * s), 255, l); g = lerp(Math.min(255, g * s), 255, l); b = lerp(Math.min(255, b * s), 255, l); }
    seed = (seed * 16807) % 2147483647; const n = seed / 2147483647 - .5; D[o] = r + n; D[o + 1] = g + n; D[o + 2] = b + n; D[o + 3] = 255;
  }
  x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(src, 0, 0); return c;
}

/* ---------------------------------------------------------------- textures. They repeat without a visible edge */
const noiseTile = (N, cells, seed) => {
  const r = rng(seed * 7919 + cells), g = new Float32Array(cells * cells), out = new Float32Array(N * N); for (let i = 0; i < g.length; i++) g[i] = r();
  for (let y = 0; y < N; y++) { const fy = y / N * cells, iy = fy | 0, ty = fy - iy, sy = ty * ty * ty * (ty * (ty * 6 - 15) + 10), r0 = iy * cells, r1 = ((iy + 1) % cells) * cells; for (let x = 0; x < N; x++) { const fx = x / N * cells, ix = fx | 0, tx = fx - ix, sx = tx * tx * tx * (tx * (tx * 6 - 15) + 10), i1 = (ix + 1) % cells; out[y * N + x] = lerp(lerp(g[r0 + ix], g[r0 + i1], sx), lerp(g[r1 + ix], g[r1 + i1], sx), sy); } }
  return out;
};
function fbm(N, base, oct, seed) { const o = new Float32Array(N * N); let a = .5, tot = 0; for (let k = 0; k < oct; k++) { const n = noiseTile(N, base << k, seed + k * 13); for (let i = 0; i < o.length; i++) o[i] += n[i] * a; tot += a; a *= .5; } for (let i = 0; i < o.length; i++) o[i] /= tot; return o; }
/* cells around scattered points: a = nearest distance, b = second nearest, id = which cell, dx, dy = place in the cell. All in cell sizes */
function cells(N, C, seed, jit = .9, warp = null, amt = 0) {
  const r = rng(seed * 104729 + C), P = new Float32Array(C * C * 2); for (let i = 0; i < P.length; i++) P[i] = .5 + (r() - .5) * jit;
  const a = new Float32Array(N * N), b = new Float32Array(N * N), id = new Uint16Array(N * N), dx = new Float32Array(N * N), dy = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; let u = x / N * C, v = y / N * C; if (warp) { u += (warp[0][i] - .5) * amt; v += (warp[1][i] - .5) * amt; } const iu = Math.floor(u), iv = Math.floor(v); let A = 9, B = 9, k = 0, X = 0, Y = 0;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const cu = ((iu + p) % C + C) % C, cv = ((iv + q) % C + C) % C, n = cv * C + cu, ex = iu + p + P[n * 2] - u, ey = iv + q + P[n * 2 + 1] - v, d = Math.sqrt(ex * ex + ey * ey); if (d < A) { B = A; A = d; k = n; X = ex; Y = ey; } else if (d < B) B = d; }
    a[i] = A; b[i] = B; id[i] = k; dx[i] = X; dy[i] = Y;
  }
  return {a, b, id, dx, dy, rnd: rndTab(C * C, seed + 77)};
}
const rndTab = (n, seed) => { const r = rng(seed * 31337), t = new Float32Array(n * 3); for (let i = 0; i < t.length; i++) t[i] = r(); return t; };
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const grad = (L, t) => { t = clamp(t, 0, 1) * (L.length - 1); const k = Math.min(L.length - 2, t | 0); return mixc(L[k], L[k + 1], t - k); };
/* strokes that go over the edge come back on the other side */
function strokes(N, n, seed, f) { const c = canvas(N, N), x = c.getContext('2d', {willReadFrequently: true}), r = rng(seed); x.fillStyle = '#000'; x.fillRect(0, 0, N, N); for (let i = 0; i < n; i++) { const s = f(r, i); for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { x.setTransform(1, 0, 0, 1, ox, oy); s(x); } } const d = x.getImageData(0, 0, N, N).data, o = new Float32Array(N * N); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] / 255; return o; }
/* name, group, settings that suit it, and the maker. The maker returns f(x, y, i, out): out.h height, out.c colour, out.r roughness, out.m metal, out.g glow */
const T2 = {
  hammered: ['Hammered', 'Metal', {scale: 2, relief: .6}, N => { const w = [fbm(N, 6, 2, 1), fbm(N, 6, 2, 2)], A = cells(N, 9, 3, .85, w, .3), n = fbm(N, 32, 2, 4); return (x, y, i, o) => { const d = Math.min(1, A.a[i] * 1.25), h = d * d, v = 168 + n[i] * 22 + h * 46; o.h = .1 + h * .8; o.c = [v, v + 2, v + 6]; o.r = .17 + n[i] * .12; o.m = 1; }; }],
  scratched: ['Scratched', 'Metal', {scale: 1.6, relief: .3}, N => { const n = fbm(N, 4, 4, 9), w = noiseTile(N, 128, 3), f = strokes(N, 420, 21, r => { const X = r() * N, Y = r() * N, a = (r() < .75 ? -.35 : 1.1) + (r() - .5) * .7, L = 20 + r() * r() * 300, v = 60 + r() * 195 | 0, t = .5 + r() * r() * 1.9; return x => { x.strokeStyle = `rgba(${v},${v},${v},.9)`; x.lineWidth = t; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * L * .5 + 6, Y + Math.sin(a) * L * .5, X + Math.cos(a) * L, Y + Math.sin(a) * L); x.stroke(); }; }); return (x, y, i, o) => { o.h = .7 - f[i] * .55 + (w[i] - .5) * .05; const v = 150 + n[i] * 50 + f[i] * 60; o.c = [v, v + 1, v + 5]; o.r = .24 + n[i] * .22 + f[i] * .3; o.m = 1; }; }],
  diamond: ['Diamond plate', 'Metal', {scale: 2.2, relief: .6}, N => { const n = fbm(N, 8, 4, 6), w = noiseTile(N, 90, 5); return (x, y, i, o) => { const C = 6; let u = x / N * C, v = y / N * C, h = 0; const cu = Math.floor(u), cv = Math.floor(v), s = (cu + cv) % 2 ? 1 : -1, a = fract(u) - .5, b = fract(v) - .5, p = (a + s * b) * .7071, q = (a - s * b) * .7071, e = 1 - Math.hypot(p / .56, q / .17); h = sstep(0, .5, e); const top = sstep(.7, 1, h); o.h = .12 + h * .8 + (w[i] - .5) * .03; const V = 120 + n[i] * 50 + top * 62; o.c = [V, V + 2, V + 7]; o.r = .46 - top * .22 + (n[i] - .5) * .25; o.m = 1; }; }],
  damascus: ['Damascus', 'Metal', {scale: 1.3, relief: .18}, N => { const a = fbm(N, 3, 3, 12), b = fbm(N, 8, 4, 33), g = fbm(N, 64, 2, 8); return (x, y, i, o) => { const t = fract(y / N * 12 + (a[i] - .5) * 13 + (b[i] - .5) * 2.4), s = sstep(.06, .34, t) - sstep(.66, .9, t), v = 54 + s * 138 + (g[i] - .5) * 34; o.h = .4 + s * .25; o.c = [v, v + 2, v + 8]; o.r = .44 - s * .24 + (g[i] - .5) * .2; o.m = 1; }; }],
  ripple: ['Liquid metal', 'Metal', {scale: 1.2, relief: .75}, N => { const a = fbm(N, 3, 2, 2), b = fbm(N, 2, 2, 15); return (x, y, i, o) => { const t = a[i] * 3.1 + b[i] * 2.3, h = .5 + .5 * Math.sin(t * Math.PI * 2); o.h = .15 + h * .75; const v = 205 + h * 40; o.c = [v, v + 2, v + 6]; o.r = .06; o.m = 1; }; }],
  rust: ['Rust', 'Metal', {scale: 1.5, relief: .5}, N => { const a = fbm(N, 3, 6, 7), b = fbm(N, 12, 4, 19), c = fbm(N, 48, 2, 23), L = [[58, 24, 14], [128, 54, 20], [186, 88, 30], [216, 128, 58]]; return (x, y, i, o) => { const k = sstep(.44, .54, a[i] * .8 + b[i] * .2), p = sstep(.6, .75, b[i]) * (1 - k) * .5, t = clamp(k + p, 0, 1), m = 112 + b[i] * 56, r = grad(L, b[i] * .75 + c[i] * .5 - .12); o.h = lerp(.45, .5 + c[i] * .45 + b[i] * .2, t); o.c = mixc([m, m + 2, m + 7], r, t); o.r = lerp(.3 + b[i] * .2, .96, t); o.m = 1 - t; }; }],
  stone: ['Cracked stone', 'Nature', {scale: 1.6, relief: .7}, N => { const w = [fbm(N, 6, 4, 1), fbm(N, 6, 4, 2)], A = cells(N, 5, 11, .95, w, .9), n = fbm(N, 6, 5, 14), f = fbm(N, 64, 2, 17); return (x, y, i, o) => { const e = A.b[i] - A.a[i], k = sstep(.0, .13, e), R = A.rnd[A.id[i] * 3]; o.h = k * (.55 + R * .22) + n[i] * .2 + f[i] * .08; const v = (82 + n[i] * 74 + R * 20 + (f[i] - .5) * 26) * (.16 + .84 * sstep(.0, .08, e)); o.c = [v * 1.02, v, v * .96]; o.r = .88; o.m = 0; }; }],
  lava: ['Lava', 'Nature', {scale: 1.6, relief: .8}, N => { const w = [fbm(N, 5, 4, 21), fbm(N, 5, 4, 22)], A = cells(N, 5, 27, .95, w, 1.1), B = cells(N, 12, 4, .95, w, 1.6), n = fbm(N, 8, 5, 24), G = [[30, 2, 0], [190, 22, 0], [255, 96, 6], [255, 214, 96]]; return (x, y, i, o) => { const e = A.b[i] - A.a[i], e2 = B.b[i] - B.a[i], hot = Math.max(1 - sstep(.0, .17 + n[i] * .1, e), (1 - sstep(0, .1, e2)) * .55 * sstep(.35, .65, n[i])), k = 1 - hot; o.h = k * (.55 + n[i] * .45); const v = 20 + n[i] * 42; o.c = mixc([v * 1.1, v * .92, v * .88], grad(G, hot), sstep(.1, .5, hot)); o.g = hot > .06 ? grad(G, hot * 1.05).map(q => q * sstep(.06, .45, hot)) : [0, 0, 0]; o.r = .9 - hot * .4; o.m = 0; }; }],
  ice: ['Ice', 'Nature', {scale: 1.3, relief: .45}, N => { const w = [fbm(N, 4, 4, 41), fbm(N, 4, 4, 42)], A = cells(N, 4, 43, .95, w, .7), B = cells(N, 9, 44, .95, w, .9), n = fbm(N, 4, 5, 45), f = fbm(N, 40, 3, 46), L = [[92, 168, 220], [160, 216, 244], [226, 246, 255]]; return (x, y, i, o) => { const e = 1 - sstep(0, .035, A.b[i] - A.a[i]), e2 = (1 - sstep(0, .03, B.b[i] - B.a[i])) * .5, fr = sstep(.55, .8, n[i] * .7 + f[i] * .3), c = clamp(e + e2, 0, 1); o.h = .5 + n[i] * .25 - c * .3 + A.rnd[A.id[i] * 3] * .2; o.c = mixc(grad(L, n[i] * 1.5 - .3 + A.rnd[A.id[i] * 3 + 1] * .25), [248, 253, 255], clamp(c * .85 + fr * .6, 0, 1)); o.r = .07 + fr * .5 + c * .25; o.m = 0; }; }],
  crystal: ['Crystal', 'Nature', {scale: 1.6, relief: .8}, N => { const A = cells(N, 6, 52, .95), L = [[96, 60, 190], [150, 110, 255], [120, 200, 255], [236, 222, 255]]; return (x, y, i, o) => { const k = A.id[i] * 3, a = A.rnd[k] * Math.PI * 2, s = (A.dx[i] * Math.cos(a) + A.dy[i] * Math.sin(a)), e = A.b[i] - A.a[i]; o.h = .5 + s * .62 + (A.rnd[k + 1] - .5) * .1; const t = A.rnd[k + 2] * .8 + s * .5 + .1, c = grad(L, t), l = 1 - sstep(0, .05, e); o.c = mixc(c, [255, 255, 255], l * .65); o.r = .05 + l * .2; o.m = .25; }; }],
  galaxy: ['Galaxy', 'Nature', {scale: 1, relief: .05}, N => { const q = [fbm(N, 3, 5, 61), fbm(N, 3, 5, 62)], a = fbm(N, 4, 6, 63), A = cells(N, 30, 64, .9), B = cells(N, 11, 65, .9), L = [[5, 6, 22], [28, 18, 84], [112, 34, 156], [240, 92, 190], [255, 206, 224]]; return (x, y, i, o) => { const t = sstep(.3, .8, a[i] * .55 + q[0][i] * .55), b = sstep(.5, .78, q[1][i]), c = grad(L, t * .95), d = mixc(c, [40, 150, 255], b * .55), R = A.rnd[A.id[i] * 3], S = B.rnd[B.id[i] * 3], s = R > .55 ? Math.max(0, 1 - A.a[i] / (.05 + R * .07)) * (R - .3) : 0, s2 = S > .7 ? Math.exp(-B.a[i] * 22) * 1.2 + Math.max(0, 1 - Math.min(Math.abs(B.dx[i]), Math.abs(B.dy[i])) * 90) * Math.max(0, 1 - B.a[i] * 3.6) * .9 : 0, k = clamp(s + s2, 0, 1); o.h = .5; o.c = mixc(d, [255, 255, 255], k); o.g = o.c.map(v => v * (.3 + k * .7) * (.35 + t * .65)); o.r = .3; o.m = 0; }; }],
  leather: ['Leather', 'Skin and fabric', {scale: 2, relief: .6}, N => { const w = [fbm(N, 8, 3, 71), fbm(N, 8, 3, 72)], A = cells(N, 30, 73, .9, w, 1.5), n = fbm(N, 4, 4, 74), f = fbm(N, 100, 1, 75); return (x, y, i, o) => { const e = sstep(.02, .34, A.b[i] - A.a[i]), cr = sstep(.46, .5, n[i]) - sstep(.5, .54, n[i]); o.h = .25 + e * (.5 + A.rnd[A.id[i] * 3] * .18) + f[i] * .06 - cr * .14; const v = .55 + e * .4 + (n[i] - .5) * .35; o.c = [96 * v, 52 * v, 34 * v]; o.r = .62 - e * .2; o.m = 0; }; }],
  snake: ['Snake skin', 'Skin and fabric', {scale: 1.8, relief: .7}, N => { const n = fbm(N, 6, 3, 81), m = fbm(N, 3, 3, 82), R = rndTab(4096, 83); return (x, y, i, o) => { const C = 16, u = x / N * C, v = y / N * C * .5 * 2, row = Math.floor(v * 1), off = row % 2 ? .5 : 0; let best = -1, id = 0, ly = 0; for (let q = 0; q <= 1; q++) { const ry = Math.floor(v) - q + 1, o2 = ((ry % 2) + 2) % 2 ? .5 : 0, cx = Math.floor(u - o2) + .5 + o2, dx = u - cx, dy = v - ry, d = 1 - (Math.abs(dx) * 1.9 + Math.abs(dy) * 1.02); if (d > best) { best = d; id = (((ry % C) + C) % C) * C + ((Math.floor(u - o2) % C) + C) % C; ly = Math.abs(dx); } } const d = sstep(0, .2, best), big = .5 + .5 * Math.sin((x / N * 2 + Math.sin(y / N * Math.PI * 4) * .16) * Math.PI * 2) * Math.cos(y / N * Math.PI * 4), t = big + (R[id * 3] - .5) * .5 + (m[i] - .5) * .4, c = t > .66 ? [52, 44, 30] : t > .42 ? [134, 112, 66] : [214, 198, 150], sh = .28 + d * .72; o.h = d * (.75 - Math.abs(ly) * .5) + n[i] * .06; o.c = c.map(q => q * sh * (.86 + n[i] * .28)); o.r = .5 - d * .2; o.m = 0; }; }],
  scales: ['Dragon scales', 'Skin and fabric', {scale: 1.8, relief: .9}, N => { const n = fbm(N, 20, 3, 91), R = rndTab(4096, 92), L = [[3, 22, 20], [8, 82, 66], [30, 160, 116], [150, 236, 180]]; return (x, y, i, o) => { const C = 7, rows = 12, u = x / N * C, v = y / N * rows; let h = 0, id = 0, t = 0, ed = 0, ax = 0; for (let r = Math.floor(v) - 1; r <= Math.floor(v) + 1; r++) { const off = ((r % 2) + 2) % 2 ? .5 : 0, c = Math.floor(u - off), dx = (u - off - c - .5) * 2, dy = v - r, lim = .5 + 1.15 * Math.pow(1 - Math.pow(Math.abs(dx), 1.7), .75); if (dy >= lim) continue; ax = Math.abs(dx); t = clamp((dy + .6) / (lim + .6), 0, 1); id = (((r % rows) + rows) % rows) * C + ((c % C) + C) % C; ed = sstep(0, .2, lim - dy) * sstep(0, .12, 1 - ax + (dy > .5 ? 1 : 0)); h = .2 + t * .5 + (1 - ax * ax) * .25; break; } const k = 1 - sstep(0, .1, ax); o.h = h * (.3 + .7 * ed) + k * .05; const c = grad(L, t * .78 + (R[id * 3] - .5) * .24 + (n[i] - .5) * .2); o.c = c.map(q => q * (.25 + .75 * ed)); o.r = .28 + (1 - ed) * .35 + n[i] * .12; o.m = .55; }; }],
  leopard: ['Leopard', 'Skin and fabric', {scale: 1.5, relief: .2}, N => { const w = [fbm(N, 7, 3, 101), fbm(N, 7, 3, 102)], A = cells(N, 7, 103, .62, w, .5), B = cells(N, 16, 104, .8, w, .7), n = fbm(N, 5, 3, 105), f = strokes(N, 5200, 5, r => { const X = r() * N, Y = r() * N, a = 1.35 + (r() - .5) * .5, v = 90 + r() * 130 | 0; return x => { x.strokeStyle = `rgba(${v},${v},${v},.55)`; x.lineWidth = .9; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * 11, Y + Math.sin(a) * 11); x.stroke(); }; }); return (x, y, i, o) => { const k = A.id[i] * 3, d = A.a[i], ang = Math.atan2(A.dy[i], A.dx[i]), gap = .5 + .5 * Math.sin(ang * (2 + Math.floor(A.rnd[k] * 2)) + A.rnd[k + 1] * 6.28), ro = .33 + A.rnd[k + 2] * .07 + (n[i] - .5) * .12, th = .085 + (w[0][i] - .5) * .08, ring = (1 - sstep(th, th + .035, Math.abs(d - ro))) * sstep(.1, .3, gap), dot = A.b[i] - A.a[i] < .2 && B.rnd[B.id[i] * 3] > .66 ? 1 - sstep(.2, .27, B.a[i]) : 0, ink = Math.max(ring, dot), bg = mixc([222, 164, 92], [244, 212, 156], n[i] * 1.5 - .25), inner = (1 - sstep(ro - .12, ro, d)) * .55; let c = mixc(bg, [176, 104, 42], inner); c = mixc(c, [28, 18, 14], ink); const s = .84 + f[i] * .32; o.h = .3 + f[i] * .5; o.c = c.map(q => q * s); o.r = .78; o.m = 0; }; }],
  camo: ['Camo', 'Skin and fabric', {scale: 1.2, relief: .15}, N => { const a = fbm(N, 4, 3, 111), b = fbm(N, 4, 3, 112), c = fbm(N, 5, 3, 113); return (x, y, i, o) => { const A = sstep(.5, .512, a[i]), B = sstep(.56, .572, b[i]), C = sstep(.6, .612, c[i]); let q = [112, 116, 74]; q = mixc(q, [64, 78, 44], A); q = mixc(q, [92, 68, 44], B); q = mixc(q, [26, 28, 22], C); const wv = ((x >> 1) + (y >> 1)) % 2 ? 1 : .9, t = .5 + .5 * Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2); o.h = .4 + t * .3; o.c = q.map(v => v * wv * (.94 + t * .1)); o.r = .9; o.m = 0; }; }],
  glitter: ['Glitter', 'Special', {scale: 1.8, relief: .9}, N => { const A = cells(N, 64, 121, .95), L = [[255, 120, 200], [255, 190, 230], [214, 150, 255], [255, 236, 250]]; return (x, y, i, o) => { const k = A.id[i] * 3, a = A.rnd[k] * 6.28, s = A.dx[i] * Math.cos(a) + A.dy[i] * Math.sin(a), b = A.rnd[k + 1], f = b > .86 ? 1.25 : .5 + b * .55; o.h = .5 + s * .5 * (.4 + A.rnd[k + 2]); o.c = grad(L, A.rnd[k + 2]).map(v => Math.min(255, v * f)); o.r = .16 + A.rnd[k] * .25; o.m = .85; o.g = b > .93 ? [255, 230, 250].map(v => v * .8 * (1 - sstep(.1, .5, A.a[i]))) : [0, 0, 0]; }; }],
  circuit: ['Circuit', 'Special', {scale: 1.4, relief: .5}, N => { const r = rng(131), C = 32, used = new Uint8Array(C * C), P = []; for (let k = 0; k < 150; k++) { let x = r() * C | 0, y = r() * C | 0; if (used[y * C + x]) continue; const p = [[x, y]]; used[y * C + x] = 1; let d = r() * 4 | 0; for (let s = 0; s < 5 + r() * 16; s++) { if (r() < .22) d = (d + (r() < .5 ? 1 : 3)) % 4; const nx = x + [1, 0, -1, 0][d], ny = y + [0, 1, 0, -1][d], q = ((ny + C) % C) * C + (nx + C) % C; if (used[q]) break; used[q] = 1; x = nx; y = ny; p.push([x, y]); } if (p.length > 2) P.push(p); } const u = N / C, draw = (lw, dot) => strokes(N, P.length, 1, (_, i) => x => { const p = P[i]; x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = lw; x.lineJoin = 'round'; x.beginPath(); p.forEach(([a, b], n) => x[n ? 'lineTo' : 'moveTo']((a + .5) * u, (b + .5) * u)); x.stroke(); for (const [a, b] of [p[0], p[p.length - 1]]) { x.beginPath(); x.arc((a + .5) * u, (b + .5) * u, dot, 0, 7); x.fill(); } }); const a = draw(3.4, 5.6), b = draw(1.2, 2.6), n = fbm(N, 10, 3, 133); return (x, y, i, o) => { const g = (x % 16 === 0 || y % 16 === 0) ? .06 : 0; o.h = .3 + a[i] * .5; o.c = mixc([7 + n[i] * 10, 26 + n[i] * 18, 34 + n[i] * 20], [40, 214, 226], a[i]); o.g = [30 * a[i] + 180 * b[i], 190 * a[i] + 65 * b[i], 230 * a[i] + 25 * b[i]].map(v => v * .85); o.c = o.c.map(v => v + g * 90); o.r = .5 - a[i] * .25; o.m = a[i] * .6; }; }],
  blood: ['Blood metal', 'Grunge and horror', {scale: 1, relief: .5}, N => { const a = fbm(N, 4, 6, 201), b = fbm(N, 14, 4, 202), g = noiseTile(N, 170, 203), f = strokes(N, 360, 204, r => { const X = r() * N, Y = r() * N, v = r() < .6, a2 = (v ? Math.PI / 2 : 0) + (r() - .5) * .22, L = 20 + r() * r() * 260, q = 40 + r() * 190 | 0, t = .5 + r() * r() * 1.4; return x => { x.strokeStyle = `rgba(${q},${q},${q},.8)`; x.lineWidth = t; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a2) * L, Y + Math.sin(a2) * L); x.stroke(); }; }); return (x, y, i, o) => { const d = sstep(.42, .66, a[i] * .7 + b[i] * .3), w = sstep(.6, .72, b[i]) * (1 - d), k = .72 + (g[i] - .5) * .5 + (b[i] - .5) * .5; o.h = .55 - d * .18 - f[i] * .3 + b[i] * .15; let q = mixc([186, 30, 34], [44, 7, 10], d).map(v => v * k); q = mixc(q, [214, 96, 90], w * .4); o.c = mixc(q, [236, 168, 160], f[i] * f[i] * .8).map(v => clamp(v, 0, 255)); o.r = .42 + d * .3 - f[i] * .15; o.m = .35; }; }],
  oldgold: ['Old gold', 'Grunge and horror', {scale: 1, relief: .5}, N => { const a = fbm(N, 3, 5, 211), g = noiseTile(N, 150, 212), h = noiseTile(N, 84, 213), b = fbm(N, 10, 4, 214), L = [[34, 20, 12], [120, 66, 28], [206, 132, 58], [248, 196, 112]]; return (x, y, i, o) => { const s = g[i] * .55 + h[i] * .45, e = sstep(.40, .56, s + (a[i] - .5) * .9 + (b[i] - .5) * .4); o.h = .25 + e * .55 + g[i] * .1; o.c = grad(L, e * .72 + (a[i] - .35) * .7); o.r = .8 - e * .48; o.m = .2 + e * .8; }; }],
  worn: ['Grunge steel', 'Grunge and horror', {scale: .9, relief: .5}, N => { const w = [fbm(N, 7, 4, 221), fbm(N, 7, 4, 222)], a = fbm(N, 3, 5, 223), b = fbm(N, 9, 5, 224), g = noiseTile(N, 190, 225), A = cells(N, 3, 226, .95, w, 1.2); return (x, y, i, o) => { const d = sstep(.34, .66, a[i]), sp = sstep(.60, .78, g[i] * .6 + b[i] * .55), cr = 1 - sstep(.0, .035, A.b[i] - A.a[i]), v = 66 + (1 - d) * 104 + (b[i] - .5) * 120 + sp * 92; o.h = .5 + (b[i] - .5) * .5 + sp * .15 - cr * .45; o.c = mixc([v * 1.03, v * .99, v * .97], [18, 16, 16], cr * .85).map(q => clamp(q, 8, 240)); o.r = .62 - (1 - d) * .25; o.m = .55 + .45 * (1 - d); }; }],
  bone: ['Bone and blood', 'Grunge and horror', {scale: 1, relief: .5}, N => { const a = fbm(N, 4, 6, 231), b = fbm(N, 5, 5, 232), g = noiseTile(N, 130, 233), h = fbm(N, 30, 3, 234); return (x, y, i, o) => { const pit = sstep(.60, .70, h[i] * .6 + g[i] * .25 + a[i] * .25), bl = sstep(.60, .68, b[i] + (h[i] - .5) * .25), v = .84 + (a[i] - .5) * .6 + (g[i] - .5) * .12; let q = [236 * v, 228 * v, 206 * v]; q = mixc(q, [52, 44, 34], pit * .85); q = mixc(q, mixc([150, 10, 14], [70, 4, 8], a[i]), bl * .94); o.h = .55 - pit * .4 + bl * .08; o.c = q.map(t => clamp(t, 0, 255)); o.r = .58 - bl * .42; o.m = 0; }; }],
  cloth: ['Torn cloth', 'Grunge and horror', {scale: .9, relief: .7}, N => { const w = [fbm(N, 5, 3, 241), fbm(N, 5, 3, 242)], a = fbm(N, 4, 5, 243), g = noiseTile(N, 200, 244), C = 64; return (x, y, i, o) => { const u = x / N * C + (w[0][i] - .5) * 2.2, v = y / N * C + (w[1][i] - .5) * 2.2, p = (Math.floor(u) + Math.floor(v)) % 2 ? 1 : 0, s = Math.sin(fract(u) * Math.PI), t = Math.sin(fract(v) * Math.PI), h = p ? s * (.55 + .45 * t) : t * (.55 + .45 * s), fray = sstep(.60, .74, a[i] + (g[i] - .5) * .2), q = (.34 + h * .72) * (.8 + (a[i] - .5) * .7); o.h = h * .8 * (1 - fray * .5); o.c = mixc([202 * q, 34 * q, 38 * q], [52, 8, 12], fray * .65).map(z => clamp(z, 0, 255)); o.r = .95; o.m = 0; }; }],
  flesh: ['Raw flesh', 'Grunge and horror', {scale: 1, relief: .8}, N => { const w = [fbm(N, 4, 4, 251), fbm(N, 4, 4, 252)], a = fbm(N, 4, 6, 253), b = fbm(N, 12, 4, 254), A = cells(N, 7, 255, .95, w, 1.7), L = [[28, 4, 8], [96, 14, 24], [168, 48, 58], [232, 150, 150]]; return (x, y, i, o) => { const e = A.b[i] - A.a[i], v = 1 - sstep(.0, .16, e), fat = sstep(.56, .72, a[i]); o.h = .3 + a[i] * .5 + v * .3 + b[i] * .12; o.c = mixc(grad(L, a[i] * 1.5 - .36 + (b[i] - .5) * .5), [236, 176, 168], v * .45 + fat * .25); o.r = .2 + b[i] * .2; o.m = 0; }; }],
  ink: ['Ink speckle', 'Grunge and horror', {scale: 1.6, relief: .15}, N => { const g = noiseTile(N, 72, 261), h = noiseTile(N, 96, 262), a = fbm(N, 4, 5, 263), d = fbm(N, 9, 5, 264); return (x, y, i, o) => { const s = g[i] * .55 + h[i] * .45, k = sstep(.41, .47, s + (a[i] - .5) * .7), c = 1 - sstep(.66, .69, d[i]), v = 16 + 230 * k * c; o.h = .4 + k * c * .4; o.c = [v, v, v]; o.r = .8; o.m = 0; }; }],
  /* a Cambodian krama: a small check of two threads, with a few plain stripes */
  krama: ['Krama', 'Cambodia and festivals', {scale: 1.5, relief: .45}, N => { const n = fbm(N, 6, 4, 401), w = noiseTile(N, 170, 402), T = 128, band = k => { k = ((k % T) + T) % T; return k > 104 && k < 112 ? 1 : k > 116 && k < 124 ? 1 : k > 102 ? 0 : (k >> 2) % 2; }, R = [186, 14, 26], W = [246, 238, 226]; return (x, y, i, o) => { const u = x / N * T, v = y / N * T, a = Math.floor(u), b = Math.floor(v), up = (a + b) % 2, s = Math.sin(fract(u) * Math.PI), t = Math.sin(fract(v) * Math.PI), h = up ? s * (.6 + .4 * t) : t * (.6 + .4 * s), q = (.62 + .46 * h) * (.93 + .16 * n[i]) * (.95 + .1 * w[i]), red = up ? band(a) : band(b); o.h = .25 + h * .55 + (n[i] - .5) * .15; o.c = (red ? R : W).map(z => clamp(z * q, 0, 255)); o.r = .86; o.m = 0; }; }],
  /* Khmer silk: a lattice of diamonds with a flower in each one. The dye bleeds a little along the thread, as in real ikat */
  silk: ['Khmer silk', 'Cambodia and festivals', {scale: 1.4, relief: .22}, N => { const j = rndTab(512, 411), n = fbm(N, 5, 4, 412), L = {base: [122, 10, 46], deep: [62, 4, 30], gold: [236, 176, 66], lite: [255, 226, 150], rose: [214, 52, 92]}; return (x, y, i, o) => { const C = 4, row = Math.floor(y / 2), jit = (j[row % 512] - .5) * .050, st = Math.floor(y / N * 96) / 96, u = fract(x / N * C + jit) - .5, v = fract(st * C) - .5, a = Math.abs(u), b = Math.abs(v), d = a + b, e = Math.abs(d - .5), e2 = Math.abs(d - .36), th = Math.atan2(v, u), r = Math.hypot(u, v), f = .13 + .075 * Math.abs(Math.cos(2 * th)), cu = .5 - a, cv = .5 - b, rc = Math.hypot(cu, cv); let c = mixc(L.base, L.deep, sstep(.24, .0, d)); const soft = .016; c = mixc(c, L.rose, sstep(.030 + soft, .030, e2) * .9); c = mixc(c, L.gold, sstep(.034 + soft, .034, e)); c = mixc(c, L.deep, sstep(.010 + soft, .010, e) * .8); let g = sstep(f + soft, f, r), gold = Math.max(sstep(.034 + soft, .034, e), g); c = mixc(c, L.gold, g); c = mixc(c, L.rose, sstep(.085, .068, r)); c = mixc(c, L.lite, sstep(.036, .022, r)); c = mixc(c, L.lite, sstep(.070, .050, rc)); for (const [p, q] of [[.25, .25]]) { const z = Math.hypot(a - p * .62, b - q * .62); c = mixc(c, L.lite, sstep(.026, .014, z)); } const tx = Math.sin(x / N * Math.PI * 2 * 128), ty = Math.sin(y / N * Math.PI * 2 * 128), k = (.86 + .09 * tx + .09 * ty) * (.90 + .22 * n[i]); o.h = .5 + .22 * tx * ty + gold * .18; o.c = c.map(z => clamp(z * k, 0, 255)); o.r = .40 - gold * .14 + (n[i] - .5) * .12; o.m = gold * .55; }; }],
};
/* ---- real surfaces as pictures (tx-*.jpg), prepared so they repeat without a visible edge. They are only loaded when they are chosen.
   lit: the picture already holds its own light, so part of it shines by itself; led: the dots are lamps */
const PH = {
  liquid: ['Liquid chrome', {scale: .8, relief: .16}], foil: ['Foil', {scale: .65, relief: .2}], foil2: ['Crushed foil', {scale: .6, relief: .2}], steel: ['Mirror steel', {scale: .8, relief: .1}],
  swirl: ['Worn steel', {scale: .9, relief: .12}], swirl2: ['Polished steel', {scale: .8, relief: .12}], led: ['LED screen', {scale: .6, relief: 0}], led2: ['LED lights', {scale: .6, relief: 0}],
};
export const TEXTURES = [...Object.entries(PH).map(([id, t]) => ({id, n: t[0], g: 'Photo real', set: t[1]})), ...Object.entries(T2).map(([id, t]) => ({id, n: t[0], g: t[1], set: t[2]}))];
export const isNew = id => id === 'own' || !!T2[id] || !!PH[id];
export const isPhoto = id => !!PH[id];
const PHC = {};
export async function loadPhoto(id) {
  if (!PH[id] || PHC[id]) return; const im = new Image(); im.src = `tx-${id}.jpg`; await im.decode(); const mk = f => { const c = canvas(im.naturalWidth, im.naturalHeight), x = c.getContext('2d', {willReadFrequently: true}); if (f) x.filter = f; x.drawImage(im, 0, 0); return c; };
  const keys = Object.keys(PHC); if (keys.length > 2) delete PHC[keys[0]];
  const led = id.startsWith('led'), col = mk(), hei = canvas(col.width, col.height), x = hei.getContext('2d'), d = col.getContext('2d').getImageData(0, 0, col.width, col.height); for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = d.data[i] * .3 + d.data[i + 1] * .59 + d.data[i + 2] * .11; x.putImageData(d, 0, 0);
  PHC[id] = {col, hei, orm: null, glo: led ? col : null, metal: false, flat: true, lit: !led, led};
}
const CACHE = {};
export function texture(id) {
  if (id === 'own') return OWN.tile; if (PH[id]) return PHC[id] || null; if (CACHE[id]) return CACHE[id]; const t = T2[id]; if (!t) return null;
  /* only the last few are kept: each one is several megabytes */
  const keys = Object.keys(CACHE); if (keys.length > 4) delete CACHE[keys[0]];
  const N = 512, f = t[3](N), mk = () => { const c = canvas(N, N), x = c.getContext('2d'); return {c, x, im: x.createImageData(N, N)}; }, C = mk(), Hh = mk(), O = mk(), o = {}; let G = null, mLo = 1, mHi = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, k = i * 4; o.g = null; f(x, y, i, o); if (o.m < mLo) mLo = o.m; if (o.m > mHi) mHi = o.m; const h = clamp(o.h, 0, 1) * 255; Hh.im.data[k] = Hh.im.data[k + 1] = Hh.im.data[k + 2] = h; C.im.data[k] = o.c[0]; C.im.data[k + 1] = o.c[1]; C.im.data[k + 2] = o.c[2];
    O.im.data[k] = 255; O.im.data[k + 1] = clamp(o.r, .02, 1) * 255; O.im.data[k + 2] = clamp(o.m, 0, 1) * 255; C.im.data[k + 3] = Hh.im.data[k + 3] = O.im.data[k + 3] = 255;
    if (o.g) { if (!G) { G = mk(); for (let q = 3; q < G.im.data.length; q += 4) G.im.data[q] = 255; } G.im.data[k] = o.g[0]; G.im.data[k + 1] = o.g[1]; G.im.data[k + 2] = o.g[2]; }
  }
  for (const q of [C, Hh, O, G]) if (q) q.x.putImageData(q.im, 0, 0);
  return CACHE[id] = {col: C.c, hei: Hh.c, orm: O.c, glo: G && G.c, metal: mHi - mLo > .3};
}
/* covers a w × h picture with a tile. rep: how many tiles fit across; turn: degrees */
export function lay(tile, w, h, rep, turn, fill) {
  const c = canvas(w, h), x = c.getContext('2d', {willReadFrequently: true}), px = w / rep; let t = tile; while (t.width > px * 1.9 && t.width > 16) { const q = canvas(Math.max(1, t.width >> 1), Math.max(1, t.height >> 1)); const z = q.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(t, 0, 0, q.width, q.height); t = q; }
  if (fill) { x.fillStyle = fill; x.fillRect(0, 0, w, h); } const p = x.createPattern(t, 'repeat'), s = px / t.width; p.setTransform(turn ? new DOMMatrix().translate(w / 2, h / 2).rotate(turn).translate(-w / 2, -h / 2).scale(s) : new DOMMatrix([s, 0, 0, s, 0, 0])); x.imageSmoothingQuality = 'high'; x.fillStyle = p; x.fillRect(0, 0, w, h); return c;
}

/* bright, worn edges: the paint or rust is rubbed off along the outline of every letter, with a dark line inside it.
   c: the picture, D: {v, w, h, max} distance from the outline, k: 0–1 */
export function wornEdge(c, D, k) {
  const w = c.width, h = c.height, x = c.getContext('2d'), im = x.getImageData(0, 0, w, h), d = im.data, n1 = fbm(256, 10, 4, 301), n2 = noiseTile(256, 96, 302), s = 256 / (Math.max(w, h) / 3.2);
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
    const r = bil(D.v, D.w, D.h, (X + .5) / w, (y + .5) / h) / D.max; if (r > .75) continue; const i = ((y * s & 255) << 8) + (X * s & 255), q = ((y * s * 2.7 & 255) << 8) + (X * s * 2.7 & 255), j = (n1[i] - .5) * .5 + (n2[q] - .5) * .16;
    const a = (1 - sstep(.10, .20, r + j * .55)) * k, b = (sstep(.14, .26, r + j * .5) - sstep(.28, .55, r + j * .5)) * k * .6, o = (y * w + X) * 4, g = 1 - b; for (let m = 0; m < 3; m++) { const v = d[o + m] * g; d[o + m] = v + (Math.max(v, [238, 238, 242][m]) - v) * a; }
  }
  x.putImageData(im, 0, 0);
}
/* a field whose outline is torn: every point is looked up a little to the side */
export function tornField(v, w, h, k, size) {
  const A = fbm(256, 6, 4, 311), B = fbm(256, 6, 4, 312), a = noiseTile(256, 64, 313), b = noiseTile(256, 64, 314), o = new Float32Array(v.length), s = 256 / (size * 2.2), big = size * .30 * k, small = size * .075 * k;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y * s & 255) << 8) + (x * s & 255), u = clamp(x + (A[i] - .5) * big + (a[i] - .5) * small, 0, w - 1.001), q = clamp(y + (B[i] - .5) * big + (b[i] - .5) * small, 0, h - 1.001), X = u | 0, Y = q | 0, fx = u - X, fy = q - Y, p = Y * w + X;
    o[y * w + x] = x < 2 || y < 2 || x > w - 3 || y > h - 3 ? 0 : lerp(lerp(v[p], v[p + 1], fx), lerp(v[p + w], v[p + w + 1], fx), fy);
  }
  return o;
}

/* ---------------------------------------------------------------- texture files of your own */
export const OWN = {tile: null, files: null, mirror: null, names: ''};
const ROLES = [['nrm', /normal|_nor|nrm|_n\.|_nmap/i], ['rough', /rough|_rgh|_r\./i], ['gloss', /gloss|smooth/i], ['metal', /metal|_met|_m\./i], ['hei', /height|disp|bump|_h\./i], ['glo', /emis|glow|_e\./i], ['skip', /(^|[_\W])(ao|ambient|occl\w*|opacity|alpha|mask|spec\w*|preview|render|sphere)([_\W]|$)/i], ['col', /./]];
export const roleOf = name => ROLES.find(r => r[1].test(name))[0];
const toTile = (im, max) => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = canvas(Math.max(2, Math.round(im.width * k)), Math.max(2, Math.round(im.height * k))), x = c.getContext('2d', {willReadFrequently: true}); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return c; };
/* a photo does not repeat by itself: compare its opposite edges with pixels that are next to each other */
function seams(c) { const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, at = (x, y) => (y * w + x) * 4, df = (a, b) => Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]); let e = 0, n = 0; for (let y = 0; y < h; y += 2) { e += df(at(0, y), at(w - 1, y)); n += df(at(w >> 1, y), at((w >> 1) + 1, y)); } for (let x = 0; x < w; x += 2) { e += df(at(x, 0), at(x, h - 1)); n += df(at(x, h >> 1), at(x, (h >> 1) + 1)); } return e > n * 2.2 + (w + h) * 4; }
const mirror = (c, normal) => { const w = c.width, h = c.height, o = canvas(w * 2, h * 2), x = o.getContext('2d'); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { let s = c; if (normal && (a || b)) { s = canvas(w, h); const z = s.getContext('2d'); z.drawImage(c, 0, 0); const im = z.getImageData(0, 0, w, h); for (let i = 0; i < im.data.length; i += 4) { if (a) im.data[i] = 255 - im.data[i]; if (b) im.data[i + 1] = 255 - im.data[i + 1]; } z.putImageData(im, 0, 0); } x.setTransform(a ? -1 : 1, 0, 0, b ? -1 : 1, a ? w * 2 : 0, b ? h * 2 : 0); x.drawImage(s, 0, 0); } return o; };
/* imgs: [{name, img}]. wantMirror: true, false or null (decide by looking at the edges) */
export function buildOwn(imgs, wantMirror, max = 1024) {
  const M = {}; for (const {name, img} of imgs) { let r = imgs.length === 1 ? 'col' : roleOf(name); if (r === 'skip') continue; if (!M[r]) M[r] = {c: toTile(img, max), name}; }
  if (!M.col && !Object.keys(M).length) return null; const first = (M.col || Object.values(M)[0]).c, w = first.width, h = first.height; for (const k in M) if (M[k].c.width !== w || M[k].c.height !== h) { const c = canvas(w, h); c.getContext('2d').drawImage(M[k].c, 0, 0, w, h); M[k].c = c; }
  const grey = (c, inv) => { const o = canvas(w, h), x = o.getContext('2d'), d = c.getContext('2d').getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const v = d.data[i] * .3 + d.data[i + 1] * .59 + d.data[i + 2] * .11; d.data[i] = d.data[i + 1] = d.data[i + 2] = inv ? 255 - v : v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return o; };
  let col = M.col && M.col.c; if (!col) { col = canvas(w, h); const x = col.getContext('2d'); x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, w, h); } else { const f = canvas(w, h), x = f.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); x.drawImage(col, 0, 0); col = f; }
  let hei = M.hei ? grey(M.hei.c) : grey(col), nrm = M.nrm && M.nrm.c, orm = null; const rg = M.rough ? grey(M.rough.c) : M.gloss ? grey(M.gloss.c, true) : null, mt = M.metal ? grey(M.metal.c) : null;
  if (nrm && /dx|directx/i.test(M.nrm.name)) { const x = nrm.getContext('2d'), d = x.getImageData(0, 0, w, h); for (let i = 1; i < d.data.length; i += 4) d.data[i] = 255 - d.data[i]; x.putImageData(d, 0, 0); }
  if (rg || mt) { orm = canvas(w, h); const x = orm.getContext('2d'), o = x.createImageData(w, h), a = rg && rg.getContext('2d').getImageData(0, 0, w, h).data, b = mt && mt.getContext('2d').getImageData(0, 0, w, h).data; for (let i = 0; i < o.data.length; i += 4) { o.data[i] = 255; o.data[i + 1] = a ? a[i] : 128; o.data[i + 2] = b ? b[i] : 0; o.data[i + 3] = 255; } x.putImageData(o, 0, 0); }
  let glo = M.glo ? M.glo.c : null; const mir = wantMirror ?? seams(col); if (mir) { col = mirror(col); hei = mirror(hei); if (nrm) nrm = mirror(nrm, true); if (orm) orm = mirror(orm); if (glo) glo = mirror(glo); }
  OWN.mirror = mir; OWN.names = Object.keys(M).join(','); const th = canvas(108, 108), tx = th.getContext('2d'), s = Math.min(w, h); tx.drawImage(M.col ? M.col.c : first, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 108, 108);
  return OWN.tile = {col, hei, nrm, orm, glo, metal: !!mt, thumb: th.toDataURL('image/jpeg', .85), flat: !M.hei && !M.nrm, lit: Object.keys(M).join() === 'col', mir};
}

/* ---------------------------------------------------------------- ready finishes: a material, a colour and a surface that suit each other.
   The metal colours are measured ones (gold, brass, copper, titanium), the values 3D programs use for real metal */
export const FINISHES = [
  {g: 'Photo real', id: 'lchrome', n: 'Liquid chrome', mat: ['chrome', {rough: .18}], color: '#ffffff', tex: ['liquid']},
  {g: 'Photo real', id: 'sfoil', n: 'Silver foil', mat: ['chrome', {rough: .22}], color: '#ffffff', tex: ['foil']},
  {g: 'Photo real', id: 'gfoil', n: 'Gold foil', mat: ['gold', {rough: .22}], color: '#ffc451', tex: ['foil2', {cover: 0}]},
  {g: 'Photo real', id: 'pfoil', n: 'Pink foil', mat: ['foil', {rough: .22}], color: '#ff6fb5', tex: ['foil', {cover: 0}]},
  {g: 'Photo real', id: 'mirror', n: 'Mirror steel', mat: ['metal', {rough: .25}], color: '#ffffff', tex: ['steel']},
  {g: 'Photo real', id: 'silver', n: 'Worn silver', mat: ['metal', {rough: .3}], color: '#ffffff', tex: ['swirl', {edge: .6}]},
  {g: 'Photo real', id: 'ledwall', n: 'LED wall', mat: ['matte', {}], color: '#ffffff', tex: ['led2']},
  {g: 'Photo real', id: 'ledphoto', n: 'LED screen', mat: ['matte', {}], color: '#ffffff', tex: ['led']},
  {g: 'Metal', id: 'hgold', n: 'Hammered gold', mat: ['gold', {rough: .2}], color: '#ffd98a', tex: ['hammered', {asColor: false, relief: .55}]},
  {g: 'Metal', id: 'blacksteel', n: 'Black steel', mat: ['metal', {rough: .3, shine: .5}], color: '#9a9fab', tex: ['scratched', {asColor: false, relief: .22}]},
  {g: 'Metal', id: 'titanium', n: 'Burnt titanium', mat: ['chrome', {rough: .2}], grad: 'burnt', tex: ['none']},
  {g: 'Metal', id: 'sunsetc', n: 'Sunset chrome', mat: ['chrome', {rough: .1}], grad: 'sunset', tex: ['none']},
  {g: 'Metal', id: 'liquidm', n: 'Liquid metal', mat: ['liquid', {}], color: '#f3f5f8', tex: ['ripple', {asColor: false, relief: .7}]},
  {g: 'Metal', id: 'rose', n: 'Rose gold', mat: ['copper', {rough: .16}], grad: 'rose', tex: ['none']},
  {g: 'Metal', id: 'plate', n: 'Brass plate', mat: ['gold', {rough: .34, shine: .4}], color: '#d6b97b', tex: ['diamond', {asColor: false, relief: .6}]},
  {g: 'Metal', id: 'blade', n: 'Damascus blade', mat: ['metal', {rough: .4, shine: .6}], color: '#ffffff', tex: ['damascus', {cover: .25, relief: .14}]},
  {g: 'Colour and shine', id: 'holo', n: 'Hologram', mat: ['iridescent', {rough: .12}], grad: 'hologram', tex: ['none']},
  {g: 'Colour and shine', id: 'jelly', n: 'Y2K jelly', mat: ['plastic', {rough: .08, shine: 1, film: .5}], grad: 'y2k', tex: ['none']},
  {g: 'Colour and shine', id: 'rim', n: 'Neon rim', mat: ['lacquer', {glow: .55}], paint: {stops: [{c: '#ff38c0', p: 0}, {c: '#5a0f8a', p: .3}, {c: '#0b0a12', p: .75}], type: 'edge'}, tex: ['none']},
  {g: 'Colour and shine', id: 'leo', n: 'Leopard gloss', mat: ['lacquer', {rough: .35}], color: '#ffffff', tex: ['leopard']},
  {g: 'Colour and shine', id: 'glam', n: 'Pink glitter', mat: ['foil', {rough: .4, metal: .85}], color: '#ffffff', tex: ['glitter']},
  {g: 'Colour and shine', id: 'street', n: 'Camo', mat: ['matte', {}], color: '#ffffff', tex: ['camo']},
  {g: 'Grunge and horror', id: 'oldiron', n: 'Old iron', mat: ['metal', {rough: .5, shine: .1}], color: '#ffffff', tex: ['rust']},
  {g: 'Grunge and horror', id: 'bloodm', n: 'Blood metal', mat: ['metal', {rough: .4, metal: .4, shine: .4}], color: '#ffffff', tex: ['blood', {edge: .75}]},
  {g: 'Grunge and horror', id: 'ogold', n: 'Old gold', mat: ['metal', {rough: .4, shine: .2}], color: '#ffffff', tex: ['oldgold', {edge: .35}]},
  {g: 'Grunge and horror', id: 'gsteel', n: 'Grunge steel', mat: ['metal', {rough: .45, shine: .2}], color: '#ffffff', tex: ['worn', {edge: .8}]},
  {g: 'Grunge and horror', id: 'bones', n: 'Bone and blood', mat: ['ceramic', {rough: .5, shine: .2}], color: '#ffffff', tex: ['bone', {edge: .4}]},
  {g: 'Grunge and horror', id: 'rag', n: 'Torn cloth', mat: ['matte', {}], color: '#ffffff', tex: ['cloth', {edge: .25}], torn: .7},
  {g: 'Grunge and horror', id: 'meat', n: 'Raw flesh', mat: ['ceramic', {rough: .25, shine: .7}], color: '#ffffff', tex: ['flesh', {edge: .3}], torn: .9},
  {g: 'Grunge and horror', id: 'inky', n: 'Ink speckle', mat: ['matte', {glow: .25}], color: '#ffffff', tex: ['ink'], torn: .45},
  {g: 'Festivals', id: 'redgold', n: 'Red and gold lacquer', mat: ['lacquer', {rough: .12, shine: 1}], paint: {stops: [{c: '#ffdc86', p: 0}, {c: '#d9952a', p: .26}, {c: '#c40d15', p: .36}, {c: '#8f0610', p: 1}], type: 'edge'}, tex: ['none']},
  {g: 'Festivals', id: 'fkrama', n: 'Krama', mat: ['matte', {}], color: '#ffffff', tex: ['krama']},
  {g: 'Festivals', id: 'fsilk', n: 'Khmer silk', mat: ['lacquer', {rough: .34, shine: .5}], color: '#ffffff', tex: ['silk']},
  {g: 'Festivals', id: 'pumpkin', n: 'Pumpkin', mat: ['lacquer', {rough: .28, shine: .7}], paint: {stops: [{c: '#ffc04a', p: 0}, {c: '#f5730c', p: .28}, {c: '#c8440a', p: .7}, {c: '#8a2606', p: 1}], type: 'edge'}, tex: ['none']},
  {g: 'Nature', id: 'lavarock', n: 'Lava rock', mat: ['matte', {}], color: '#ffffff', tex: ['lava']},
  {g: 'Nature', id: 'icecold', n: 'Ice', mat: ['ceramic', {rough: .3}], color: '#ffffff', tex: ['ice']},
  {g: 'Nature', id: 'dragon', n: 'Dragon skin', mat: ['metal', {rough: .3, metal: .7, shine: .7, film: .35}], color: '#ffffff', tex: ['scales']},
  {g: 'Nature', id: 'space', n: 'Galaxy', mat: ['lacquer', {rough: .25}], color: '#ffffff', tex: ['galaxy']},
  {g: 'Nature', id: 'gem', n: 'Crystal', mat: ['ceramic', {rough: .2, metal: .2, shine: 1, film: .5}], color: '#ffffff', tex: ['crystal']},
];
/* the pictures on the buttons: one sheet, 8 across; the textures come first, then the finishes */
export const SURF = {f: 'surfaces.jpg', keys: [...TEXTURES.map(t => t.id), ...FINISHES.map(f => 'f:' + f.id)], across: 8};

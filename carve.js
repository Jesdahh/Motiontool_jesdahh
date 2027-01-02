/* Carved shape for Logo 3D: every stroke rises in two flat faces to a sharp line down its middle, like letters cut from
   a block of metal. The middle line is found exactly: the outline is sampled, a Delaunay triangulation joins the samples,
   and the centres of its circles lie on that line. */
import * as THREE from 'three';
import Delaunator from './delaunator.js';

/* one closed outline: even samples, corners kept, and the direction the face leans at every sample */
function sampleLoop(pts, step) {
  const P = []; for (const p of pts) { const q = P[P.length - 1]; if (!q || Math.hypot(p.x - q[0], p.y - q[1]) > step * .08) P.push([p.x, p.y]); }
  if (P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < step * .08) P.pop();
  const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / step)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  return o;
}
function describe(L, win) {
  const n = L.length, edge = [], len = [], corner = new Uint8Array(n), dir = new Array(n);
  for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9; len.push(d); edge.push([-(b[1] - a[1]) / d, (b[0] - a[0]) / d]); }   /* points into the metal */
  /* a corner is a clear turn within a short distance */
  const turn = new Float32Array(n), run = (i, s) => { let x = 0, y = 0, d = 0, k = s > 0 ? i : (i - 1 + n) % n; for (let c = 0; c < n && d < win * .7; c++) { x += edge[k][0] * len[k]; y += edge[k][1] * len[k]; d += len[k]; k = (k + s + n) % n; } const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  for (let i = 0; i < n; i++) { const a = run(i, -1), b = run(i, 1); turn[i] = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]); }
  for (let i = 0; i < n; i++) { if (Math.abs(turn[i]) < .55) continue; let top = true, d = 0; for (let k = 1; k < n / 2 && d < win * .7 && top; k++) { d += len[(i + k - 1) % n]; if (Math.abs(turn[(i + k) % n]) > Math.abs(turn[i]) || Math.abs(turn[(i - k + n) % n]) >= Math.abs(turn[i])) top = false; } if (top) corner[i] = turn[i] > 0 ? 1 : 2; }
  /* light on the faces is smoothed along the outline, but never round a corner */
  const lean = new Array(n);
  for (let e = 0; e < n; e++) {
    let x = edge[e][0] * len[e], y = edge[e][1] * len[e];
    for (const s of [-1, 1]) { let d = len[e] / 2, k = e; for (let c = 0; c < n; c++) { const v = s > 0 ? (k + 1) % n : k; if (corner[v]) break; k = (k + s + n) % n; d += len[k] / 2; if (d > win * 1.6) break; const w = Math.exp(-(d * d) / (win * win)) * len[k]; x += edge[k][0] * w; y += edge[k][1] * w; d += len[k] / 2; } }
    const l = Math.hypot(x, y) || 1; lean[e] = [x / l, y / l];
  }
  for (let i = 0; i < n; i++) { const a = lean[(i - 1 + n) % n], b = lean[i], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; dir[i] = [x / l, y / l]; }
  return {edge: lean, dir, corner};
}
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };

/* shapes: THREE.Shape list. half = usual half width of the strokes, slope = steepness, body = half thickness of the
   block under the faces, lip = width of the small bright edge, cap = where wide areas level off.
   flat = width of a chisel cut instead: one straight cut along the edge, then a flat top. Narrow tips end in a true point */
export function carveGeo(shapes, {half, slope, body, lip, cap, step, flat = 0}) {
  const F = [], W = [], B = [];   /* faces, walls, lip: 9 position + 9 normal numbers per triangle */
  const rise = r => { const q = Math.max(0, r - lip); return lip * 1.5 * Math.min(1, r / lip) + slope * cap * Math.tanh(q / cap); }, steep = r => { const t = Math.tanh(Math.max(0, r - lip) / cap); return slope * (1 - t * t); };
  const tri = (out, a, b, c, na, nb, nc) => { out.push(a, b, c, na, nb, nc); };
  for (const sh of shapes) {
    let loops = [sh.getPoints(), ...sh.holes.map(h => h.getPoints())].map((l, k) => { let s = sampleLoop(l, step); if (s.length > 2 && (area(s) > 0) !== (k === 0)) s.reverse(); return s; }).filter(l => l.length > 2);
    if (!loops.length) continue; let D, start, N, next, prev, xy, find;
    for (let pass = 0; ; pass++) {
      start = []; N = 0; for (const l of loops) { start.push(N); N += l.length; } xy = new Float64Array(N * 2); next = new Int32Array(N); prev = new Int32Array(N);
      loops.forEach((l, k) => l.forEach((p, i) => { const g = start[k] + i; xy[g * 2] = p[0]; xy[g * 2 + 1] = p[1]; next[g] = start[k] + (i + 1) % l.length; prev[g] = start[k] + (i - 1 + l.length) % l.length; }));
      D = new Delaunator(xy); const T = D.triangles; find = new Map(); for (let e = 0; e < T.length; e++) find.set(T[e] * 1048576 + T[e % 3 === 2 ? e - 2 : e + 1], e);
      /* every outline piece must be an edge of the triangulation; if not, it is cut in half and tried again */
      let miss = 0; if (pass < 5) loops = loops.map((l, k) => { const o = []; l.forEach((p, i) => { o.push(p); const a = start[k] + i, b = next[a]; if (!find.has(a * 1048576 + b) && !find.has(b * 1048576 + a)) { miss++; const q = l[(i + 1) % l.length]; o.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); } }); return o; });
      if (!miss) break;
    }
    const T = D.triangles, HE = D.halfedges, nt = T.length / 3, cx = new Float64Array(nt), cy = new Float64Array(nt), cr = new Float64Array(nt), inside = new Uint8Array(nt), info = loops.map(l => describe(l, Math.max(step * 3, half * .22))), dir = [], edge = [], corner = [];
    info.forEach(q => { dir.push(...q.dir); edge.push(...q.edge); corner.push(...q.corner); });
    for (let t = 0; t < nt; t++) { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2], ax = xy[a * 2], ay = xy[a * 2 + 1], dx = xy[b * 2] - ax, dy = xy[b * 2 + 1] - ay, ex = xy[c * 2] - ax, ey = xy[c * 2 + 1] - ay, bl = dx * dx + dy * dy, cl = ex * ex + ey * ey, d = .5 / (dx * ey - dy * ex || 1e-12), x = (ey * bl - dy * cl) * d, y = (dx * cl - ex * bl) * d; cx[t] = ax + x; cy[t] = ay + y; cr[t] = Math.hypot(x, y); }
    /* delaunator turns clockwise or anticlockwise depending on the axes: look for the metal side of each outline piece */
    const ccw = (t) => { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2]; return (xy[b * 2] - xy[a * 2]) * (xy[c * 2 + 1] - xy[a * 2 + 1]) - (xy[b * 2 + 1] - xy[a * 2 + 1]) * (xy[c * 2] - xy[a * 2]) > 0; }, pos = nt && ccw(0), eIn = new Int32Array(N).fill(-1), stack = [], wall = new Uint8Array(T.length);
    for (let i = 0; i < N; i++) { const j = next[i], e = pos ? find.get(i * 1048576 + j) : find.get(j * 1048576 + i), o = pos ? find.get(j * 1048576 + i) : find.get(i * 1048576 + j); if (e !== undefined) { eIn[i] = Math.floor(e / 3); wall[e] = 1; stack.push(eIn[i]); } if (o !== undefined) wall[o] = 1; }
    while (stack.length) { const t = stack.pop(); if (inside[t]) continue; inside[t] = 1; for (let k = 0; k < 3; k++) if (!wall[t * 3 + k] && HE[t * 3 + k] >= 0) { const u = Math.floor(HE[t * 3 + k] / 3); if (!inside[u]) stack.push(u); } }
    /* at a needle-sharp tip the two sides can touch or cross, and the filling leaks out there: triangles that lie in the open are not part of the letter */
    const open = (x, y) => { let c = false, near = 1e9; for (let i = 0; i < N; i++) { const j = next[i], ax = xy[i * 2], ay = xy[i * 2 + 1], bx = xy[j * 2], by = xy[j * 2 + 1]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; const ex = bx - ax, ey = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), qx = ax + ex * k - x, qy = ay + ey * k - y, d = qx * qx + qy * qy; if (d < near) near = d; } return !c && near > step * step * .02; };
    for (let t = 0; t < nt; t++) if (inside[t]) { const a = T[t * 3] * 2, b = T[t * 3 + 1] * 2, d = T[t * 3 + 2] * 2; if (open((xy[a] + xy[b] + xy[d]) / 3, (xy[a + 1] + xy[b + 1] + xy[d + 1]) / 3)) inside[t] = 2; }
    let leak = 0; for (let t = 0; t < nt; t++) if (inside[t] === 2) { inside[t] = 0; leak++; } for (let i = 0; i < N; i++) if (eIn[i] >= 0 && !inside[eIn[i]]) eIn[i] = -1;
    /* three samples on one straight line give a circle of any size: such a centre goes no further than the one behind its longest side, and never out of the shape */
    for (let pass = 0, moved = 1; pass < 8 && moved; pass++) {
      moved = 0;
      for (let t = 0; t < nt; t++) {
        if (!inside[t]) continue; let best = -1, bl = 0; for (let k = 0; k < 3; k++) { const a = T[t * 3 + k], b = T[t * 3 + (k + 1) % 3], l = Math.hypot(xy[a * 2] - xy[b * 2], xy[a * 2 + 1] - xy[b * 2 + 1]); if (l > bl) { bl = l; best = k; } }
        const h = t * 3 + best, a = T[h], b = T[t * 3 + (best + 1) % 3], c = T[t * 3 + (best + 2) % 3], mx = (xy[a * 2] + xy[b * 2]) / 2, my = (xy[a * 2 + 1] + xy[b * 2 + 1]) / 2; let nx = -(xy[b * 2 + 1] - xy[a * 2 + 1]) / (bl || 1), ny = (xy[b * 2] - xy[a * 2]) / (bl || 1); if ((xy[c * 2] - mx) * nx + (xy[c * 2 + 1] - my) * ny > 0) { nx = -nx; ny = -ny; }
        const out = (cx[t] - mx) * nx + (cy[t] - my) * ny; if (!(out > 1e-7)) { if (out === out) continue; }
        const u = !wall[h] && HE[h] >= 0 ? Math.floor(HE[h] / 3) : -1, ok = u >= 0 && inside[u], lim = ok ? (cx[u] - mx) * nx + (cy[u] - my) * ny : 0; if (out <= lim + 1e-7) continue;
        if (ok) { cx[t] = cx[u]; cy[t] = cy[u]; } else { cx[t] = mx; cy[t] = my; } cr[t] = Math.hypot(xy[a * 2] - cx[t], xy[a * 2 + 1] - cy[t]); moved++;
      }
    }
    let big = 0; for (let t = 0; t < nt; t++) if (inside[t]) big = Math.max(big, cr[t]);
    const K = big > cap * .7 ? 5 : 1;
    /* a strip from the outline up to the middle line; p, q outline points (q = p for a fan), t, u the circles they reach */
    const strip = (p, q, t, u, np, nq) => {
      if (flat) {
        const E = (o, s, nn) => { const f = Math.min(1, flat / Math.max(1e-6, cr[s])), z = 1 / Math.hypot(slope, 1), at = f => [xy[o * 2] + (cx[s] - xy[o * 2]) * f, xy[o * 2 + 1] + (cy[s] - xy[o * 2 + 1]) * f, body + slope * Math.min(flat, f * cr[s])], top = v => { const x = .3 * v[0], y = .39 * v[1], l = 1 / Math.hypot(x, y, 1); return [x * l, y * l, l]; }, m = at(f), e = at(1); return {o: at(0), m, e, n: [-nn[0] * slope * z, -nn[1] * slope * z, z], tm: top(m), te: top(e), more: f < 1}; };
        const a = E(p, t, np), b = E(q, u, nq); if (p !== q) tri(B, a.o, b.o, b.m, a.n, b.n, b.n); tri(B, a.o, b.m, a.m, a.n, b.n, a.n);
        if (b.more) tri(F, a.m, b.m, b.e, a.tm, b.tm, b.te); if (a.more || b.more) tri(F, a.m, b.e, a.e, a.tm, b.te, a.te); return;
      }
      const A = [], Bb = []; for (let k = 0; k <= K + 1; k++) for (const [o, s, nn, L] of [[p, t, np, A], [q, u, nq, Bb]]) { const R = Math.max(1e-6, cr[s]), l = Math.min(.5, lip / R), f = k === 0 ? 0 : l + (1 - l) * (k - 1) / K, r = f * R, x = xy[o * 2] + (cx[s] - xy[o * 2]) * f, y = xy[o * 2 + 1] + (cy[s] - xy[o * 2 + 1]) * f; L.push([x, y, body + rise(r), nn, r]); }
      const N1 = (v, st) => { const z = 1 / Math.hypot(st, 1); return [-v[3][0] * st * z, -v[3][1] * st * z, z]; };
      for (let k = 0; k <= K; k++) { const a = A[k], b = Bb[k], c = Bb[k + 1], d = A[k + 1], out = k === 0 ? B : F, s = v => k === 0 ? 1.5 : steep(v[4]); if (k || p !== q) tri(out, a, b, c, N1(a, s(a)), N1(b, s(b)), N1(c, s(c))); tri(out, a, c, d, N1(a, s(a)), N1(c, s(c)), N1(d, s(d))); }
    };
    for (let i = 0; i < N; i++) {
      const j = next[i], t = eIn[i], ne = edge[i], ni = corner[i] ? ne : dir[i], nj = corner[j] ? ne : dir[j]; if (t >= 0) strip(i, j, t, t, ni, nj);
      /* the fan of circles round this sample, from this piece back to the one before */
      const end = eIn[prev[i]]; let c = t, guard = 0;
      while (t >= 0 && end >= 0 && c !== end && guard++ < 400) {
        const k = [0, 1, 2].find(q => T[c * 3 + q] === i); if (k === undefined) break;   /* leave through the edge that does not start the way we came */
        const h = pos ? c * 3 + (k + 2) % 3 : c * 3 + k; if (wall[h] || HE[h] < 0) break; const u = Math.floor(HE[h] / 3); if (!inside[u]) break;
        const far = s => { if (corner[i] !== 2) return corner[i] ? ne : dir[i]; const x = cx[s] - xy[i * 2], y = cy[s] - xy[i * 2 + 1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
        strip(i, i, u, c, far(u), far(c)); c = u;
      }
      /* side wall */
      const a = [xy[i * 2], xy[i * 2 + 1]], b = [xy[j * 2], xy[j * 2 + 1]], wi = [-ni[0], -ni[1], 0], wj = [-nj[0], -nj[1], 0], z = body;
      tri(W, [...a, z], [...a, -z], [...b, -z], wi, wi, wj); tri(W, [...a, z], [...b, -z], [...b, z], wi, wj, wj);
    }
  }
  const nF = F.length / 6, nB = B.length / 6, nW = W.length / 6, tot = (nF * 2 + nB * 2 + nW) * 3, P = new Float32Array(tot * 3), Q = new Float32Array(tot * 3); let o = 0;
  const put = (L, back) => { for (let i = 0; i < L.length; i += 6) for (const k of back ? [0, 2, 1] : [0, 1, 2]) { const p = L[i + k], n = L[i + 3 + k], s = back ? -1 : 1; P[o] = p[0]; P[o + 1] = p[1]; P[o + 2] = p[2] * s; Q[o] = n[0]; Q[o + 1] = n[1]; Q[o + 2] = n[2] * s; o += 3; } };
  put(F, false); put(F, true); put(W, false); put(B, false); put(B, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
  g.addGroup(0, nF * 6, 0); g.addGroup(nF * 6, nW * 3, 1); g.addGroup(nF * 6 + nW * 3, nB * 6, 2); g.userData.wall = [nF * 6, nW * 3]; return g;
}

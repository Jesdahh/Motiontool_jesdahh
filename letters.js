/* Whole letters. Sharp logos have long thin tips, hollow spikes and letters that touch. These helpers decide which
   piece belongs to which letter by looking at how the pieces really touch, so a tip, a tail or a serif stays with the
   letter it grows out of. Nothing here knows about 3D: label maps go in, label maps come out. */

/* how thick the logo is once narrow gaps are closed: the two thin lines of an outlined spike count as one wide spike */
export function solidMap(M, W, H, gap, chamfer) {
  const N = W * H, not = new Uint8Array(N);
  for (let i = 0; i < N; i++) not[i] = M[i] ? 0 : 1;
  const d1 = chamfer(not, W, H, false), fat = new Uint8Array(N); for (let i = 0; i < N; i++) fat[i] = d1[i] <= gap ? 1 : 0;
  const d2 = chamfer(fat, W, H, false), cl = new Uint8Array(N); for (let i = 0; i < N; i++) cl[i] = fat[i] && (M[i] || d2[i] > gap) ? 1 : 0;
  return chamfer(cl, W, H, true);
}
/* how many separate places a list of pixels forms (pixels closer than `near` belong together) */
export function places(px, W, near = 4) {
  const left = px.slice(), out = [];
  while (left.length) {
    const g = [left.pop()];
    for (let k = 0; k < g.length; k++) { const x = g[k] % W, y = (g[k] / W) | 0; for (let j = left.length - 1; j >= 0; j--) { const q = left[j]; if (Math.abs(q % W - x) <= near && Math.abs(((q / W) | 0) - y) <= near) { g.push(q); left[j] = left[left.length - 1]; left.pop(); } } }
    out.push(g);
  }
  return out;
}
/* the pieces of a label map, and where they touch. w: half the thickness of the joint at its thickest point */
function survey({W, M, dt, lab, box: [X0, Y0, X1, Y1]}) {
  const R = new Map(), J = new Map();
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const i = y * W + x, a = lab[i]; if (!M[i] || !a) continue;
    let b = R.get(a); if (!b) R.set(a, b = {id: a, x0: x, x1: x, y0: y, y1: y, n: 0, peak: 0});
    if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; b.n++; if (dt[i] > b.peak) b.peak = dt[i];
    for (const j of [x < X1 ? i + 1 : -1, y < Y1 ? i + W : -1, x < X1 && y < Y1 ? i + W + 1 : -1, x > X0 && y < Y1 ? i + W - 1 : -1]) {
      if (j < 0 || !M[j]) continue; const c = lab[j]; if (!c || c === a) continue;
      const k = a < c ? a + ':' + c : c + ':' + a; let q = J.get(k); if (!q) J.set(k, q = {a: Math.min(a, c), b: Math.max(a, c), px: [], w: 0});
      q.px.push(i); q.w = Math.max(q.w, Math.min(dt[i], dt[j]));
    }
  }
  return {R, J: [...J.values()]};
}
/* joins loose pieces to the letter they grow out of. Returns the letters that are left; `lab` is changed in place */
export function wholeLetters(o) {
  const {W, M, lab, rw, box: [X0, Y0, X1, Y1]} = o, {R, J} = survey(o), up = new Map([...R.keys()].map(k => [k, k])), find = k => { while (up.get(k) !== k) k = up.get(k); return k; };
  const join = (a, b) => { a = find(a); b = find(b); if (a === b) return; const p = R.get(a), q = R.get(b); up.set(a, b); q.x0 = Math.min(q.x0, p.x0); q.x1 = Math.max(q.x1, p.x1); q.y0 = Math.min(q.y0, p.y0); q.y1 = Math.max(q.y1, p.y1); q.n += p.n; q.peak = Math.max(q.peak, p.peak); q.core = (q.core || 0) + (p.core || 0); q.cx0 = Math.min(q.cx0 ?? 1e9, p.cx0 ?? 1e9); q.cx1 = Math.max(q.cx1 ?? -1, p.cx1 ?? -1); };
  const live = () => [...R.values()].filter(b => find(b.id) === b.id), tall = b => b.y1 - b.y0 + 1;
  /* the neighbours of a piece after everything joined so far, thickest joint first */
  const near = b => { const m = new Map(); for (const q of J) { const a = find(q.a), c = find(q.b); if (a === c || (a !== b.id && c !== b.id)) continue; const t = a === b.id ? c : a, e = m.get(t) || {id: t, w: 0, n: 0}; e.w = Math.max(e.w, q.w); e.n += q.px.length; m.set(t, e); } return [...m.values()].sort((p, q) => q.w - p.w || q.n - p.n); };
  const all = live(), total = all.reduce((s, b) => s + b.n, 0); let mh = 1, half = 0;
  for (const b of all.slice().sort((p, q) => tall(q) - tall(p))) { half += b.n; mh = tall(b); if (half >= total / 2) break; }
  /* the band where the letters themselves are: tails hang below it, spikes stand above it */
  const row = new Float32Array(Y1 - Y0 + 1); for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = y * W + x; if (M[i] && lab[i]) row[y - Y0]++; }
  const top = [...row].sort((a, b) => a - b)[Math.floor(row.length * .85)] || 1, core = [...row].map(v => v >= top * .5);
  for (let y = Y0; y <= Y1; y++) if (core[y - Y0]) for (let x = X0; x <= X1; x++) { const i = y * W + x; if (M[i] && lab[i]) { const b = R.get(lab[i]); b.core = (b.core || 0) + 1; b.cx0 = Math.min(b.cx0 ?? 1e9, x); b.cx1 = Math.max(b.cx1 ?? -1, x); } }
  const lines = core.reduce((s, v, i) => s + (v && !core[i - 1] ? 1 : 0), 0);
  let ch = 1, run = 0; for (const v of core) { run = v ? run + 1 : 0; ch = Math.max(ch, run); }   /* height of the letters without their spikes */
  const letter = b => tall(b) > mh * .52 && (lines > 1 || (b.core || 0) >= b.n * .42);
  for (let go = true; go;) {
    go = false;
    for (const b of live().sort((p, q) => p.n - q.n)) { if (letter(b)) continue; const k = near(b); if (!k.length) continue; join(b.id, k[0].id); go = true; break; }
  }
  /* two halves of one letter that meet at two places (the stem and the bowl of a D): solid joints, and together no wider than one letter */
  for (let go = true; go;) {
    go = false;
    const L = live().filter(b => b.core), ws = L.map(b => b.cx1 - b.cx0 + 1).sort((a, b) => a - b), lim = Math.min(ch * 1.1, Math.max(ch * .62, (ws[Math.floor(ws.length * .75)] || 1) * 1.3));
    for (const b of L) { for (const k of near(b)) {
      const c = R.get(k.id); if (!c.core) continue; const w = Math.max(b.cx1, c.cx1) - Math.min(b.cx0, c.cx0) + 1; if (w > lim) continue;
      const px = J.filter(q => { const s = find(q.a), t = find(q.b); return (s === b.id && t === c.id) || (s === c.id && t === b.id); }).flatMap(q => q.px), g = places(px, W).map(p => p.reduce((m, i) => Math.max(m, o.dt[i]), 0)).sort((p, q) => q - p);
      if (o.log) o.log.push([w / ch, ...g.map(v => v / rw)].map(v => +v.toFixed(2)));
      if (g.length > 1 && g[1] > rw * .3) { join(b.id, c.id); go = true; break; }
    } if (go) break; }
  }
  /* loose bits that touch nothing (a dot, an accent, a broken-off serif) go to the closest letter */
  const big = live().filter(letter), rest = live().filter(b => !big.includes(b));
  /* a smaller line of text has letters of its own: three or more pieces of one height in a row */
  for (const b of rest) { const h = tall(b), row = rest.filter(q => tall(q) < h * 1.5 && tall(q) > h / 1.5 && Math.min(q.y1, b.y1) - Math.max(q.y0, b.y0) > h * .5); if (h > 9 && row.length > 2) b.small = true; }
  for (const b of rest) if (b.small) big.push(b);
  for (const b of live()) {
    if (big.includes(b) || !big.length) continue; let best = null, bd = 1e9;
    for (const q of big) { const ov = Math.min(b.x1, q.x1) - Math.max(b.x0, q.x0), dy = Math.max(0, q.y0 - b.y1, b.y0 - q.y1), d = dy + Math.max(0, -ov) * 1.5; if (d < bd) { bd = d; best = q; } }
    if (best && (bd < mh * .5 || b.n < total * .012)) join(b.id, best.id);
  }
  const loose = live().filter(b => big.length && !big.includes(b));
  loose.forEach((b, i) => { for (let j = 0; j < i; j++) { const q = loose[j], ov = Math.min(b.x1, q.x1) - Math.max(b.x0, q.x0), gap = Math.max(q.y0 - b.y1, b.y0 - q.y1); if (find(q.id) === q.id && ov > .4 * Math.min(b.x1 - b.x0, q.x1 - q.x0) && gap < mh * .15) { join(b.id, q.id); break; } } });
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = y * W + x; if (lab[i] && up.has(lab[i])) lab[i] = find(lab[i]); }
  return {list: live(), mh, ch, core: core.map((v, i) => v ? i + Y0 : -1).filter(v => v >= 0)};
}
/* after letters were cut apart: a scrap that ended up on the wrong side of a cut goes back to the letter it is joined to */
export function sweepScraps(o) {
  const {W, M, lab, box: [X0, Y0, X1, Y1]} = o, w = X1 - X0 + 1, h = Y1 - Y0 + 1;
  for (let pass = 0; pass < 3; pass++) {
    const seen = new Int32Array(w * h), C = [null], sum = new Map(), top = new Map();
    for (let s = 0; s < w * h; s++) {
      const at = (Y0 + ((s / w) | 0)) * W + X0 + s % w, a = lab[at]; if (seen[s] || !M[at] || !a) continue;
      const id = C.length, c = {a, px: [at], to: new Map()}; C.push(c); seen[s] = id; const st = [s];
      while (st.length) { const q = st.pop(), x = q % w, y = (q / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const t = ny * w + nx, i = (Y0 + ny) * W + X0 + nx; if (!M[i] || !lab[i]) continue; if (lab[i] !== a) c.to.set(lab[i], (c.to.get(lab[i]) || 0) + 1); else if (!seen[t]) { seen[t] = id; c.px.push(i); st.push(t); } } }
      sum.set(a, (sum.get(a) || 0) + c.px.length); if (!top.get(a) || top.get(a).px.length < c.px.length) top.set(a, c);
    }
    let n = 0;
    for (let k = 1; k < C.length; k++) { const c = C[k]; if (top.get(c.a) === c || !c.to.size || c.px.length > top.get(c.a).px.length * .6) continue; const t = [...c.to].sort((p, q) => q[1] - p[1])[0][0]; for (const i of c.px) lab[i] = t; n++; }
    if (!n) break;
  }
  return [...survey(o).R.values()];
}
/* every joined-up shape is one piece: letters that touch stay together. Small loose bits go to the closest shape */
export function joinedShapes(o) {
  const {W, M, lab, box: [X0, Y0, X1, Y1], first} = o; let id = first; const st = [], done = new Uint8Array(M.length);
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const s = y * W + x; if (!M[s] || !lab[s] || done[s]) continue; id++; done[s] = 1; st.push(s);
    while (st.length) { const i = st.pop(), a = i % W, b = (i / W) | 0; lab[i] = id; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = a + dx, ny = b + dy; if (nx < X0 || ny < Y0 || nx > X1 || ny > Y1) continue; const j = ny * W + nx; if (M[j] && lab[j] && !done[j]) { done[j] = 1; st.push(j); } } }
  }
  return wholeLetters({...o, rw: 1e9}).list;
}

/* ---------------------------------------------------------------- fix letters by hand: join pieces, or cut one in two */
const SWATCH = ['#ff6a4d', '#3ec7ff', '#ffd23f', '#7cff6b', '#c77dff', '#ff9f43', '#2ee6c5', '#ff6bd6', '#8fa8ff', '#d4ff4d', '#ff8f8f', '#5ce0ff'];
const rgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
/* every empty pixel close to a letter takes the number of the closest letter, so soft edges belong to it too */
export function spread(lab, M, W, H, reach = 8) {
  const out = new Uint8Array(lab.length); let q = []; for (let i = 0; i < lab.length; i++) if (M[i] && lab[i]) { out[i] = lab[i]; q.push(i); }
  for (let d = 0; q.length; d++) { const n = []; for (const i of q) { const x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < lab.length && !out[j] && (M[j] || d < reach)) { out[j] = out[i]; n.push(j); } } q = n; }
  return out;
}
/* cut: the pixels under the line are taken out; what falls apart becomes separate pieces. Returns how many new pieces there are */
export function cutAlong(lab, M, W, H, line, next, least = .012) {
  const wall = new Uint8Array(W * H), hit = new Set();
  for (let s = 1; s < line.length; s++) {
    const [ax, ay] = line[s - 1], [bx, by] = line[s], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
    for (let k = 0; k <= n; k++) { const x = Math.round(ax + (bx - ax) * k / n), y = Math.round(ay + (by - ay) * k / n); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= W || v >= H) continue; const i = v * W + u; wall[i] = 1; if (M[i] && lab[i]) hit.add(lab[i]); } }
  }
  let made = 0;
  for (const a of hit) {
    const seen = new Uint8Array(W * H), C = []; let all = 0;
    for (let s = 0; s < W * H; s++) { if (lab[s] !== a || !M[s]) continue; all++; if (seen[s] || wall[s]) continue; const px = [s]; seen[s] = 1; for (let k = 0; k < px.length; k++) { const i = px[k], x = i % W; for (let dy = -W; dy <= W; dy += W) for (let dx = -1; dx <= 1; dx++) { if ((dx < 0 && !x) || (dx > 0 && x === W - 1)) continue; const j = i + dy + dx; if (j < 0 || j >= W * H || seen[j] || wall[j] || !M[j] || lab[j] !== a) continue; seen[j] = 1; px.push(j); } } C.push(px); }
    /* only pieces that the line really touches are new; a dot that was loose before stays with its letter */
    const near = px => px.some(i => { const x = i % W; for (let dy = -W; dy <= W; dy += W) for (let dx = -1; dx <= 1; dx++) if (!((dx < 0 && !x) || (dx > 0 && x === W - 1)) && wall[i + dy + dx]) return true; return false; });
    const P = C.filter(px => px.length > all * least && near(px)).sort((p, q) => q.length - p.length); if (P.length < 2) continue;
    for (const px of P.slice(1)) { if (next > 250) break; for (const i of px) lab[i] = next; next++; made++; }
    /* the pixels under the line go to whichever side is closer */
    let q = []; for (let i = 0; i < W * H; i++) if (wall[i] && M[i] && lab[i] === a) q.push(i);
    for (let g = 0; q.length && g < 12; g++) { const n = [], set = []; for (const i of q) { let t = 0; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && M[j] && lab[j] && !wall[j]) { t = lab[j]; break; } if (t) set.push([i, t]); else n.push(i); } for (const [i, t] of set) { lab[i] = t; wall[i] = 0; } if (!set.length) break; q = n; }
  }
  return made;
}
export function openLetters({frame, W, H, M, rgba, lab, still, T, esc, toast, done}) {
  let L = lab, keep = new Set(still), mode = 'join', undo = [], line = null, first = 0;
  const d = document.createElement('div'); d.className = 'l3paint l3letters'; d.innerHTML = `<canvas width="${W}" height="${H}"></canvas><div class="l3pbar"></div>`; frame.appendChild(d);
  const cv = d.querySelector('canvas'), x = cv.getContext('2d'), bar = d.querySelector('.l3pbar'), pic = x.createImageData(W, H);
  const ids = () => { const s = new Set(); for (let i = 0; i < L.length; i++) if (M[i] && L[i]) s.add(L[i]); return [...s]; };
  const draw = () => {
    const D = pic.data, pos = new Map(); for (let i = 0; i < L.length; i++) if (M[i] && L[i]) { const p = pos.get(L[i]) || [0, 0]; p[0] += i % W; p[1]++; pos.set(L[i], p); }
    /* neighbours get different colours: they are given out from left to right */
    const col = new Map([...pos].sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).map(([id], n) => [id, rgb(SWATCH[n % SWATCH.length])]));
    for (let i = 0; i < L.length; i++) { const o = i * 4; if (M[i] && L[i]) { const c = col.get(L[i]), l = (rgba[o] * .3 + rgba[o + 1] * .59 + rgba[o + 2] * .11) * rgba[o + 3] / 255, f = .55 + l / 255 * .45; for (let k = 0; k < 3; k++) D[o + k] = c[k] * f; } else { D[o] = D[o + 1] = 20; D[o + 2] = 24; } D[o + 3] = 255; }
    x.putImageData(pic, 0, 0);
    if (line && line.length > 1) { x.lineWidth = Math.max(2, W / 260); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.shadowColor = '#000'; x.shadowBlur = 4; x.setLineDash(mode === 'cut' ? [W / 70, W / 90] : []); x.beginPath(); line.forEach((p, n) => x[n ? 'lineTo' : 'moveTo'](...p)); x.stroke(); x.shadowBlur = 0; x.setLineDash([]); }
  };
  const menu = () => {
    const n = ids().length;
    bar.innerHTML = `<div class="l3chips"><button type="button" data-m="join" class="${mode === 'join' ? 'on' : ''}">${esc(T('Join'))}</button><button type="button" data-m="cut" class="${mode === 'cut' ? 'on' : ''}">${esc(T('Cut'))}</button><span style="align-self:center;font-size:13px;opacity:.75;margin-left:6px">${n} ${esc(T(n === 1 ? 'piece' : 'pieces'))}</span></div>
      <p class="l3note">${esc(T(mode === 'join' ? 'Each colour moves as one piece. Swipe from one piece over another to join them.' : 'Draw a line all the way across a piece to cut it in two.'))}</p>
      <div class="l3row"><button type="button" class="l3btn sm ghost" data-a="undo" ${undo.length ? '' : 'disabled'}>${esc(T('Undo'))}</button><button type="button" class="l3btn sm ghost" data-a="cancel">${esc(T('Cancel'))}</button><button type="button" class="l3btn sm acc" data-a="done">${esc(T('Done'))}</button></div>`;
  };
  const at = e => { const r = cv.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H); return [(e.clientX - r.left - (r.width - W * k) / 2) / k, (e.clientY - r.top - (r.height - H * k) / 2) / k]; };
  /* a finger is not exact: look a few pixels around it */
  const pick = ([px, py]) => { const R = Math.max(3, W / 120); let b = 0, bd = 1e9; for (let yy = Math.max(0, Math.floor(py - R)); yy <= Math.min(H - 1, py + R); yy++) for (let xx = Math.max(0, Math.floor(px - R)); xx <= Math.min(W - 1, px + R); xx++) { const i = yy * W + xx; if (!M[i] || !L[i]) continue; const q = (xx - px) ** 2 + (yy - py) ** 2; if (q < bd) { bd = q; b = L[i]; } } return b; };
  const back = () => { undo.push([L.slice(), new Set(keep)]); if (undo.length > 20) undo.shift(); };
  const merge = p => { const id = pick(p); if (!id) return; if (!first) { first = id; return; } if (id === first) return; for (let i = 0; i < L.length; i++) if (L[i] === id) L[i] = first; keep.delete(id); keep.delete(first); };
  cv.addEventListener('pointerdown', e => { e.stopPropagation(); cv.setPointerCapture(e.pointerId); back(); first = 0; line = [at(e)]; if (mode === 'join') merge(line[0]); draw(); });
  cv.addEventListener('pointermove', e => { if (!line) return; const p = at(e), q = line[line.length - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 5)); if (mode === 'join') for (let k = 1; k <= n; k++) merge([q[0] + (p[0] - q[0]) * k / n, q[1] + (p[1] - q[1]) * k / n]); line.push(p); draw(); });
  const up = () => {
    if (!line) return; const l = line; line = null; const old = undo[undo.length - 1][0];
    if (mode === 'cut' && l.length > 1) { const was = new Set(ids()), made = cutAlong(L, M, W, H, l, Math.max(0, ...was) + 1); if (made) { for (const [x0, y0] of l) keep.delete(pick([x0, y0])); } else toast(T('The line has to go all the way across the piece.'), 2600); }
    if (L.every((v, i) => v === old[i])) undo.pop(); draw(); menu();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const close = r => { d.remove(); done(r); };
  bar.onpointerdown = e => e.stopPropagation();
  bar.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    if (b.dataset.m) { mode = b.dataset.m; menu(); }
    else if (b.dataset.a === 'undo') { const u = undo.pop(); if (u) { [L, keep] = u; draw(); menu(); } }
    else if (b.dataset.a === 'cancel') close(null);
    else if (b.dataset.a === 'done') { const I = ids().sort((p, q) => p - q), to = new Uint8Array(256); I.forEach((v, n) => { to[v] = n + 1; }); for (let i = 0; i < L.length; i++) L[i] = to[L[i]]; close({lab: spread(L, M, W, H), still: [...keep].filter(v => to[v]).map(v => to[v])}); }
  };
  menu(); draw();
}

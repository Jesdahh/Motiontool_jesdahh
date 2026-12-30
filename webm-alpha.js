/* Transparent video for Logo 3D. VP9 stores transparency as a second, grey video next to the colours. This encodes
   both with WebCodecs and writes them into one WebM file (Matroska BlockAdditions, AlphaMode 1), frame by frame.
   The colour behind fully see-through pixels is set to black: a recorder leaves random colours there, and every
   app that ignores transparency would show them as a green or red mess. */
const u = (n, len) => { const b = []; do { b.unshift(n % 256); n = Math.floor(n / 256); } while (n > 0 || (len && b.length < len)); return new Uint8Array(b); };
const cat = l => { let n = 0; for (const a of l) n += a.length; const o = new Uint8Array(n); n = 0; for (const a of l) { o.set(a, n); n += a.length; } return o; };
const size = n => { let l = 1; while (n >= 2 ** (7 * l) - 1) l++; const b = u(n, l); b[0] |= 1 << (8 - l); return b; };
const el = (id, d) => { const b = d instanceof Uint8Array ? d : Array.isArray(d) ? cat(d) : typeof d === 'string' ? new TextEncoder().encode(d) : u(d); return cat([u(id), size(b.length), b]); };
const f64 = v => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return b; };
const s16 = v => { const b = new Uint8Array(2); new DataView(b.buffer).setInt16(0, v); return b; };

export const ALPHA_CODECS = [['vp09.00.41.08', 'V_VP9'], ['vp09.00.51.08', 'V_VP9'], ['vp8', 'V_VP8']];
export async function alphaCodec(width = 1080, height = 1080, framerate = 30) {
  if (!('VideoEncoder' in window) || !('VideoFrame' in window)) return null;
  for (const c of ALPHA_CODECS) { try { if ((await VideoEncoder.isConfigSupported({codec: c[0], width, height, bitrate: 8e6, framerate})).supported) return c; } catch (e) { /* next */ } }
  return null;
}
function writeFile(W, H, fps, codec, frames) {
  const ms = i => Math.round(i * 1000 / fps), head = el(0x1A45DFA3, [el(0x4286, 1), el(0x42F7, 1), el(0x42F2, 4), el(0x42F3, 8), el(0x4282, 'webm'), el(0x4287, 4), el(0x4285, 2)]);
  const info = el(0x1549A966, [el(0x2AD7B1, 1000000), el(0x4D80, 'Logo 3D'), el(0x5741, 'Logo 3D'), el(0x4489, f64(ms(frames.length)))]);
  const colour = el(0x55B0, [el(0x55B1, 1), el(0x55BA, 1), el(0x55BB, 1), el(0x55B9, 1)]);
  const tracks = el(0x1654AE6B, el(0xAE, [el(0xD7, 1), el(0x73C5, 1), el(0x83, 1), el(0x9C, 0), el(0x55EE, 1), el(0x86, codec), el(0x23E383, Math.round(1e9 / fps)), el(0xE0, [el(0xB0, W), el(0xBA, H), el(0x53C0, 1), colour])]));
  const clusters = [], cues = []; let pos = info.length + tracks.length;
  for (let i = 0; i < frames.length;) {
    const t0 = ms(i), parts = [el(0xE7, t0)]; let j = i;
    for (; j < frames.length && (j === i || !frames[j].key); j++) {
      const f = frames[j], g = [el(0xA1, [new Uint8Array([0x81]), s16(ms(j) - t0), new Uint8Array([0]), f.rgb])];
      if (j < frames.length - 1) g.push(el(0x9B, ms(j + 1) - ms(j)));
      if (!f.key) g.push(el(0xFB, s16(ms(j - 1) - ms(j))));
      g.push(el(0x75A1, el(0xA6, [el(0xEE, 1), el(0xA5, f.a)]))); parts.push(el(0xA0, g));
    }
    const c = el(0x1F43B675, parts); cues.push(el(0xBB, [el(0xB3, t0), el(0xB7, [el(0xF7, 1), el(0xF1, pos)])])); pos += c.length; clusters.push(c); i = j;
  }
  const cue = el(0x1C53BB6B, cues), len = pos + cue.length;
  return new Blob([head, u(0x18538067), size(len), info, tracks, ...clusters, cue], {type: 'video/webm'});
}
/* draw(i) returns the canvas with frame i; step(i) reports progress and returns true to stop */
export async function encodeAlpha({W, H, fps, N, bitrate, draw, step}) {
  const c = await alphaCodec(W, H, fps); if (!c) throw new Error('no VP9 encoder');
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d', {willReadFrequently: true});
  const cw = (W + 1) >> 1, ch = (H + 1) >> 1, n = W * H, frames = []; let err = null;
  const mk = (k, rate) => { let i = 0; const e = new VideoEncoder({output: q => { const b = new Uint8Array(q.byteLength); q.copyTo(b); const f = frames[i] || (frames[i] = {}); f[k] = b; if (k === 'rgb') f.key = q.type === 'key'; i++; }, error: e2 => { err = e2; }}); e.configure({codec: c[0], width: W, height: H, bitrate: rate, framerate: fps}); return e; };
  const E = mk('rgb', bitrate), A = mk('a', Math.round(bitrate * .5)), Y = new Uint8Array(n + 2 * cw * ch), Q = new Uint8Array(n + 2 * cw * ch).fill(128), R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
  const fade = new Float32Array(256); for (let i = 0; i < 256; i++) { const t = Math.min(1, i / 255 / .1); fade[i] = t * t * (3 - 2 * t); }
  const cs = {primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false};
  try {
    for (let i = 0; i < N; i++) {
      x.clearRect(0, 0, W, H); const src = await draw(i); x.drawImage(src, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data;
      for (let j = 0, p = 0; j < n; j++, p += 4) { const a = d[p + 3], k = fade[a], r = d[p] * k, g = d[p + 1] * k, b = d[p + 2] * k; Q[j] = a; R[j] = r; G[j] = g; B[j] = b; Y[j] = 16.5 + .18259 * r + .61423 * g + .06201 * b; }
      for (let cy = 0, o = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++, o++) {
        const a = cy * 2 * W + cx * 2, b = cx * 2 + 1 < W ? a + 1 : a, e = cy * 2 + 1 < H ? a + W : a, f = e + b - a, r = (R[a] + R[b] + R[e] + R[f]) / 4, g = (G[a] + G[b] + G[e] + G[f]) / 4, bl = (B[a] + B[b] + B[e] + B[f]) / 4;
        Y[n + o] = 128.5 - .10064 * r - .33857 * g + .43922 * bl; Y[n + cw * ch + o] = 128.5 + .43922 * r - .39894 * g - .04027 * bl;
      }
      const o = {format: 'I420', codedWidth: W, codedHeight: H, timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps), colorSpace: cs}, key = {keyFrame: i % (fps * 2) === 0};
      const v = new VideoFrame(Y, o), w = new VideoFrame(Q, o); E.encode(v, key); A.encode(w, key); v.close(); w.close();
      if (err) throw err; while (E.encodeQueueSize > 3 || A.encodeQueueSize > 3) await new Promise(r => setTimeout(r, 2));
      if (step(i)) return null; await new Promise(r => setTimeout(r, 0));
    }
    await Promise.all([E.flush(), A.flush()]); if (err) throw err;
    if (frames.length !== N || frames.some(f => !f.rgb || !f.a)) throw new Error('missing frames');
  } finally { for (const e of [E, A]) try { e.close(); } catch (q) { /* closed */ } }
  return writeFile(W, H, fps, c[1], frames);
}

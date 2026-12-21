/* Shared by PSD Poster and Logo 3D: turn a rendered RGB frame into a yuv420p (I420) VideoFrame with
   BT.709 matrix, BT.709 primaries and transfer, and limited ("TV", 16-235) range, and tag the file the same.
   Doing the conversion here, instead of leaving it to the browser's encoder, means every browser writes the
   same pixel format and colour tags, so players and editors (Premiere, Resolve, CapCut, LED servers) show
   the colours as previewed. */
(function () {
  const CS = {primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false};
  let cv = null, cx = null, buf = null;
  /* BT.709 coefficients, 8-bit limited range: Y 16..235, Cb/Cr 16..240 */
  const KR = .2126, KB = .0722, KG = 1 - KR - KB;
  const yR = 219 * KR / 255, yG = 219 * KG / 255, yB = 219 * KB / 255;
  const cbR = -224 * KR / (2 * (1 - KB)) / 255, cbG = -224 * KG / (2 * (1 - KB)) / 255, cbB = 224 * .5 / 255;
  const crR = 224 * .5 / 255, crG = -224 * KG / (2 * (1 - KR)) / 255, crB = -224 * KB / (2 * (1 - KR)) / 255;

  function frame(source, w, h, timestamp, duration) {
    if (!cv || cv.width !== w || cv.height !== h) {
      cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), {width: w, height: h});
      cx = cv.getContext('2d', {alpha: false, willReadFrequently: true});
    }
    cx.fillStyle = '#000'; cx.fillRect(0, 0, w, h); cx.drawImage(source, 0, 0, w, h);
    const px = cx.getImageData(0, 0, w, h).data, cw = (w + 1) >> 1, ch = (h + 1) >> 1, ySize = w * h, cSize = cw * ch;
    if (!buf || buf.length !== ySize + 2 * cSize) buf = new Uint8Array(ySize + 2 * cSize);
    const Y = buf, U0 = ySize, V0 = ySize + cSize;
    for (let i = 0, p = 0; i < ySize; i++, p += 4) Y[i] = 16 + yR * px[p] + yG * px[p + 1] + yB * px[p + 2] + .5;
    /* chroma from the average of each 2x2 block (centred siting) */
    for (let cy = 0; cy < ch; cy++) {
      const y0 = cy * 2, y1 = Math.min(h - 1, y0 + 1);
      for (let cxx = 0; cxx < cw; cxx++) {
        const x0 = cxx * 2, x1 = Math.min(w - 1, x0 + 1), a = (y0 * w + x0) * 4, b = (y0 * w + x1) * 4, c = (y1 * w + x0) * 4, d = (y1 * w + x1) * 4;
        const r = (px[a] + px[b] + px[c] + px[d]) * .25, g = (px[a + 1] + px[b + 1] + px[c + 1] + px[d + 1]) * .25, bl = (px[a + 2] + px[b + 2] + px[c + 2] + px[d + 2]) * .25, k = cy * cw + cxx;
        buf[U0 + k] = 128 + cbR * r + cbG * g + cbB * bl + .5;
        buf[V0 + k] = 128 + crR * r + crG * g + crB * bl + .5;
      }
    }
    return new VideoFrame(buf, {format: 'I420', codedWidth: w, codedHeight: h, timestamp, duration, colorSpace: CS});
  }
  /* make sure the container gets the same tags (MP4 'colr' box, WebM Colour element) */
  function meta(m) {
    if (m && m.decoderConfig) return {...m, decoderConfig: {...m.decoderConfig, colorSpace: CS}};
    return m;
  }
  /* encoder config hints: 4:2:0 8-bit, and no alpha */
  function config(conf) { return {...conf, alpha: 'discard'}; }
  window.YUV709 = {frame, meta, config, colorSpace: CS};
})();

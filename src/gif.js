// Minimal animated GIF89a encoder (global palette, LZW, transparency, loop).
function buildPalette(frames) {
  const map = new Map(); let hasAlpha = false;
  for (const f of frames) for (let i = 0; i < f.length; i += 4) {
    if (f[i + 3] < 128) { hasAlpha = true; continue; }
    map.set((f[i] << 16) | (f[i + 1] << 8) | f[i + 2], 0);
  }
  let colors = [...map.keys()];
  let shift = 0;
  while (colors.length > (hasAlpha ? 255 : 256)) { // too many colors: drop low bits until it fits
    shift++; const m = new Set();
    for (const c of map.keys()) m.add(quant(c, shift));
    colors = [...m];
  }
  const palette = []; const index = new Map();
  if (hasAlpha) palette.push(0);
  for (const c of colors) { index.set(c, palette.length); palette.push(c); }
  return { palette, index, shift, transIndex: hasAlpha ? 0 : -1 };
}
function quant(c, shift) {
  if (!shift) return c;
  const q = (v) => (v >> shift) << shift;
  return (q((c >> 16) & 255) << 16) | (q((c >> 8) & 255) << 8) | q(c & 255);
}
function lzw(indices, minCode) {
  const clear = 1 << minCode, eoi = clear + 1, out = [];
  let bits = 0, acc = 0, size = minCode + 1, next = eoi + 1;
  let dict = new Map();
  const emit = (code) => { acc |= code << bits; bits += size; while (bits >= 8) { out.push(acc & 255); acc >>>= 8; bits -= 8; } };
  emit(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i], key = prefix * 4096 + k;
    if (dict.has(key)) { prefix = dict.get(key); continue; }
    emit(prefix);
    if (next < 4096) { dict.set(key, next++); if (next - 1 === (1 << size) && size < 12) size++; }
    else { emit(clear); dict = new Map(); size = minCode + 1; next = eoi + 1; }
    prefix = k;
  }
  emit(prefix); emit(eoi);
  if (bits > 0) out.push(acc & 255);
  return out;
}
export function encodeGif(frames, w, h, delaysMs, loop = 0) {
  const { palette, index, shift, transIndex } = buildPalette(frames);
  let depth = 1; while ((1 << depth) < palette.length) depth++;
  depth = Math.max(depth, 2);
  const out = [];
  const u16 = (v) => out.push(v & 255, (v >> 8) & 255);
  out.push(...[..."GIF89a"].map(c => c.charCodeAt(0)));
  u16(w); u16(h); out.push(0x80 | (7 << 4) | (depth - 1), 0, 0);
  for (let i = 0; i < (1 << depth); i++) { const c = palette[i] || 0; out.push((c >> 16) & 255, (c >> 8) & 255, c & 255); }
  out.push(0x21, 0xff, 11, ...[..."NETSCAPE2.0"].map(c => c.charCodeAt(0)), 3, 1); u16(loop); out.push(0);
  frames.forEach((f, fi) => {
    const idx = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (f[i * 4 + 3] < 128) { idx[i] = Math.max(transIndex, 0); continue; }
      idx[i] = index.get(quant((f[i * 4] << 16) | (f[i * 4 + 1] << 8) | f[i * 4 + 2], shift));
    }
    out.push(0x21, 0xf9, 4, transIndex >= 0 ? 0x09 : 0x04);
    u16(Math.max(2, Math.round((delaysMs[fi] || 100) / 10))); out.push(Math.max(transIndex, 0), 0);
    out.push(0x2c); u16(0); u16(0); u16(w); u16(h); out.push(0);
    const minCode = depth; out.push(minCode);
    const data = lzw(idx, minCode);
    for (let p = 0; p < data.length; p += 255) { const chunk = data.slice(p, p + 255); out.push(chunk.length, ...chunk); }
    out.push(0);
  });
  out.push(0x3b);
  return new Uint8Array(out);
}

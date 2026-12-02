// Lumio Pixloom core: pure functions, no DOM. Runs in the browser and in Node.
export function createSprite(w = 32, h = 32) {
  return {
    w, h,
    layers: [{ name: 'Layer 1', visible: true, opacity: 1 }],
    frames: [{ delay: 100, cels: [new Uint8ClampedArray(w * h * 4)] }],
  };
}
export function cloneSprite(s) {
  return {
    w: s.w, h: s.h,
    layers: s.layers.map(l => ({ ...l })),
    frames: s.frames.map(f => ({ delay: f.delay, cels: f.cels.map(c => new Uint8ClampedArray(c)) })),
  };
}
export function hexToRgba(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}
export function rgbaToHex([r, g, b]) {
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}
export function getPx(cel, w, x, y) { const i = (y * w + x) * 4; return [cel[i], cel[i + 1], cel[i + 2], cel[i + 3]]; }
export function setPx(cel, w, h, x, y, c) {
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const i = (y * w + x) * 4; cel[i] = c[0]; cel[i + 1] = c[1]; cel[i + 2] = c[2]; cel[i + 3] = c[3];
}
// Composite visible layers of a frame (source-over with layer opacity).
export function flatten(s, fi) {
  const out = new Uint8ClampedArray(s.w * s.h * 4);
  const f = s.frames[fi];
  s.layers.forEach((l, li) => {
    if (!l.visible) return;
    const c = f.cels[li];
    for (let i = 0; i < c.length; i += 4) {
      const sa = (c[i + 3] / 255) * l.opacity;
      if (sa <= 0) continue;
      const da = out[i + 3] / 255;
      const oa = sa + da * (1 - sa);
      for (let k = 0; k < 3; k++) out[i + k] = (c[i + k] * sa + out[i + k] * da * (1 - sa)) / oa;
      out[i + 3] = oa * 255;
    }
  });
  return out;
}
export function linePoints(x0, y0, x1, y1) {
  const pts = []; let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
  for (;;) {
    pts.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return pts;
}
export function rectPoints(x0, y0, x1, y1, filled) {
  const pts = [], xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Math.min(y0, y1), yb = Math.max(y0, y1);
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++)
    if (filled || x === xa || x === xb || y === ya || y === yb) pts.push([x, y]);
  return pts;
}
export function ellipsePoints(x0, y0, x1, y1, filled) {
  const xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Math.min(y0, y1), yb = Math.max(y0, y1);
  const cx = (xa + xb) / 2, cy = (ya + yb) / 2, rx = (xb - xa) / 2 + 0.5, ry = (yb - ya) / 2 + 0.5;
  const inside = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  const pts = [];
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    if (!inside(x, y)) continue;
    if (filled || !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) pts.push([x, y]);
  }
  return pts;
}
// Reflect points for symmetry drawing. mode: 'none' | 'x' | 'y' | 'xy'
export function mirrorPoints(pts, w, h, mode) {
  if (mode === 'none') return pts;
  const out = [];
  for (const [x, y] of pts) {
    out.push([x, y]);
    if (mode === 'x' || mode === 'xy') out.push([w - 1 - x, y]);
    if (mode === 'y' || mode === 'xy') out.push([x, h - 1 - y]);
    if (mode === 'xy') out.push([w - 1 - x, h - 1 - y]);
  }
  return out;
}
export function floodFill(cel, w, h, x, y, color, contiguous = true, tolerance = 0) {
  if (x < 0 || y < 0 || x >= w || y >= h) return 0;
  const t = getPx(cel, w, x, y);
  if (t.every((v, i) => v === color[i])) return 0;
  const match = (px) => Math.max(Math.abs(px[0] - t[0]), Math.abs(px[1] - t[1]), Math.abs(px[2] - t[2]), Math.abs(px[3] - t[3])) <= tolerance;
  let n = 0;
  if (!contiguous) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
      if (match(getPx(cel, w, i, j))) { setPx(cel, w, h, i, j, color); n++; }
    return n;
  }
  const seen = new Uint8Array(w * h), stack = [[x, y]];
  while (stack.length) {
    const [px, py] = stack.pop();
    if (px < 0 || py < 0 || px >= w || py >= h || seen[py * w + px]) continue;
    seen[py * w + px] = 1;
    if (!match(getPx(cel, w, px, py))) continue;
    setPx(cel, w, h, px, py, color); n++;
    stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
  }
  return n;
}
export function resizeCanvas(s, nw, nh, ax = 0, ay = 0) {
  const out = createSprite(nw, nh); out.layers = s.layers.map(l => ({ ...l })); out.frames = [];
  for (const f of s.frames) {
    const cels = f.cels.map(c => {
      const n = new Uint8ClampedArray(nw * nh * 4);
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const tx = x + ax, ty = y + ay;
        if (tx < 0 || ty < 0 || tx >= nw || ty >= nh) continue;
        const si = (y * s.w + x) * 4, di = (ty * nw + tx) * 4;
        for (let k = 0; k < 4; k++) n[di + k] = c[si + k];
      }
      return n;
    });
    out.frames.push({ delay: f.delay, cels });
  }
  return out;
}
export function shiftCel(cel, w, h, dx, dy, wrap = true) {
  const n = new Uint8ClampedArray(cel.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let tx = x + dx, ty = y + dy;
    if (wrap) { tx = (tx % w + w) % w; ty = (ty % h + h) % h; } else if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
    const si = (y * w + x) * 4, di = (ty * w + tx) * 4;
    for (let k = 0; k < 4; k++) n[di + k] = cel[si + k];
  }
  return n;
}
export function flipCel(cel, w, h, horizontal) {
  const n = new Uint8ClampedArray(cel.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const tx = horizontal ? w - 1 - x : x, ty = horizontal ? y : h - 1 - y;
    const si = (y * w + x) * 4, di = (ty * w + tx) * 4;
    for (let k = 0; k < 4; k++) n[di + k] = cel[si + k];
  }
  return n;
}
// ---- Undo/redo: whole-cel snapshots keyed by frame/layer ----
export class History {
  constructor(limit = 200) { this.undo = []; this.redo = []; this.limit = limit; }
  push(entry) { this.undo.push(entry); if (this.undo.length > this.limit) this.undo.shift(); this.redo.length = 0; }
  canUndo() { return this.undo.length > 0; }
  canRedo() { return this.redo.length > 0; }
  undoTo(sprite) { return this._swap(sprite, this.undo, this.redo); }
  redoTo(sprite) { return this._swap(sprite, this.redo, this.undo); }
  _swap(sprite, from, to) {
    const e = from.pop(); if (!e) return null;
    const cur = new Uint8ClampedArray(sprite.frames[e.f].cels[e.l]);
    sprite.frames[e.f].cels[e.l].set(e.data);
    to.push({ f: e.f, l: e.l, data: cur });
    return e;
  }
}
// ---- Save format ----
const b64 = (u8) => (typeof Buffer !== 'undefined' ? Buffer.from(u8).toString('base64') : btoa(String.fromCharCode(...u8)));
const unb64 = (s) => (typeof Buffer !== 'undefined' ? new Uint8ClampedArray(Buffer.from(s, 'base64')) : Uint8ClampedArray.from(atob(s), c => c.charCodeAt(0)));
export function serialize(s) {
  return JSON.stringify({
    app: 'pixloom', version: 1, w: s.w, h: s.h, layers: s.layers,
    frames: s.frames.map(f => ({ delay: f.delay, cels: f.cels.map(c => b64(c)) })),
  });
}
export function deserialize(text) {
  const o = JSON.parse(text);
  if (o.app !== 'pixloom' && o.app !== 'lumio-pixel') throw new Error('Not a Lumio Pixloom file');
  if (!(o.w > 0 && o.h > 0 && o.w <= 512 && o.h <= 512)) throw new Error('Bad canvas size');
  const s = { w: o.w, h: o.h, layers: o.layers.map(l => ({ name: String(l.name), visible: !!l.visible, opacity: Number(l.opacity) })), frames: [] };
  for (const f of o.frames) {
    const cels = f.cels.map(c => unb64(c));
    if (cels.length !== s.layers.length || cels.some(c => c.length !== o.w * o.h * 4)) throw new Error('Corrupt frame data');
    s.frames.push({ delay: Number(f.delay) || 100, cels });
  }
  if (!s.frames.length) throw new Error('No frames');
  return s;
}
// Spritesheet: frames laid out in a horizontal strip.
export function spritesheet(s, cols = s.frames.length) {
  const rows = Math.ceil(s.frames.length / cols), W = cols * s.w, H = rows * s.h;
  const out = new Uint8ClampedArray(W * H * 4);
  s.frames.forEach((_, fi) => {
    const px = flatten(s, fi), ox = (fi % cols) * s.w, oy = Math.floor(fi / cols) * s.h;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const si = (y * s.w + x) * 4, di = ((oy + y) * W + ox + x) * 4;
      for (let k = 0; k < 4; k++) out[di + k] = px[si + k];
    }
  });
  return { w: W, h: H, data: out };
}

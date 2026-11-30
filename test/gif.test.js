import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeGif } from '../src/gif.js';

// Independent GIF decoder used only to verify the encoder round-trips.
function decodeGif(buf) {
  let p = 6; const w = buf[p] | buf[p + 1] << 8, h = buf[p + 2] | buf[p + 3] << 8; const flags = buf[p + 4]; p += 7;
  const pal = []; const n = 1 << ((flags & 7) + 1);
  for (let i = 0; i < n; i++) pal.push([buf[p++], buf[p++], buf[p++]]);
  const frames = []; let trans = -1, delay = 0, loop = null;
  while (buf[p] !== 0x3b) {
    if (buf[p] === 0x21) {
      const label = buf[p + 1]; p += 2;
      if (label === 0xf9) { if (buf[p + 1] & 1) trans = buf[p + 4]; else trans = -1; delay = (buf[p + 2] | buf[p + 3] << 8) * 10; }
      if (label === 0xff) { const id = String.fromCharCode(...buf.slice(p + 1, p + 12)); if (id === 'NETSCAPE2.0') loop = buf[p + 14] | buf[p + 15] << 8; }
      while (buf[p] !== 0) p += buf[p] + 1; p++;
    } else if (buf[p] === 0x2c) {
      p += 10; const minCode = buf[p++]; const data = [];
      while (buf[p] !== 0) { for (let i = 0; i < buf[p]; i++) data.push(buf[p + 1 + i]); p += buf[p] + 1; } p++;
      const px = lzwDecode(data, minCode, w * h);
      const rgba = new Uint8ClampedArray(w * h * 4);
      px.forEach((ci, i) => { if (ci === trans) return; rgba.set([...pal[ci], 255], i * 4); });
      frames.push({ rgba, delay });
    }
  }
  return { w, h, frames, loop };
}
function lzwDecode(data, minCode, total) {
  const clear = 1 << minCode, eoi = clear + 1; let size = minCode + 1, dict, out = [], prev = null, bits = 0, acc = 0, di = 0;
  const reset = () => { dict = []; for (let i = 0; i < clear; i++) dict.push([i]); dict.push(null, null); size = minCode + 1; prev = null; };
  reset();
  let guard=0; while (out.length < total) { if (++guard > total + 10) throw new Error("decoder runaway at dict "+dict.length+" size "+size);
    while (bits < size) { acc |= data[di++] << bits; bits += 8; }
    const code = acc & ((1 << size) - 1); acc >>>= size; bits -= size;
    if (code === clear) { reset(); continue; }
    if (code === eoi) break;
    let entry;
    if (code < dict.length) entry = dict[code]; else entry = [...prev, prev[0]];
    out.push(...entry);
    if (prev) dict.push([...prev, entry[0]]);
    if (dict.length === (1 << size) && size < 12) size++;
    prev = entry;
  }
  return out;
}
const solid = (w, h, c) => { const a = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) a.set(c, i * 4); return a; };

test('round-trips frames, delay and loop flag', () => {
  const f1 = solid(8, 8, [255, 0, 0, 255]), f2 = solid(8, 8, [0, 0, 255, 255]);
  f2.set([0, 255, 0, 255], 4 * 10);
  const g = decodeGif(encodeGif([f1, f2], 8, 8, [120, 300], 0));
  assert.equal(g.w, 8); assert.equal(g.frames.length, 2);
  assert.deepEqual([...g.frames[0].rgba], [...f1]);
  assert.deepEqual([...g.frames[1].rgba], [...f2]);
  assert.equal(g.frames[0].delay, 120); assert.equal(g.frames[1].delay, 300); assert.equal(g.loop, 0);
});
test('keeps transparency', () => {
  const f = solid(4, 4, [10, 20, 30, 255]); f.set([0, 0, 0, 0], 0);
  const g = decodeGif(encodeGif([f], 4, 4, [100]));
  assert.equal(g.frames[0].rgba[3], 0); assert.equal(g.frames[0].rgba[7], 255);
});
test('large noisy image with many colors still decodes to right size', () => {
  const w = 64, h = 64, f = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) f.set([(i * 37) & 255, (i * 91) & 255, (i * 13) & 255, 255], i * 4);
  const g = decodeGif(encodeGif([f], w, h, [100]));
  assert.equal(g.frames[0].rgba.length, f.length);
});
test('many pixels with 200 colors exercises dictionary reset and is lossless', () => {
  const w = 200, h = 200, f = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) f.set([((i * 7919) >> 3) % 100, (i * 31) % 200 < 100 ? 10 : 90, 0, 255], i * 4);
  const g = decodeGif(encodeGif([f], w, h, [100]));
  assert.ok(Buffer.from(g.frames[0].rgba).equals(Buffer.from(f)));
});

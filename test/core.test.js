import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.js';

test('line is connected and includes endpoints', () => {
  const pts = C.linePoints(0, 0, 7, 3);
  assert.deepEqual(pts[0], [0, 0]); assert.deepEqual(pts.at(-1), [7, 3]);
  for (let i = 1; i < pts.length; i++) assert.ok(Math.abs(pts[i][0] - pts[i - 1][0]) <= 1 && Math.abs(pts[i][1] - pts[i - 1][1]) <= 1);
});
test('rect outline vs filled counts', () => {
  assert.equal(C.rectPoints(0, 0, 4, 4, true).length, 25);
  assert.equal(C.rectPoints(0, 0, 4, 4, false).length, 16);
});
test('filled ellipse is symmetric', () => {
  const pts = new Set(C.ellipsePoints(0, 0, 10, 6, true).map(p => p.join()));
  for (const p of pts) { const [x, y] = p.split(',').map(Number); assert.ok(pts.has(`${10 - x},${y}`)); assert.ok(pts.has(`${x},${6 - y}`)); }
});
test('mirror xy quadruples off-center points', () => {
  assert.equal(C.mirrorPoints([[1, 2]], 8, 8, 'xy').length, 4);
  assert.equal(C.mirrorPoints([[1, 2]], 8, 8, 'none').length, 1);
});
test('flood fill contiguous stops at walls, global does not', () => {
  const w = 5, h = 5, cel = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) C.setPx(cel, w, h, 2, y, [0, 0, 0, 255]);
  assert.equal(C.floodFill(cel, w, h, 0, 0, [255, 0, 0, 255]), 10);
  assert.deepEqual(C.getPx(cel, w, 4, 4), [0, 0, 0, 0]);
  assert.equal(C.floodFill(cel, w, h, 4, 4, [0, 255, 0, 255], false), 10);
});
test('fill with the same color is a no-op', () => {
  const cel = new Uint8ClampedArray(16 * 4); assert.equal(C.floodFill(cel, 4, 4, 0, 0, [0, 0, 0, 0]), 0);
});
test('flatten honours visibility and opacity', () => {
  const s = C.createSprite(2, 1); s.layers.push({ name: 'top', visible: true, opacity: 0.5 }); s.frames[0].cels.push(new Uint8ClampedArray(8));
  C.setPx(s.frames[0].cels[0], 2, 1, 0, 0, [255, 0, 0, 255]);
  C.setPx(s.frames[0].cels[1], 2, 1, 0, 0, [0, 0, 255, 255]);
  const px = C.flatten(s, 0);
  assert.ok(Math.abs(px[0] - 127.5) < 2 && Math.abs(px[2] - 127.5) < 2 && px[3] === 255);
  s.layers[1].visible = false;
  assert.deepEqual([...C.flatten(s, 0).slice(0, 4)], [255, 0, 0, 255]);
});
test('history undo/redo restores cels', () => {
  const s = C.createSprite(4, 4), h = new C.History();
  h.push({ f: 0, l: 0, data: new Uint8ClampedArray(s.frames[0].cels[0]) });
  C.setPx(s.frames[0].cels[0], 4, 4, 1, 1, [9, 9, 9, 255]);
  h.undoTo(s); assert.deepEqual(C.getPx(s.frames[0].cels[0], 4, 1, 1), [0, 0, 0, 0]);
  h.redoTo(s); assert.deepEqual(C.getPx(s.frames[0].cels[0], 4, 1, 1), [9, 9, 9, 255]);
});
test('serialize round trip and validation', () => {
  const s = C.createSprite(3, 3); C.setPx(s.frames[0].cels[0], 3, 3, 2, 2, [1, 2, 3, 255]);
  const t = C.deserialize(C.serialize(s));
  assert.deepEqual(C.getPx(t.frames[0].cels[0], 3, 2, 2), [1, 2, 3, 255]);
  assert.throws(() => C.deserialize('{"app":"other"}'));
  assert.throws(() => C.deserialize(JSON.stringify({ app: 'lumio-pixel', w: 2, h: 2, layers: [{ name: 'a', visible: true, opacity: 1 }], frames: [{ delay: 1, cels: ['AAAA'] }] })));
});
test('shift wraps and flip works', () => {
  const w = 3, h = 1, c = new Uint8ClampedArray(12); C.setPx(c, w, h, 2, 0, [5, 5, 5, 255]);
  assert.deepEqual(C.getPx(C.shiftCel(c, w, h, 1, 0), w, 0, 0), [5, 5, 5, 255]);
  assert.deepEqual(C.getPx(C.flipCel(c, w, h, true), w, 0, 0), [5, 5, 5, 255]);
});
test('resizeCanvas anchors content', () => {
  const s = C.createSprite(2, 2); C.setPx(s.frames[0].cels[0], 2, 2, 0, 0, [7, 7, 7, 255]);
  const r = C.resizeCanvas(s, 4, 4, 1, 1);
  assert.deepEqual(C.getPx(r.frames[0].cels[0], 4, 1, 1), [7, 7, 7, 255]);
});
test('spritesheet dimensions', () => {
  const s = C.createSprite(4, 4); s.frames.push({ delay: 100, cels: [new Uint8ClampedArray(64)] });
  const sh = C.spritesheet(s); assert.equal(sh.w, 8); assert.equal(sh.h, 4);
});

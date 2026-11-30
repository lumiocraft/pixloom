import * as C from './core.js';
// A bouncing slime with a shadow layer: used for the first-run demo and the README.
export function demoSprite() {
  const s = C.createSprite(32, 32);
  s.layers = [{ name: 'Shadow', visible: true, opacity: 0.6 }, { name: 'Slime', visible: true, opacity: 1 }];
  s.frames = [];
  const squash = [0, 0.15, 0.3, 0.1, -0.15, -0.2, -0.1, 0.05];
  const lift = [0, 0, 0, 5, 10, 12, 8, 2];
  squash.forEach((q, i) => {
    const shadow = new Uint8ClampedArray(32 * 32 * 4), body = new Uint8ClampedArray(32 * 32 * 4);
    const sw = 7 - lift[i] / 4;
    for (const [x, y] of C.ellipsePoints(16 - Math.round(sw), 26, 16 + Math.round(sw), 28, true)) C.setPx(shadow, 32, 32, x, y, [10, 8, 25, 255]);
    const rx = Math.round(9 + q * 14), ry = Math.round(8 - q * 12), cy = 22 - lift[i] - ry;
    const pts = C.ellipsePoints(16 - rx, cy - ry, 16 + rx, cy + ry, true);
    for (const [x, y] of pts) {
      const t = (y - (cy - ry)) / (2 * ry + 1);
      C.setPx(body, 32, 32, x, y, t < 0.35 ? [120, 240, 190, 255] : t < 0.75 ? [60, 205, 150, 255] : [35, 150, 120, 255]);
    }
    for (const [x, y] of C.ellipsePoints(16 - rx, cy - ry, 16 + rx, cy + ry, false)) C.setPx(body, 32, 32, x, y, [20, 90, 85, 255]);
    for (const [x, y] of C.rectPoints(16 - rx / 2 - 1, cy - 2, 16 - rx / 2, cy, true).concat(C.rectPoints(16 + rx / 2, cy - 2, 16 + rx / 2 + 1, cy, true)))
      C.setPx(body, 32, 32, Math.round(x), Math.round(y), [15, 30, 40, 255]);
    for (const [x, y] of C.rectPoints(14, cy + ry - 3, 17, cy + ry - 3, true)) C.setPx(body, 32, 32, x, y, [15, 30, 40, 255]);
    for (const [x, y] of C.rectPoints(16 - rx + 3, cy - ry + 2, 16 - rx + 5, cy - ry + 3, true)) C.setPx(body, 32, 32, x, y, [220, 255, 240, 255]);
    s.frames.push({ delay: 90, cels: [shadow, body] });
  });
  return s;
}

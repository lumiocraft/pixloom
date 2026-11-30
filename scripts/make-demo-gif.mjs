// Renders the built-in demo sprite to an animated GIF with the same encoder the app uses.
import fs from 'node:fs';
import { demoSprite } from '../src/demo.js';
import { flatten } from '../src/core.js';
import { encodeGif } from '../src/gif.js';
const s = demoSprite(), k = 8, frames = [];
for (let i = 0; i < s.frames.length; i++) {
  const px = flatten(s, i), o = new Uint8ClampedArray(s.w * k * s.h * k * 4);
  for (let y = 0; y < s.h * k; y++) for (let x = 0; x < s.w * k; x++) {
    const si = (((y / k) | 0) * s.w + ((x / k) | 0)) * 4, di = (y * s.w * k + x) * 4;
    o.set(px.subarray(si, si + 4), di);
  }
  frames.push(o);
}
fs.writeFileSync(process.argv[2] || 'slime.gif', encodeGif(frames, s.w * k, s.h * k, s.frames.map(f => f.delay), 0));

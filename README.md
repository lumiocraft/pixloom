# Pixloom

A pixel art and sprite animation editor that runs in your browser. No install, no account, no uploads, no dependencies. Your work stays on your machine.

**Try it:** https://lumiocraft.github.io/pixloom/

![Pixloom editing a sprite](docs/editor-demo.gif)

Draw on layers, animate with frames and onion skin, paint with symmetry, then export a GIF, a PNG or a spritesheet. The GIF encoder is written from scratch in about 80 lines and is tested against an independent decoder.

| Editor | Mid-edit with symmetry and layers |
|---|---|
| ![Editor](docs/editor.png) | ![Editing](docs/editing.png) |

Everything in these images and in the GIF above is real output from the app, captured in headless Chrome by driving the real UI (clicks, strokes, undo).

## Start here

1. Open https://lumiocraft.github.io/pixloom/ in any browser. Nothing to install, no account, nothing is uploaded.
2. Draw with the pencil, add layers in the layer list, and add frames when you want animation. The symmetry buttons mirror your strokes.
3. Use Export when the sprite is ready: an animated GIF, a PNG of the current frame, or a spritesheet.

Projects save and reopen as `.lpx` files, and the editor keeps a local autosave in this browser.

## Colours

Warm charcoal with one orange accent, solid fills only, no gradients. Orange marks the active tool and the primary action; the default palette is warm and earth toned so the art matches the frame.

## Features

- **Tools:** pencil, eraser, flood fill (Shift for global fill), line, rectangle, ellipse, color picker, move layer with wrap-around
- **Symmetry:** mirror horizontally, vertically or both while you draw
- **Layers:** add, delete, rename (double-click), hide, per-layer opacity
- **Animation:** unlimited frames, per-frame duration, duplicate, live preview with fps, onion skin
- **Export:** animated GIF (with transparency, auto-upscaled to about 512 px), PNG of the current frame, one-row spritesheet
- **Projects:** save and open `.lpx` files (plain JSON), automatic local autosave
- **Comfort:** undo and redo, zoom to cursor, pan with Space, 32 color palette plus any color, brush sizes 1 to 8, works on touch screens
- **Keyboard:** `B` `E` `G` `L` `R` `O` `I` `M` tools, `X` swap colors, `[` `]` brush size, `,` `.` or arrows for frames, `Ctrl+Z` / `Ctrl+Y`

## Why another pixel editor

[Piskel](https://github.com/piskelapp/piskel) (13k stars) set the bar for a free browser sprite editor. Pixloom keeps what made it popular (zero setup, GIF export, animation preview) and aims for a leaner, more current take: no framework, no build step, native ES modules, a modern interface that works on a phone, symmetry painting and per-layer opacity built in, and a small tested core you can reuse in your own tools.

## Run locally

```bash
git clone https://github.com/lumiocraft/pixloom
cd pixloom
python3 -m http.server 8000   # or any static server
# open http://localhost:8000
```

Open `http://localhost:8000/#demo` to start from the built-in animated slime.

## Use the core in your own project

`src/core.js` (drawing, fill, layers, serialization, spritesheets) and `src/gif.js` (GIF89a encoder) have no DOM dependencies and run in Node.

```js
import { demoSprite } from './src/demo.js';
import { flatten } from './src/core.js';
import { encodeGif } from './src/gif.js';
const s = demoSprite();
const frames = s.frames.map((_, i) => flatten(s, i));
fs.writeFileSync('slime.gif', encodeGif(frames, s.w, s.h, s.frames.map(f => f.delay)));
```

`node scripts/make-demo-gif.mjs out.gif` renders the demo this way. Result:

![Slime](docs/slime.gif)

## Tests

```bash
npm test
```

16 tests cover line, rectangle and ellipse geometry, symmetry, flood fill, layer compositing, undo and redo, save format validation, spritesheets, and GIF encoding (round trip through an independent decoder, transparency, 200 color images, LZW dictionary reset). CI runs them on every push.

## Limits

- Animated GIF has 256 colors per file. Images with more are reduced automatically.
- Maximum canvas is 256 x 256 for new sprites.
- Frames share one timeline (no tags or multiple animations per file yet).

## License

MIT

---

Made by Lumiocraft - https://github.com/lumiocraft

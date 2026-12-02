import * as C from './src/core.js';
import { encodeGif } from './src/gif.js';
import { demoSprite } from './src/demo.js';

const $ = (id) => document.getElementById(id);
const PALETTE = ['#171513','#3a332b','#6b5d4c','#b3a48f','#f3ece2','#ffffff','#4a1d12','#8c2f14','#e8590c','#ffa94d','#9c3d00','#f97316','#fbbf24','#ffd166','#ffe8a3','#1f5c2e','#2b8a3e','#4ade80','#b2f2bb','#5c4033','#a0785a','#c8a165','#7a4a1e','#d9a441','#e8c39e','#8a5a2b','#d97706','#f5d0a9','#6b4226','#a9714b','#8a8175','#ded5c7'];
const state = {
  s: null, f: 0, l: 0, tool: 'pencil', fg: '#f97316', bg: '#171513', zoom: 12, ox: 0, oy: 0,
  brush: 1, sym: 'none', filled: false, grid: true, onion: false, playing: true, hist: new C.History(), drag: null,
};
const cv = $('canvas'), ctx = cv.getContext('2d'), vp = $('viewport');
const TOOLS = [
  ['pencil', 'B', 'Pencil', '<path d="M4 20l1-5L16 4l4 4L9 19z"/>'],
  ['eraser', 'E', 'Eraser', '<path d="M4 16l9-9 6 6-5 5H8z"/><path d="M8 21h12"/>'],
  ['fill', 'G', 'Fill', '<path d="M5 12l7-7 7 7-7 7z"/><path d="M20 16c0 2-1 3-1 3s-1-1-1-3 1-2 1-2 1 0 1 2z"/>'],
  ['line', 'L', 'Line', '<path d="M5 19L19 5"/>'],
  ['rect', 'R', 'Rectangle', '<rect x="5" y="6" width="14" height="12" rx="1"/>'],
  ['ellipse', 'O', 'Ellipse', '<ellipse cx="12" cy="12" rx="8" ry="6"/>'],
  ['picker', 'I', 'Color picker', '<path d="M14 5l5 5-9 9H5v-5z"/>'],
  ['move', 'M', 'Move layer (wraps)', '<path d="M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4"/>'],
];
$('tools').innerHTML = TOOLS.map(([id, k, name, svg]) => `<button class="tool" data-tool="${id}" title="${name} (${k})"><svg viewBox="0 0 24 24">${svg}</svg><kbd>${k}</kbd></button>`).join('');
$('palette').innerHTML = PALETTE.map(c => `<button style="background:${c}" data-c="${c}" title="${c}"></button>`).join('');

function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200); }
const cel = () => state.s.frames[state.f].cels[state.l];
const fgRgba = () => C.hexToRgba(state.fg);

function fit() {
  const { w, h } = state.s;
  state.zoom = Math.max(2, Math.min(40, Math.floor(Math.min((vp.clientWidth - 60) / w, (vp.clientHeight - 60) / h))));
  center();
}
function center() { state.ox = Math.round((vp.clientWidth - state.s.w * state.zoom) / 2); state.oy = Math.round((vp.clientHeight - state.s.h * state.zoom) / 2); }

let overlay = null; // preview points while dragging shapes
function render() {
  const { s, zoom: z } = state;
  cv.width = s.w * z; cv.height = s.h * z;
  cv.style.left = state.ox + 'px'; cv.style.top = state.oy + 'px';
  ctx.imageSmoothingEnabled = false;
  const cs = Math.max(1, z / 2);
  for (let y = 0; y < s.h * 2; y++) for (let x = 0; x < s.w * 2; x++) { ctx.fillStyle = (x + y) & 1 ? '#2a2622' : '#201d1a'; ctx.fillRect(x * cs, y * cs, cs, cs); }
  const draw = (px, alpha) => {
    const t = document.createElement('canvas'); t.width = s.w; t.height = s.h;
    t.getContext('2d').putImageData(new ImageData(px, s.w, s.h), 0, 0);
    ctx.globalAlpha = alpha; ctx.drawImage(t, 0, 0, s.w * z, s.h * z); ctx.globalAlpha = 1;
  };
  if (state.onion && state.f > 0) draw(C.flatten(s, state.f - 1), 0.3);
  draw(C.flatten(s, state.f), 1);
  if (overlay) { ctx.fillStyle = overlay.color; ctx.globalAlpha = 0.85; for (const [x, y] of overlay.pts) ctx.fillRect(x * z, y * z, z, z); ctx.globalAlpha = 1; }
  if (state.grid && z >= 6) {
    ctx.strokeStyle = '#3b372f'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = 1; x < s.w; x++) { ctx.moveTo(x * z + .5, 0); ctx.lineTo(x * z + .5, s.h * z); }
    for (let y = 1; y < s.h; y++) { ctx.moveTo(0, y * z + .5); ctx.lineTo(s.w * z, y * z + .5); }
    ctx.stroke();
  }
  $('stSize').textContent = `${s.w} x ${s.h}`; $('stZoom').textContent = `${Math.round(z * 100)}%`;
}

function renderPanels() {
  document.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === state.tool));
  $('fg').style.background = state.fg; $('bg').style.background = state.bg; $('picker').value = state.fg;
  document.querySelectorAll('.palette button').forEach(b => b.classList.toggle('on', b.dataset.c === state.fg));
  const ul = $('layers'); ul.innerHTML = '';
  state.s.layers.forEach((l, i) => {
    const li = document.createElement('li'); li.className = i === state.l ? 'on' : '';
    li.innerHTML = `<button class="eye ${l.visible ? '' : 'off'}" title="Toggle visibility">${l.visible ? '\u25C9' : '\u25CB'}</button><span>${l.name.replace(/</g, '&lt;')}</span><input type="range" min="0" max="100" value="${Math.round(l.opacity * 100)}" title="Opacity">`;
    li.onclick = () => { state.l = i; renderPanels(); };
    li.querySelector('.eye').onclick = (e) => { e.stopPropagation(); l.visible = !l.visible; changed(); };
    li.querySelector('input').onclick = (e) => e.stopPropagation();
    li.querySelector('input').oninput = (e) => { l.opacity = e.target.value / 100; render(); renderFrames(); saveSoon(); };
    li.querySelector('span').ondblclick = () => { const n = prompt('Layer name', l.name); if (n) { l.name = n.slice(0, 40); renderPanels(); saveSoon(); } };
    ul.appendChild(li);
  });
  $('btnUndo').disabled = !state.hist.canUndo(); $('btnRedo').disabled = !state.hist.canRedo();
  $('delLayer').disabled = state.s.layers.length < 2; $('delFrame').disabled = state.s.frames.length < 2;
}
function renderFrames() {
  const box = $('frames'); box.innerHTML = '';
  state.s.frames.forEach((f, i) => {
    const d = document.createElement('div'); d.className = 'frame' + (i === state.f ? ' on' : '');
    const c = document.createElement('canvas'); c.width = state.s.w; c.height = state.s.h;
    c.getContext('2d').putImageData(new ImageData(C.flatten(state.s, i), state.s.w, state.s.h), 0, 0);
    d.appendChild(c);
    const inp = document.createElement('input'); inp.value = f.delay + ' ms'; inp.title = 'Frame duration in ms';
    inp.onclick = (e) => e.stopPropagation();
    inp.onchange = () => { const v = parseInt(inp.value, 10); f.delay = Math.min(5000, Math.max(20, isNaN(v) ? 100 : v)); inp.value = f.delay + ' ms'; saveSoon(); };
    d.appendChild(inp);
    d.onclick = () => { state.f = i; refresh(); };
    box.appendChild(d);
  });
}
function refresh() { render(); renderPanels(); renderFrames(); }
function changed() { refresh(); saveSoon(); }

// ---------- drawing ----------
function pos(e) {
  const r = cv.getBoundingClientRect();
  return [Math.floor((e.clientX - r.left) / state.zoom), Math.floor((e.clientY - r.top) / state.zoom)];
}
function brushPts(pts) {
  const n = state.brush; if (n === 1) return pts;
  const out = [], a = -Math.floor((n - 1) / 2);
  for (const [x, y] of pts) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) out.push([x + a + i, y + a + j]);
  return out;
}
function paint(pts, color) {
  const { w, h } = state.s, c = cel();
  for (const [x, y] of C.mirrorPoints(brushPts(pts), w, h, state.sym)) C.setPx(c, w, h, x, y, color);
}
const ERASE = [0, 0, 0, 0];
function pointerDown(e) {
  if (e.button === 1 || state.space) { state.drag = { pan: true, sx: e.clientX, sy: e.clientY, ox: state.ox, oy: state.oy }; vp.setPointerCapture(e.pointerId); return; }
  if (!state.s.layers[state.l].visible) { toast('This layer is hidden'); return; }
  const [x, y] = pos(e), tool = state.tool;
  const erase = e.button === 2;
  if (tool === 'picker') { pick(x, y, e.button === 2); return; }
  vp.setPointerCapture(e.pointerId);
  const snap = new Uint8ClampedArray(cel());
  state.drag = { x0: x, y0: y, last: [x, y], snap, erase, move: [0, 0] };
  if (tool === 'fill') {
    const col = erase ? ERASE : fgRgba(), n = C.floodFill(cel(), state.s.w, state.s.h, x, y, col, !e.shiftKey, 0);
    if (n) { state.hist.push({ f: state.f, l: state.l, data: snap }); changed(); } state.drag = null; return;
  }
  if (tool === 'pencil' || tool === 'eraser') { paint([[x, y]], tool === 'eraser' || erase ? ERASE : fgRgba()); render(); }
}
function pointerMove(e) {
  const [x, y] = pos(e); $('stCoord').textContent = (x >= 0 && y >= 0 && x < state.s.w && y < state.s.h) ? `${x}, ${y}` : '-';
  const d = state.drag; if (!d) return;
  if (d.pan) { state.ox = d.ox + e.clientX - d.sx; state.oy = d.oy + e.clientY - d.sy; render(); return; }
  const tool = state.tool, color = tool === 'eraser' || d.erase ? ERASE : fgRgba();
  if (tool === 'pencil' || tool === 'eraser') {
    paint(C.linePoints(d.last[0], d.last[1], x, y), color); d.last = [x, y]; render();
  } else if (tool === 'move') {
    const dx = x - d.x0, dy = y - d.y0; cel().set(C.shiftCel(d.snap, state.s.w, state.s.h, dx, dy)); d.move = [dx, dy]; render();
  } else if (['line', 'rect', 'ellipse'].includes(tool)) {
    let pts = tool === 'line' ? C.linePoints(d.x0, d.y0, x, y) : tool === 'rect' ? C.rectPoints(d.x0, d.y0, x, y, state.filled) : C.ellipsePoints(d.x0, d.y0, x, y, state.filled);
    pts = C.mirrorPoints(tool === 'line' ? brushPts(pts) : pts, state.s.w, state.s.h, state.sym);
    overlay = { pts, color: d.erase ? '#ffffff' : state.fg }; d.pts = pts; render();
  }
}
function pointerUp() {
  const d = state.drag; state.drag = null; if (!d || d.pan) return;
  const tool = state.tool;
  if (['line', 'rect', 'ellipse'].includes(tool) && d.pts) {
    const color = d.erase ? ERASE : fgRgba(), { w, h } = state.s;
    for (const [x, y] of d.pts) C.setPx(cel(), w, h, x, y, color);
  }
  overlay = null;
  if (!d.snap.every((v, i) => v === cel()[i])) state.hist.push({ f: state.f, l: state.l, data: d.snap });
  changed();
}
function pick(x, y, secondary) {
  if (x < 0 || y < 0 || x >= state.s.w || y >= state.s.h) return;
  const px = C.getPx(C.flatten(state.s, state.f), state.s.w, x, y);
  if (px[3] === 0) return;
  const hex = C.rgbaToHex(px); if (secondary) state.bg = hex; else state.fg = hex; renderPanels();
}
vp.addEventListener('pointerdown', pointerDown);
vp.addEventListener('pointermove', pointerMove);
vp.addEventListener('pointerup', pointerUp);
vp.addEventListener('pointercancel', pointerUp);
vp.addEventListener('contextmenu', e => e.preventDefault());
vp.addEventListener('wheel', e => {
  e.preventDefault();
  const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) / state.zoom, py = (e.clientY - r.top) / state.zoom;
  const nz = Math.max(2, Math.min(48, state.zoom + (e.deltaY < 0 ? 2 : -2)));
  const vr = vp.getBoundingClientRect();
  state.zoom = nz; state.ox = Math.round(e.clientX - vr.left - px * nz); state.oy = Math.round(e.clientY - vr.top - py * nz); render();
}, { passive: false });

// ---------- UI wiring ----------
$('tools').onclick = (e) => { const b = e.target.closest('.tool'); if (b) { state.tool = b.dataset.tool; renderPanels(); } };
$('palette').onclick = (e) => { const b = e.target.closest('button'); if (b) { state.fg = b.dataset.c; renderPanels(); } };
$('picker').oninput = (e) => { state.fg = e.target.value; renderPanels(); };
$('fg').onclick = () => $('picker').click();
$('bg').onclick = swap;
function swap() { [state.fg, state.bg] = [state.bg, state.fg]; renderPanels(); }
$('brush').oninput = (e) => { state.brush = +e.target.value; $('brushV').textContent = e.target.value; };
$('sym').onchange = (e) => { state.sym = e.target.value; };
$('filled').onchange = (e) => { state.filled = e.target.checked; };
$('grid').onchange = (e) => { state.grid = e.target.checked; render(); };
$('onion').onchange = (e) => { state.onion = e.target.checked; render(); };
$('addLayer').onclick = () => { const s = state.s; s.layers.push({ name: 'Layer ' + (s.layers.length + 1), visible: true, opacity: 1 }); s.frames.forEach(f => f.cels.push(new Uint8ClampedArray(s.w * s.h * 4))); state.l = s.layers.length - 1; state.hist = new C.History(); changed(); };
$('delLayer').onclick = () => { const s = state.s; if (s.layers.length < 2) return; s.layers.splice(state.l, 1); s.frames.forEach(f => f.cels.splice(state.l, 1)); state.l = Math.max(0, state.l - 1); state.hist = new C.History(); changed(); };
$('addFrame').onclick = () => { const s = state.s; s.frames.splice(state.f + 1, 0, { delay: s.frames[state.f].delay, cels: s.layers.map(() => new Uint8ClampedArray(s.w * s.h * 4)) }); state.f++; state.hist = new C.History(); changed(); };
$('dupFrame').onclick = () => { const s = state.s, f = s.frames[state.f]; s.frames.splice(state.f + 1, 0, { delay: f.delay, cels: f.cels.map(c => new Uint8ClampedArray(c)) }); state.f++; state.hist = new C.History(); changed(); };
$('delFrame').onclick = () => { const s = state.s; if (s.frames.length < 2) return; s.frames.splice(state.f, 1); state.f = Math.min(state.f, s.frames.length - 1); state.hist = new C.History(); changed(); };
function undo() { const e = state.hist.undoTo(state.s); if (e) { state.f = e.f; state.l = e.l; changed(); } }
function redo() { const e = state.hist.redoTo(state.s); if (e) { state.f = e.f; state.l = e.l; changed(); } }
$('btnUndo').onclick = undo; $('btnRedo').onclick = redo;
$('btnNew').onclick = () => {
  const v = prompt('Canvas size (width x height, up to 256)', '32x32'); if (!v) return;
  const m = /^\s*(\d{1,3})\s*[x,* ]\s*(\d{1,3})\s*$/i.exec(v); const w = m && +m[1], h = m && +m[2];
  if (!m || w < 1 || h < 1 || w > 256 || h > 256) { toast('Use a size like 32x32 (max 256)'); return; }
  load(C.createSprite(w, h));
};
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function pngBlob(w, h, data, scale) {
  return new Promise(res => {
    const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
    if (scale === 1) return t.toBlob(res, 'image/png');
    const o = document.createElement('canvas'); o.width = w * scale; o.height = h * scale; const c = o.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(t, 0, 0, w * scale, h * scale); o.toBlob(res, 'image/png');
  });
}
const exportScale = () => Math.max(1, Math.min(16, Math.floor(512 / Math.max(state.s.w, state.s.h))));
$('btnPng').onclick = async () => { const s = state.s; download('sprite.png', await pngBlob(s.w, s.h, C.flatten(s, state.f), exportScale())); toast('Saved sprite.png'); };
$('btnSheet').onclick = async () => { const sh = C.spritesheet(state.s); download('spritesheet.png', await pngBlob(sh.w, sh.h, sh.data, 1)); toast('Saved spritesheet.png (1x, one row)'); };
$('btnGif').onclick = () => {
  const s = state.s, k = exportScale(); const frames = [];
  for (let i = 0; i < s.frames.length; i++) {
    const px = C.flatten(s, i);
    if (k === 1) frames.push(px); else {
      const o = new Uint8ClampedArray(s.w * k * s.h * k * 4);
      for (let y = 0; y < s.h * k; y++) for (let x = 0; x < s.w * k; x++) { const si = (Math.floor(y / k) * s.w + Math.floor(x / k)) * 4, di = (y * s.w * k + x) * 4; o[di] = px[si]; o[di + 1] = px[si + 1]; o[di + 2] = px[si + 2]; o[di + 3] = px[si + 3]; }
      frames.push(o);
    }
  }
  const bytes = encodeGif(frames, s.w * k, s.h * k, s.frames.map(f => f.delay), 0);
  download('animation.gif', new Blob([bytes], { type: 'image/gif' })); toast(`Saved animation.gif (${s.w * k}x${s.h * k}, ${s.frames.length} frames)`);
};
$('btnSave').onclick = () => { download('sprite.lpx', new Blob([C.serialize(state.s)], { type: 'application/json' })); toast('Saved sprite.lpx'); };
$('btnOpen').onclick = () => $('fileOpen').click();
$('fileOpen').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { load(C.deserialize(await f.text())); toast('Opened ' + f.name); } catch (err) { toast('Could not open: ' + err.message); }
};
function load(s) { state.s = s; state.f = 0; state.l = Math.min(s.layers.length - 1, 0 + (s.layers.length > 1 ? s.layers.length - 1 : 0)); state.hist = new C.History(); fit(); refresh(); saveSoon(); }

// ---------- keyboard ----------
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
  if (e.code === 'Space') { state.space = true; vp.style.cursor = 'grab'; e.preventDefault(); return; }
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.shiftKey ? redo() : undo(); e.preventDefault(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'y') { redo(); e.preventDefault(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = TOOLS.find(t => t[1].toLowerCase() === k); if (t) { state.tool = t[0]; renderPanels(); return; }
  if (k === 'x') swap();
  if (k === 'arrowright' || k === '.') { state.f = (state.f + 1) % state.s.frames.length; refresh(); }
  if (k === 'arrowleft' || k === ',') { state.f = (state.f - 1 + state.s.frames.length) % state.s.frames.length; refresh(); }
  if (k === '[') { $('brush').value = state.brush = Math.max(1, state.brush - 1); $('brushV').textContent = state.brush; }
  if (k === ']') { $('brush').value = state.brush = Math.min(8, state.brush + 1); $('brushV').textContent = state.brush; }
});
addEventListener('keyup', (e) => { if (e.code === 'Space') { state.space = false; vp.style.cursor = ''; } });
addEventListener('resize', () => { center(); render(); });

// ---------- preview animation ----------
const pv = $('preview'), pctx = pv.getContext('2d');
let pi = 0, pt = 0;
$('play').onclick = () => { state.playing = !state.playing; $('play').textContent = state.playing ? 'Pause' : 'Play'; };
$('fps').onchange = (e) => { const v = Math.min(60, Math.max(1, +e.target.value || 10)); e.target.value = v; state.s.frames.forEach(f => f.delay = Math.round(1000 / v)); renderFrames(); saveSoon(); };
function tick(now) {
  const s = state.s;
  if (s && state.playing && now - pt >= (s.frames[pi % s.frames.length]?.delay || 100)) { pt = now; pi = (pi + 1) % s.frames.length; }
  if (s) {
    const i = Math.min(pi, s.frames.length - 1);
    if (pv.width !== s.w) { pv.width = s.w; pv.height = s.h; }
    pctx.putImageData(new ImageData(C.flatten(s, state.playing ? i : state.f), s.w, s.h), 0, 0);
  }
  requestAnimationFrame(tick);
}

// ---------- autosave ----------
let st; function saveSoon() { clearTimeout(st); st = setTimeout(() => { try { localStorage.setItem('pixloom:autosave', C.serialize(state.s)); } catch {} }, 400); }

(function init() {
  let s = null;
  if (location.hash === '#demo') s = demoSprite();
  else { try { const t = localStorage.getItem('pixloom:autosave') || localStorage.getItem('lumio-pixel:autosave'); if (t) s = C.deserialize(t); } catch {} }
  if (!s) s = demoSprite();
  state.s = s; state.l = s.layers.length - 1; fit(); refresh();
  state.playing = true; requestAnimationFrame(tick);
})();

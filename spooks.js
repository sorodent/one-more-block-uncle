// The spirits and the Collector, drawn one pixel at a time when the game starts. Shapes are described with distances,
// shaded in a few flat bands, and speckled by hand-picked rules, six drawings to a movement.
import * as T from './vendor/three.js';
import { crowd } from './sprites.js';

const SIZE = 1024, data = new Uint8Array(SIZE * SIZE * 4);
const hex = (c) => [c >> 16, (c >> 8) & 255, c & 255];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hyp = Math.hypot, sin = Math.sin, { max, min, abs } = Math;
// art(x, y) gives [colour, glows] or null. y goes up. An outline is put round whatever it draws.
function draw(cx, cy, w, h, line, art) {
  const got = Array.from({ length: w * h }, (_, i) => art(i % w, Math.floor(i / w), BAYER[(i % w % 4) + (Math.floor(i / w) % 4) * 4] / 16));
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : got[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = at(x, y), rim = !p && [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)].some((o) => o && !o[1]);
    if (!p && !rim) continue;
    const [r, g, b] = hex(p ? p[0] : line), k = p?.[1] ? 0.8 : 1;
    data.set([r * k, g * k, b * k, 255 * k], ((cy + y) * SIZE + cx + x) * 4);
  }
}

// ---------- Spirits: 64 by 64 ----------
const PALE = { shades: [0x3a2380, 0x5b3bb8, 0x8662ea, 0xb79dff, 0xeadfff], line: 0x1c0f45 };
const CROSS = { shades: [0x4a1256, 0x8a1f86, 0xc437a8, 0xf06cc4, 0xffc2ea], line: 0x260a33 };
const MINT = { shades: [0x1d5a6a, 0x2b8f92, 0x4fcab0, 0x97f0cb, 0xeafff2], line: 0x0c2c3c };
function spirit({ shades, line }, mood, col, row, frame, frames) {
  const t = (frame / frames) * Math.PI * 2, puff = sin(t) * 1.2, cx = 32, cy = 34;
  draw(col * 64, row * 64, 64, 64, line, (x, y, d) => {
    const px = x + 0.5 - cx, py = y + 0.5 - cy - puff;
    // the head, a body that trails away to one side, and a little curl on top
    const down = max(0, -py), bend = sin(down * 0.16 - t) * down * 0.13, r = 14.5 - (py > 0 ? 0 : down * 0.06);
    const tail = down > 0 ? r * (1 - (down / 31) ** 2.2) + sin(down * 0.55 + t * 2) * min(1.6, down * 0.12) : 0;
    let inside = py >= 0 ? hyp(px, py * 1.02) < r : abs(px - bend) < tail;
    const curl = hyp(px - 3 - sin(t) * 1.5, py - 17) < 4.2 - abs(py - 17) * 0.28 || hyp(px - 7 - sin(t + 1) * 2, py - 20.5) < 2.4;
    if (curl) inside = true;
    if (down > 16 && inside && d < (down - 16) / 22) inside = false; // fraying into dots
    // small arms: hanging, reaching, thrown up, or waving
    let arm = false;
    for (const s of [-1, 1]) {
      const [ax, ay] = mood === 'cross' ? [s * 17.5, 1 + sin(t + s) * 2] : mood === 'scared' ? [s * 15.5, 12 + (frame % 2) * 2] : mood === 'happy' ? [s * 17, 5 + sin(t * 2 + s) * 4] : [s * 15.5, -7 + sin(t + s) * 1.5];
      if (hyp((px - ax) * 0.85, py - ay) < 4.1) arm = true;
    }
    // loose sparks going up beside it
    for (let k = 0; k < 3; k++) { const a = (frame / frames + k / 3) % 1; if (abs(px - [-19, 20, -14][k] - sin(a * 9 + k) * 2) < 1 && abs(py + 20 - a * 40) < 1) return [shades[3], 1]; }
    if (!inside && !arm) return null;
    // the face
    const ex = abs(px + 0.5), ey = py - 2;
    if (mood === 'cross') {
      if (ex > 2.5 && ex < 9.5 && ey > -2.5 && ey < 4.2 - (9 - ex) * 0.55) return ey < 1.2 && abs(ex - 5) < 1.4 ? [0x2a0633, 0] : [0xfff07a, 1];
      const teeth = ey < -5 && ey > -10.5 && ex < 8.5 - (-5 - ey) * 0.5; if (teeth) return ey > -7 && (Math.floor(px + 40) % 4 < 2) ? [0xffffff, 0] : [0x3a0838, 0];
    } else if (mood === 'scared') {
      if (hyp(ex - 6, ey) < 4.6) return hyp(ex - 6, ey) < 1.3 ? [0x1c0f45, 0] : [0xffffff, 1];
      if (hyp(px, (ey + 9) * 0.8) < 3.4 + (frame % 2)) return [0x1c0f45, 0];
    } else {
      const blink = mood === 'calm' && frame === frames - 1, wide = mood === 'happy' ? 3.4 : 3;
      if (blink || (mood === 'happy' && frame % 3 === 2)) { if (abs(ex - 6) < 3 && abs(ey - (mood === 'happy' ? 1 - abs(ex - 6) * 0.6 : 0)) < 1) return [0x1c0f45, 0]; } else if (hyp((ex - 6) * 1.1, ey * 0.8) < wide + 0.6) return hyp(ex - 6 + 1.2, ey - 1.6) < 1.3 ? [0xffffff, 1] : hyp((ex - 6) * 1.1, ey * 0.8) < wide - 0.6 ? [0x1c0f45, 0] : [0xc8fbff, 1];
      if (mood === 'happy' ? ey < -4 && ey > -8 && hyp(px, ey + 4) < 3.8 : hyp(px, ey + 6.5) < 1.6) return [0x4a1a5a, 0];
      if (abs(ex - 10.5) < 1.8 && abs(ey + 4) < 1) return [mood === 'happy' ? 0xff9ab0 : 0xe58adf, 0];
    }
    // light from the upper left, in five flat bands with a dotted seam between them
    const nx = px / 15, ny = py / 15, light = 0.55 - nx * 0.34 + ny * 0.36 - max(0, hyp(nx, max(ny, 0)) - 0.72) * 0.7 - (down > 0 ? down * 0.012 : 0) + (arm && !inside ? 0.12 : 0) + (d - 0.5) * 0.13;
    const glint = hyp(px + 6.5, (py - 9) * 1.5) < 2.4;
    return [shades[glint ? 4 : max(0, min(4, Math.floor(light * 5)))], 0];
  });
}
const MOODS = { calm: [0, 6], cross: [6, 6], scared: [12, 4] };
for (const [mood, [from, n]] of Object.entries(MOODS)) for (let f = 0; f < n; f++) spirit(mood === 'cross' ? CROSS : PALE, mood, from + f, 8, f, n);
for (let f = 0; f < 6; f++) { spirit(PALE, 'happy', f, 9, f, 6); spirit(MINT, 'happy', 6 + f, 9, f, 6); }
for (let f = 0; f < 6; f++) { // popping: a ring of puffs flying apart
  draw(f * 64, 640, 64, 64, PALE.line, (x, y) => {
    for (let k = 0; k < 9; k++) { const a = k * 0.698 + (k % 2) * 0.2, r = 6 + f * (k % 2 ? 4.4 : 3.4), s = (k % 2 ? 6.4 : 5) - f * 0.95, d = hyp(x - 32 - sin(a) * r, y - 34 - Math.cos(a) * r - f); if (d < s) return [d < s * 0.45 && f < 4 ? 0xffffff : PALE.shades[f > 3 ? 2 : 3], f < 3 ? 1 : 0]; }
    return f === 0 && hyp(x - 32, y - 34) < 13 ? [0xffffff, 1] : null;
  });
}

// ---------- The Collector: 128 by 128 ----------
// He was only a clerk who worked late. The visor, the spectacles and the tie are still his.
const ROBE = [0x130b2e, 0x21134a, 0x35206e, 0x51359a, 0x7a5ccb], GOLD = [0x8a5a12, 0xd19a24, 0xffd45e];
function clerk(mood, col, row, frame) {
  const t = (frame / 6) * Math.PI * 2, bob = sin(t) * 1.6, reach = mood === 'reach' ? 1 : 0, daze = mood === 'dazed' ? 1 : 0, tip = daze * sin(t) * 0.14;
  const band = (v, d) => ROBE[max(0, min(4, Math.floor(v * 5 + (d - 0.5) * 0.7)))];
  draw(col * 128, row * 128, 128, 128, 0x070312, (x, y, d) => {
    const px = x + 0.5 - 62, py = y + 0.5 - bob;
    // the lantern, swinging in his left hand
    const lx = px + 42 + reach * 6 - sin(t + 1) * 2, ly = py - 38 - reach * 13;
    if (abs(lx) < 6 && ly > -17 && ly < -1) { if (abs(lx) > 4.6 || ly < -15 || ly > -3) return [GOLD[1], 0]; return hyp(lx, ly + 9) < 2.6 + (frame % 2) * 0.8 ? [0xffffff, 1] : hyp(lx, ly + 9) < 5 ? [0xffd45e, 1] : [0xd98a24, 1]; }
    if (abs(lx) < 1 && ly >= -1 && ly < 6) return [GOLD[0], 0];
    // the ledger, open in his right hand
    const bx = px - 36 - reach * 5, by = py - 48 - reach * 10 - sin(t) * 1.2, slope = by - abs(bx) * 0.28;
    if (abs(bx) < 17 && slope > -11 && slope < 9) {
      if (abs(bx) > 15 || slope < -9) return [0x8a2a22, 0];
      if (abs(bx) < 1) return [0xb89a6a, 0];
      if (slope > 7) return [0xfffbe8, 0];
      return Math.floor(slope + 40) % 3 === 0 && abs(bx) > 3 && abs(bx) < 13 - ((Math.floor(slope + 40) / 3) % 3) * 2 ? [0x8a7a6a, 0] : [bx > 0 ? 0xf6ecd0 : 0xe6d8b4, 0];
    }
    // a quill that never stops writing
    const qx = px - 30 - reach * 5 - sin(t * 2) * 3, qy = py - 58 - reach * 10; if (!daze && qy > 0 && qy < 17 && abs(qx - qy * 0.35) < 0.7 + sin((qy / 17) * 3.1) * 2.2) return [qy < 3 ? 0x2a2030 : 0xf4f6ff, 0];
    // bony fingers over the book and round the lantern's ring
    for (const [hx, hy] of [[bx + 13, by + 7], [lx, ly - 8]]) for (let k = -1; k <= 2; k++) if (hyp(hx - k * 2.6, (hy + abs(k) * 0.8) * 0.55) < 1.5) return [k === 2 ? 0xb9a77e : 0xe9dcb8, 0];

    // the head, tipped when he is dizzy
    const hx = px * Math.cos(tip) - (py - 84) * sin(tip), hy = px * sin(tip) + (py - 84) * Math.cos(tip);
    if (daze) for (let k = 0; k < 4; k++) { const a = t + k * 1.57, sx = hx - sin(a) * 22, sy = hy - 27 - Math.cos(a) * 5; if (abs(sx) + abs(sy) < 3.2) return [0xfff07a, 1]; }
    const hood = hyp(hx * 1.02, (hy - 1) * 0.9) < 20 || (hy > 8 && abs(hx + (hy - 8) * 0.35) < 13 - (hy - 8) * 0.62), face = hyp(hx * 1.12, (hy + 1) * 0.95) < 14.2;
    if (face) {
      const ex = abs(hx), ey = hy + 1, rim = abs(hyp(ex - 6.2, ey) - 4.6);
      if (daze && hyp(ex - 6.2, ey) < 4) { const a = Math.atan2(ey, ex - 6.2) + hyp(ex - 6.2, ey) * 1.5 + t; return sin(a) > 0 ? [0xffd45e, 1] : [0x5a3a08, 0]; }
      if (rim < 0.8) return [GOLD[2], 1];
      if (ex < 1.7 && abs(ey - 0.5) < 0.8) return [GOLD[1], 0];
      if (hyp(ex - 6.2, ey) < 3.8) { const lid = reach ? ey < 2.5 - (6.2 - ex + 3) * 0.45 : frame !== 5 || abs(ey) < 1; return lid && hyp(ex - 5.8, ey) < (reach ? 3.4 : 2.6) ? [reach ? 0xff8a3a : 0xffe27a, 1] : [0x1a0c30, 0]; }
      if (hy > 6 && hy < 9.5) return [0x2f8f5a, 0]; // the visor of a man who reads small print
      if (reach && hy < -8 && hy > -11.5 && ex < 6) return Math.floor(hx + 40) % 3 ? [0xe9dcb8, 0] : [0x07030f, 0];
      return [d < 0.12 + (hy + 14) * 0.004 ? 0x160a2a : 0x0b0518, 0];
    }
    if (hood) { if (hyp(hx * 1.08, (hy + 0.5) * 0.94) < 16.2) return [GOLD[hy > 0 ? 2 : 1], 0]; return [band(0.52 - hx * 0.018 + hy * 0.012, d), 0]; }

    // sleeves, then the robe: narrow shoulders, a wide torn hem that never touches the ground
    for (const s of [-1, 1]) {
      const tx = s < 0 ? -38 - reach * 6 : 26 + reach * 5, ty = s < 0 ? 47 + reach * 13 : 50 + reach * 10, ax = s * 14, ay = 64, k = max(0, min(1, ((px - ax) * (tx - ax) + (py - ay) * (ty - ay)) / ((tx - ax) ** 2 + (ty - ay) ** 2))), off = hyp(px - ax - (tx - ax) * k, py - ay - (ty - ay) * k), wide = 6 + k * 4.5;
      const droop = k > 0.55 && py < ty && py > ty - 13 + abs(px - tx) * 1.4 + sin(px * 0.9 + t) * 1.5 && abs(px - tx) < 9;
      if (off < wide || droop) return k > 0.86 && off < wide ? [GOLD[1], 0] : [band(0.5 - (off / wide) * 0.2 * s - k * 0.1 + (droop ? -0.18 : 0), d), 0];
    }
    if (py < 70) {
      const down = 70 - py, sway = sin(down * 0.055 - t) * down * 0.05, w = 15 + down * 0.27 + (down / 60) ** 3 * 5, qx2 = px - sway, hem = 7 + sin(qx2 * 0.42 + t) * 2.4 + abs(((qx2 * 0.19 + 50) % 2) - 1) * 6;
      if (abs(qx2) < w && py > hem) {
        if (abs(qx2) < 3.4 && down > 3 && down < 24) return [abs(qx2) > 3.4 - (24 - down) * 0.9 || down < 6 ? 0x8a1f2a : 0xc9323a, 0]; // the tie
        if (py < hem + 3) return [GOLD[(Math.floor(qx2 / 3) & 1) + 1], 0];
        if (abs(abs(qx2) - 5.4 - down * 0.05) < 1) return [GOLD[0], 0];
        const fold = sin(qx2 * (0.62 - down * 0.0035) + sin(down * 0.08 + t) * 0.7);
        return [band(0.36 - (qx2 / w) * 0.22 + fold * 0.17 - down * 0.0022, d), 0];
      }
      for (let k = 0; k < 6; k++) { const a = (frame / 6 + k * 0.37) % 1, q = [-26, -14, -4, 9, 19, 29][k]; if (abs(px - q - sin(a * 6 + k) * 2) < 1.4 * (1.3 - a) && abs(py - 9 + a * 8) < 1.4) return [ROBE[4], 1]; }
    }
    return null;
  });
}
['float', 'reach', 'dazed'].forEach((mood, row) => { for (let f = 0; f < 6; f++) clerk(mood, f, row, f); });

const texture = new T.DataTexture(data, SIZE, SIZE);
texture.minFilter = texture.magFilter = T.LinearFilter;
texture.needsUpdate = true;
export const spooks = crowd(texture, SIZE, 32);
const ROWS = { calm: [0, 512, 6], cross: [384, 512, 6], scared: [768, 512, 4], happy: [0, 576, 6], pal: [384, 576, 6], pop: [0, 640, 6] };
export function drawSpirit(mood, frame, x, y, z, { scale = 1, flip = false, lift } = {}) {
  const [cx, cy, n] = ROWS[mood];
  spooks.add(x, y, z, scale, [cx + (mood === 'pop' ? min(5, frame) : frame % n) * 64, cy, 64, 64], 0, { flip, lift });
}
export function drawClerk(mood, frame, x, y, z, flip) {
  spooks.add(x, y, z, 1.12, [(frame % 6) * 128, { float: 0, reach: 128, dazed: 256 }[mood], 128, 128], 0, { flip, lift: 0.8 });
}

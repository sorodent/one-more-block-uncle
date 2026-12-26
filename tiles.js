// Pixel art for every material, painted by code: 32 by 32 pixels, a side and a top, eight frames so that some of it moves.
import * as T from './vendor/three.js';
import { KINDS } from './sim.js';

export const N = 32, FRAMES = 8;
const rnd = (x, y, s = 0) => { const h = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(s + 3, 1274126177); const k = Math.imul(h ^ (h >>> 13), 1103515245); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
const wrap = (v, n) => ((v % n) + n) % n;
function soft(x, y, cell, s) { // smooth noise that joins up at the edges
  const n = N / cell, i = Math.floor(x / cell), j = Math.floor(y / cell), u = x / cell - i, v = y / cell - j;
  const at = (a, b) => rnd(wrap(a, n), wrap(b, n), s), k = u * u * (3 - 2 * u), l = v * v * (3 - 2 * v);
  return (at(i, j) * (1 - k) + at(i + 1, j) * k) * (1 - l) + (at(i, j + 1) * (1 - k) + at(i + 1, j + 1) * k) * l;
}
const hex = (c) => [c >> 16, (c >> 8) & 255, c & 255];
const pal = (...colors) => { const list = colors.map(hex); return (t) => list[Math.max(0, Math.min(list.length - 1, Math.floor(t * list.length)))]; };
const GLOW = 128, HOLE = 0;

const earth = pal(0x6b4226, 0x7d4f2d, 0x8f5d36, 0xa06c40, 0xb07c4c), rock = pal(0x626b78, 0x77818e, 0x8b95a3, 0x9da8b5, 0xb3bdc8), golden = pal(0xa8690f, 0xd08e18, 0xf0b429, 0xffd34d, 0xffee9a);
const gem = pal(0x1f9fb8, 0x35c4d2, 0x5fe3e4, 0x9df7f0, 0xe8fffb), curse = pal(0x1d0a33, 0x2e1150, 0x43196f, 0x5a2491), leaf = pal(0x2f6b2c, 0x3f8636, 0x56a243, 0x74bd50, 0x98d566), bark = pal(0x4d3020, 0x63402a, 0x7a5136, 0x916444), cut = pal(0xa97843, 0xc08e54, 0xd4a469, 0xe6bd85);
const sea = pal(0x1b62b8, 0x2580d2, 0x369fe6, 0x5cbdf2, 0x93dbfa), frost = pal(0x86bfe6, 0xa3d4f0, 0xbfe5f8, 0xdaf3fd, 0xf5fdff), crust = pal(0x2a1512, 0x3f1d16, 0x57281a), fire = pal(0xc72a08, 0xef5310, 0xff8a1c, 0xffc23a, 0xfff0a0);

// Each returns [red, green, blue, alpha]. y = 0 is the top row. A half alpha means it glows, none means a hole.
const PAINT = [
  (x, y, f, top) => { // ground: clods, pebbles and roots
    const v = soft(x, y, 8, 1) * 0.55 + rnd(x >> 1, y >> 1, 2) * 0.45, stone = soft(x, y, 4, 9) > 0.8;
    if (!top && Math.abs(x - 20 - Math.sin(y * 0.4) * 3) < 0.8 && y > 6 && y < 22) return hex(0x5a3620);
    return stone ? rock(0.35 + rnd(x, y, 3) * 0.4) : earth(v);
  },
  (x, y) => { // stone: rough courses with cracks
    const row = Math.floor(y / 8), i = wrap(x + (row % 2) * 7 + Math.floor(rnd(row, 1, 5) * 4), N), long = 12 + (row % 2) * 4, a = i % long, b = y % 8;
    if (b === 7 || a === long - 1) return rock(0.02);
    const v = 0.3 + soft(x, y, 4, 4) * 0.4 + rnd(x, y, 6) * 0.14 + (b === 0 || a === 0 ? 0.24 : 0) - (b === 6 ? 0.14 : 0) + (rnd(row, Math.floor(i / long), 8) - 0.5) * 0.2;
    return rock(v);
  },
  (x, y, f) => { // gold: ingots with a glint running across
    const a = wrap(x + (y >= 16 ? 8 : 0), 16), b = y % 16, shine = wrap(x + y - f * 8, 64) < 5;
    if (a === 0 || b === 0) return golden(0);
    const v = 0.5 + (b < 4 ? 0.22 : 0) - (b > 12 ? 0.25 : 0) + (a < 3 ? 0.12 : 0) + (rnd(x, y, 7) - 0.5) * 0.14;
    return shine ? [...golden(0.99), GLOW] : golden(v);
  },
  (x, y, f) => { // crystal: facets and a wandering sparkle
    const d = Math.floor((x + y * 0.5) / 7) + Math.floor((y - x * 0.6 + 40) / 9) * 3, v = rnd(d, 1, 21) * 0.75 + (x + y) / 200;
    const s = Math.floor(rnd(f, 3, 2) * 24) + 4, w = Math.floor(rnd(f, 8, 5) * 24) + 4, star = (x === s && Math.abs(y - w) < 4) || (y === w && Math.abs(x - s) < 4);
    return star ? [255, 255, 255, GLOW] : [...gem(v), v > 0.55 ? GLOW : 255];
  },
  (x, y, f) => { // cursed: an eye that opens and closes
    const open = [1, 3, 5, 6, 6, 5, 3, 1][f], ex = x - 15.5, ey = y - 15.5, eye = Math.abs(ey) < open * (1 - (ex / 11) ** 2) && Math.abs(ex) < 11;
    if (eye) return Math.hypot(ex, ey) < 2.6 ? hex(0x14041f) : [...(Math.hypot(ex, ey) < 5 ? hex(0xff4fd8) : hex(0xe9b8ff)), GLOW];
    const rune = (x % 31 < 3 || y % 31 < 3) && rnd(x >> 1, y >> 1, 31) > 0.55;
    return rune ? [...hex(0xa64cff), GLOW] : curse(soft(x, y, 4, 12) * 0.7 + rnd(x, y, 13) * 0.3);
  },
  (x, y) => { // leaves, with gaps and the odd flower
    const v = soft(x, y, 4, 14) * 0.6 + rnd(x >> 1, y, 15) * 0.4, fx = x % 16 - 6, fy = (y + (x >> 4) * 9) % 32 - 12;
    if (Math.abs(fx) + Math.abs(fy) === 1) return hex(0xffb3d1);
    if (fx === 0 && fy === 0) return hex(0xffe066);
    return v < 0.2 ? hex(0x1f4a22) : leaf(v);
  },
  (x, y, f, top) => { // wood: rings on top, bark on the sides
    if (top) { const d = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5)) * 0.6 + Math.hypot(x - 15.5, y - 15.5) * 0.5 + soft(x, y, 8, 16) * 2.4; return d > 16 ? bark(0.3 + rnd(x, y, 3) * 0.4) : cut(Math.floor(d) % 3 === 0 ? 0.1 : 0.45 + rnd(x, y, 17) * 0.4); }
    const w = x + Math.sin(y * 0.35 + (x >> 2)) * 0.8, knot = Math.hypot(x - 21, (y - 12) * 0.7);
    if (knot < 4.5) return cut(Math.floor(knot * 1.3) % 2 ? 0.05 : 0.5);
    return bark(wrap(Math.floor(w), 5) === 0 ? 0 : 0.3 + rnd(Math.floor(w), y >> 2, 18) * 0.65);
  },
  (x, y, f, top) => { // water: it really is running
    const step = f * 4, a = top ? soft(x + f, y, 8, 19) * 0.5 + soft(x, wrap(y + step, N), 4, 20) * 0.5 : soft(x, wrap(y - step, N), 8, 19) * 0.35 + soft(x, wrap(y - step * 2, N), 4, 20) * 0.35 + rnd(x, 1, 21) * 0.3;
    if (!top && y < 3 && a > 0.3) return hex(0xf2fdff);
    if (!top && y > 28 && rnd(x >> 1, f, 22) > 0.45) return hex(0xdff7ff);
    return a > 0.68 ? hex(0xd6f5ff) : sea(a * 1.25);
  },
  (x, y, f) => { // air: mostly not there
    const edge = x < 1 || y < 1 || x > 30 || y > 30, corner = (x < 5 || x > 26) && (y < 5 || y > 26);
    if (edge && (corner || (x + y + f * 2) % 8 < 3)) return hex(0xffffff);
    const line = (cy, len, off) => { const i = wrap(x - f * 4 + off, N); return i < len && Math.abs(y - cy - Math.sin(i * 0.5) * 1.4) < 0.75; };
    if (line(8, 17, 0) || line(16, 22, 9) || line(24, 13, 20)) return hex(0xffffff);
    return (x + y) % 2 === 0 && soft(x + f * 4, y, 8, 23) > 0.6 ? hex(0xcfeeff) : [255, 255, 255, HOLE];
  },
  (x, y, f, top) => { // lava: crust drifting over the bright part
    const a = soft(x + (top ? f * 4 : 0), wrap(y - (top ? 0 : f * 4), N), 8, 24) * 0.6 + soft(x, wrap(y - f * 4, N), 4, 25) * 0.4;
    return a > 0.55 ? crust((a - 0.55) * 3 + rnd(x, y, 26) * 0.4) : [...fire(1 - a * 1.75 + (rnd(x >> 1, y >> 1, f) - 0.5) * 0.12), GLOW];
  },
  (x, y) => { // ice: scratches and trapped bubbles
    if (wrap(x + y, 32) === 9 && y > 4 && y < 20) return hex(0xffffff);
    if (wrap(x + y, 32) === 12 && y > 9 && y < 17) return hex(0xffffff);
    if (soft(x, y, 4, 27) > 0.86) return hex(0xffffff);
    return frost(soft(x, y, 16, 28) * 0.55 + 0.2 + rnd(x >> 2, y >> 2, 29) * 0.18);
  },
];
export function pixel(kind, x, y, frame = 0, top = false) {
  const [r, g, b, a = 255] = PAINT[kind](x, y, frame, top);
  if (kind === 8 || a !== 255) return [r, g, b, a];
  const k = x === 0 || y === 0 ? 1.18 : x === N - 1 || y === N - 1 ? 0.76 : 1; // lit from the top left
  return [Math.min(255, r * k), Math.min(255, g * k), Math.min(255, b * k), a];
}

const data = new Uint8Array(N * N * 4 * KINDS.length * 2 * FRAMES);
let at = 0;
for (let kind = 0; kind < KINDS.length; kind++) for (const top of [false, true]) for (let f = 0; f < FRAMES; f++) for (let y = N - 1; y >= 0; y--) for (let x = 0; x < N; x++) { data.set(pixel(kind, x, y, f, top), at); at += 4; }
export const tiles = new T.DataArrayTexture(data, N, N, KINDS.length * 2 * FRAMES);
Object.assign(tiles, { colorSpace: T.SRGBColorSpace, magFilter: T.NearestFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });

const pictures = new Map();
export function picture(kind) { // the same art as an image, for the menus
  if (pictures.has(kind)) return pictures.get(kind);
  const canvas = Object.assign(document.createElement('canvas'), { width: N, height: N }), c = canvas.getContext('2d'), image = c.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [r, g, b, a] = pixel(kind, x, y, 3); image.data.set(a === HOLE ? [168, 214, 240, 255] : [r, g, b, 255], (y * N + x) * 4); }
  c.putImageData(image, 0, 0);
  pictures.set(kind, canvas.toDataURL());
  return pictures.get(kind);
}

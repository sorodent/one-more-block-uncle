// The whole game without any drawing: plain data in, plain data out, plus a list of events for sound and effects.
// A block is never created or lost. It is in a hill, on the ground, on someone's back, or in the tower.

import { QUESTS, questOffer, startQuest, stepQuest, swingBat } from './quests.js';

export const KINDS = [
  { name: 'ground', hp: 2, value: 1 },
  { name: 'stone', hp: 10, value: 3 },
  { name: 'gold', hp: 48, value: 8 },
  { name: 'crystal', hp: 170, value: 18 },
  { name: 'cursed', hp: 14, value: 10 },
  { name: 'leaves', hp: 1.5, value: 1 },
  { name: 'wood', hp: 7, value: 2 },
  { name: 'water', hp: 5, value: 3 },
  { name: 'air', hp: 16, value: 5 },
  { name: 'lava', hp: 80, value: 12 },
  { name: 'ice', hp: 30, value: 6 },
];
export const [GROUND, STONE, GOLD, CRYSTAL, CURSED, LEAVES, WOOD, WATER, AIR, LAVA, ICE] = KINDS.keys();

export const TOOLS = [
  { name: 'Bare hands', power: 1 },
  { name: 'Teaspoon', power: 2.2 },
  { name: 'Chappal', power: 4.5 },
  { name: 'Frying pan', power: 9 },
  { name: 'Shovel', power: 19 },
  { name: 'Pickaxe', power: 42 },
  { name: 'Giant rolling pin', power: 95 },
  { name: 'Borrowed hand', power: 220 },
];
export const RIDES = ['Old chappals', 'New slippers', 'Running shoes', 'Bicycle', 'Scooter', 'Scooter, no brakes'];

const TRACKS = {
  tool: { costs: [10, 45, 140, 380, 850, 1600, 2700] },
  belly: { values: [3, 6, 10, 16, 25, 38, 56, 80], costs: [8, 35, 110, 280, 620, 1250, 2300] },
  shoes: { values: [5.8, 7.2, 8.8, 11, 14.5, 18], costs: [20, 80, 260, 700, 1500] },
  crew: { values: [1, 2, 3, 4, 5, 7, 9], costs: [40, 120, 280, 560, 1000, 1700] },
  porter: { values: [0, 1, 2, 3, 4], costs: [60, 220, 620, 1400] },
  hands: { values: [10, 13, 16, 20], costs: [4, 9, 16], dust: true },
  wind: { values: [0, 3, 5, 8], costs: [5, 10, 17], dust: true },
  many: { values: [0, 3, 5, 7], costs: [6, 12, 20], dust: true },
  slam: { values: [2.4, 3, 3.6, 4.3, 5], costs: [2, 5, 10, 16], dust: true },
};
export const stat = (g, id) => TRACKS[id].values[g.levels[id]];
export const nextStat = (g, id) => TRACKS[id].values[g.levels[id] + 1];
export const costOf = (g, id) => (id === 'debt' ? (g.debt && !g.collector ? g.debt * 4 : null) : TRACKS[id].costs[g.levels[id]] ?? null);
export const usesDust = (id) => id === 'debt' || !!TRACKS[id].dust;
export const canBuy = (g, id) => costOf(g, id) !== null && g[usesDust(id) ? 'dust' : 'coins'] >= costOf(g, id);

// ---------- The map. x runs east, z runs south. ----------
export const ISLAND = 88;
export const TOWER = { x: 0, z: -21, ring: 24, block: 0.8, r: 0.4 / Math.tan(Math.PI / 24) + 0.4 };
export const DROP = { x: 0, z: -13.5, r: 3.4 };
export const PEEK = { x: -5.6, z: -17, r: 1.7 }; // the little window into the tower
export const HILLS = [ // layers: how deep each material starts, from 0 at the skin to 1 at the heart
  { name: 'The Old Hump', x: 26, z: -22, r: 7.5, h: 8, layers: [[0, GROUND], [0.32, STONE]], cursed: 0.015 },
  { name: 'The Grandfather Tree', x: -31, z: 5, r: 6.5, h: 10, layers: [[0, LEAVES], [0.36, WOOD]], cursed: 0.01 },
  { name: 'The Standing Wave', x: 65, z: 36, r: 6, h: 8, layers: [[0, WATER], [0.5, ICE]], cursed: 0.02 },
  { name: 'Goldback Ridge', x: 64, z: -2, r: 8, h: 9, layers: [[0, STONE], [0.36, GOLD]], cursed: 0.025 },
  { name: 'The Cloud Heap', x: -62, z: 42, r: 6.5, h: 7, layers: [[0, AIR]], cursed: 0.02 },
  { name: 'Auntie\'s Stove', x: 5, z: -62, r: 7, h: 9, layers: [[0, STONE], [0.22, LAVA]], cursed: 0.03 },
  { name: 'The Glass Spire', x: -62, z: -44, r: 6.3, h: 13, layers: [[0, STONE], [0.12, ICE], [0.42, CRYSTAL]], cursed: 0.06, steep: 0.8 },
];
export const LAKE = { x: 42, z: 44, r: 13 };
export const FARM = { x: -36, z: 34, r: 14 };
export const SHRINE = { x: -42, z: -24 };
export const PADS = [
  { id: 'tool', x: -14, z: 1 }, { id: 'belly', x: -7, z: 1 }, { id: 'shoes', x: 0, z: 1 },
  { id: 'crew', x: 7, z: 1 }, { id: 'porter', x: 14, z: 1 },
  { id: 'hands', x: -47.5, z: -20 }, { id: 'wind', x: -42, z: -18.4 }, { id: 'many', x: -36.5, z: -20 },
  { id: 'slam', x: -48.5, z: -26 }, { id: 'debt', x: -35.5, z: -26 },
];
export const SPOTS = { tea: { x: 20, z: 17, r: 2.4 }, fish: { x: 30.5, z: 35.5, r: 2 } };
export const STONES = [[9, -34], [47, -26], [78, 14], [62, 58], [-8, 62], [-66, 12], [-74, -30]].map(([x, z]) => ({ x, z }));
export const PATHS = [
  [[0, -10], [0, -2], [0, 9], [-1, 16]], [[-17, -1], [17, -1]], [[0, -10], [8, -12], [17, -15]],
  [[14, -1], [28, -6], [44, -5], [55, -3]], [[0, 9], [11, 14], [20, 16], [28, 27], [30.5, 35]],
  [[-1, 14], [-16, 23], [-26, 28]], [[-4, -9], [-20, -12], [-33, -15], [-42, -19]], [[-42, -22], [-50, -31], [-57, -38]],
  [[-17, -1], [-25, 3]], [[44, -5], [54, 10], [61, 28]], [[-26, 28], [-44, 31], [-55, 39]], [[8, -12], [13, -30], [8, -53]],
];
export const RIVER = [[38, -110], [44, -62], [42, -36], [45, -12], [43, 12], [42, 44], [53, 60], [55, 76], [63, 104]];
export function lineDistance(line, x, z) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], bx = line[i][0] - ax, bz = line[i][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
    best = Math.min(best, Math.hypot(x - ax - bx * t, z - az - bz * t));
  }
  return best;
}
const PLACES = [ // round obstacles: x, z, radius
  [-14, 5, 1.8], [-7, 5, 1.8], [0, 5, 1.8], [7, 5, 1.8], [14, 5, 1.8], [20, 21, 2.2], [SHRINE.x, SHRINE.z - 1, 1.8],
  [-15, 17, 2.6], [-5, 21, 2.6], [7, 20, 2.6], [-38, 46, 3], [3.5, 12, 1.2], [TOWER.x, TOWER.z, TOWER.r + 0.4], [LAKE.x, LAKE.z, LAKE.r],
  ...STONES.map((s) => [s.x, s.z, 0.8]),
];
// Trees grow wherever they are not in the way. Always the same ones.
export const TREES = (() => {
  const g = { seed: 7 }, trees = [];
  const keep = [...PLACES.map(([x, z, r]) => [x, z, r + 3]), ...PADS.map((p) => [p.x, p.z, 4]), ...HILLS.map((h) => [h.x, h.z, h.r + 5]),
    [TOWER.x, TOWER.z + 3, 13], [FARM.x, FARM.z, FARM.r], [0, 0, 11], [SPOTS.fish.x, SPOTS.fish.z, 6], [SHRINE.x, SHRINE.z, 9], ...QUESTS.map((q) => [q.x, q.z, 4]), ...QUESTS.flatMap((q) => (q.points ?? []).map(([x, z]) => [x, z, 3])), [-16, -12, 9]];
  for (let i = 0; i < 2600 && trees.length < 190; i++) {
    const x = between(g, -84, 84), z = between(g, -84, 84), size = between(g, 0.8, 1.35), look = random(g);
    if (Math.hypot(x, z) > 84 || keep.some(([a, b, r]) => Math.hypot(x - a, z - b) < r) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4.6)) continue;
    if (PATHS.some((p) => lineDistance(p, x, z) < 5) || lineDistance(RIVER, x, z) < 4.5) continue;
    const wood = Math.hypot(x - HILLS[6].x, z - HILLS[6].z) < 38, ridge = Math.hypot(x - HILLS[3].x, z - HILLS[3].z) < 28;
    if (!wood && random(g) < 0.35) continue; // the haunted wood is thicker
    trees.push({ x, z, size, turn: look * 6.28, kind: wood ? 'murk' : ridge ? 'amber' : Math.hypot(x, z) < 34 && look < 0.45 ? 'blossom' : look > 0.75 ? 'pine' : 'leaf' });
  }
  return trees;
})();
export const SOLIDS = [...PLACES, ...TREES.map((t) => [t.x, t.z, 0.45])];

export const TEAS = [
  { name: 'Masala chai', note: 'dig twice as hard' },
  { name: 'Ginger chai', note: 'walk much faster' },
  { name: 'Cardamom chai', note: 'blocks fly to you, spirits forget you' },
];
export const TEA_TIME = 60;
export const teaPrice = (g) => (g.cups ? 4 * (g.levels.tool + 1) : 0);

export const FISH = [
  { name: 'Someone\'s chappal', weight: 14, value: 1 },
  { name: 'Mud guppy', weight: 30, value: 4 },
  { name: 'Rohu', weight: 24, value: 7 },
  { name: 'Moustache catfish', weight: 14, value: 12 },
  { name: 'Lantern eel', weight: 9, value: 6, dust: 3 },
  { name: 'Golden mahseer', weight: 5, value: 45 },
  { name: 'Moonfish', weight: 3, value: 30, dust: 6 },
  { name: 'The Mayor', weight: 1, value: 200 },
];
export const PACTS = ['hands', 'wind', 'many'];
export const pactLength = (g, id) => (id === 'hands' ? stat(g, 'hands') : id === 'wind' ? 9 : 14);

const SWING = 0.42;
export const SLAM_WAIT = 3.2;

// Every column of every hill, in one list. The places never change; only the blocks do.
export const COLUMNS = HILLS.flatMap((hill, h) => {
  const list = [], n = Math.ceil(hill.r);
  for (let z = -n; z <= n; z++) for (let x = -n; x <= n; x++) if (Math.hypot(x, z) <= hill.r) list.push({ x: hill.x + x, z: hill.z + z, hill: h, far: Math.hypot(x, z) / hill.r });
  return list;
});
const RANGE = HILLS.map((_, h) => [COLUMNS.findIndex((c) => c.hill === h), COLUMNS.findLastIndex((c) => c.hill === h) + 1]);

function random(g) { // mulberry32, kept in the state so a run can be repeated
  g.seed = (g.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(g.seed ^ (g.seed >>> 15), 1 | g.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function between(g, a, b) { return a + (b - a) * random(g); }
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function newGame(seed = 1, loop = 0) {
  const g = {
    seed, loop, time: 0, coins: 0, dust: 0,
    levels: { tool: 0, belly: 0, shoes: 0, crew: 0, porter: 0, hands: 0, wind: 0, many: 0, slam: 0 },
    columns: [], total: 0, tower: [], stack: [], loose: [],
    uncle: { x: 0, z: -7, y: 0, face: 0.25, moving: false, swing: 0, slam: 0, wait: 0, stun: 0, unload: 0 },
    crew: [], porters: [], ghosts: [], chickens: [],
    murmur: 0, need: 40, pact: 'hands', active: null, left: 0, reap: 0, debt: 0, collector: null,
    tea: null, teaLeft: 0, cups: 0, line: null, book: FISH.map(() => 0), read: [],
    wish: null, wishWait: 60, haunt: 40, done: false, caught: 0, mine: 0, share: 0, shift: 0, rank: 99, title: 0, quest: null, helped: [], offer: null, events: [],
  };
  for (const at of COLUMNS) {
    const hill = HILLS[at.hill];
    const height = Math.max(0, Math.round(hill.h * (1 - at.far) ** (hill.steep ?? 1) + between(g, 0, 1.2)));
    const column = [];
    for (let y = 0; y < height; y++) {
      const depth = Math.max(0, 1 - Math.hypot(at.far, y / (hill.h + 1))) / 0.95; // 0 at the skin, 1 at the heart
      const kind = depth > 0.08 && random(g) < hill.cursed ? CURSED : hill.layers.findLast(([from]) => depth >= from)[1];
      column.push({ kind, hp: KINDS[kind].hp * (1 + loop * 0.6) });
    }
    g.total += height;
    g.columns.push(column);
  }
  // The tower was already going up when the uncle arrived.
  for (let i = 0; i < TOWER.ring * 5; i++) g.tower.push([GROUND, WOOD, STONE, LEAVES, WATER, GROUND, STONE, AIR][Math.floor(random(g) * 8)]);
  g.total += g.tower.length;
  for (let i = 0; i < 7; i++) g.chickens.push(hatch(g));
  return g;
}

const perks = (g) => 1 + g.book.filter((n) => n > 0).length * 0.05; // each new kind of fish is good luck
const bonus = (g) => 1 + g.loop * 0.5;
const hatch = (g) => ({ x: FARM.x + between(g, -9, 9), z: FARM.z + between(g, -9, 9), a: between(g, 0, 6.3), wait: 0 });
const drinking = (g, tea) => g.teaLeft > 0 && g.tea === tea;
export const capacity = (g) => stat(g, 'belly') * (g.active === 'hands' ? 3 : 1);
export const power = (g) => TOOLS[g.levels.tool].power * bonus(g) * (g.active === 'hands' ? 4 : 1) * (drinking(g, 0) ? 2 : 1);
export const pace = (g) => stat(g, 'shoes') * (drinking(g, 1) ? 1.4 : 1) * (g.active === 'hands' ? 1.15 : 1);
export const hillLeft = (g, h) => { let n = 0; for (let i = RANGE[h][0]; i < RANGE[h][1]; i++) n += g.columns[i].length; return n; };

// Blocks go round and round. Every other ring is turned half a block, like bricks.
export function towerSlot(i) {
  const layer = Math.floor(i / TOWER.ring), turn = ((i % TOWER.ring) + (layer % 2) / 2) * ((Math.PI * 2) / TOWER.ring);
  return { x: TOWER.x + Math.sin(turn) * TOWER.r, y: (layer + 0.5) * TOWER.block, z: TOWER.z + Math.cos(turn) * TOWER.r, turn };
}
export const towerHeight = (g) => Math.ceil(g.tower.length / TOWER.ring) * TOWER.block;

// ---------- One uncle among many ----------
export const NAMES = ['Kamala', 'Bunty', 'Mr. Iyer', 'Pinky', 'Old Pandit', 'Farida', 'Gopal', 'Sunita', 'Bittu', 'Mrs. D\'Souza', 'Raju', 'Lakshmi', 'Harpreet', 'Chintu', 'Meena', 'Coach Sharma', 'Zoya', 'Mohan', 'Dolly', 'The Postman', 'Guddi', 'Salim', 'Rekha', 'The Other Raju', 'Anjali', 'Dr. Bose', 'Kaka', 'Babloo'];
export const TITLES = [[0, 'New hand'], [40, 'Regular'], [130, 'Reliable'], [300, 'Senior uncle'], [600, 'Shift leader'], [1000, 'Deputy head of lifting'], [1500, 'Legend of the village']];
export const crewSize = (g) => Math.min(NAMES.length, 10 + Math.floor((g.tower.length / g.total) * 26));
export const rankOf = (g) => 1 + g.crew.filter((h) => h.count > g.mine).length;

const edge = (p, c) => Math.hypot(Math.max(0, Math.abs(p.x - c.x) - 0.5), Math.max(0, Math.abs(p.z - c.z) - 0.5));

function eachNear(g, p, reach, visit) { // skips whole hills that are out of range
  HILLS.forEach((hill, h) => {
    if (dist(p, hill) > hill.r + reach + 1) return;
    for (let i = RANGE[h][0]; i < RANGE[h][1]; i++) if (g.columns[i].length) visit(i, COLUMNS[i]);
  });
}
function columnsNear(g, p, reach) {
  const found = [];
  eachNear(g, p, reach, (index, at) => { const d = edge(p, at); if (d < reach) found.push({ index, d }); });
  return found.sort((a, b) => a.d - b.d);
}

function toss(g, kind, x, y, z, a, speed, up, age = 0) {
  g.loose.push({ kind, x, y, z, vx: Math.sin(a) * speed, vy: up, vz: Math.cos(a) * speed, age });
}

function knock(g, index, from, kick = 1) {
  const block = g.columns[index].pop();
  const at = COLUMNS[index], y = g.columns[index].length + 0.5;
  toss(g, block.kind, at.x, y, at.z, Math.atan2(from.x - at.x, from.z - at.z) + between(g, -0.7, 0.7), between(g, 1.5, 3.5) * kick, between(g, 3, 5.5) * kick);
  g.events.push({ type: 'break', kind: block.kind, x: at.x, z: at.z, y });
  if (block.kind === CURSED) ghost(g, at.x, at.z);
}

// Damage goes to the nearest blocks first, and whatever is left over carries on to the next.
function strike(g, damage, reach, kick) {
  let hit = null;
  for (const { index } of columnsNear(g, g.uncle, reach)) {
    const column = g.columns[index];
    while (column.length && damage > 0.001) {
      const top = column.at(-1);
      hit ??= { x: COLUMNS[index].x, z: COLUMNS[index].z, y: column.length - 0.5, kind: top.kind };
      const dealt = Math.min(top.hp, damage);
      top.hp -= dealt;
      damage -= dealt;
      if (top.hp > 0.001) break;
      knock(g, index, g.uncle, kick);
      if (kick === 1) break; // a normal swing spreads out instead of drilling one column
    }
    if (damage <= 0.001) break;
  }
  return hit;
}

function ghost(g, x, z) {
  if (g.ghosts.length < 4 + g.debt) {
    g.ghosts.push({ x, z, age: 0 });
    g.events.push({ type: 'ghost', x, z });
  }
}

function charge(g, amount) {
  if (!g.active && !g.collector) g.murmur = Math.min(g.need, g.murmur + amount);
}

function earn(g, amount, x, z, y = 2) {
  const gained = Math.max(1, Math.round(amount * bonus(g) * perks(g)));
  g.coins += gained;
  g.events.push({ type: 'coins', amount: gained, x, y, z });
}
function find(g, amount, x, z) {
  g.dust += amount;
  g.events.push({ type: 'dust', amount, x, z });
}

function place(g, kind, from, counts) { // counts: the uncle dug it himself
  g.tower.push(kind);
  g.events.push({ type: 'place', kind, index: g.tower.length - 1, x: from.x, y: from.y ?? 1.6, z: from.z, counts });
  if (g.wish && g.wish.kind === kind) {
    g.wish.left--;
    if (counts) g.wish.mine++;
    if (g.wish.left <= 0) {
      earn(g, KINDS[kind].value * (g.wish.size * 0.5 + g.wish.mine * 2), DROP.x, DROP.z, 4);
      charge(g, g.need * 0.3);
      g.events.push({ type: 'wishDone', mine: g.wish.mine, size: g.wish.size });
      g.wish = null;
      g.wishWait = 45;
    }
  }
  if (counts) {
    g.mine++;
    earn(g, KINDS[kind].value, DROP.x, DROP.z);
    if (kind === CURSED) find(g, 1, DROP.x, DROP.z);
    charge(g, kind === CURSED ? 6 : 1);
    const title = TITLES.findLastIndex(([from]) => g.mine >= from);
    if (title > g.title) { g.title = title; earn(g, title * 25 * (g.levels.tool + 1), DROP.x, DROP.z, 4); g.events.push({ type: 'title', title }); }
  } else if ((g.share += KINDS[kind].value * bonus(g) * 0.3) >= 1) { g.coins += Math.floor(g.share); g.share %= 1; } // everyone gets a little of everything
  const shift = Math.floor((g.tower.length / g.total) * 10);
  if (shift > g.shift && shift < 10) {
    const rank = rankOf(g), best = [...g.crew].sort((a, b) => b.count - a.count)[0], up = g.rank === 99 ? 0 : g.rank - rank;
    g.shift = shift;
    g.rank = rank;
    if (up > 0) earn(g, up * 10 * (g.levels.tool + 1), DROP.x, DROP.z, 4);
    g.events.push({ type: 'shift', shift, rank, of: g.crew.length + 1, up, best: best && best.count > g.mine ? NAMES[best.name] : null });
  }
}

function walls(p, r) {
  const d = Math.hypot(p.x, p.z);
  if (d > ISLAND - 2) { p.x *= (ISLAND - 2) / d; p.z *= (ISLAND - 2) / d; }
  for (const [x, z, size] of SOLIDS) {
    const away = Math.hypot(p.x - x, p.z - z) || 0.01;
    if (away < size + r) { p.x = x + ((p.x - x) / away) * (size + r); p.z = z + ((p.z - z) / away) * (size + r); }
  }
}

function push(p, r, box, half) { // slide a circle out of a square
  const nx = Math.max(box.x - half, Math.min(p.x, box.x + half));
  const nz = Math.max(box.z - half, Math.min(p.z, box.z + half));
  let dx = p.x - nx, dz = p.z - nz;
  let d = Math.hypot(dx, dz);
  if (d >= r) return;
  if (d === 0) { dx = p.x - box.x || 0.01; dz = p.z - box.z; d = Math.hypot(dx, dz); }
  p.x = nx + (dx / d) * r;
  p.z = nz + (dz / d) * r;
}

// input: x, z (direction to walk), slam, murmur, act (buy, cast, reel, read), pick (0 to 2)
export function step(g, input, dt) {
  g.events = [];
  if (g.done) return g.events;
  g.time += dt;
  const u = g.uncle;
  if (g.teaLeft > 0 && (g.teaLeft = Math.max(0, g.teaLeft - dt)) === 0) g.events.push({ type: 'teaEnd' });

  u.stun = Math.max(0, u.stun - dt);
  u.wait = Math.max(0, u.wait - dt);
  const lean = Math.min(1, Math.hypot(input.x, input.z));
  u.moving = lean > 0.1 && u.stun === 0;
  if (u.moving) {
    u.face = Math.atan2(input.x, input.z);
    u.x += Math.sin(u.face) * pace(g) * lean * dt;
    u.z += Math.cos(u.face) * pace(g) * lean * dt;
  }
  walls(u, 0.7);
  if (u.slam === 0) eachNear(g, u, 2, (_, at) => push(u, 0.7, at, 0.5));

  if (input.slam && u.wait === 0 && u.slam === 0 && u.stun === 0) {
    u.slam = 0.55;
    u.wait = SLAM_WAIT;
    g.events.push({ type: 'jump' });
  }
  if (u.slam > 0) {
    u.slam = Math.max(0, u.slam - dt);
    u.y = Math.sin((1 - u.slam / 0.55) * Math.PI) * 2.6;
    if (u.slam === 0) land(g, u);
  }

  // Swinging happens by itself whenever a block is in reach and there is room on the belly.
  u.swing = Math.max(0, u.swing - dt * (g.active === 'hands' ? 1.6 : 1));
  if (u.swing === 0 && u.slam === 0 && u.stun === 0 && g.stack.length < capacity(g)) {
    const hit = strike(g, power(g), 1.35, 1);
    if (hit) {
      u.swing = SWING;
      if (!u.moving) u.face = Math.atan2(hit.x - u.x, hit.z - u.z);
      g.events.push({ type: 'swing', ...hit });
    }
  }

  tumble(g, dt);

  // Unloading speeds up with the size of the load.
  if (g.stack.length && dist(u, DROP) < DROP.r) {
    u.unload += dt * (9 + Math.min(40, g.stack.length * 0.8));
    while (u.unload >= 1 && g.stack.length) { u.unload--; place(g, g.stack.pop(), u, true); }
  } else u.unload = 0;

  interact(g, input, dt);
  helpers(g, dt);
  murmur(g, input, dt);
  spirits(g, dt);
  chickens(g, dt);
  wishes(g, dt);
  stepQuest(g, dt, random, (q) => { earn(g, q.pay * (g.levels.tool + 1), g.uncle.x, g.uncle.z, 4); find(g, q.dust ?? 3, g.uncle.x, g.uncle.z); });
  if (g.offer?.type === 'bat' && !g.quest?.ball) g.offer = null; // the match has just ended
  if (g.quest && QUESTS[g.quest.i].of === 'bust' && g.ghosts.length < 2) { const a = between(g, 0, 6.28); ghost(g, g.uncle.x + Math.sin(a) * 9, g.uncle.z + Math.cos(a) * 9); }

  if (g.tower.length === g.total) {
    g.done = true;
    g.events.push({ type: 'done', truth: g.read.length === STONES.length });
  }
  return g.events;
}

function land(g, u) {
  u.y = 0;
  const reach = stat(g, 'slam');
  strike(g, power(g) * (5 + g.levels.slam * 2), reach, 1.5);
  g.ghosts = g.ghosts.filter((s) => dist(s, u) > reach + 2 || void bust(g, s));
  const c = g.collector;
  if (c && c.rise <= 0 && dist(c, u) < reach + 3) {
    c.hp--;
    c.daze = 1.6;
    g.events.push({ type: 'struck', x: c.x, z: c.z, hp: c.hp });
    if (c.hp <= 0) {
      g.collector = null;
      g.debt = 0;
      find(g, 10, c.x, c.z);
      earn(g, 60 * (g.levels.tool + 1), c.x, c.z, 4);
      g.events.push({ type: 'collectorGone', x: c.x, z: c.z });
    }
  }
  g.events.push({ type: 'slam', reach });
}

function tumble(g, dt) { // loose blocks fall, then hop onto the belly if there is room
  const u = g.uncle, pull = g.active === 'hands' || drinking(g, 2) ? 9 : 3;
  g.loose = g.loose.filter((b) => {
    b.age += dt;
    if (g.stack.length < capacity(g) && b.age > 0.45 && dist(b, u) < pull && u.stun === 0) {
      const dx = u.x - b.x, dy = 1.4 - b.y, dz = u.z - b.z;
      const d = Math.hypot(dx, dy, dz);
      const go = (pace(g) + 5 + Math.min(20, b.age * 6)) * dt;
      if (d < 0.6 + go) {
        g.stack.push(b.kind);
        g.events.push({ type: 'pick', kind: b.kind, count: g.stack.length, full: g.stack.length >= capacity(g) });
        return false;
      }
      b.x += (dx / d) * go; b.y += (dy / d) * go; b.z += (dz / d) * go;
      b.vx = b.vy = b.vz = 0;
      return true;
    }
    if (b.y <= 0.3 && b.vy === 0) return true;
    b.vy -= 18 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y < 0.3) { b.y = 0.3; b.vy = b.vy < -2 ? -b.vy * 0.4 : 0; b.vx *= 0.6; b.vz *= 0.6; }
    walls(b, 0.4);
    return true;
  });
}

// One thing at a time can be used with the action button. Nothing is ever spent without it.
function interact(g, input, dt) {
  const u = g.uncle;
  const pad = PADS.find((p) => dist(p, u) < 1.9 && costOf(g, p.id) !== null);
  const stone = STONES.findIndex((s, i) => !g.read.includes(i) && dist(s, u) < 2.6);
  g.offer = questOffer(g) ?? (pad ? { type: 'buy', id: pad.id } : stone >= 0 ? { type: 'stone', stone } : dist(u, SPOTS.tea) < SPOTS.tea.r ? { type: 'tea' } : dist(u, SPOTS.fish) < SPOTS.fish.r ? { type: 'fish' } : dist(u, PEEK) < PEEK.r ? { type: 'peek' } : null);
  if (g.offer?.type !== 'fish' || u.moving) g.line = null;

  if (g.line) {
    g.line.t -= dt;
    if (!g.line.bite && g.line.t <= 0) { g.line = { bite: true, t: 1 }; g.events.push({ type: 'bite' }); }
    else if (g.line.bite && g.line.t <= 0) { g.line = null; g.events.push({ type: 'escaped', why: 'late' }); }
  }

  if (g.offer?.type === 'tea' && input.pick >= 0) {
    const price = teaPrice(g);
    if (g.coins < price) { g.events.push({ type: 'poor' }); return; }
    g.coins -= price;
    g.cups++;
    g.tea = input.pick;
    g.teaLeft = TEA_TIME;
    g.events.push({ type: 'tea', tea: input.pick });
    return;
  }
  if (!input.act || !g.offer) return;

  if (g.offer.type === 'quest') startQuest(g, g.offer.i);
  else if (g.offer.type === 'bat') swingBat(g, random);
  else if (g.offer.type === 'peek') g.events.push({ type: 'peek' });
  else if (g.offer.type === 'buy') {
    const { id } = g.offer;
    if (!canBuy(g, id)) { g.events.push({ type: 'poor' }); return; }
    g[usesDust(id) ? 'dust' : 'coins'] -= costOf(g, id);
    if (id === 'debt') { g.debt = 0; g.events.push({ type: 'settled' }); return; }
    g.levels[id]++;
    if (PACTS.includes(id)) g.pact = id;
    g.events.push({ type: 'upgrade', id, level: g.levels[id], x: pad.x, z: pad.z });
  } else if (g.offer.type === 'stone') {
    g.read.push(stone);
    find(g, 3, STONES[stone].x, STONES[stone].z);
    g.events.push({ type: 'stone', stone, count: g.read.length });
  } else if (g.offer.type === 'fish') {
    if (!g.line) { g.line = { bite: false, t: between(g, 1.4, 4) }; g.events.push({ type: 'cast' }); return; }
    const hooked = g.line.bite;
    g.line = null;
    if (!hooked) { g.events.push({ type: 'escaped', why: 'early' }); return; }
    let luck = random(g) * FISH.reduce((n, f) => n + f.weight, 0);
    const which = FISH.findIndex((f) => (luck -= f.weight) < 0);
    const fresh = !g.book[which]++;
    earn(g, FISH[which].value * (g.levels.tool + 1), u.x, u.z, 3);
    if (FISH[which].dust) find(g, FISH[which].dust, u.x, u.z);
    g.events.push({ type: 'caught', fish: which, fresh });
  }
}

const stroll = (g, h, goal, speed, dt) => {
  h.face = Math.atan2(goal.x - h.x, goal.z - h.z);
  h.moving = true;
  h.x += Math.sin(h.face) * speed * dt;
  h.z += Math.cos(h.face) * speed * dt;
};
// Some neighbours are simply better at this than others.
export const talent = (name) => [3, 1, 2, 1, 1, 3.5, 2, 1, 1, 4.5, 1, 2.5][name % 12];
const PAST = [610, 24, 300, 60, 95, 820, 410, 40, 15, 1150, 75, 520, 180, 8, 240, 700, 33, 130, 360, 980, 50, 210, 460, 20, 155, 270, 110, 5]; // blocks each of them had carried before the uncle turned up
export const crewLoad = (g, name) => Math.max(1, Math.round(stat(g, 'crew') * talent(name)));
export const portLoad = (g) => 4 + Math.ceil(stat(g, 'belly') / 3);
const TOPS = (g, h, kind) => { for (let i = RANGE[h][0]; i < RANGE[h][1]; i++) if (g.columns[i].at(-1)?.kind === kind) return true; return false; };

function helpers(g, dt) {
  const quick = 4.6 + g.levels.crew * 0.35;
  while (g.crew.length < crewSize(g)) {
    const name = g.crew.length;
    g.crew.push({ name, count: PAST[name], x: -15 + (name % 8) * 4, z: 11 + (name % 3), state: 'go', target: -1, work: 0, load: [] });
    if (g.time > 1) g.events.push({ type: 'woken', name });
  }
  while (g.porters.length < g.levels.porter) g.porters.push({ x: 14, z: -1, load: [] });
  const muscle = 1.3 * 1.75 ** g.levels.crew * (1 + (g.tower.length / g.total) * 5) * bonus(g);

  g.crew.forEach((h) => {
    h.moving = false;
    if (h.state === 'carry') {
      const a = h.name * 2.4, spot = { x: DROP.x + Math.sin(a) * 2.6, z: DROP.z + Math.abs(Math.cos(a)) * 2 };
      if (dist(h, spot) > 0.6) { stroll(g, h, spot, quick, dt); return; }
      h.count += h.load.length;
      while (h.load.length) place(g, h.load.pop(), h, false);
      h.state = 'go';
      h.target = -1;
      return;
    }
    if (!g.columns[h.target]?.length) {
      h.state = 'go';
      h.target = -1;
      // Everyone has a hill of their own, so the whole island is busy. Orders come first.
      let hills = HILLS.map((_, k) => k).filter((k) => hillLeft(g, k) && (!g.wish || h.name % 2 || TOPS(g, k, g.wish.kind)));
      if (!hills.length) hills = HILLS.map((_, k) => k).filter((k) => hillLeft(g, k));
      if (h.load.length) hills = hills.filter((k) => dist(h, HILLS[k]) < HILLS[k].r + 6);
      // Hard hills are left alone until the crew is strong enough to get anywhere with them.
      const easy = hills.filter((k) => HILLS[k].layers.every(([, kind]) => KINDS[kind].hp < muscle * 6));
      if (easy.length) hills = easy;
      if (!hills.length) { if (h.load.length) h.state = 'carry'; return; }
      const [from, to] = RANGE[hills[h.name % hills.length]];
      let best = Infinity;
      for (let i = from; i < to; i++) if (g.columns[i].length) { const d = dist(COLUMNS[i], h) + ((i * 7 + h.name * 13) % 5) + (g.wish && !(h.name % 2) && g.columns[i].at(-1).kind !== g.wish.kind ? 30 : 0); if (d < best) { best = d; h.target = i; } }
    }
    if (h.state === 'go') {
      if (dist(h, COLUMNS[h.target]) > 1.4) { stroll(g, h, COLUMNS[h.target], quick, dt); return; }
      h.state = 'work';
      h.work = 0.4 + (0.5 + g.columns[h.target].at(-1).hp / muscle) / talent(h.name);
    }
    if ((h.work -= dt) > 0) return;
    const { kind } = g.columns[h.target].pop();
    h.load.push(kind);
    g.events.push({ type: 'helped', ...COLUMNS[h.target], kind });
    if (kind === CURSED) ghost(g, h.x, h.z);
    h.state = h.load.length >= crewLoad(g, h.name) ? 'carry' : 'go';
  });

  g.porters.forEach((h, n) => {
    h.moving = false;
    const swift = Math.max(quick + 2.5, stat(g, 'shoes') * 0.95);
    if (h.load.length) {
      if (dist(h, DROP) > 1.5) stroll(g, h, DROP, swift, dt);
      else while (h.load.length) place(g, h.load.pop(), h, true); // the uncle dug these, so they count as his
      return;
    }
    const u = g.uncle;
    const wanted = g.stack.length >= Math.min(portLoad(g), capacity(g)) * 0.7 && dist(u, DROP) > DROP.r + 2;
    const waitAt = { x: u.x + Math.sin(n * 1.6 + 2.4) * 3.4, z: u.z + Math.cos(n * 1.6 + 2.4) * 3.4 };
    if (wanted) {
      if (dist(h, u) > 1.7) { stroll(g, h, u, swift, dt); return; }
      h.load = g.stack.splice(Math.max(0, g.stack.length - portLoad(g)));
      g.events.push({ type: 'handover', count: h.load.length, x: h.x, z: h.z });
    } else if (dist(h, waitAt) > 1.5) stroll(g, h, waitAt, Math.min(swift, dist(h, waitAt) * 2 + 1), dt);
  });
}

// The Murmur does what it is asked, and writes it down.
function murmur(g, input, dt) {
  if (g.offer?.type !== 'tea' && input.pick >= 0 && g.levels[PACTS[input.pick]] !== undefined && (input.pick === 0 || g.levels[PACTS[input.pick]] > 0)) g.pact = PACTS[input.pick];
  if (input.murmur && !g.active && !g.collector && g.murmur >= g.need) {
    g.active = g.pact;
    g.left = pactLength(g, g.pact);
    g.reap = 0;
    g.murmur = 0;
    g.need = Math.min(260, Math.round(g.need * 1.25));
    g.debt++;
    g.events.push({ type: 'pact', pact: g.active, debt: g.debt });
  }
  if (!g.active) return;

  // Wind takes blocks from whichever hill is nearest. Many sends shadows to dig around the uncle.
  const u = g.uncle;
  if (g.active === 'wind' || g.active === 'many') {
    g.reap += dt * (g.active === 'wind' ? stat(g, 'wind') : stat(g, 'many') * 1.6);
    while (g.reap >= 1) {
      g.reap--;
      let pick = -1;
      if (g.active === 'many') pick = columnsNear(g, u, 5)[0]?.index ?? -1;
      else {
        const h = HILLS.map((hill, i) => ({ i, d: hillLeft(g, i) ? dist(hill, u) : Infinity })).sort((a, b) => a.d - b.d)[0];
        if (h.d < Infinity) for (let i = RANGE[h.i][0]; i < RANGE[h.i][1]; i++) if (g.columns[i].length > (g.columns[pick]?.length ?? 0)) pick = i;
      }
      if (pick < 0) break;
      const { kind } = g.columns[pick].pop();
      g.events.push({ type: 'taken', kind, x: COLUMNS[pick].x, z: COLUMNS[pick].z });
      place(g, kind, { ...COLUMNS[pick], y: g.columns[pick].length + 0.5 }, false);
    }
  }
  if ((g.left -= dt) > 0) return;
  g.left = 0;
  g.active = null;
  g.events.push({ type: 'pactEnd', debt: g.debt });
  if (g.debt >= 3) {
    g.collector = { x: u.x + between(g, -1, 1) * 8, z: u.z + 10, hp: 3 + g.loop, rise: 2.5, daze: 0, bored: 0 };
    walls(g.collector, 1.5);
    g.events.push({ type: 'collector', ...g.collector });
  }
}

function bust(g, s) {
  find(g, 1, s.x, s.z);
  charge(g, 4);
  g.events.push({ type: 'bust', x: s.x, z: s.z });
}

function spill(g, share) {
  const u = g.uncle, drop = Math.ceil(g.stack.length * share);
  for (const kind of g.stack.splice(g.stack.length - drop)) toss(g, kind, u.x, 1.6, u.z, between(g, 0, 6.28), 4, between(g, 3, 6), -0.8);
  return drop;
}

function spirits(g, dt) {
  const u = g.uncle, hidden = drinking(g, 2);
  if (g.tower.length > g.total * 0.1 && (g.haunt -= dt) <= 0) {
    g.haunt = between(g, 26, 44) / (1 + g.debt * 0.5);
    const a = between(g, 0, 6.28);
    ghost(g, u.x + Math.sin(a) * 13, u.z + Math.cos(a) * 13);
  }
  g.ghosts = g.ghosts.filter((s) => {
    s.age += dt;
    if (s.age < 1) return true;
    const d = dist(s, u);
    if (hidden) return s.age < 45;
    const speed = Math.min(5.2, 3.6 + g.debt * 0.4 + s.age * 0.05) * dt;
    s.x += ((u.x - s.x) / (d || 1)) * speed;
    s.z += ((u.z - s.z) / (d || 1)) * speed;
    if (d > 0.9 || u.slam > 0) return s.age < 45;
    u.stun = 0.7;
    g.events.push({ type: 'spooked', drop: spill(g, 0.5) });
    return false;
  });

  const c = g.collector;
  if (!c) return;
  if (c.rise > 0) { c.rise -= dt; return; }
  if (c.daze > 0) { c.daze -= dt; return; }
  const d = dist(c, u);
  const speed = Math.min(6.5, 4 + (3 - c.hp) * 0.6) * dt;
  c.x += ((u.x - c.x) / (d || 1)) * speed;
  c.z += ((u.z - c.z) / (d || 1)) * speed;
  if ((c.bored += dt) > 14) { // ignored for too long, it collects from the tower instead
    c.bored = 0;
    const taken = Math.min(12, g.tower.length);
    for (let i = 0; i < taken; i++) toss(g, g.tower.pop(), TOWER.x + between(g, -3, 3), 3, TOWER.z + 5, between(g, -1, 1), 5, between(g, 3, 7));
    g.events.push({ type: 'collected', taken });
  }
  if (d < 1.8 && u.slam === 0 && u.stun === 0) {
    u.stun = 0.9;
    c.daze = 2;
    g.events.push({ type: 'spooked', drop: spill(g, 1) });
  }
}

function chickens(g, dt) {
  const u = g.uncle;
  g.chickens.forEach((c, i) => {
    if (c.wait > 0) {
      if ((c.wait -= dt) <= 0) g.chickens[i] = hatch(g);
      return;
    }
    const d = dist(c, u);
    if (d < 1.2) {
      c.wait = 14;
      g.caught++;
      charge(g, 2);
      g.events.push({ type: 'chicken', x: c.x, z: c.z });
      earn(g, 3 * (g.levels.tool + 1), c.x, c.z);
      return;
    }
    const scared = d < 5;
    if (scared) c.a = Math.atan2(c.x - u.x, c.z - u.z) + Math.sin(g.time * 5 + i) * 0.7;
    else if (dist(c, FARM) > FARM.r) c.a = Math.atan2(FARM.x - c.x, FARM.z - c.z);
    else if (random(g) < dt * 0.6) c.a = between(g, 0, 6.28);
    const speed = (scared ? 4.8 : 0.7) * dt;
    c.x += Math.sin(c.a) * speed;
    c.z += Math.cos(c.a) * speed;
    walls(c, 0.4);
  });
}

function wishes(g, dt) {
  if (g.wish) {
    if ((g.wish.time -= dt) <= 0) { g.wish = null; g.wishWait = 50; g.events.push({ type: 'wishFailed' }); }
    return;
  }
  if ((g.wishWait -= dt) > 0) return;
  // The order goes to everyone. It is always for something that is on top of a hill, and that somebody can break.
  const top = new Map();
  g.columns.forEach((c) => { if (c.length) top.set(c.at(-1).kind, (top.get(c.at(-1).kind) ?? 0) + 1); });
  const kinds = [...top].filter(([kind, n]) => kind !== CURSED && n >= 12 && KINDS[kind].hp < power(g) * 10).map(([kind]) => kind);
  g.wishWait = 8;
  if (!kinds.length) return;
  const kind = kinds[Math.floor(random(g) * kinds.length)];
  const size = Math.min(20 + g.levels.belly * 6, top.get(kind));
  g.wish = { kind, size, left: size, mine: 0, time: 90 };
  g.events.push({ type: 'wish', ...g.wish });
}

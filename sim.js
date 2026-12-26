// The whole game without any drawing: plain data in, plain data out, plus a list of events for sound and effects.
// A block is never created or lost. It is in the mountain, on the ground, on a belly, or in the tower.

export const KINDS = [
  { name: 'dirt', hp: 2, value: 1 },
  { name: 'stone', hp: 10, value: 3 },
  { name: 'gold', hp: 48, value: 8 },
  { name: 'crystal', hp: 200, value: 20 },
  { name: 'cursed', hp: 14, value: 10 },
];
export const CURSED = 4;

export const TOOLS = [
  { name: 'Bare hands', power: 1 },
  { name: 'Teaspoon', power: 2.2, cost: 10 },
  { name: 'Chappal', power: 4.5, cost: 50 },
  { name: 'Frying pan', power: 9, cost: 160 },
  { name: 'Shovel', power: 19, cost: 420 },
  { name: 'Pickaxe', power: 42, cost: 900 },
  { name: 'Giant rolling pin', power: 95, cost: 1700 },
  { name: 'Cursed hand', power: 220, cost: 2900 },
];

const TRACKS = {
  tool: { costs: TOOLS.slice(1).map((t) => t.cost) },
  belly: { values: [3, 6, 10, 16, 25, 38, 56, 80], costs: [8, 35, 110, 280, 620, 1250, 2300] },
  shoes: { values: [5.4, 6.2, 7.1, 8.1, 9.2, 10.5], costs: [20, 90, 300, 750, 1600] },
  villagers: { values: [0, 1, 2, 3, 4, 5, 6, 7, 8], costs: [40, 120, 240, 440, 700, 1050, 1500, 2100] },
  levitate: { values: [0, 6, 4, 2.8, 1.8], costs: [3, 7, 13, 20], dust: true },
  hex: { values: [10, 13, 16, 20, 25], costs: [4, 9, 15, 22], dust: true },
  slam: { values: [2.4, 3, 3.6, 4.3, 5], costs: [2, 5, 10, 16], dust: true },
};
export const level = (g, id) => g.levels[id];
export const stat = (g, id) => TRACKS[id].values[g.levels[id]];
export const nextStat = (g, id) => TRACKS[id].values[g.levels[id] + 1];
export const costOf = (g, id) => TRACKS[id].costs[g.levels[id]] ?? null;
export const usesDust = (id) => !!TRACKS[id].dust;

export const ISLAND = 36;
export const TOWER = { x: -14, z: -13, side: 8, block: 0.8 };
export const DROP = { x: -8, z: -8, r: 2.8 };
export const HILL = { x: 14, z: -17, n: 25 };
export const POND = { x: 21, z: 8, r: 4.2 };
export const PADS = [
  { id: 'tool', x: -4.5, z: 0.5 },
  { id: 'belly', x: 1, z: 0.5 },
  { id: 'shoes', x: 6.5, z: 0.5 },
  { id: 'villagers', x: 12, z: 0.5 },
  { id: 'levitate', x: -19, z: 3 },
  { id: 'slam', x: -14, z: 3 },
  { id: 'hex', x: -24, z: 3 },
];
export const SPOTS = { chai: { x: -5, z: 13, r: 1.7 }, fish: { x: 15.6, z: 8, r: 1.5 } };
export const SOLIDS = [ // round obstacles: x, z, radius
  [-4.5, 3.8, 1.3], [1, 3.8, 1.3], [6.5, 3.8, 1.3], [12, 3.8, 1.4], [-19, 6.4, 1.6], [-5, 16, 1.6], [POND.x, POND.z, POND.r],
];
const SWING = 0.42;
const SLAM_WAIT = 3.5;

function random(g) { // mulberry32, kept in the state so a run can be repeated
  g.seed = (g.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(g.seed ^ (g.seed >>> 15), 1 | g.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (g, a, b) => a + (b - a) * random(g);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function newGame(seed = 1, loop = 0) {
  const g = {
    seed, loop, time: 0, coins: 0, dust: 0,
    levels: { tool: 0, belly: 0, shoes: 0, villagers: 0, levitate: 0, slam: 0, hex: 0 },
    paid: {}, columns: [], total: 0, tower: [], stack: [], loose: [],
    uncle: { x: -1, z: -9, y: 0, face: 0.25, moving: false, swing: 0, slam: 0, wait: 0, stun: 0, unload: 0 },
    helpers: [], ghosts: [], chickens: [], hex: 0, hexNeed: 40, hexLeft: 0,
    chai: 0, chaiWait: 0, fish: 0, lift: 0, wish: null, wishWait: 45, haunt: 40, done: false, caught: 0,
    events: [],
  };
  const mid = (HILL.n - 1) / 2;
  for (let j = 0; j < HILL.n; j++) for (let i = 0; i < HILL.n; i++) {
    const r = Math.hypot(i - mid, j - mid);
    const height = Math.max(0, Math.round(13.5 * (1 - r / 12.6) + between(g, -0.7, 0.7)));
    const column = [];
    for (let y = 0; y < height; y++) {
      const depth = 1 - Math.hypot(r / 12.6, y / 14); // 0 at the skin, 1 at the heart
      let kind = depth < 0.24 ? 0 : depth < 0.5 ? 1 : depth < 0.72 ? 2 : 3;
      if (depth > 0.1 && random(g) < 0.03) kind = CURSED;
      column.push({ kind, hp: hpOf(g, kind) });
    }
    g.total += height;
    g.columns.push(column);
  }
  for (let i = 0; i < 6; i++) g.chickens.push(hatch(g));
  return g;
}

const hpOf = (g, kind) => KINDS[kind].hp * (1 + g.loop * 0.6);
const bonus = (g) => 1 + g.loop * 0.5; // each finished tower makes the next run richer and stronger
const hatch = (g) => ({ x: between(g, -12, 12), z: between(g, 8, 20), a: between(g, 0, 6.3), wait: 0 });
export const capacity = (g) => stat(g, 'belly') * (g.hexLeft > 0 ? 3 : 1);
export const power = (g) => TOOLS[g.levels.tool].power * bonus(g) * (g.hexLeft > 0 ? 4 : 1);
export const columnAt = (index) => ({ x: HILL.x + (index % HILL.n) - (HILL.n - 1) / 2, z: HILL.z + Math.floor(index / HILL.n) - (HILL.n - 1) / 2 });

// Blocks go round the tower's square wall, one ring at a time.
export function towerSlot(i) {
  const s = TOWER.side - 1;
  const ring = s * 4;
  const layer = Math.floor(i / ring);
  const k = (i + layer * 3) % ring;
  const side = Math.floor(k / s);
  const at = k % s;
  const [cx, cz] = [[at, 0], [s, at], [s - at, s], [0, s - at]][side];
  return { x: TOWER.x + (cx - s / 2) * TOWER.block, y: (layer + 0.5) * TOWER.block, z: TOWER.z + (cz - s / 2) * TOWER.block };
}
export const towerHeight = (g) => Math.ceil(g.tower.length / ((TOWER.side - 1) * 4)) * TOWER.block;

const edge = (p, c) => Math.hypot(Math.max(0, Math.abs(p.x - c.x) - 0.5), Math.max(0, Math.abs(p.z - c.z) - 0.5));

function columnsNear(g, p, reach) {
  const found = [];
  g.columns.forEach((column, index) => {
    if (!column.length) return;
    const d = edge(p, columnAt(index));
    if (d < reach) found.push({ index, d });
  });
  return found.sort((a, b) => a.d - b.d);
}

function knock(g, index, from, kick = 1) {
  const block = g.columns[index].pop();
  const at = columnAt(index);
  const a = Math.atan2(from.x - at.x, from.z - at.z) + between(g, -0.7, 0.7);
  const speed = between(g, 1.5, 3.5) * kick;
  g.loose.push({ kind: block.kind, x: at.x, y: g.columns[index].length + 0.5, z: at.z, vx: Math.sin(a) * speed, vy: between(g, 3, 5.5) * kick, vz: Math.cos(a) * speed, age: 0 });
  g.events.push({ type: 'break', kind: block.kind, ...at, y: g.columns[index].length + 0.5 });
  if (block.kind === CURSED) ghost(g, at.x, at.z);
}

// Damage goes to the nearest blocks first, and whatever is left over carries on to the next.
function strike(g, damage, reach, kick) {
  let hit = null;
  while (damage > 0.001) {
    const near = columnsNear(g, g.uncle, reach);
    if (!near.length) break;
    const { index } = near[0];
    const top = g.columns[index].at(-1);
    hit ??= { ...columnAt(index), y: g.columns[index].length - 0.5, kind: top.kind, index };
    const dealt = Math.min(top.hp, damage);
    top.hp -= dealt;
    damage -= dealt;
    if (top.hp <= 0.001) knock(g, index, g.uncle, kick);
  }
  return hit;
}

function ghost(g, x, z) {
  if (g.ghosts.length < 5) {
    g.ghosts.push({ x, z, age: 0 });
    g.events.push({ type: 'ghost', x, z });
  }
}

function charge(g, amount) {
  if (g.hexLeft <= 0) g.hex = Math.min(g.hexNeed, g.hex + amount);
}

function earn(g, amount, x, z, y = 2) {
  const gained = Math.max(1, Math.round(amount * bonus(g) * (g.hexLeft > 0 ? 2 : 1)));
  g.coins += gained;
  g.events.push({ type: 'coins', amount: gained, x, y, z });
}

function place(g, kind, from, byUncle) {
  g.tower.push(kind);
  g.events.push({ type: 'place', kind, index: g.tower.length - 1, x: from.x, y: from.y ?? 1.6, z: from.z, byUncle });
  earn(g, KINDS[kind].value, DROP.x, DROP.z);
  if (kind === CURSED) { g.dust++; g.events.push({ type: 'dust', x: DROP.x, z: DROP.z }); }
  if (!byUncle) return;
  charge(g, kind === CURSED ? 6 : 1);
  if (g.wish && (g.wish.kind === kind) && --g.wish.left <= 0) {
    earn(g, KINDS[kind].value * g.wish.size * 2, DROP.x, DROP.z, 4);
    charge(g, g.hexNeed * 0.4);
    g.events.push({ type: 'wishDone' });
    g.wish = null;
    g.wishWait = 50;
  }
}

function walls(p, r) {
  const d = Math.hypot(p.x, p.z);
  if (d > ISLAND - 1.5) { p.x *= (ISLAND - 1.5) / d; p.z *= (ISLAND - 1.5) / d; }
  for (const [x, z, size] of SOLIDS) {
    const away = Math.hypot(p.x - x, p.z - z) || 0.01;
    if (away < size + r) { p.x = x + ((p.x - x) / away) * (size + r); p.z = z + ((p.z - z) / away) * (size + r); }
  }
  push(p, r, TOWER, (TOWER.side * TOWER.block) / 2);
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

export function step(g, input, dt) {
  g.events = [];
  if (g.done) return g.events;
  g.time += dt;
  const u = g.uncle;
  const hexed = g.hexLeft > 0;
  for (const key of ['hexLeft', 'chai', 'chaiWait']) g[key] = Math.max(0, g[key] - dt);
  if (hexed && g.hexLeft === 0) g.events.push({ type: 'hexEnd' });

  if (input.hex && !hexed && g.hex >= g.hexNeed) {
    g.hexLeft = stat(g, 'hex');
    g.hex = 0;
    g.hexNeed = Math.round(g.hexNeed * 1.35);
    g.events.push({ type: 'hex' });
  }

  // Walking
  u.stun = Math.max(0, u.stun - dt);
  u.wait = Math.max(0, u.wait - dt);
  const push1 = Math.min(1, Math.hypot(input.x, input.z));
  u.moving = push1 > 0.1 && u.stun === 0;
  if (u.moving) {
    const pace = stat(g, 'shoes') * (g.chai > 0 ? 1.35 : 1) * (hexed ? 1.3 : 1) * push1;
    u.face = Math.atan2(input.x, input.z);
    u.x += Math.sin(u.face) * pace * dt;
    u.z += Math.cos(u.face) * pace * dt;
  }
  walls(u, 0.7);
  if (u.slam === 0) g.columns.forEach((column, i) => { if (column.length) push(u, 0.7, columnAt(i), 0.5); });

  // Belly slam
  if (input.slam && u.wait === 0 && u.slam === 0 && u.stun === 0) {
    u.slam = 0.55;
    u.wait = SLAM_WAIT;
    g.events.push({ type: 'jump' });
  }
  if (u.slam > 0) {
    u.slam = Math.max(0, u.slam - dt);
    u.y = Math.sin((1 - u.slam / 0.55) * Math.PI) * 2.6;
    if (u.slam === 0) {
      u.y = 0;
      const reach = stat(g, 'slam');
      strike(g, power(g) * (5 + g.levels.slam * 2), reach, 1.5);
      const before = g.ghosts.length;
      g.ghosts = g.ghosts.filter((s) => {
        if (dist(s, u) > reach + 2) return true;
        bust(g, s);
        return false;
      });
      g.events.push({ type: 'slam', reach, busted: before - g.ghosts.length });
    }
  }

  // Swinging happens by itself whenever a block is in reach and there is room on the belly.
  const full = g.stack.length >= capacity(g);
  u.swing = Math.max(0, u.swing - dt * (g.chai > 0 ? 1.35 : 1) * (hexed ? 1.6 : 1));
  if (u.swing === 0 && u.slam === 0 && u.stun === 0 && !full) {
    const hit = strike(g, power(g), 1.35, 1);
    if (hit) {
      u.swing = SWING;
      if (!u.moving) u.face = Math.atan2(hit.x - u.x, hit.z - u.z);
      g.events.push({ type: 'swing', ...hit });
    }
  }

  // Loose blocks tumble, then hop onto the belly if there is room.
  const pull = hexed ? 9 : 3;
  g.loose = g.loose.filter((b) => {
    b.age += dt;
    const room = g.stack.length < capacity(g);
    if (room && b.age > 0.45 && dist(b, u) < pull && u.stun === 0) {
      const dx = u.x - b.x, dy = 1.4 - b.y, dz = u.z - b.z;
      const d = Math.hypot(dx, dy, dz);
      const go = (9 + b.age * 6) * dt;
      if (d < 0.6 + go) {
        g.stack.push(b.kind);
        g.events.push({ type: 'pick', kind: b.kind, count: g.stack.length, full: g.stack.length >= capacity(g) });
        return false;
      }
      b.x += (dx / d) * go; b.y += (dy / d) * go; b.z += (dz / d) * go;
      b.vx = b.vy = b.vz = 0;
      return true;
    }
    b.vy -= 18 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y < 0.3) { b.y = 0.3; b.vy = b.vy < -2 ? -b.vy * 0.4 : 0; b.vx *= 0.6; b.vz *= 0.6; }
    walls(b, 0.4);
    return true;
  });

  // Unloading speeds up the longer it runs.
  if (g.stack.length && dist(u, DROP) < DROP.r) {
    u.unload += dt * (9 + Math.min(40, g.stack.length * 0.8));
    while (u.unload >= 1 && g.stack.length) { u.unload--; place(g, g.stack.pop(), u, true); }
  } else u.unload = 0;

  shop(g, dt);
  helpers(g, dt);
  magic(g, dt, hexed);
  village(g, dt);

  if (g.tower.length === g.total) {
    g.done = true;
    g.events.push({ type: 'done' });
  }
  return g.events;
}

function bust(g, s) {
  g.dust++;
  charge(g, 4);
  g.events.push({ type: 'bust', x: s.x, z: s.z });
}

// Standing on a pad pours money into it, so a purchase can be left half paid.
function shop(g, dt) {
  for (const { id, x, z } of PADS) {
    const cost = costOf(g, id);
    if (cost === null || Math.hypot(g.uncle.x - x, g.uncle.z - z) > 1.5) continue;
    const purse = usesDust(id) ? 'dust' : 'coins';
    const paid = g.paid[id] ?? 0;
    const pour = Math.min(g[purse], cost - paid, Math.max(1, Math.ceil(cost * dt * 1.6)));
    if (pour <= 0) continue;
    g[purse] -= pour;
    g.paid[id] = paid + pour;
    g.events.push({ type: 'pay', id });
    if (g.paid[id] < cost) continue;
    g.paid[id] = 0;
    g.levels[id]++;
    g.events.push({ type: 'upgrade', id, level: g.levels[id], x, z });
  }
}

function helpers(g, dt) {
  while (g.helpers.length < g.levels.villagers) g.helpers.push({ x: 12, z: 2, state: 'go', target: -1, work: 0, kind: null });
  g.helpers.forEach((h, n) => {
    if (h.state === 'work') {
      h.work -= dt;
      if (h.work > 0) return;
      const column = g.columns[h.target];
      if (column.length) { h.kind = column.pop().kind; h.state = 'carry'; g.events.push({ type: 'helped', index: h.target }); }
      else h.state = 'go';
      if (h.kind === CURSED) ghost(g, h.x, h.z);
      return;
    }
    if (h.state === 'go' && !(g.columns[h.target]?.length)) {
      h.target = -1;
      let best = Infinity;
      g.columns.forEach((column, i) => {
        if (!column.length) return;
        const at = columnAt(i);
        const d = Math.hypot(at.x - DROP.x, at.z - DROP.z + (n - 4) * 1.6);
        if (d < best) { best = d; h.target = i; }
      });
      if (h.target < 0) { h.moving = false; return; }
    }
    const goal = h.state === 'carry' ? DROP : columnAt(h.target);
    const d = dist(h, goal);
    h.moving = true;
    h.face = Math.atan2(goal.x - h.x, goal.z - h.z);
    if (d > 1.2) {
      const pace = 3.6 * (g.hexLeft > 0 ? 2 : 1) * dt;
      h.x += Math.sin(h.face) * pace;
      h.z += Math.cos(h.face) * pace;
    } else if (h.state === 'carry') {
      place(g, h.kind, h, false);
      h.kind = null;
      h.state = 'go';
      h.target = -1;
    } else {
      h.state = 'work';
      h.moving = false;
      h.work = 1 + g.columns[h.target].at(-1).hp / (power(g) * 0.8 + 2);
    }
  });
}

function magic(g, dt, hexed) {
  const every = stat(g, 'levitate');
  if (every && (g.lift += dt) >= every) {
    g.lift = 0;
    const tallest = g.columns.reduce((best, c, i) => (c.length > (g.columns[best]?.length ?? 0) ? i : best), -1);
    if (tallest >= 0) {
      const { kind } = g.columns[tallest].pop();
      place(g, kind, { ...columnAt(tallest), y: g.columns[tallest].length + 0.5 }, false);
    }
  }

  if (g.tower.length > g.total * 0.12 && (g.haunt -= dt) <= 0) {
    g.haunt = between(g, 22, 38);
    ghost(g, HILL.x, HILL.z + 13);
  }
  const u = g.uncle;
  g.ghosts = g.ghosts.filter((s) => {
    s.age += dt;
    if (s.age < 1) return true;
    const d = dist(s, u);
    if (hexed && d < 5) { bust(g, s); return false; }
    const pace = (hexed ? -3 : Math.min(4.6, 3.4 + s.age * 0.06)) * dt;
    s.x += ((u.x - s.x) / (d || 1)) * pace;
    s.z += ((u.z - s.z) / (d || 1)) * pace;
    if (d > 0.9 || u.slam > 0) return s.age < 40;
    const drop = Math.ceil(g.stack.length / 2);
    for (const kind of g.stack.splice(g.stack.length - drop)) {
      const a = between(g, 0, 6.28);
      g.loose.push({ kind, x: u.x, y: 1.6, z: u.z, vx: Math.sin(a) * 4, vy: between(g, 3, 6), vz: Math.cos(a) * 4, age: -0.8 });
    }
    u.stun = 0.7;
    g.events.push({ type: 'spooked', drop });
    return false;
  });
}

function village(g, dt) {
  const u = g.uncle;
  const tier = g.levels.tool + 1;

  if (g.chaiWait === 0 && dist(u, SPOTS.chai) < SPOTS.chai.r) {
    g.chai = 25;
    g.chaiWait = 50;
    g.events.push({ type: 'chai' });
  }

  if (dist(u, SPOTS.fish) < SPOTS.fish.r && !u.moving) {
    if (g.fish === 0) g.events.push({ type: 'cast' });
    g.fish += dt;
    if (g.fish > 2.4) {
      g.fish = 0;
      const luck = random(g);
      const catchType = luck < 0.2 ? 'dust' : luck < 0.4 ? 'boot' : luck < 0.92 ? 'fish' : 'golden';
      if (catchType === 'dust') { g.dust++; g.events.push({ type: 'dust', x: u.x, z: u.z }); }
      else earn(g, { boot: 1, fish: 3 * tier, golden: 25 * tier }[catchType], u.x, u.z);
      g.events.push({ type: 'caught', what: catchType });
    }
  } else g.fish = 0;

  g.chickens.forEach((c, i) => {
    if (c.wait > 0) {
      if ((c.wait -= dt) <= 0) g.chickens[i] = hatch(g);
      return;
    }
    const d = dist(c, u);
    if (d < 1.1) {
      c.wait = 14;
      g.caught++;
      charge(g, 2);
      g.events.push({ type: 'chicken', x: c.x, z: c.z });
      earn(g, 2 * tier, c.x, c.z);
      return;
    }
    const scared = d < 5;
    if (scared) c.a = Math.atan2(c.x - u.x, c.z - u.z) + Math.sin(g.time * 5 + i) * 0.7;
    else if (random(g) < dt * 0.6) c.a = between(g, 0, 6.28);
    const pace = (scared ? 4.3 : 0.7) * dt;
    c.x += Math.sin(c.a) * pace;
    c.z += Math.cos(c.a) * pace;
    if (c.z < 5) { c.z = 5; c.a = 0; }
    walls(c, 0.4);
  });

  if (g.wish) {
    if ((g.wish.time -= dt) <= 0) { g.wish = null; g.wishWait = 45; g.events.push({ type: 'wishFailed' }); }
  } else if ((g.wishWait -= dt) <= 0) {
    // Only ask for something the player can reach now and has room to carry.
    const near = new Map();
    g.columns.forEach((c, i) => {
      if (c.length && [-1, 1, -HILL.n, HILL.n].some((o) => !g.columns[i + o]?.length)) { const { kind } = c.at(-1); near.set(kind, (near.get(kind) ?? 0) + 1); }
    });
    const kinds = [...near].filter(([kind, count]) => kind !== CURSED && count >= 8 && KINDS[kind].hp < power(g) * 12).map(([kind]) => kind);
    g.wishWait = 10;
    if (kinds.length) {
      const kind = Math.max(...kinds);
      const size = Math.min(24, Math.max(4, Math.round(stat(g, 'belly') * 1.3)), near.get(kind));
      g.wish = { kind, size, left: size, time: 45 };
      g.events.push({ type: 'wish', ...g.wish });
    }
  }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from './sim.js';
import { asking, QUESTS } from './quests.js';

const everyBlock = (g) => g.columns.reduce((n, c) => n + c.length, 0) + g.loose.length + g.stack.length + g.tower.length + [...g.crew, ...g.porters].reduce((n, h) => n + h.load.length, 0);

// A decent but unhurried player: dig, carry, go shopping now and then, and slam whatever gets close.
export function robot(g, memory) {
  const u = g.uncle;
  const far = (p) => Math.hypot(p.x - u.x, p.z - u.z);
  if (memory.pad && !S.canBuy(g, memory.pad.id)) memory.pad = null;
  if (!memory.pad && (g.stack.length < 3 || Math.floor(g.time) % 60 === 0)) memory.pad = S.PADS.filter((p) => S.canBuy(g, p.id) && (!S.usesDust(p.id) || far(p) < 45 || g.dust > 14)).sort((a, b) => S.costOf(g, a.id) - S.costOf(g, b.id))[0] ?? null;
  let block = null, best = Infinity;
  const consider = (p, extra = 0) => { const d = far(p) + extra; if (d < best) { best = d; block = p; } };
  for (const b of g.loose) if (b.age > 1) consider(b);
  g.columns.forEach((c, i) => { if (c.length) consider(S.COLUMNS[i], S.KINDS[c.at(-1).kind].hp / S.power(g) * 6); });
  if (g.stack.length >= S.capacity(g) || !block) memory.carry = !g.levels.porter || g.stack.length > S.portLoad(g) * g.levels.porter || !block;
  if (!g.stack.length) memory.carry = false;
  const goal = memory.pad ?? (memory.carry ? S.DROP : block ?? S.DROP);
  const d = far(goal) || 1;
  const go = d < 0.6 ? 0 : 0.85;
  const drift = Math.sin(g.time * 1.7) * 0.5; // nobody walks in a perfectly straight line
  const x = (goal.x - u.x) / d, z = (goal.z - u.z) / d;
  const danger = g.ghosts.some((s) => far(s) < 2.2) || (g.collector && far(g.collector) < 4);
  return { x: (x + z * drift) * go, z: (z - x * drift) * go, slam: danger, murmur: !memory.carry && !memory.pad, act: Math.floor(g.time * 30) % 20 === 0 && g.offer?.type === 'buy' && !!memory.pad, pick: -1 };
}

// Walks straight at things, and round them when stuck.
function steer(g, to, memory) {
  const u = g.uncle, d = Math.hypot(to.x - u.x, to.z - u.z) || 1, last = memory.last ?? { x: 0, z: 0 };
  let x = (to.x - u.x) / d, z = (to.z - u.z) / d;
  if (Math.hypot(u.x - last.x, u.z - last.z) < 0.03 && d > 1) { const again = g.time - (memory.stuckAt ?? -99) < 4; if (!again) memory.side = -(memory.side ?? 1); memory.long = again ? Math.min(200, memory.long + 30) : 40; memory.stuck = memory.long; memory.stuckAt = g.time + memory.long / 30; } // the same way round, for longer
  memory.last = { x: u.x, z: u.z };
  if (memory.stuck-- > 0) [x, z] = [z * memory.side + x * 0.2, -x * memory.side + z * 0.2];
  return d < 0.5 ? { x: 0, z: 0, pick: -1 } : { x, z, pick: -1 };
}
function questInput(g, memory) { // how to finish the side quest that is going on
  const w = g.quest, q = QUESTS[w.i], u = g.uncle, near = (a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z);
  const spot = (p) => ({ x: p[0], z: p[1] }), go = (to, more = {}) => ({ ...steer(g, to, memory), ...more });
  if (q.points && w.got.length === q.points.length) return go(q); // back to whoever asked
  if (q.points) return go(q.ordered ? spot(q.points[w.got.length]) : q.points.filter((_, k) => !w.got.includes(k)).map(spot).sort(near)[0]);
  if (q.type === 'bat') return go(q, { act: w.ball?.t < 0.03 });
  if (q.of === 'chicken') return go(g.chickens.filter((b) => b.wait <= 0).sort(near)[0] ?? S.FARM);
  if (q.of === 'bust') { const s = [...g.ghosts].sort(near)[0]; return go(s ?? S.HAUNT, { slam: !!s && Math.hypot(s.x - u.x, s.z - u.z) < 2.4 }); }
  return go(S.SPOTS.fish, { act: g.offer?.type === 'fish' && (!g.line || !!g.line.bite) });
}
// Somebody with an evening to spare: helps whoever asks, has tea, goes fishing, and stops to look at things.
export function relaxed(g, memory) {
  if (g.quest) return questInput(g, memory);
  if (memory.rest > g.time) return { x: 0, z: 0, pick: g.offer?.type === 'tea' ? 0 : -1, act: g.offer?.type === 'stone' || (g.offer?.type === 'fish' && (!g.line || !!g.line.bite)) };
  if (memory.visit) {
    if (Math.hypot(memory.visit.x - g.uncle.x, memory.visit.z - g.uncle.z) > 2) return steer(g, memory.visit, memory);
    memory.rest = g.time + (memory.visit === S.SPOTS.fish ? 40 : 12);
    memory.visit = null;
  }
  if (!g.stack.length) {
    const i = QUESTS.findIndex((_, k) => asking(g, k));
    if (i >= 0 && g.time > (memory.nextQuest ?? 60)) { if (g.offer?.type === 'quest') { memory.nextQuest = g.time + 150; return { x: 0, z: 0, pick: -1, act: true }; } return steer(g, QUESTS[i], memory); }
    const sights = [S.SPOTS.tea, S.PEEK, S.SPOTS.fish, ...S.STONES];
    if (g.time > (memory.nextRest ??= 200)) { memory.nextRest = g.time + 200; memory.visit = sights[(memory.seen = (memory.seen ?? -1) + 1) % sights.length]; }
  }
  const busy = robot(g, memory);
  return { ...busy, x: busy.x * 0.8, z: busy.z * 0.8, murmur: busy.murmur && Math.floor(g.time) % 9 === 0 };
}

for (const [seed, loop] of [[11, 0], [12, 0], [13, 1]]) {
  test(`island ${seed} on run ${loop + 1} makes a relaxed hour, without losing a block`, () => {
    const g = S.newGame(seed, loop), memory = {}, bought = [];
    let able = 0, broke = 0; // broke: the longest time with nothing new to afford, while there is still something to buy
    while (!g.done && g.time < 7200) {
      const wares = S.PADS.filter((p) => p.id !== 'debt' && !S.usesDust(p.id) && S.costOf(g, p.id) !== null);
      if (!wares.length || wares.some((p) => S.canBuy(g, p.id))) able = g.time;
      broke = Math.max(broke, g.time - able);
      for (const e of S.step(g, relaxed(g, memory), 1 / 30)) if (e.type === 'upgrade') bought.push(g.time);
      if (Math.floor(g.time * 30) % 15 === 0) assert.equal(everyBlock(g), g.total);
    }
    assert(g.done, 'never finished');
    assert(bought[0] < 90, `first upgrade took ${bought[0]}s`);
    assert(g.helped.length === QUESTS.length, `only helped ${g.helped}`);
    assert(broke < 300, `${broke}s with nothing to afford`);
    console.log(`# seed ${seed}: ${(g.time / 60).toFixed(1)} minutes, at most ${broke.toFixed(0)}s with nothing to afford`);
    if (!loop) assert(g.time > 44 * 60 && g.time < 75 * 60, `took ${g.time / 60} minutes`);
  });
}

test('a saved game carries on exactly where it stopped', () => {
  const g = S.newGame(5);
  const memory = {};
  for (let i = 0; i < 9000; i++) S.step(g, robot(g, memory), 1 / 30);
  const copy = JSON.parse(JSON.stringify(g));
  const again = { ...memory };
  for (let i = 0; i < 1500; i++) { S.step(g, robot(g, memory), 1 / 30); S.step(copy, robot(copy, again), 1 / 30); }
  assert.deepEqual(JSON.parse(JSON.stringify(copy)), JSON.parse(JSON.stringify(g)));
});

test('no two tower blocks share a place', () => {
  const places = Array.from({ length: 2600 }, (_, i) => { const p = S.towerSlot(i); return [p.x, p.y, p.z].map((n) => n.toFixed(3)).join(); });
  assert.equal(new Set(places).size, places.length);
});

test('mashing every button at random never loses blocks or traps the uncle', () => {
  const g = S.newGame(8);
  let seed = 1;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  let input = {};
  for (let i = 0; i < 12000; i++) {
    if (i % 20 === 0) { const a = random() * 6.28; input = { x: Math.sin(a), z: Math.cos(a) }; }
    S.step(g, { ...input, slam: random() < 0.1, murmur: random() < 0.1, act: random() < 0.1, pick: random() < 0.1 ? Math.floor(random() * 3) : -1 }, 1 / 30);
    assert.equal(everyBlock(g), g.total);
    assert(Math.hypot(g.uncle.x, g.uncle.z) <= S.ISLAND && Number.isFinite(g.uncle.x));
  }
});

QUESTS.forEach((q, i) => test(`side quest: ${q.title}`, () => {
  const g = S.newGame(20 + i), memory = {}, seen = [];
  g.levels.shoes = 1; g.levels.belly = 2; // a few minutes in
  g.chapter = q.from;
  Object.assign(g.uncle, { x: q.x + 1, z: q.z + 1 });
  const run = (input) => seen.push(...S.step(g, input, 1 / 30).map((e) => e.type));
  for (let n = 0; n < 90 && g.offer?.type !== 'quest'; n++) run(steer(g, q, memory));
  assert.equal(g.offer?.i, i, 'nobody is asking');
  run({ x: 0, z: 0, pick: -1, act: true });
  assert.equal(g.quest?.i, i);
  const coins = g.coins, began = g.time;
  while (g.quest && g.time - began < 240) {
    assert(g.offer?.type !== 'bat' || g.quest.ball, 'offered a ball nobody bowled');
    run(questInput(g, memory));
  }
  assert(seen.includes('questDone'), `not finished after ${(g.time - began).toFixed(0)}s: ${JSON.stringify(g.quest)}`);
  assert(g.offer?.type !== 'bat', 'still batting after the match');
  assert(g.coins > coins && g.helped.includes(i) && !g.quest);
  for (let n = 0; n < 900; n++) run(robot(g, memory)); // the reward has to work too
  assert.equal(everyBlock(g), g.total);
}));

test('the window in the tower can be looked through, and only from beside it', () => {
  const g = S.newGame(3);
  Object.assign(g.uncle, { x: S.PEEK.x, z: S.PEEK.z });
  S.step(g, { x: 0, z: 0, pick: -1 }, 1 / 30);
  assert.equal(g.offer?.type, 'peek');
  assert(S.step(g, { x: 0, z: 0, pick: -1, act: true }, 1 / 30).some((e) => e.type === 'peek'));
});

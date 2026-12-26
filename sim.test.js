import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from './sim.js';

const everyBlock = (g) => g.columns.reduce((n, c) => n + c.length, 0) + g.loose.length + g.stack.length + g.tower.length + g.helpers.filter((h) => h.kind !== null).length;

const COLUMNS = Array.from({ length: S.HILL.n ** 2 }, (_, i) => S.columnAt(i));

// A decent but unhurried player: dig, carry, and buy the cheapest thing on offer.
function robot(g, memory) {
  const u = g.uncle;
  const far = (p) => Math.hypot(p.x - u.x, p.z - u.z);
  const purse = (p) => (S.usesDust(p.id) ? g.dust : g.coins);
  const due = (p) => S.costOf(g, p.id) - (g.paid[p.id] ?? 0);
  if (memory.pad && (S.costOf(g, memory.pad.id) === null || purse(memory.pad) <= 0)) memory.pad = null;
  if (!memory.pad && g.stack.length < 3) memory.pad = S.PADS.filter((p) => S.costOf(g, p.id) !== null && purse(p) >= due(p)).sort((a, b) => due(a) - due(b))[0] ?? null;
  let block = null, best = Infinity;
  const consider = (p) => { const d = far(p); if (d < best) { best = d; block = p; } };
  for (const b of g.loose) if (b.age > 1) consider(b);
  g.columns.forEach((c, i) => { if (c.length) consider(COLUMNS[i]); });
  if (g.stack.length >= S.capacity(g) || !block) memory.carry = true;
  if (!g.stack.length) memory.carry = false;
  const goal = memory.pad ?? (memory.carry ? S.DROP : block ?? S.DROP);
  const d = far(goal) || 1;
  const go = d < 0.6 ? 0 : 0.8;
  const drift = Math.sin(g.time * 1.7) * 0.5; // nobody walks in a perfectly straight line
  const x = (goal.x - u.x) / d, z = (goal.z - u.z) / d;
  return { x: (x + z * drift) * go, z: (z - x * drift) * go, slam: g.ghosts.some((s) => far(s) < 2.2), hex: !memory.carry };
}

for (const [seed, loop] of [[11, 0], [12, 0], [13, 1]]) {
  test(`mountain ${seed} on run ${loop + 1} can be finished, at a good pace, without losing a block`, () => {
    const g = S.newGame(seed, loop);
    const memory = {};
    const bought = [0];
    while (!g.done && g.time < 3600) {
      for (const e of S.step(g, robot(g, memory), 1 / 30)) if (e.type === 'upgrade') bought.push(g.time);
      assert.equal(everyBlock(g), g.total);
    }
    assert(g.done, 'never finished');
    assert(bought[1] < 45, `first upgrade took ${bought[1]}s`);
    assert(bought.length > 25);
    const waits = bought.slice(1).map((t, i) => t - bought[i]);
    assert(Math.max(...waits) < 200, `longest wait ${Math.max(...waits)}s`);
    assert(g.time > 7 * 60 && g.time < 30 * 60, `took ${g.time / 60} minutes`);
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
    S.step(g, { ...input, slam: random() < 0.1, hex: random() < 0.1 }, 1 / 30);
    assert.equal(everyBlock(g), g.total);
    assert(Math.hypot(g.uncle.x, g.uncle.z) <= S.ISLAND && Number.isFinite(g.uncle.x));
  }
});

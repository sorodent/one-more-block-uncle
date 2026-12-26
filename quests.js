// Side quests. Each one is a person with a problem, and one of four kinds of job:
// touch (visit places), count (make something happen a few times), bat (hit the ball), all optionally against the clock.
export const QUESTS = [
  { who: 'Auntie Kamala', x: 14, z: 24, title: 'Tiffin run', text: 'Three hungry workers, three hot lunches, one uncle with legs.', type: 'touch', time: 80, item: 'tiffin', points: [[26, -11], [-24, 4], [53, 1]], pay: 14 },
  { who: 'Bunty', x: -21, z: 27, title: 'Chicken situation', text: 'Somebody left the gate open. It was me. Catch five.', type: 'count', of: 'chicken', need: 5, time: 60, pay: 10 },
  { who: 'Old Pandit', x: -33, z: -20, title: 'Lights out', text: 'The lamps in the haunted wood have gone out. I would go myself, but no.', type: 'touch', time: 75, item: 'lamp', points: [[-46, -33], [-53, -28], [-52, -46], [-70, -36], [-68, -52]], pay: 18, dust: 5 },
  { who: 'Pinky', x: -9, z: 13, title: 'Kite rescue', text: 'All my kites came down. All six. It was very windy and I am very small.', type: 'touch', item: 'kite', points: [[-22, 14], [30, 8], [12, 40], [-12, 48], [52, -20], [-30, -4]], pay: 16 },
  { who: 'Coach Sharma', x: 24, z: -3, title: 'Bell race', text: 'Ring every bell, in order. My record is one minute. I was young.', type: 'touch', ordered: true, time: 60, item: 'bell', points: [[14, -6], [-13, -8], [-20, 10], [2, 16], [24, 8], [28, -6]], pay: 14 },
  { who: 'Night watchman', x: -46, z: -14, title: 'Graveyard shift', text: 'They come out when I sit down. Slam four of them, and I can sit.', type: 'count', of: 'bust', need: 4, time: 70, pay: 14, dust: 6 },
  { who: 'Chef Gopal', x: 26, z: 24, title: 'Catch of the day', text: 'The menu says fish. There is no fish. Bring me three.', type: 'count', of: 'caught', need: 3, pay: 20 },
  { who: 'The street team', x: -16, z: -6, title: 'Gully cricket', text: 'Six balls. Hit three. Break a window and we never met.', type: 'bat', need: 3, balls: 6, pay: 18 },
  { who: 'The Mayor', x: 6, z: 14, title: 'The Mayor\'s goat', text: 'My goat has left me. Find him. Tell him I have changed.', type: 'touch', ordered: true, item: 'goat', points: [[58, 18], [6, 14]], pay: 22 },
];
const near = (a, x, z, r) => Math.hypot(a.x - x, a.z - z) < r;
export const HIT = 0.2, SIX = 0.08; // seconds either side of perfect

export function questOffer(g) {
  if (g.quest) return QUESTS[g.quest.i].type === 'bat' && g.quest.ball ? { type: 'bat' } : null;
  const i = QUESTS.findIndex((q, k) => !g.helped.includes(k) && near(g.uncle, q.x, q.z, 2.4));
  return i < 0 ? null : { type: 'quest', i };
}
export function startQuest(g, i) {
  const q = QUESTS[i];
  g.quest = { i, got: [], n: 0, left: q.time ?? null, ball: q.type === 'bat' ? { t: 2.2, k: 0 } : null };
  if (q.type === 'bat') g.uncle.face = Math.PI; // towards the bowler
  g.events.push({ type: 'questStart', i });
}
function pitch(g, random) { // the next ball, a little different every time
  const w = g.quest, q = QUESTS[w.i];
  if (++w.ball.k >= q.balls) { w.ball = null; return; }
  w.ball.t = 1.5 + random(g) * 1.3;
  w.ball.long = 0.55 + random(g) * 0.5;
}
export function swingBat(g, random) {
  const w = g.quest, off = Math.abs(w.ball.t);
  if (w.ball.t > (w.ball.long ?? 0.8)) return; // nothing bowled yet
  if (off < HIT) { w.n++; g.events.push({ type: 'batted', six: off < SIX }); } else g.events.push({ type: 'missed' });
  pitch(g, random);
}
export function stepQuest(g, dt, random, reward) {
  const w = g.quest;
  if (!w) return;
  const q = QUESTS[w.i];
  if (q.type === 'count') w.n += g.events.filter((e) => e.type === q.of).length;
  if (q.type === 'touch') q.points.forEach(([x, z], k) => {
    if (w.got.includes(k) || (q.ordered && k !== w.got.length) || !near(g.uncle, x, z, 2.3)) return;
    w.got.push(k);
    g.events.push({ type: 'questStep', x, z, n: w.got.length, of: q.points.length, item: q.item });
  });
  if (w.ball) {
    if (!near(g.uncle, q.x, q.z, 4)) { fail(g, 'You walked off the pitch.'); return; }
    if ((w.ball.t -= dt) < -HIT) { g.events.push({ type: 'missed' }); pitch(g, random); }
  }
  const won = q.type === 'touch' ? w.got.length === q.points.length : w.n >= q.need && !(q.type === 'bat' && w.ball);
  if (won) {
    g.quest = null;
    g.helped.push(w.i);
    reward(q);
    g.events.push({ type: 'questDone', i: w.i, left: QUESTS.length - g.helped.length });
  } else if (q.type === 'bat' && !w.ball) fail(g, 'Not enough hits.');
  else if (w.left !== null && (w.left -= dt) <= 0) fail(g, 'Out of time.');
}
export function fail(g, why) {
  g.events.push({ type: 'questFailed', i: g.quest.i, why });
  g.quest = null;
}

// Side quests. Each one is a person with a problem, and each leaves something behind for good: `perk` says what, sim.js does it.
// type: touch (visit places), count (make something happen a few times), bat (hit the ball). from: the chapter they start asking in.
export const PERK = { friends: 0, hen: 1, lamps: 2, kite: 3, whistle: 4, ghost: 5, curry: 6, bat: 7, goat: 8, shadow: 9, letters: 10, song: 11 };
export const QUESTS = [
  { who: 'Auntie Kamala', x: 14, z: 24, from: 0, title: 'Lunch for three', type: 'touch', item: 'tiffin', points: [[26, -10], [-24, 13], [53, 2]], pay: 14,
    text: 'My three brothers sleepwalk to work and forget to eat. Take them their lunch.', done: 'They woke up when they smelled it! They say they will work beside you now.', perk: 'Three brothers join the crew for good' },
  { who: 'Bunty', x: -21, z: 27, from: 0, title: 'The great escape', type: 'count', of: 'chicken', need: 5, pay: 10,
    text: 'I left the gate open and all my hens ran away. Please catch five before Papa wakes up.', done: 'You found them all! Take Captain. She is my best hen, and she likes you.', perk: 'Captain the hen: loose blocks hop to you from twice as far' },
  { who: 'Old Pandit', x: -33, z: -20, from: 2, title: 'Light the wood', type: 'touch', item: 'lamp', points: [[-46, -33], [-53, -28], [-50, -47], [-72, -36], [-66, -56]], pay: 18, dust: 6,
    text: 'Nobody has lit the lamps in the haunted wood for forty years. The spirits are not bad. They are lost.', done: 'Look, they are dancing. They only needed to see the way.', perk: 'The wood stays lit, and its spirits never steal from you again' },
  { who: 'Pinky', x: -9, z: 13, from: 1, title: 'Six lost kites', type: 'touch', item: 'kite', points: [[-22, 16], [30, 8], [12, 40], [-12, 48], [52, -20], [-28, -6]], pay: 16,
    text: 'My brother made these kites before he fell asleep. The wind took all six. Can you find them?', done: 'All six! He will be so happy when he wakes up. This one is for you, uncle.', perk: 'A kite that pulls you along: walk 20% faster for good' },
  { who: 'Coach Sharma', x: 24, z: -3, from: 1, title: 'The last race', type: 'touch', ordered: true, time: 90, item: 'bell', points: [[14, -6], [-13, -8], [-20, 10], [2, 16], [24, 8], [28, -6]], pay: 14,
    text: 'I ran this race every morning until my knees stopped. Ring the six bells for me, before the clock runs out.', done: 'I could hear every bell. For one minute, I was running. Take my whistle.', perk: 'The coach\'s whistle: belly slam is ready twice as fast' },
  { who: 'Night watchman', x: -46, z: -14, from: 2, title: 'The smallest spirit', type: 'count', of: 'bust', need: 4, pay: 14, dust: 8,
    text: 'Big spirits are bullying a little one, just inside the wood. Sit on four of them and teach some manners.', done: 'The little one will not leave you alone now. I think you have a friend.', perk: 'A tiny ghost follows you and digs beside you for good' },
  { who: 'Chef Gopal', x: 26, z: 24, from: 1, title: 'Grandmother\'s curry', type: 'count', of: 'caught', need: 3, pay: 20,
    text: 'I remember my grandmother\'s fish curry, but not her face. Bring me three catches. Maybe the taste will help.', done: 'Yes. Yes! She had a gold tooth, and she laughed like a goat. Eat, uncle, eat!', perk: 'The secret curry: your belly carries 25% more for good' },
  { who: 'The street team', x: -16, z: -6, from: 0, title: 'One good over', type: 'bat', need: 3, balls: 6, pay: 18,
    text: 'We have been one player short for forty years. Six balls. Hit three, and you are on the team.', done: 'What a player! This bat belonged to our captain. Now you are the captain.', perk: 'The captain\'s bat: every eighth swing is a six that smashes a whole patch' },
  { who: 'The Mayor', x: 6, z: 14, from: 3, title: 'An apology to a goat', type: 'touch', ordered: true, item: 'goat', points: [[58, 18], [6, 14]], pay: 22,
    text: 'I sold my best friend to build this road. He is a goat. Find him, and tell him I am sorry.', done: 'He came back. He ate my speech, but he came back. He wants to carry things for you.', perk: 'The goat carries blocks for you, like one more partner' },
  { who: 'Nani', x: -26, z: -17, from: 3, title: 'A shadow for my boy', type: 'touch', ordered: true, back: true, item: 'shadow', points: [[-47, -50], [-63, -57], [-72, -34]], pay: 30, dust: 10,
    text: 'The boy on the tower is my grandson. He went into that wood one winter and came home without his shadow. It is still in there, playing. Please bring it home.', done: 'There you are. There you are, my little one. Look up, uncle. He is smiling.', perk: 'The boy has his shadow back, and pays triple for his orders' },
  { who: 'The Postman', x: -55, z: -19, from: 4, title: 'Forty years late', type: 'touch', back: true, item: 'letter', points: [[-50, -28], [-46.5, -36], [-44, -42], [-69, -29], [-57, -32]], pay: 26, dust: 10,
    text: 'The Collector was only a clerk who worked late. His family wrote to him, and I never delivered the letters. Read one at each grave, then come back.', done: 'He read them all, uncle. He is crying ink. He says nobody owes him anything now.', perk: 'The Collector is your friend: your debts are forgiven for good' },
  { who: 'The singer', x: 23, z: 47, from: 4, title: 'The song under the hills', type: 'touch', ordered: true, item: 'bell', points: [[36, 29], [18, 34], [6, 46], [22, 56]], pay: 24, dust: 10,
    text: 'I dream the same lullaby every night, and I always wake before the end. Ring the four chimes in order. Let us hear how it goes.', done: 'So that is the ending. It was never angry. It was singing us to sleep.', perk: 'The Murmur knows your tune: it fills up twice as fast' },
];
const near = (a, x, z, r) => Math.hypot(a.x - x, a.z - z) < r;
export const HIT = 0.24, SIX = 0.1; // seconds either side of perfect
export const asking = (g, i) => !g.helped.includes(i) && g.chapter >= QUESTS[i].from;

export function questOffer(g) {
  if (g.quest) return QUESTS[g.quest.i].type === 'bat' && g.quest.ball ? { type: 'bat' } : null;
  const i = QUESTS.findIndex((q, k) => asking(g, k) && near(g.uncle, q.x, q.z, 2.4));
  return i < 0 ? null : { type: 'quest', i };
}
export function startQuest(g, i) {
  const q = QUESTS[i];
  g.quest = { i, got: [], n: 0, left: q.time ?? null, ball: q.type === 'bat' ? { t: 2.2, k: 0 } : null };
  if (q.type === 'bat') g.uncle.face = Math.PI; // towards the bowler
  g.events.push({ type: 'questStart', i });
}
export const headHome = (g) => !!g.quest && !!QUESTS[g.quest.i].back && g.quest.got.length === QUESTS[g.quest.i].points.length;
function pitch(g, random) { // the next ball, a little different every time
  const w = g.quest, q = QUESTS[w.i];
  if (++w.ball.k >= q.balls) { w.ball = null; return; }
  w.ball.t = 1.5 + random(g) * 1.3;
  w.ball.long = 0.65 + random(g) * 0.5;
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
  const won = q.type === 'touch' ? w.got.length === q.points.length && (!q.back || near(g.uncle, q.x, q.z, 2.8)) : w.n >= q.need && !(q.type === 'bat' && w.ball);
  if (won) {
    g.quest = null;
    g.helped.push(w.i);
    reward(q, w.i);
    g.events.push({ type: 'questDone', i: w.i, left: QUESTS.length - g.helped.length });
  } else if (q.type === 'bat' && !w.ball) fail(g, 'Not enough hits.');
  else if (w.left !== null && (w.left -= dt) <= 0) fail(g, 'Out of time.');
}
export function fail(g, why) {
  g.events.push({ type: 'questFailed', i: g.quest.i, why });
  g.quest = null;
}

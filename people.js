// Everyone in the village, as little jointed puppets for sprites.js. Nothing here moves smoothly:
// each movement is a short list of drawings, posed by hand and held for a moment, like stop-motion.
import * as T from './vendor/three.js';
import { Actor, bake, joint, part } from './sprites.js';

const ball = (r, s = 18) => new T.SphereGeometry(r, s, Math.round(s * 0.7));
const pill = (r, l) => new T.CapsuleGeometry(r, l, 4, 12);
const box = (x, y, z) => new T.BoxGeometry(x, y, z);
const tube = (a, b, h, s = 16) => new T.CylinderGeometry(a, b, h, s);
const cone = (r, h, s = 12) => new T.ConeGeometry(r, h, s);
const dim = (c, k) => new T.Color(c).multiplyScalar(k).getHex();
const GLOW = 1, CHECKS = 2;

// ---------- Poses ----------
// height, lean, [hip, knee] left and right, [shoulder, elbow] left and right, head nod, squash
const step = [ // half a walk: heel down, sink, pass, push off. The other half is its mirror.
  [0, 0.05, [-0.62, 0.08], [0.55, 0.3], [0.55, -0.2], [-0.6, -0.5], 0, 0],
  [-0.09, 0.1, [-0.42, 0.5], [0.62, 0.85], [0.35, -0.25], [-0.4, -0.55], 0.08, 0.07],
  [0.02, 0.05, [0.06, 0.1], [-0.12, 1.25], [-0.05, -0.3], [0, -0.4], 0, 0],
  [0.1, 0, [0.4, 0.05], [-0.7, 0.85], [-0.45, -0.45], [0.42, -0.2], -0.06, -0.05],
];
const mirror = ([y, lean, l, r, a, b, nod, squash]) => [y, lean, r, l, b, a, nod, squash];
const stand = [0, 0], loose = [0.05, -0.2];
const POSES = {
  walk: [...step, ...step.map(mirror)],
  idle: [[0, 0, stand, stand, loose, loose, 0, 0], [0, 0, stand, stand, loose, loose, 0.02, 0.02], [-0.02, 0.02, stand, stand, [0.05, -0.3], [0.05, -0.3], 0.05, 0.045], [0, 0, stand, stand, loose, loose, 0.02, 0.02]],
  watch: [[0, 0.03, stand, stand, [-0.9, -1.5], loose, 0.3, 0], [0, 0.05, stand, stand, [-0.95, -1.6], loose, 0.38, 0.02]],
  // The blow lands on the first drawing. Then a hold, a pull back, and a long wind-up for the next one.
  dig: [[-0.1, 0.42, [-0.55, 0.45], [0.35, 0.1], [0.3, -0.9], [-0.75, -0.05], 0.2, 0.1], [-0.07, 0.34, [-0.5, 0.4], [0.32, 0.1], [0.25, -0.9], [-0.6, -0.15], 0.15, 0.04], [0, 0.05, [-0.3, 0.2], [0.2, 0.1], [0, -0.6], [-1.7, -0.7], 0, 0], [0.05, -0.2, [-0.15, 0.1], [0.12, 0.1], [-0.5, -0.4], [-2.75, -0.8], -0.12, -0.06]],
  jump: [[-0.18, 0.3, [-0.8, 1.2], [-0.8, 1.2], [0.8, -0.3], [0.8, -0.3], 0.1, 0.16], [0.05, -0.25, [0.3, 0.5], [0.3, 0.7], [-2.8, -0.1], [-2.8, -0.1], -0.3, -0.12], [0, 1.05, [0.5, 0.5], [0.3, 0.8], [-2.5, -0.2], [-2.5, -0.2], -0.7, 0.02]],
  flat: [[-0.42, 0.75, [-1.1, 1.7], [-1.1, 1.7], [-1.7, 0], [-1.7, 0], -0.3, 0.3], [-0.2, 0.4, [-0.8, 1.2], [-0.8, 1.2], [-1, -0.2], [-1, -0.2], 0, 0.1]],
  stun: [[0, -0.2, [-0.2, 0.1], [0.2, 0.1], [-2.2, -0.9], [-2.2, -0.9], -0.2, -0.05], [0, -0.1, [0.2, 0.1], [-0.2, 0.1], [-2, -1.2], [-2.3, -0.6], 0.1, 0]],
  fish: [[0, -0.02, stand, stand, [-0.7, -0.9], [-0.95, -0.4], 0.05, 0], [0, 0, stand, stand, [-0.7, -0.95], [-0.95, -0.45], 0.08, 0.03]],
  bite: [[-0.05, -0.28, [-0.3, 0.4], [0.2, 0.2], [-1.3, -0.7], [-1.5, -0.5], -0.1, 0.05], [-0.05, -0.34, [-0.35, 0.5], [0.2, 0.25], [-1.4, -0.7], [-1.6, -0.5], -0.15, 0]],
  bat: [[-0.04, 0.12, [-0.2, 0.3], [0.2, 0.3], [-0.6, -0.5], [-0.5, -0.4], 0, 0.02], [-0.04, 0.14, [-0.2, 0.32], [0.2, 0.32], [-0.6, -0.5], [-0.35, -0.5], 0, 0.04], [0, 0.2, [-0.5, 0.3], [0.4, 0.1], [-1.2, -0.2], [-1.3, -0.1], 0, -0.02], [0.05, -0.1, [-0.4, 0.1], [0.35, 0.3], [-2.1, -0.5], [-2.4, -0.4], -0.2, -0.05]],
  ride: [[0.5, 0.12, [-1.3, 1.2], [-0.95, 1.3], [-1.15, -0.2], [-1.15, -0.2], 0, 0], [0.53, 0.12, [-1.1, 1.3], [-1.15, 1.1], [-1.15, -0.2], [-1.15, -0.2], 0, 0.02], [0.5, 0.12, [-0.95, 1.3], [-1.3, 1.2], [-1.15, -0.2], [-1.15, -0.2], 0, 0], [0.53, 0.12, [-1.15, 1.1], [-1.1, 1.3], [-1.15, -0.2], [-1.15, -0.2], 0, 0.02]],
  // Sleepwalkers: arms out in front, heads lolling, feet never quite leaving the ground.
  sleep: [[0, 0.02, stand, stand, [-1.45, -0.05], [-1.35, -0.05], 0.22, 0], [-0.02, 0.04, stand, stand, [-1.4, -0.08], [-1.3, -0.08], 0.28, 0.03]],
  shuffle: [[0, 0.08, [-0.4, 0.1], [0.35, 0.2], [-1.45, -0.1], [-1.35, -0.05], 0.2, 0], [-0.05, 0.12, [-0.15, 0.3], [0.2, 0.7], [-1.35, -0.15], [-1.3, -0.1], 0.3, 0.05], [0, 0.08, [0.35, 0.2], [-0.4, 0.1], [-1.35, -0.05], [-1.45, -0.1], 0.2, 0], [-0.05, 0.12, [0.2, 0.7], [-0.15, 0.3], [-1.3, -0.1], [-1.35, -0.15], 0.12, 0.05]],
  haul: [[0, -0.04, [-0.4, 0.1], [0.35, 0.2], [-2.9, 0], [-2.9, 0], 0, 0.03], [-0.06, 0, [-0.15, 0.3], [0.2, 0.7], [-2.85, -0.1], [-2.85, -0.1], 0.08, 0.08], [0, -0.04, [0.35, 0.2], [-0.4, 0.1], [-2.9, 0], [-2.9, 0], 0, 0.03], [-0.06, 0, [0.2, 0.7], [-0.15, 0.3], [-2.85, -0.1], [-2.85, -0.1], 0.08, 0.08]],
  pick: [[-0.06, 0.4, [-0.4, 0.3], [0.3, 0.1], [-0.9, -0.1], [-0.9, -0.1], 0.2, 0.07], [-0.03, 0.25, [-0.35, 0.3], [0.25, 0.1], [-1.2, -0.3], [-1.2, -0.3], 0.15, 0], [0.04, -0.15, [-0.1, 0], [0.1, 0], [-2.8, -0.4], [-2.8, -0.4], -0.1, -0.05]],
  wave: [[0, 0, stand, stand, loose, [-2.8, -0.1], -0.05, 0], [0.03, 0, stand, stand, loose, [-2.7, -0.7], 0, -0.02], [0, 0, stand, stand, loose, [-2.8, -0.1], 0.05, 0.02], [0.03, 0, stand, stand, loose, [-2.7, -0.7], 0, -0.02]],
  bowl: [[0, -0.1, [-0.4, 0.2], [0.3, 0.2], [-1.2, 0], [-3.4, 0], 0, 0], [0, 0.1, [-0.2, 0.1], [0.3, 0.5], [-0.6, 0], [-2.2, 0], 0, 0], [0, 0.35, [0.1, 0.2], [0.5, 0.4], [0.4, 0], [-0.8, 0], 0, 0.04], [0, 0, [-0.1, 0.2], [0.1, 0.2], [0.2, 0], [1, 0], 0, 0]],
};
export const FRAMES = Object.fromEntries(Object.entries(POSES).map(([k, v]) => [k, v.length]));
const SWAY = { walk: [0.05, 0.07, 0, -0.03, -0.05, -0.07, 0, 0.03], shuffle: [0.07, 0.04, -0.07, -0.04], haul: [0.05, 0.03, -0.05, -0.03], wave: [0.05, 0, -0.05, 0] };
function strike(r, clip, frame) {
  const [y, lean, l, rr, a, b, nod, squash] = POSES[clip][frame % POSES[clip].length], tilt = SWAY[clip]?.[frame % 8] ?? 0;
  r.body.position.y = y;
  r.body.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
  r.trunk.rotation.set(lean, 0, tilt);
  [l, rr].forEach(([hip, knee], i) => { r.legs[i].rotation.x = hip; r.shins[i].rotation.x = knee; });
  [a, b].forEach(([shoulder, elbow], i) => { r.arms[i].rotation.set(shoulder, 0, (i ? 1 : -1) * (shoulder < -2 ? 0.42 : 0.1)); r.fists[i].rotation.x = elbow; });
  r.head.rotation.set(nod - lean * 0.5, 0, -tilt * 1.4);
}
const only = (list, i) => list.forEach((o, k) => { o.visible = k === i; });

// ---------- The uncle ----------
export function makeUncle() {
  const skin = 0xc07f50, hair = 0x2b2326, vest = 0xfbf6e8, red = 0xd8392b, gold = 0xffc928;
  const root = new T.Group(), rig = joint(root), body = joint(rig);
  const legs = [], shins = [];
  for (const side of [-1, 1]) {
    const leg = joint(body, side * 0.25, 0.74, 0), shin = joint(leg, 0, -0.32, 0);
    part(leg, pill(0.15, 0.2), skin, 0, -0.14, 0);
    part(shin, pill(0.125, 0.2), skin, 0, -0.14, 0);
    part(shin, box(0.27, 0.1, 0.46), 0x7a3b20, 0, -0.36, 0.08);
    part(shin, box(0.29, 0.06, 0.1), 0xe2a03f, 0, -0.29, 0.14);
    legs.push(leg); shins.push(shin);
  }
  part(body, tube(0.5, 0.6, 0.56, 22), 0x2f7f86, 0, 0.82, 0, CHECKS);
  part(body, tube(0.61, 0.62, 0.07, 22), red, 0, 0.55, 0);
  part(body, box(0.22, 0.4, 0.08), 0xf0c45c, 0.08, 0.86, 0.56); // the tucked fold

  const trunk = joint(body, 0, 1.05, 0), belly = joint(trunk, 0, 0.18, 0.12);
  part(belly, ball(0.62, 28), skin); // the vest has not covered all of it for years
  part(belly, new T.SphereGeometry(0.65, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.53), vest).rotation.x = -0.14;
  part(belly, ball(0.05, 8), 0x7c4526, 0, -0.22, 0.6);
  part(trunk, pill(0.42, 0.3), vest, 0, 0.55, -0.02);
  part(trunk, tube(0.18, 0.21, 0.2), skin, 0, 0.98, 0);
  part(trunk, new T.TorusGeometry(0.27, 0.035, 8, 24), gold, 0, 0.88, 0.1).rotation.x = 1.15;
  part(trunk, box(0.2, 0.18, 0.05), 0xe3dac2, 0.2, 0.62, 0.39); // a pocket, a pen and a comb
  part(trunk, box(0.05, 0.14, 0.05), 0x2456c9, 0.15, 0.75, 0.4);

  const head = joint(trunk, 0, 1.36, 0.04);
  part(head, ball(0.43, 24), skin).scale.set(1, 1.02, 0.98);
  part(head, ball(0.33, 16), hair, 0, 0.02, -0.18).scale.set(1.18, 0.85, 0.95);
  for (const s of [-1, 1]) {
    part(head, ball(0.19, 12), hair, s * 0.35, 0.04, -0.1).scale.set(0.6, 1.1, 1.2);
    part(head, ball(0.1, 10), skin, s * 0.44, -0.03, 0.05);
    part(head, pill(0.075, 0.2), hair, s * 0.13, -0.17, 0.41).rotation.z = s * 1.2; // the moustache
    part(head, box(0.2, 0.055, 0.06), hair, s * 0.18, 0.26, 0.38).rotation.z = -s * 0.12;
    part(head, new T.TorusGeometry(0.13, 0.024, 6, 18), 0xe0ac40, s * 0.17, 0.07, 0.45); // reading glasses, always on
  }
  part(head, box(0.1, 0.03, 0.04), 0xe0ac40, 0, 0.09, 0.47);
  for (let i = -1; i <= 1; i++) part(head, pill(0.02, 0.5), hair, i * 0.1, 0.43, 0).rotation.x = 1.5; // the comb-over
  part(head, ball(0.11, 12), 0xa8623a, 0, -0.03, 0.46);
  const looks = [[0xfdfaf0, 0x201418, 0], [0xfdfaf0, 0xb06bff, GLOW]].map(([white, dark, kind]) => {
    const eyes = joint(head);
    for (const s of [-1, 1]) { part(eyes, box(0.17, 0.15, 0.05), white, s * 0.17, 0.07, 0.42, kind); part(eyes, box(0.085, 0.11, 0.05), dark, s * 0.15, 0.06, 0.45, kind); }
    return eyes;
  });
  const shut = joint(head);
  for (const s of [-1, 1]) part(shut, box(0.16, 0.045, 0.05), 0x5a3322, s * 0.17, 0.05, 0.44);
  looks.push(shut);

  const arms = [], fists = [];
  for (const s of [-1, 1]) {
    const arm = joint(trunk, s * 0.48, 0.78, 0), fist = joint(arm, s * 0.04, -0.36, 0);
    part(arm, pill(0.125, 0.24), skin, s * 0.03, -0.18, 0);
    part(arm, tube(0.17, 0.19, 0.16), vest, 0, -0.04, 0);
    part(fist, pill(0.115, 0.2), skin, 0, -0.14, 0);
    part(fist, ball(0.14, 12), skin, 0, -0.33, 0);
    part(fist, tube(0.135, 0.135, 0.06), s < 0 ? gold : red, 0, -0.2, 0); // the retirement watch, and a thread
    arms.push(arm); fists.push(fist);
  }
  const hand = joint(fists[1], 0, -0.36, 0.05), tools = makeTools(hand), bat = joint(fists[1], 0, -0.4, 0.05), rides = [makeCycle(root), makeScooter(root)];
  part(bat, box(0.24, 0.12, 0.86), 0xe6bd85, 0, 0, 0.78); part(bat, tube(0.05, 0.05, 0.4), 0x2456c9, 0, 0, 0.2).rotation.x = Math.PI / 2;
  bake(root);
  const me = { root, body, trunk, head, legs, shins, arms, fists };
  return new Actor({ root, fists, pose(clip, frame, { tool = -1, batting = false, ride = -1, carry = false, spelled = false, belly: size = 1, bounce = 0 }) {
    strike(me, clip, frame);
    rig.position.z = ride < 0 ? 0 : -0.35;
    belly.scale.set(size * (1 - bounce * 0.25), size * (1 + bounce * 0.5), size * (1 + bounce * 0.35));
    if (carry) { arms.forEach((a) => { a.rotation.x = -0.75; }); fists.forEach((f) => { f.rotation.x = -0.85; }); trunk.rotation.x -= 0.14; }
    only(tools, tool); only(rides, ride);
    bat.visible = batting;
    only(looks, clip === 'stun' || clip === 'flat' ? 2 : spelled ? 1 : 0);
  } });
}

function makeTools(hand) {
  const metal = 0xc4ccd4;
  return [
    () => {},
    (g) => { part(g, tube(0.035, 0.035, 0.44), metal, 0, 0, 0.2).rotation.x = Math.PI / 2; part(g, ball(0.13, 12), metal, 0, 0, 0.48).scale.set(1, 0.5, 1.3); },
    (g) => { part(g, pill(0.14, 0.38), 0x2d6cdf, 0, 0, 0.34).rotation.x = Math.PI / 2; part(g, new T.TorusGeometry(0.13, 0.04, 6, 14, Math.PI), 0xffd23f, 0, 0.09, 0.42); },
    (g) => { part(g, tube(0.05, 0.05, 0.5), 0x2a2a30, 0, 0, 0.25).rotation.x = Math.PI / 2; part(g, tube(0.36, 0.3, 0.11, 24), 0x4a4a55, 0, 0, 0.78); },
    (g) => { part(g, tube(0.05, 0.05, 1.1), 0x9a6a3a, 0, 0, 0.45).rotation.x = Math.PI / 2; part(g, box(0.4, 0.07, 0.48), metal, 0, 0, 1.15); },
    (g) => { part(g, tube(0.055, 0.055, 1.2), 0x8a5a30, 0, 0, 0.5).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const spike = part(g, cone(0.12, 0.62, 8), metal, 0, s * 0.3, 1.05); if (s < 0) spike.rotation.x = Math.PI; } },
    (g) => { part(g, tube(0.27, 0.27, 1.1, 18), 0xd9a868, 0, 0, 0.9).rotation.x = Math.PI / 2; for (const z of [0.2, 1.6]) part(g, tube(0.09, 0.09, 0.3), 0xa8743c, 0, 0, z).rotation.x = Math.PI / 2; },
    (g) => { const m = 0xa04cff; part(g, ball(0.38, 16), m, 0, 0, 0.3, GLOW); for (let i = 0; i < 5; i++) part(g, pill(0.1, 0.36), i % 2 ? 0xc48aff : m, (i - 2) * 0.17, 0, 0.72 - Math.abs(i - 1.5) * 0.08, GLOW).rotation.x = Math.PI / 2; },
  ].map((make) => { const tool = joint(hand); make(tool); return tool; });
}
function makeCycle(root) {
  const g = joint(root);
  for (const z of [-0.62, 0.72]) { part(g, new T.TorusGeometry(0.42, 0.055, 6, 20), 0x2b2b33, 0, 0.45, z).rotation.y = Math.PI / 2; part(g, tube(0.08, 0.08, 0.1), 0xc4ccd4, 0, 0.45, z).rotation.z = Math.PI / 2; }
  part(g, tube(0.055, 0.055, 1), 0xd8392b, 0, 0.72, 0.05).rotation.x = Math.PI / 2;
  part(g, tube(0.055, 0.055, 0.75), 0xd8392b, 0, 0.8, 0.62).rotation.x = -0.25;
  part(g, tube(0.055, 0.055, 0.6), 0xd8392b, 0, 0.7, -0.35);
  part(g, box(0.3, 0.1, 0.36), 0x4a2d1c, 0, 1, -0.35);
  part(g, tube(0.045, 0.045, 0.8), 0xc4ccd4, 0, 1.2, 0.5).rotation.z = Math.PI / 2;
  part(g, box(0.42, 0.28, 0.3), 0xc99a5b, 0, 0.98, 0.85);
  return g;
}
function makeScooter(root) {
  const g = joint(root), body = 0x4fc3b0;
  for (const z of [-0.72, 0.85]) { part(g, tube(0.3, 0.3, 0.2), 0x2b2b33, 0, 0.3, z).rotation.z = Math.PI / 2; part(g, tube(0.13, 0.13, 0.24), 0xc4ccd4, 0, 0.3, z).rotation.z = Math.PI / 2; }
  part(g, box(0.5, 0.12, 0.9), body, 0, 0.36, 0.15);
  part(g, ball(0.45), body, 0, 0.62, -0.62).scale.set(0.85, 0.75, 1.2);
  part(g, box(0.4, 0.16, 0.8), 0x5a3320, 0, 0.98, -0.5);
  part(g, box(0.62, 0.85, 0.1), body, 0, 0.8, 0.62).rotation.x = -0.2;
  part(g, box(0.3, 0.6, 0.12), 0xfff1d0, 0, 0.85, 0.68).rotation.x = -0.2;
  part(g, tube(0.045, 0.045, 0.9), 0xc4ccd4, 0, 1.3, 0.5).rotation.z = Math.PI / 2;
  part(g, box(0.18, 0.18, 0.06), 0xfff2b0, 0, 1.24, 0.68, GLOW);
  return g;
}

// ---------- The neighbours ----------
// Six sorts, in many colours. awake: a person with a problem, not a sleepwalker.
export function makeVillager(i, job = 'digger', awake = false) {
  const skins = [0x9a6442, 0xcf946a, 0xb07048, 0x7d5238, 0xc08058], shirts = [0xe4572e, 0x2e86ab, 0xf2b134, 0x5b8c5a, 0xb5487a, 0x6c5ce7, 0xef8354, 0x3aafa9, 0xf5efe0, 0xc0392b];
  const root = new T.Group(), body = joint(root), trunk = joint(body, 0, 0.5, 0), skin = skins[i % 5], shirt = shirts[(i * 3) % 10], trim = shirts[(i * 7 + 4) % 10], sort = i % 6, dark = 0x2b2326, white = 0xf1eee2;
  const skirt = sort === 0 || sort === 4, legs = [], shins = [], arms = [], fists = [];
  for (const s of [-1, 1]) {
    const leg = joint(body, s * 0.15, 0.52, 0), shin = joint(leg, 0, -0.22, 0), cloth = skirt ? dim(shirt, 0.8) : sort === 3 ? 0x4b5568 : 0xe8dfca;
    part(leg, pill(0.11, 0.14), cloth, 0, -0.1, 0); part(shin, pill(0.1, 0.12), cloth, 0, -0.08, 0);
    part(shin, box(0.19, 0.1, 0.32), sort === 3 ? dark : 0x7a3b20, 0, -0.25, 0.05);
    legs.push(leg); shins.push(shin);
  }
  part(trunk, tube(0.25, skirt ? 0.43 : 0.33, 0.8), shirt, 0, 0.32, 0);
  part(trunk, tube(skirt ? 0.435 : 0.34, skirt ? 0.44 : 0.345, 0.08), trim, 0, -0.05, 0);
  if (skirt) part(trunk, box(0.16, 0.86, 0.08), trim, 0.02, 0.34, 0.27).rotation.set(-0.2, 0, -0.55); // the end of the sari
  if (sort === 1 || sort === 2) for (let k = 0; k < 3; k++) part(trunk, box(0.06, 0.06, 0.05), trim, 0, 0.58 - k * 0.15, 0.28 + k * 0.012);
  if (sort === 2) part(trunk, tube(0.34, 0.35, 0.1), trim, 0, 0.25, 0);
  if (sort === 3) { part(trunk, box(0.1, 0.42, 0.05), 0xc0392b, 0, 0.46, 0.3); part(trunk, box(0.26, 0.08, 0.07), white, 0, 0.7, 0.22); }
  if (sort === 5) part(trunk, box(0.42, 0.55, 0.06), white, 0, 0.2, 0.31);
  if (job === 'porter') { part(trunk, tube(0.34, 0.26, 0.5), 0xc99a5b, 0, 0.45, -0.44); part(trunk, tube(0.37, 0.37, 0.08), 0x8a5f35, 0, 0.7, -0.44); part(trunk, tube(0.33, 0.33, 0.06), 0xa87a40, 0, 0.45, -0.44); }
  const head = joint(trunk, 0, 1.04, 0);
  part(head, ball(0.35, 18), skin);
  part(head, ball(0.065), dim(skin, 0.8), 0, -0.04, 0.35);
  for (const s of [-1, 1]) { part(head, box(0.13, 0.04, 0.05), sort === 0 ? 0xcfcac0 : dark, s * 0.14, 0.14, 0.31); part(head, ball(0.08), skin, s * 0.35, -0.03, 0); }
  if (sort === 0) { part(head, ball(0.375, 16), 0xdedad0, 0, 0.12, -0.06).scale.y = 0.75; part(head, ball(0.17, 10), 0xdedad0, 0, 0.33, -0.3); part(head, box(0.06, 0.06, 0.05), 0xc0392b, 0, 0.17, 0.34); }
  if (sort === 1) { part(head, tube(0.21, 0.3, 0.22), 0xe9c46a, 0, 0.34, 0); part(head, tube(0.54, 0.56, 0.06), 0xe9c46a, 0, 0.23, 0); part(head, tube(0.31, 0.31, 0.07), 0xc8553d, 0, 0.28, 0); part(head, box(0.24, 0.07, 0.06), dark, 0, -0.13, 0.34); }
  if (sort === 2) { for (const [y, r] of [[0.16, 0.39], [0.29, 0.36], [0.4, 0.25]]) part(head, tube(r * 0.95, r, 0.14), y === 0.29 ? dim(trim, 0.82) : trim, 0, y, -0.01); part(head, ball(0.07), 0xffc928, 0, 0.28, 0.37); part(head, ball(0.3), dark, 0, -0.2, 0.1).scale.set(1, 0.7, 0.95); }
  if (sort === 3) { part(head, ball(0.37, 16), dark, 0, 0.13, -0.06).scale.y = 0.75; for (const s of [-1, 1]) part(head, new T.TorusGeometry(0.1, 0.022, 6, 14), 0x1c1c22, s * 0.14, 0.02, 0.37); part(head, box(0.22, 0.06, 0.05), dark, 0, -0.13, 0.35); }
  if (sort === 4) { part(head, ball(0.375, 16), dark, 0, 0.13, -0.06).scale.y = 0.8; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) part(head, ball(k === 3 ? 0.07 : 0.09), k === 3 ? 0xd8392b : dark, s * 0.36, -0.1 - k * 0.14, -0.06); part(head, box(0.05, 0.05, 0.05), 0xd8392b, 0, 0.17, 0.33); }
  if (sort === 5) { part(head, ball(0.365, 16), dark, 0, 0.08, -0.06).scale.y = 0.7; part(head, tube(0.31, 0.29, 0.2), white, 0, 0.34, 0); part(head, ball(0.36), white, 0, 0.53, 0).scale.y = 0.65; part(head, box(0.3, 0.06, 0.05), dark, 0, -0.12, 0.35); }
  for (const s of [-1, 1]) if (awake) { part(head, box(0.13, 0.13, 0.05), 0xfdfaf0, s * 0.14, 0.02, 0.33); part(head, box(0.07, 0.1, 0.05), 0x201418, s * 0.13, 0.01, 0.36); } else part(head, box(0.13, 0.05, 0.05), 0xc38bff, s * 0.14, 0, 0.35, GLOW);
  for (const s of [-1, 1]) {
    const arm = joint(trunk, s * 0.33, 0.64, 0), fist = joint(arm, 0, -0.26, 0);
    part(arm, tube(0.105, 0.12, 0.28), shirt, 0, -0.1, 0); part(fist, pill(0.08, 0.16), skin, 0, -0.08, 0); part(fist, ball(0.1, 10), skin, 0, -0.22, 0);
    if (skirt) part(fist, tube(0.1, 0.1, 0.05), 0xffc928, 0, -0.1, 0);
    arms.push(arm); fists.push(fist);
  }
  bake(root);
  const me = { root, body, trunk, head, legs, shins, arms, fists };
  return new Actor({ root, pose(clip, frame) { strike(me, clip, frame); } }, 0.92 + ((i * 7) % 5) * 0.055);
}

// ---------- The boy ----------
// Barefoot, floating cross-legged on a block nobody gave him, in a shawl cut out of the night sky, with a crown folded
// from yesterday's newspaper. He is small. His hands are not: two big hands of light do all the building.
// where the hands go: [x, y, z, roll] left and right, then how far he leans and tips his head
const HANDS = {
  build: [ // reach, grab, haul, press: one hand after the other
    [[-1.35, 0.5, 0.5, 0.5], [1.05, 2.25, 0.3, -0.2], 0.16, -0.12], [[-1.2, 0.95, 0.6, 0.2], [1.3, 1.9, 0.45, -0.6], 0.06, -0.05], [[-1.05, 1.7, 0.5, -0.1], [1.4, 1.2, 0.6, -0.9], -0.04, 0.05], [[-0.95, 2.3, 0.3, 0.2], [1.4, 0.65, 0.6, -0.6], -0.12, 0.12],
    [[-1.05, 2.25, 0.3, 0.2], [1.35, 0.5, 0.5, -0.5], -0.16, 0.12], [[-1.3, 1.9, 0.45, 0.6], [1.2, 0.95, 0.6, -0.2], -0.06, 0.05], [[-1.4, 1.2, 0.6, 0.9], [1.05, 1.7, 0.5, 0.1], 0.04, -0.05], [[-1.4, 0.65, 0.6, 0.6], [0.95, 2.3, 0.3, -0.2], 0.12, -0.12],
  ],
  rest: [[[-1.05, 0.85, 0.35, 0.3], [1.05, 0.85, 0.35, -0.3], 0, 0.06], [[-1.05, 0.92, 0.35, 0.35], [1.05, 0.8, 0.35, -0.25], 0, 0.1], [[-1.05, 0.95, 0.35, 0.3], [1.05, 0.9, 0.35, -0.3], 0, 0.06], [[-1.05, 0.88, 0.35, 0.25], [1.05, 0.97, 0.35, -0.35], 0, -0.04]],
  cheer: [[[-0.9, 2.3, 0.2, 0.3], [0.9, 2.3, 0.2, -0.3], 0, -0.2], [[-1.2, 2.1, 0.2, 0.7], [1.2, 2.1, 0.2, -0.7], 0, -0.1], [[-0.35, 2.35, 0.3, -0.1], [0.35, 2.35, 0.3, 0.1], 0, -0.25], [[-1.2, 2.1, 0.2, 0.7], [1.2, 2.1, 0.2, -0.7], 0, -0.1]],
};
FRAMES.build = 8; FRAMES.rest = FRAMES.cheer = 4;
function boyShape(root, colours) { // shared with his shadow
  const { skin, hair, cloth, hem, paper, eyes, star } = colours, body = joint(root, 0, 0.42, 0), head = joint(body, 0, 0.92, 0.02), tuft = joint(head, 0, 0.3, -0.08), cape = joint(body, 0, 0.62, -0.16);
  part(body, cone(0.44, 0.86, 18), cloth, 0, 0.4, 0);
  part(body, tube(0.41, 0.44, 0.08), hem, 0, 0.02, 0);
  part(body, tube(0.22, 0.27, 0.13), hem, 0, 0.66, 0.02);
  for (const s of [-1, 1]) { const leg = part(body, pill(0.1, 0.3), skin, s * 0.21, 0.02, 0.33); leg.rotation.set(0.15, 0, s * 1.15); part(body, ball(0.11), skin, s * 0.06 - 0.02, -0.02, 0.44); }
  for (const s of [-1, 1]) { const sleeve = part(body, pill(0.095, 0.24), cloth, s * 0.31, 0.4, 0.1); sleeve.rotation.z = s * 0.6; part(body, ball(0.085), skin, s * 0.4, 0.26, 0.16); }
  part(cape, box(0.62, 0.9, 0.06), cloth, 0, -0.36, -0.12).rotation.x = 0.28;
  part(cape, box(0.64, 0.09, 0.08), hem, 0, -0.8, -0.25);
  if (star) for (const [x, y, z] of [[-0.2, 0.36, 0.26], [0.14, 0.5, 0.18], [0.24, 0.2, 0.32], [-0.06, 0.18, 0.36], [0.02, 0.36, 0.3]]) part(body, box(0.05, 0.05, 0.05), star, x, y, z, GLOW);
  if (star) for (const [x, y] of [[-0.2, -0.2], [0.16, -0.36], [-0.08, -0.56], [0.22, -0.64], [0.02, -0.12]]) part(cape, box(0.05, 0.05, 0.05), star, x, y, -0.12 + y * 0.28 - 0.05, GLOW);
  part(head, ball(0.5, 24), skin).scale.set(1.06, 0.94, 0.98);
  part(head, ball(0.53, 20), hair, 0, 0.11, -0.13).scale.set(1.08, 0.92, 0.96);
  for (const [x, y, r] of [[-0.37, 0.26, 0.16], [-0.15, 0.36, 0.18], [0.09, 0.35, 0.17], [0.34, 0.25, 0.16]]) part(head, ball(r, 10), hair, x, y, 0.27);
  for (const [x, y, z, a] of [[-0.52, 0.06, -0.12, 1.1], [0.53, 0.1, -0.14, -1.1], [-0.42, 0.34, -0.2, 0.7], [0.44, 0.36, -0.2, -0.7]]) part(tuft, cone(0.14, 0.4, 8), hair, x, y - 0.2, z).rotation.z = a; // hair that does not care about gravity
  if (paper) { part(head, tube(0.3, 0.25, 0.16, 12), paper, 0.04, 0.63, -0.05).rotation.z = -0.14; for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.28; part(head, cone(0.1, 0.24, 6), paper, 0.07 + Math.sin(a) * 0.24, 0.8, -0.05 + Math.cos(a) * 0.24).rotation.z = -0.14; } part(head, ball(0.055), 0xd8392b, 0.05, 0.64, 0.24); }
  for (const s of [-1, 1]) { part(head, box(0.17, 0.22, 0.05), eyes, s * 0.2, -0.05, 0.47, GLOW); if (star) { part(head, box(0.085, 0.13, 0.05), 0x1c2f6a, s * 0.185, -0.07, 0.5); part(head, box(0.13, 0.07, 0.04), 0xff8f80, s * 0.33, -0.22, 0.38); } }
  part(head, box(0.13, 0.045, 0.04), star ? 0x7a3b2a : eyes, 0, -0.27, 0.44, star ? 0 : GLOW);
  return { body, head, tuft, cape };
}
export function makeChild() {
  const root = new T.Group(), boy = boyShape(root, { skin: 0xf0b98c, hair: 0xe9e6ff, cloth: 0x3346b0, hem: 0xffc23d, paper: 0xffd23f, eyes: 0x8ffcff, star: 0xfff0a8 });
  const seat = joint(root);
  part(seat, box(0.92, 0.36, 0.92), 0x8f9bb5, 0, 0.18, 0); part(seat, box(0.94, 0.08, 0.94), 0x86c24c, 0, 0.35, 0);
  const hands = [-1, 1].map((s) => {
    const hand = joint(root), light = 0xb98aff, pale = 0xe2ccff;
    part(hand, ball(0.24, 14), light, 0, 0, 0, GLOW).scale.set(1, 1.05, 0.9);
    for (let k = 0; k < 4; k++) part(hand, pill(0.062, 0.2), k % 2 ? light : pale, (k - 1.5) * 0.125, 0.3 - Math.abs(k - 1.5) * 0.035, 0, GLOW).rotation.z = -(k - 1.5) * 0.13;
    part(hand, pill(0.065, 0.15), pale, -s * 0.27, 0.06, 0, GLOW).rotation.z = s * 0.9;
    part(hand, tube(0.15, 0.2, 0.09), 0x8a4fe0, 0, -0.26, 0, GLOW);
    return hand;
  });
  bake(root);
  return new Actor({ root, hands, pose(clip, frame) {
    const [l, r, lean, nod] = HANDS[clip][frame % HANDS[clip].length], k = frame % 4;
    [l, r].forEach(([x, y, z, roll], i) => { hands[i].position.set(x, y, z); hands[i].rotation.z = roll; });
    boy.body.rotation.z = lean; boy.head.rotation.set(nod, 0, -lean * 1.2);
    boy.body.position.y = 0.42 + [0, 0.03, 0.05, 0.02][k];
    boy.cape.rotation.set([0.1, 0.32, 0.45, 0.25][k], 0, [0.05, -0.05, -0.08, 0.04][k]);
    boy.tuft.position.y = 0.3 + [0, 0.05, 0.08, 0.03][k]; boy.tuft.rotation.z = [0.08, -0.04, -0.1, 0.02][k];
  } }, 1.55);
}
export function makeShadow() { // it has been playing in the wood by itself for a long time
  const ink = 0x1b1238, root = new T.Group(), boy = boyShape(root, { skin: ink, hair: 0x2a1c56, cloth: ink, hem: 0x34246a, eyes: 0xc9b6ff });
  bake(root);
  return new Actor({ root, pose(clip, frame) { const k = frame % 4; boy.body.position.y = [0.42, 0.62, 0.72, 0.55][k]; boy.body.scale.y = [0.86, 1.08, 1, 1][k]; boy.head.rotation.z = [0.2, 0.05, -0.2, -0.05][k]; boy.cape.rotation.x = [0, 0.4, 0.6, 0.3][k]; } }, 1.1);
}

// ---------- Animals and small things ----------
export function makeChicken(i) {
  const root = new T.Group(), body = joint(root), head = joint(body, 0, 0.62, 0.2), white = i === 'captain' ? 0xd98a3a : 0xfffaf0, legs = [-1, 1].map((s) => { const l = joint(root, s * 0.12, 0.24, 0); part(l, tube(0.03, 0.03, 0.24, 6), 0xf59f00, 0, -0.1, 0); part(l, box(0.12, 0.04, 0.16), 0xf59f00, 0, -0.21, 0.04); return l; });
  part(body, ball(0.33, 14), white, 0, 0.45, 0).scale.set(0.9, 0.95, 1.2);
  part(body, cone(0.16, 0.36, 8), dim(white, 0.85), 0, 0.68, -0.36).rotation.x = -0.6;
  for (const s of [-1, 1]) part(body, ball(0.19, 10), dim(white, 0.88), s * 0.24, 0.46, -0.04).scale.set(0.5, 0.8, 1.2);
  part(head, ball(0.2, 12), white, 0, 0.2, 0.05); part(head, cone(0.08, 0.18, 8), 0xf59f00, 0, 0.18, 0.28).rotation.x = Math.PI / 2;
  part(head, box(0.07, 0.16, 0.2), 0xe03131, 0, 0.42, 0.04); part(head, box(0.07, 0.12, 0.06), 0xe03131, 0, 0.05, 0.22);
  for (const s of [-1, 1]) part(head, box(0.05, 0.07, 0.06), 0x201418, s * 0.16, 0.24, 0.15);
  if (i === 'captain') part(head, tube(0.12, 0.16, 0.14), 0x2456c9, 0, 0.43, 0);
  bake(root);
  return new Actor({ root, pose(clip, frame) { const k = frame % 4; body.position.y = [0, 0.06, 0, 0.06][k]; legs[0].rotation.x = [-0.7, 0, 0.7, 0][k]; legs[1].rotation.x = [0.7, 0, -0.7, 0][k]; head.position.z = [0.28, 0.2, 0.28, 0.14][k]; } }, 0.95);
}
export function makeGoat() {
  const root = new T.Group(), body = joint(root), head = joint(body, 0, 1.02, 0.42), white = 0xf1eee2;
  part(body, pill(0.3, 0.46), white, 0, 0.76, 0).rotation.x = Math.PI / 2; part(body, ball(0.24), 0x7a5238, 0.08, 0.86, -0.2); part(body, box(0.08, 0.22, 0.08), white, 0, 1, -0.55).rotation.x = -0.5;
  part(body, tube(0.24, 0.27, 0.1), 0xd8392b, 0, 0.93, 0.32).rotation.x = 0.7; part(body, ball(0.07), 0xffc928, 0, 0.78, 0.5);
  part(head, ball(0.23), white, 0, 0.14, 0.12).scale.set(0.9, 1, 1.35); part(head, cone(0.08, 0.24, 6), 0xcfc8b8, 0, -0.14, 0.26).rotation.x = Math.PI; part(head, box(0.12, 0.06, 0.06), 0x5a4a40, 0, 0.08, 0.42);
  for (const s of [-1, 1]) { part(head, cone(0.065, 0.36, 8), 0x7a6a52, s * 0.12, 0.44, 0).rotation.x = -0.5; part(head, box(0.2, 0.08, 0.1), 0xd8cfbd, s * 0.26, 0.18, 0); part(head, box(0.06, 0.09, 0.09), 0x201418, s * 0.18, 0.2, 0.24); }
  const legs = [[-1, 0.28], [1, 0.28], [-1, -0.28], [1, -0.28]].map(([s, z]) => { const l = joint(root, s * 0.16, 0.55, z); part(l, tube(0.07, 0.06, 0.5), 0xe3ddcf, 0, -0.24, 0); part(l, box(0.13, 0.09, 0.15), 0x3a2f28, 0, -0.5, 0.01); return l; });
  bake(root);
  return new Actor({ root, pose(clip, frame) { const k = frame % 4, run = clip === 'run' ? 1 : 0; body.position.y = run * [0, 0.12, 0.05, -0.03][k]; body.rotation.x = run * [0.06, -0.08, -0.05, 0.06][k]; legs.forEach((l, i) => { l.rotation.x = run * [-0.7, 0, 0.7, 0.1][(k + (i % 3 ? 2 : 0)) % 4]; }); head.rotation.x = run ? [0, 0.1, 0.2, 0.1][k] : [0, 0.05, 0.1, 0.05][k]; } }, 1.1);
}
// Things people have lost. lit: a lamp that is burning.
export function makeProp(kind) {
  const root = new T.Group(), on = joint(root);
  if (kind === 'tiffin') { for (const y of [0.2, 0.52, 0.84]) { part(root, tube(0.32, 0.32, 0.28), 0xc4ccd4, 0, y, 0); part(root, tube(0.34, 0.34, 0.06), 0x8f99a5, 0, y + 0.15, 0); } part(root, box(0.78, 0.07, 0.1), 0xd8392b, 0, 1.24, 0); for (const s of [-1, 1]) part(root, box(0.06, 1.15, 0.1), 0x8f99a5, s * 0.37, 0.64, 0); }
  if (kind === 'lamp') { part(root, tube(0.16, 0.22, 0.8, 8), 0x6f7590, 0, 0.4, 0); part(root, tube(0.38, 0.2, 0.2), 0xc06a34, 0, 0.9, 0); part(on, ball(0.17), 0xff9a2e, 0, 1.12, 0, GLOW); part(on, cone(0.11, 0.36, 8), 0xffe08a, 0, 1.34, 0, GLOW); }
  if (kind === 'kite') { for (const [s, c] of [[1, 0xff5a8a], [-1, 0xffd23f]]) part(root, cone(0.55, s > 0 ? 0.6 : 0.8, 4), c, 0, 0.95 + s * (s > 0 ? 0.3 : 0.4), 0).rotation.set(s > 0 ? 0 : Math.PI, 0, 0); for (let k = 0; k < 4; k++) part(root, box(0.2, 0.09, 0.06), k % 2 ? 0xff5a8a : 0x35c4d2, Math.sin(k * 2) * 0.13, 0.14 - k * 0.13, 0); root.scale.z = 0.3; }
  if (kind === 'bell') { part(root, tube(0.13, 0.34, 0.46), 0xf0b429, 0, 1.2, 0); part(root, tube(0.39, 0.39, 0.09), 0xc9871b, 0, 0.96, 0); part(root, ball(0.09), 0x7a5210, 0, 0.88, 0); for (const s of [-1, 1]) part(root, box(0.12, 1.75, 0.12), 0x8a5f3c, s * 0.58, 0.87, 0); part(root, box(1.4, 0.14, 0.16), 0x8a5f3c, 0, 1.75, 0); }
  if (kind === 'letter') { part(root, box(0.86, 0.58, 0.07), 0xf6edd6, 0, 0.7, 0); for (const s of [-1, 1]) part(root, box(0.48, 0.05, 0.09), 0xc9b48a, s * 0.2, 0.8, 0.01).rotation.z = s * 0.62; part(root, ball(0.1), 0xc0392b, 0, 0.66, 0.05); }
  if (kind === 'wicket') { for (const x of [-0.25, 0, 0.25]) part(root, tube(0.05, 0.05, 1.15), 0xe6bd85, x, 0.57, 0); part(root, box(0.62, 0.07, 0.08), 0xc0392b, 0, 1.17, 0); }
  if (kind === 'ball') part(root, ball(0.2), 0xd8392b, 0, 0.2, 0);
  bake(root);
  return new Actor({ root, pose(clip) { on.visible = clip === 'lit'; } }, 1.15);
}

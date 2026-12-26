// Everyone in the village, built from simple shapes. Heights are in blocks.
import * as T from './vendor/three.js';

const paint = new Map();
export const color = (c) => {
  if (!paint.has(c)) paint.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.75 }));
  return paint.get(c);
};
const glow = (c) => new T.MeshBasicMaterial({ color: c });

function part(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, typeof material === 'number' ? color(material) : material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function joint(parent, x, y, z) {
  const group = new T.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}
const ball = (r, s = 20) => new T.SphereGeometry(r, s, Math.round(s * 0.7));
const pill = (r, l) => new T.CapsuleGeometry(r, l, 4, 12);
const box = (x, y, z) => new T.BoxGeometry(x, y, z);
const tube = (a, b, h, s = 14) => new T.CylinderGeometry(a, b, h, s);

function checks(a, b) { // a checked cloth for the uncle's lungi
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const c = canvas.getContext('2d');
  c.fillStyle = a; c.fillRect(0, 0, 64, 64);
  c.fillStyle = b; c.fillRect(0, 0, 64, 10); c.fillRect(0, 0, 10, 64);
  c.globalAlpha = 0.4; c.fillRect(0, 30, 64, 14); c.fillRect(30, 0, 14, 64);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(5, 2);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({ map, roughness: 0.9 });
}

export function makeUncle() {
  const skin = 0xb9764a, hair = 0x2b2326, vest = 0xf7f3e8;
  const root = new T.Group();
  const body = joint(root, 0, 0, 0);
  const lungi = checks('#2f7f86', '#f0c45c');

  const legs = [-1, 1].map((side) => {
    const leg = joint(body, side * 0.24, 0.72, 0);
    part(leg, pill(0.13, 0.42), skin, 0, -0.36, 0);
    part(leg, box(0.26, 0.08, 0.46), 0x7a3b20, 0, -0.68, 0.08);
    part(leg, box(0.28, 0.05, 0.08), 0xe2a03f, 0, -0.61, 0.14);
    return leg;
  });
  part(body, tube(0.5, 0.58, 0.6, 20), lungi, 0, 0.8, 0);

  const trunk = joint(body, 0, 1.05, 0);
  const belly = joint(trunk, 0, 0.18, 0.12);
  part(belly, ball(0.62, 40), skin); // the vest has not covered all of it for years
  const cloth = part(belly, new T.SphereGeometry(0.645, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.6), vest);
  cloth.rotation.x = -0.12;
  part(belly, ball(0.045, 8), 0x7c4526, 0, -0.27, 0.6);
  part(trunk, pill(0.4, 0.3), vest, 0, 0.55, -0.02);
  part(trunk, tube(0.17, 0.2, 0.2), skin, 0, 0.98, 0);
  const chain = part(trunk, new T.TorusGeometry(0.25, 0.028, 8, 24), 0xffc928, 0, 0.86, 0.1);
  chain.rotation.x = 1.15;

  const head = joint(trunk, 0, 1.32, 0.04);
  part(head, ball(0.36, 24), skin).scale.set(1, 1.05, 0.98);
  for (const side of [-1, 1]) {
    part(head, ball(0.17, 12), hair, side * 0.29, 0.02, -0.1).scale.set(0.6, 1.1, 1.2);
    part(head, ball(0.085, 10), skin, side * 0.37, -0.02, 0.04);
    part(head, pill(0.052, 0.16), hair, side * 0.1, -0.13, 0.345).rotation.z = side * 1.25;
    part(head, box(0.15, 0.035, 0.05), hair, side * 0.14, 0.17, 0.32).rotation.z = side * -0.12;
    part(head, new T.TorusGeometry(0.1, 0.017, 6, 20), 0x3a2a1c, side * 0.13, 0.05, 0.35);
  }
  part(head, ball(0.27, 16), hair, 0, 0.02, -0.14).scale.set(1.12, 0.8, 0.95);
  for (let i = -2; i <= 2; i++) part(head, tube(0.012, 0.012, 0.5, 5), hair, i * 0.06, 0.345, 0).rotation.x = 1.45; // the comb-over
  part(head, ball(0.085, 12), 0xa8623a, 0, -0.03, 0.38);
  const eyes = [-1, 1].map((side) => part(head, ball(0.05, 10), glow(0x201418), side * 0.13, 0.05, 0.325));

  const arms = [-1, 1].map((side) => {
    const arm = joint(trunk, side * 0.46, 0.76, 0);
    part(arm, pill(0.115, 0.5), skin, side * 0.04, -0.34, 0);
    part(arm, ball(0.13, 12), skin, side * 0.04, -0.7, 0);
    return arm;
  });
  const hand = joint(arms[1], 0.04, -0.74, 0.05);
  const tools = makeTools();
  tools.forEach((tool) => hand.add(tool));
  return { root, body, trunk, belly, head, legs, arms, eyes, tools };
}

function makeTools() {
  const metal = new T.MeshStandardMaterial({ color: 0xc4ccd4, roughness: 0.35, metalness: 0.5 });
  const build = [
    () => {},
    (g) => { part(g, tube(0.025, 0.025, 0.4), metal, 0, 0, 0.2).rotation.x = Math.PI / 2; part(g, ball(0.09, 12), metal, 0, 0, 0.44).scale.set(1, 0.5, 1.3); },
    (g) => { part(g, pill(0.13, 0.36), 0x2d6cdf, 0, 0, 0.34).rotation.x = Math.PI / 2; part(g, new T.TorusGeometry(0.12, 0.03, 6, 14, Math.PI), 0xffd23f, 0, 0.09, 0.42); },
    (g) => { part(g, tube(0.04, 0.04, 0.5), 0x2a2a30, 0, 0, 0.25).rotation.x = Math.PI / 2; part(g, tube(0.34, 0.28, 0.1, 24), 0x3b3b44, 0, 0, 0.78); },
    (g) => { part(g, tube(0.04, 0.04, 1.1), 0x9a6a3a, 0, 0, 0.45).rotation.x = Math.PI / 2; part(g, box(0.36, 0.05, 0.46), metal, 0, 0, 1.15); },
    (g) => { part(g, tube(0.05, 0.05, 1.2), 0x8a5a30, 0, 0, 0.5).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const spike = part(g, new T.ConeGeometry(0.1, 0.6, 8), metal, 0, s * 0.3, 1.05); if (s < 0) spike.rotation.x = Math.PI; } },
    (g) => { part(g, tube(0.26, 0.26, 1.2, 18), 0xd9a868, 0, 0, 0.95).rotation.x = Math.PI / 2; for (const z of [0.2, 1.7]) part(g, tube(0.08, 0.08, 0.3), 0xa8743c, 0, 0, z).rotation.x = Math.PI / 2; },
    (g) => { const m = new T.MeshStandardMaterial({ color: 0x7a2ce0, emissive: 0x5a10c0, emissiveIntensity: 0.9 }); part(g, ball(0.36, 16), m, 0, 0, 0.3); for (let i = 0; i < 5; i++) part(g, pill(0.085, 0.36), m, (i - 2) * 0.16, 0, 0.72 - Math.abs(i - 1.5) * 0.08).rotation.x = Math.PI / 2; },
  ];
  return build.map((make, i) => {
    const tool = new T.Group();
    make(tool);
    tool.visible = i === 0;
    return tool;
  });
}

export function makeVillager(i) {
  const skins = [0x8d5a3b, 0xc98d63, 0xa66a43, 0x6f4630], shirts = [0xe4572e, 0x2e86ab, 0xf2b134, 0x5b8c5a, 0xb5487a, 0x6c5ce7, 0xef8354, 0x3aaFa9];
  const root = new T.Group();
  const body = joint(root, 0, 0, 0);
  const skin = skins[i % 4], tall = 0.85 + ((i * 7) % 5) * 0.07;
  const legs = [-1, 1].map((s) => { const leg = joint(body, s * 0.15, 0.5, 0); part(leg, pill(0.1, 0.3), 0x3d3a50, 0, -0.25, 0); return leg; });
  part(body, tube(0.24, i % 2 ? 0.42 : 0.3, 0.75), shirts[i % 8], 0, 0.82, 0);
  const head = joint(body, 0, 1.45, 0);
  part(head, ball(0.28, 16), skin);
  if (i % 4 === 0) { part(head, ball(0.29, 16), 0xf1eee2, 0, 0.1, -0.03).scale.y = 0.75; part(head, ball(0.12, 10), 0xf1eee2, 0, 0.3, -0.2); } // granny's bun
  else if (i % 4 === 1) part(head, tube(0.32, 0.34, 0.2), 0xe9c46a, 0, 0.2, 0);
  else if (i % 4 === 2) { part(head, new T.TorusGeometry(0.22, 0.13, 8, 16), 0xc8553d, 0, 0.17, 0).rotation.x = Math.PI / 2; }
  else part(head, ball(0.3, 16), 0x2b2326, 0, 0.08, -0.05).scale.y = 0.8;
  for (const s of [-1, 1]) part(head, ball(0.055, 8), glow(0xc38bff), s * 0.1, 0, 0.25);
  const arms = [-1, 1].map((s) => { const arm = joint(body, s * 0.32, 1.12, 0); part(arm, pill(0.075, 0.42), skin, 0, -0.26, 0); return arm; });
  root.scale.setScalar(tall);
  return { root, body, legs, arms };
}

export function makeChild() {
  const root = new T.Group();
  const coat = 0xffc21a, skin = 0xe3a87c;
  part(root, new T.ConeGeometry(0.5, 1, 18), coat, 0, 0.45, 0);
  const head = joint(root, 0, 1.2, 0);
  part(head, ball(0.44, 24), skin);
  const hood = part(head, new T.SphereGeometry(0.52, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), coat, 0, 0.03, -0.09);
  hood.rotation.x = -0.55;
  const tip = part(head, new T.ConeGeometry(0.17, 0.5, 12), coat, 0, 0.5, -0.32);
  tip.rotation.x = -0.7;
  part(head, ball(0.3, 14), 0x201820, 0, 0.27, 0.14).scale.set(1.15, 0.45, 0.9);
  const eyes = [-1, 1].map((s) => part(head, ball(0.095, 12), glow(0xd9fff2), s * 0.16, -0.02, 0.38));
  part(head, box(0.13, 0.02, 0.02), 0x7a3b2a, 0, -0.2, 0.4);
  for (const s of [-1, 1]) {
    const arm = joint(root, s * 0.32, 0.82, 0);
    arm.rotation.z = s * 0.9;
    part(arm, pill(0.09, 0.32), coat, 0, -0.2, 0);
    part(arm, ball(0.09, 10), skin, 0, -0.46, 0);
    part(root, pill(0.08, 0.1), 0xd8392b, s * 0.14, -0.08, 0.05);
  }
  const halo = part(root, new T.TorusGeometry(0.85, 0.03, 6, 40), new T.MeshBasicMaterial({ color: 0xb06bff, transparent: true, opacity: 0.8 }), 0, 0.35, 0);
  halo.rotation.x = Math.PI / 2;
  halo.castShadow = false;
  return { root, head, eyes, halo };
}

export function makeGhost() {
  const root = new T.Group();
  const dark = new T.MeshStandardMaterial({ color: 0x3a1263, emissive: 0x47108a, emissiveIntensity: 0.7, transparent: true, opacity: 0.85 });
  part(root, ball(0.55, 18), dark, 0, 1.25, 0);
  part(root, new T.ConeGeometry(0.55, 1.2, 18, 1, true), dark, 0, 0.8, 0).rotation.x = Math.PI;
  for (const s of [-1, 1]) {
    part(root, ball(0.13, 10), glow(0xff4fd8), s * 0.2, 1.32, 0.46);
    part(root, pill(0.1, 0.4), dark, s * 0.6, 1.15, 0.25).rotation.x = 1.2;
  }
  return root;
}

export function makeChicken() {
  const root = new T.Group();
  part(root, ball(0.3, 14), 0xfffaf0, 0, 0.4, 0).scale.set(0.9, 0.95, 1.2);
  part(root, ball(0.17, 12), 0xfffaf0, 0, 0.75, 0.25);
  part(root, new T.ConeGeometry(0.06, 0.16, 8), 0xf59f00, 0, 0.74, 0.45).rotation.x = Math.PI / 2;
  part(root, box(0.05, 0.14, 0.18), 0xe03131, 0, 0.93, 0.24);
  part(root, box(0.1, 0.3, 0.16), 0xfffaf0, 0, 0.6, -0.36).rotation.x = -0.5;
  for (const s of [-1, 1]) {
    part(root, tube(0.02, 0.02, 0.2, 5), 0xf59f00, s * 0.1, 0.1, 0);
    part(root, ball(0.028, 6), 0x201418, s * 0.1, 0.79, 0.38);
  }
  return root;
}

// Everyone in the village. Each person is described with simple shapes, then rebuilt out of little cubes.
import * as T from './vendor/three.js';
import { toon } from './world.js';

const paint = new Map();
const color = (c) => {
  if (!paint.has(c)) paint.set(c, new T.MeshBasicMaterial({ color: c })); // only read by cubes()
  return paint.get(c);
};
const glow = (c, strength = 1.5) => { const m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(strength) }); m.userData.keep = true; return m; };

// ---------- Shapes into cubes ----------
let SIZE = 0.055;
let least = SIZE * 0.55; // thin things still get at least one cube
const inside = {
  SphereGeometry: (p, v, k) => { const r = Math.max(p.radius, least / k), d = v.length(); return d <= r && Math.acos(v.y / (d || 1)) <= p.thetaLength + 0.001; },
  CapsuleGeometry: (p, v, k) => Math.hypot(v.x, Math.max(0, Math.abs(v.y) - p.height / 2), v.z) <= Math.max(p.radius, least / k),
  CylinderGeometry: (p, v, k) => Math.abs(v.y) <= Math.max(p.height / 2, least / k) && Math.hypot(v.x, v.z) <= Math.max(least / k, p.radiusBottom + (p.radiusTop - p.radiusBottom) * (v.y / p.height + 0.5)),
  ConeGeometry: (p, v, k) => Math.abs(v.y) <= p.height / 2 && Math.hypot(v.x, v.z) <= Math.max(least / k, p.radius * (0.5 - v.y / p.height)),
  BoxGeometry: (p, v, k) => Math.abs(v.x) <= Math.max(p.width / 2, least / k) && Math.abs(v.y) <= Math.max(p.height / 2, least / k) && Math.abs(v.z) <= Math.max(p.depth / 2, least / k),
  TorusGeometry: (p, v, k) => (p.arc > 6 || v.y >= 0) && Math.hypot(Math.hypot(v.x, v.y) - p.radius, v.z) <= Math.max(p.tube, least / k),
};
const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const solidPaint = toon({ vertexColors: true });

function cubes(root, size = 0.055) {
  SIZE = size;
  least = size * 0.55;
  const groups = [];
  root.traverse((o) => { if (o.children.some((c) => c.isMesh)) groups.push(o); });
  for (const group of groups) {
    const kinds = new Map();
    for (const m of group.children) if (m.isMesh && !m.material.userData.keep) {
      const key = m.material.transparent ? m.material : solidPaint;
      kinds.set(key, [...(kinds.get(key) ?? []), m]);
    }
    for (const [material, meshes] of kinds) {
      const filled = new Map(), v = new T.Vector3(), tint = new T.Color();
      for (const m of meshes) { // later shapes paint over earlier ones
        m.updateMatrix();
        const back = m.matrix.clone().invert();
        const test = inside[m.geometry.type], p = m.geometry.parameters, k = (m.scale.x + m.scale.y + m.scale.z) / 3;
        m.geometry.computeBoundingBox();
        const box = m.geometry.boundingBox.expandByScalar(SIZE / k).applyMatrix4(m.matrix);
        const lo = box.min.divideScalar(SIZE).floor(), hi = box.max.divideScalar(SIZE).ceil();
        for (let x = lo.x; x < hi.x; x++) for (let y = lo.y; y < hi.y; y++) for (let z = lo.z; z < hi.z; z++) {
          v.set(x + 0.5, y + 0.5, z + 0.5).multiplyScalar(SIZE).applyMatrix4(back);
          if (!test(p, v, k)) continue;
          const cloth = m.material.userData.cloth;
          filled.set(`${x},${y},${z}`, [x, y, z, cloth ? (y % 3 === 0 || (x + 40) % 4 === 0 ? cloth[1] : cloth[0]) : m.material.color]);
        }
        group.remove(m);
      }
      const position = [], normal = [], shade = [], index = [];
      for (const [x, y, z, c] of filled.values()) {
        const wobble = 0.95 + (((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0) % 11 * 0.01;
        tint.copy(c).multiplyScalar(wobble);
        for (const [a, b, d] of FACES) {
          if (filled.has(`${x + a},${y + b},${z + d}`)) continue;
          const at = position.length / 3;
          const u = [b, d, a], w = [d, a, b]; // two directions along the face
          for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            position.push((x + 0.5 + (a + u[0] * s + w[0] * t) / 2) * SIZE, (y + 0.5 + (b + u[1] * s + w[1] * t) / 2) * SIZE, (z + 0.5 + (d + u[2] * s + w[2] * t) / 2) * SIZE);
            normal.push(a, b, d);
            shade.push(tint.r, tint.g, tint.b);
          }
          index.push(...(a + b + d < 0 ? [at, at + 1, at + 2, at, at + 2, at + 3] : [at, at + 2, at + 1, at, at + 3, at + 2]));
        }
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('color', new T.Float32BufferAttribute(shade, 3));
      geometry.setIndex(index);
      const mesh = new T.Mesh(geometry, material);
      mesh.castShadow = true;
      group.add(mesh);
    }
  }
  return root;
}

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
  const m = new T.MeshBasicMaterial();
  m.userData.cloth = [new T.Color(a), new T.Color(b)];
  return m;
}
const eyeball = (parent, w, h, c, x, y, z) => { const e = part(parent, box(w, h, 0.05), glow(c), x, y, z); e.castShadow = false; return e; };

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
  part(body, tube(0.595, 0.6, 0.06, 20), 0xd8392b, 0, 0.53, 0);
  part(body, box(0.2, 0.42, 0.06), 0xf0c45c, 0.05, 0.86, 0.55); // the tucked fold

  const trunk = joint(body, 0, 1.05, 0);
  const belly = joint(trunk, 0, 0.18, 0.12);
  part(belly, ball(0.62, 40), skin); // the vest has not covered all of it for years
  const cloth = part(belly, new T.SphereGeometry(0.645, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.53), vest);
  cloth.rotation.x = -0.12;
  part(belly, ball(0.045, 8), 0x7c4526, 0, -0.2, 0.62);
  for (let i = 0; i < 9; i++) part(belly, box(0.04, 0.05, 0.03), 0x8f5836, Math.sin(i * 5) * 0.26, -0.12 - (i % 3) * 0.08, 0.6 - (i % 3) * 0.04); // a little hair
  for (const s of [-1, 1]) part(belly, box(0.03, 0.3, 0.04), 0xddd6c4, s * 0.3, 0.2, 0.52); // ribs in the vest
  part(trunk, pill(0.4, 0.3), vest, 0, 0.55, -0.02);
  part(trunk, tube(0.17, 0.2, 0.2), skin, 0, 0.98, 0);
  part(trunk, box(0.2, 0.2, 0.05), 0xe9e2cf, 0.2, 0.62, 0.38); // a pocket, a pen and a comb
  part(trunk, box(0.04, 0.16, 0.05), 0x2456c9, 0.16, 0.74, 0.4);
  part(trunk, box(0.06, 0.1, 0.05), 0x2b2326, 0.25, 0.72, 0.4);
  part(trunk, tube(0.21, 0.23, 0.07), 0xddd6c4, 0, 0.9, 0);
  const chain = part(trunk, new T.TorusGeometry(0.25, 0.028, 8, 24), 0xffc928, 0, 0.86, 0.1);
  chain.rotation.x = 1.15;

  const head = joint(trunk, 0, 1.32, 0.04);
  part(head, ball(0.36, 24), skin).scale.set(1, 1.05, 0.98);
  for (const side of [-1, 1]) {
    part(head, ball(0.17, 12), hair, side * 0.29, 0.02, -0.1).scale.set(0.6, 1.1, 1.2);
    part(head, ball(0.085, 10), skin, side * 0.37, -0.02, 0.04);
    part(head, pill(0.052, 0.16), hair, side * 0.1, -0.13, 0.345).rotation.z = side * 1.25;
    part(head, box(0.15, 0.035, 0.05), hair, side * 0.15, 0.21, 0.34);
  }
  part(head, ball(0.27, 16), hair, 0, 0.02, -0.14).scale.set(1.12, 0.8, 0.95);
  for (let i = -2; i <= 2; i++) part(head, tube(0.012, 0.012, 0.5, 5), hair, i * 0.06, 0.345, 0).rotation.x = 1.45; // the comb-over
  part(head, ball(0.085, 12), 0xa8623a, 0, -0.03, 0.38);
  part(head, box(0.16, 0.03, 0.04), 0x7a3b2a, 0, -0.23, 0.32);
  for (let i = 0; i < 16; i++) { const a = -1.1 + (i / 15) * 2.2; part(head, box(0.05, 0.05, 0.04), 0x8d5735, Math.sin(a) * 0.29, -0.22 - (i % 3) * 0.035, Math.cos(a) * 0.29); } // stubble
  for (const s of [-1, 1]) { // reading glasses, always on
    for (const [w, h, x, y] of [[0.23, 0.03, 0.15, 0.14], [0.23, 0.03, 0.15, -0.045], [0.03, 0.2, 0.26, 0.05], [0.03, 0.2, 0.04, 0.05]]) part(head, box(w, h, 0.04), 0xd9a441, s * x, y, 0.42);
    part(head, box(0.03, 0.03, 0.4), 0xd9a441, s * 0.34, 0.1, 0.22);
    part(head, box(0.12, 0.025, 0.03), 0x96603b, s * 0.15, -0.075, 0.35);
  }
  const eyes = [-1, 1].map((side) => { eyeball(head, 0.17, 0.15, 0xffffff, side * 0.15, 0.05, 0.4).material.color.set(0xf4f0e6); return eyeball(head, 0.085, 0.1, 0x201418, side * 0.13, 0.04, 0.42); });

  const arms = [-1, 1].map((side) => {
    const arm = joint(trunk, side * 0.46, 0.76, 0);
    part(arm, pill(0.115, 0.5), skin, side * 0.04, -0.34, 0);
    part(arm, ball(0.13, 12), skin, side * 0.04, -0.7, 0);
    part(arm, tube(0.17, 0.19, 0.16), vest, 0, -0.05, 0);
    if (side < 0) { part(arm, tube(0.135, 0.135, 0.06), 0xd9a441, -0.04, -0.56, 0); part(arm, box(0.03, 0.1, 0.1), 0xf7f3e8, -0.17, -0.56, 0); } // the retirement watch
    else part(arm, tube(0.13, 0.13, 0.035), 0xd8392b, 0.04, -0.55, 0);
    return arm;
  });
  const hand = joint(arms[1], 0.04, -0.74, 0.05);
  const tools = makeTools();
  tools.forEach((tool) => hand.add(tool));
  const rides = [makeCycle(), makeScooter()];
  rides.forEach((r) => { r.visible = false; root.add(r); });
  cubes(root);
  return { root, body, trunk, belly, head, legs, arms, eyes, tools, rides };
}

function makeTools() {
  const metal = 0xc4ccd4;
  const build = [
    () => {},
    (g) => { part(g, tube(0.025, 0.025, 0.4), metal, 0, 0, 0.2).rotation.x = Math.PI / 2; part(g, ball(0.09, 12), metal, 0, 0, 0.44).scale.set(1, 0.5, 1.3); },
    (g) => { part(g, pill(0.13, 0.36), 0x2d6cdf, 0, 0, 0.34).rotation.x = Math.PI / 2; part(g, new T.TorusGeometry(0.12, 0.03, 6, 14, Math.PI), 0xffd23f, 0, 0.09, 0.42); },
    (g) => { part(g, tube(0.04, 0.04, 0.5), 0x2a2a30, 0, 0, 0.25).rotation.x = Math.PI / 2; part(g, tube(0.34, 0.28, 0.1, 24), 0x3b3b44, 0, 0, 0.78); },
    (g) => { part(g, tube(0.04, 0.04, 1.1), 0x9a6a3a, 0, 0, 0.45).rotation.x = Math.PI / 2; part(g, box(0.36, 0.05, 0.46), metal, 0, 0, 1.15); },
    (g) => { part(g, tube(0.05, 0.05, 1.2), 0x8a5a30, 0, 0, 0.5).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const spike = part(g, new T.ConeGeometry(0.1, 0.6, 8), metal, 0, s * 0.3, 1.05); if (s < 0) spike.rotation.x = Math.PI; } },
    (g) => { part(g, tube(0.26, 0.26, 1.2, 18), 0xd9a868, 0, 0, 0.95).rotation.x = Math.PI / 2; for (const z of [0.2, 1.7]) part(g, tube(0.08, 0.08, 0.3), 0xa8743c, 0, 0, z).rotation.x = Math.PI / 2; },
    (g) => { const m = 0xa04cff; part(g, ball(0.36, 16), m, 0, 0, 0.3); for (let i = 0; i < 5; i++) part(g, pill(0.085, 0.36), m, (i - 2) * 0.16, 0, 0.72 - Math.abs(i - 1.5) * 0.08).rotation.x = Math.PI / 2; },
  ];
  return build.map((make, i) => {
    const tool = new T.Group();
    make(tool);
    tool.visible = i === 0;
    return tool;
  });
}

function makeCycle() {
  const g = new T.Group();
  for (const z of [-0.62, 0.72]) part(g, new T.TorusGeometry(0.42, 0.045, 6, 20), 0x2b2b33, 0, 0.45, z).rotation.y = Math.PI / 2;
  part(g, tube(0.045, 0.045, 1), 0xd8392b, 0, 0.72, 0.05).rotation.x = Math.PI / 2;
  part(g, tube(0.045, 0.045, 0.75), 0xd8392b, 0, 0.8, 0.62).rotation.x = -0.25;
  part(g, tube(0.045, 0.045, 0.6), 0xd8392b, 0, 0.7, -0.35);
  part(g, box(0.28, 0.1, 0.36), 0x4a2d1c, 0, 1, -0.35);
  part(g, tube(0.04, 0.04, 0.8), 0xc4ccd4, 0, 1.2, 0.5).rotation.z = Math.PI / 2;
  part(g, box(0.4, 0.28, 0.3), 0xc99a5b, 0, 0.98, 0.85);
  return g;
}

function makeScooter() {
  const g = new T.Group(), body = 0x4fc3b0, cream = 0xfff1d0;
  for (const z of [-0.72, 0.85]) { part(g, tube(0.3, 0.3, 0.2), 0x2b2b33, 0, 0.3, z).rotation.z = Math.PI / 2; part(g, tube(0.13, 0.13, 0.24), 0xc4ccd4, 0, 0.3, z).rotation.z = Math.PI / 2; }
  part(g, box(0.5, 0.12, 0.9), body, 0, 0.36, 0.15);
  part(g, ball(0.45), body, 0, 0.62, -0.62).scale.set(0.85, 0.75, 1.2);
  part(g, box(0.4, 0.16, 0.8), 0x5a3320, 0, 0.98, -0.5);
  part(g, box(0.62, 0.85, 0.1), body, 0, 0.8, 0.62).rotation.x = -0.2;
  part(g, box(0.3, 0.6, 0.12), cream, 0, 0.85, 0.68).rotation.x = -0.2;
  part(g, tube(0.045, 0.045, 0.9), 0xc4ccd4, 0, 1.3, 0.5).rotation.z = Math.PI / 2;
  part(g, box(0.16, 0.16, 0.06), glow(0xfff2b0, 2), 0, 1.24, 0.66);
  return g;
}

// Six sorts of neighbour, in many colours. awake: a person with a problem, not a sleepwalker.
export function makeVillager(i, job = 'digger', awake = false) {
  const skins = [0x8d5a3b, 0xc98d63, 0xa66a43, 0x6f4630, 0xb87a50], shirts = [0xe4572e, 0x2e86ab, 0xf2b134, 0x5b8c5a, 0xb5487a, 0x6c5ce7, 0xef8354, 0x3aafa9, 0xf5efe0, 0xc0392b];
  const root = new T.Group(), body = joint(root, 0, 0, 0), skin = skins[i % 5], shirt = shirts[(i * 3) % 10], trim = shirts[(i * 7 + 4) % 10], sort = i % 6, tall = 0.88 + ((i * 7) % 5) * 0.06, dark = 0x2b2326, white = 0xf1eee2;
  const skirt = sort === 0 || sort === 4;
  const legs = [-1, 1].map((s) => { const leg = joint(body, s * 0.15, 0.5, 0); part(leg, pill(0.1, 0.3), skirt ? shirt : sort === 3 ? 0x4b5568 : 0xe8dfca, 0, -0.22, 0); part(leg, box(0.17, 0.08, 0.3), sort === 3 ? dark : 0x7a3b20, 0, -0.45, 0.05); return leg; });
  part(body, tube(0.24, skirt ? 0.42 : 0.31, 0.8), shirt, 0, 0.82, 0);
  part(body, tube(skirt ? 0.425 : 0.32, skirt ? 0.43 : 0.325, 0.07), trim, 0, 0.45, 0);
  if (skirt) for (let k = 0; k < 7; k++) part(body, box(0.13, 0.16, 0.13), trim, 0.24 - k * 0.075, 1.12 - k * 0.09, 0.16 + k * 0.022); // the end of the sari
  if (sort === 1 || sort === 2) for (let k = 0; k < 4; k++) part(body, box(0.05, 0.05, 0.05), trim, 0, 1.08 - k * 0.12, 0.26 + k * 0.01);
  if (sort === 2) part(body, tube(0.33, 0.34, 0.1), trim, 0, 0.75, 0);
  if (sort === 3) { part(body, box(0.09, 0.42, 0.05), 0xc0392b, 0, 0.98, 0.28); part(body, box(0.24, 0.07, 0.07), white, 0, 1.2, 0.2); part(body, box(0.13, 0.05, 0.05), 0x2456c9, 0.17, 1.06, 0.25); }
  if (sort === 5) { part(body, box(0.4, 0.55, 0.06), white, 0, 0.72, 0.29); part(body, box(0.18, 0.12, 0.05), 0xd8d2c2, 0, 0.68, 0.33); }
  if (job === 'porter') { part(body, tube(0.32, 0.24, 0.5), 0xc99a5b, 0, 0.95, -0.42); for (const y of [0.78, 0.95, 1.12]) part(body, tube(0.325, 0.3, 0.05), 0xa87a40, 0, y, -0.42); part(body, tube(0.35, 0.35, 0.07), 0x8a5f35, 0, 1.2, -0.42); }
  const head = joint(body, 0, 1.48, 0);
  part(head, ball(0.28, 16), skin);
  part(head, ball(0.05), new T.Color(skin).multiplyScalar(0.8).getHex(), 0, -0.03, 0.29);
  part(head, box(0.12, 0.03, 0.04), 0x7a3b2a, 0, -0.14, 0.26);
  for (const s of [-1, 1]) { part(head, box(0.1, 0.03, 0.04), sort === 0 ? 0xcfcac0 : dark, s * 0.11, 0.11, 0.26); part(head, ball(0.06), skin, s * 0.28, -0.02, 0); }
  if (sort === 0) { part(head, ball(0.3, 16), 0xdedad0, 0, 0.1, -0.05).scale.y = 0.75; part(head, ball(0.13, 10), 0xdedad0, 0, 0.26, -0.24); part(head, box(0.05, 0.05, 0.04), 0xc0392b, 0, 0.13, 0.28); for (const s of [-1, 1]) part(head, ball(0.035), 0xffc928, s * 0.3, -0.1, 0.03); }
  if (sort === 1) { part(head, tube(0.17, 0.24, 0.18), 0xe9c46a, 0, 0.27, 0); part(head, tube(0.44, 0.46, 0.05), 0xe9c46a, 0, 0.18, 0); part(head, tube(0.25, 0.25, 0.06), 0xc8553d, 0, 0.22, 0); part(head, box(0.2, 0.05, 0.05), dark, 0, -0.08, 0.28); }
  if (sort === 2) { for (const [y, r] of [[0.13, 0.31], [0.23, 0.29], [0.32, 0.2]]) part(head, tube(r * 0.95, r, 0.11), y === 0.23 ? new T.Color(trim).multiplyScalar(0.85).getHex() : trim, 0, y, -0.01); part(head, ball(0.06), 0xffc928, 0, 0.22, 0.3); part(head, ball(0.24), dark, 0, -0.16, 0.08).scale.set(1, 0.7, 0.95); part(head, box(0.14, 0.04, 0.04), 0x7a3b2a, 0, -0.13, 0.3); }
  if (sort === 3) { part(head, ball(0.295, 16), dark, 0, 0.1, -0.05).scale.y = 0.75; for (const s of [-1, 1]) for (const y of [-0.055, 0.075]) part(head, box(0.15, 0.025, 0.04), 0x1c1c22, s * 0.11, y, 0.31); part(head, box(0.18, 0.05, 0.05), dark, 0, -0.09, 0.28); }
  if (sort === 4) { part(head, ball(0.3, 16), dark, 0, 0.1, -0.05).scale.y = 0.8; for (const s of [-1, 1]) for (let k = 0; k < 5; k++) part(head, ball(0.07 - (k === 4 ? 0.02 : 0)), k === 4 ? 0xd8392b : dark, s * 0.28, -0.08 - k * 0.11, -0.06); part(head, box(0.04, 0.04, 0.04), 0xd8392b, 0, 0.14, 0.27); }
  if (sort === 5) { part(head, ball(0.29, 16), dark, 0, 0.06, -0.05).scale.y = 0.7; part(head, tube(0.25, 0.23, 0.16), white, 0, 0.27, 0); part(head, ball(0.29), white, 0, 0.43, 0).scale.y = 0.65; part(head, box(0.26, 0.05, 0.05), dark, 0, -0.08, 0.28); }
  for (const s of [-1, 1]) if (awake) { eyeball(head, 0.1, 0.1, 0xffffff, s * 0.11, 0.02, 0.285); eyeball(head, 0.055, 0.07, 0x201418, s * 0.105, 0.015, 0.3); } else eyeball(head, 0.1, 0.075, 0xc38bff, s * 0.11, 0.01, 0.295);
  const arms = [-1, 1].map((s) => { const arm = joint(body, s * 0.33, 1.14, 0); part(arm, pill(0.075, 0.42), skin, 0, -0.26, 0); part(arm, tube(0.1, 0.115, 0.26), shirt, 0, -0.1, 0); if (skirt) part(arm, tube(0.09, 0.09, 0.05), 0xffc928, 0, -0.4, 0); return arm; });
  cubes(root, 0.06);
  if (job === 'shade') { const dim = new T.MeshBasicMaterial({ color: 0x5a1fae, transparent: true, opacity: 0.62 }); root.traverse((m) => { if (m.isMesh && !m.material.userData.keep) { m.material = dim; m.castShadow = false; } }); }
  root.scale.setScalar(tall);
  return { root, body, head, legs, arms };
}

export function makeChild() {
  const root = new T.Group();
  const coat = 0xffc21a, shade = 0xe29c0c, skin = 0xe3a87c, dark = 0x201820, red = 0xd8392b;
  part(root, new T.ConeGeometry(0.5, 1, 18), coat, 0, 0.45, 0);
  part(root, tube(0.49, 0.5, 0.06), shade, 0, 0, 0);
  part(root, tube(0.3, 0.32, 0.05), red, 0, 0.42, 0);
  for (let k = 0; k < 3; k++) part(root, box(0.06, 0.06, 0.05), 0x7a3b2a, 0, 0.72 - k * 0.14, 0.17 + k * 0.07);
  for (const s of [-1, 1]) part(root, box(0.15, 0.13, 0.05), shade, s * 0.22, 0.24, 0.31);
  const head = joint(root, 0, 1.2, 0);
  part(head, ball(0.44, 24), skin);
  const hood = part(head, new T.SphereGeometry(0.52, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), coat, 0, 0.03, -0.09);
  hood.rotation.x = -0.55;
  part(head, new T.ConeGeometry(0.17, 0.5, 12), coat, 0, 0.5, -0.32).rotation.x = -0.7;
  part(head, ball(0.3, 14), dark, 0, 0.27, 0.14).scale.set(1.15, 0.45, 0.9); // a boy who cuts his own hair
  for (const x of [-0.26, -0.12, 0.02, 0.17]) part(head, box(0.09, 0.13 + Math.abs(x) * 0.2, 0.06), dark, x, 0.2, 0.38);
  const eyes = [-1, 1].map((s) => eyeball(head, 0.13, 0.17, 0xd9fff2, s * 0.16, -0.02, 0.45));
  for (const s of [-1, 1]) { part(head, box(0.1, 0.05, 0.03), 0xd98463, s * 0.27, -0.14, 0.35); part(head, box(0.05, 0.04, 0.03), 0xb06bff, s * 0.16, -0.17, 0.41); }
  part(head, box(0.13, 0.03, 0.03), 0x7a3b2a, 0, -0.22, 0.41);
  part(head, box(0.05, 0.05, 0.03), 0xb06bff, 0, 0.1, 0.44);
  const arms = [-1, 1].map((s) => {
    const arm = joint(root, s * 0.28, 0.84, 0);
    part(arm, pill(0.09, 0.32), coat, 0, -0.2, 0);
    part(arm, tube(0.13, 0.15, 0.1), shade, 0, -0.36, 0);
    part(arm, ball(0.09, 10), skin, 0, -0.47, 0);
    part(arm, ball(0.1), glow(0xb06bff, 2.2), 0, -0.6, 0).castShadow = false; // where the magic comes out
    part(root, pill(0.08, 0.1), red, s * 0.14, -0.08, 0.05);
    return arm;
  });
  const halo = part(root, new T.TorusGeometry(0.85, 0.03, 6, 40), glow(0xb06bff, 1.6), 0, 0.35, 0);
  halo.rotation.x = Math.PI / 2;
  halo.castShadow = false;
  cubes(root);
  return { root, head, eyes, halo, arms };
}

// Small things for side quests.
export function makeProp(kind) {
  const root = new T.Group();
  if (kind === 'tiffin') { for (const y of [0.15, 0.42, 0.69]) { part(root, tube(0.26, 0.26, 0.24), 0xc4ccd4, 0, y, 0); part(root, tube(0.275, 0.275, 0.05), 0x8f99a5, 0, y + 0.12, 0); } part(root, box(0.62, 0.05, 0.07), 0x8f99a5, 0, 1.02, 0); for (const s of [-1, 1]) part(root, box(0.05, 0.95, 0.07), 0x8f99a5, s * 0.3, 0.52, 0); }
  if (kind === 'lamp') { part(root, tube(0.3, 0.16, 0.16), 0xc06a34, 0, 0.1, 0); part(root, ball(0.13), glow(0xffa83a, 2), 0, 0.34, 0); part(root, new T.ConeGeometry(0.08, 0.26, 8), glow(0xffe08a, 2), 0, 0.52, 0); }
  if (kind === 'kite') { for (let k = 0; k < 11; k++) part(root, box(0.1 + (5 - Math.abs(k - 5)) * 0.17, 0.1, 0.05), k % 2 ? 0xff5a8a : 0xffd23f, 0, 0.35 + k * 0.1, 0); for (let k = 0; k < 4; k++) part(root, box(0.16, 0.06, 0.05), 0x35c4d2, Math.sin(k * 2) * 0.12, 0.25 - k * 0.12, 0); }
  if (kind === 'bell') { part(root, tube(0.12, 0.3, 0.42), 0xf0b429, 0, 1.2, 0); part(root, tube(0.34, 0.34, 0.07), 0xc9871b, 0, 0.98, 0); part(root, ball(0.08), 0x7a5210, 0, 0.92, 0); for (const s of [-1, 1]) part(root, box(0.1, 1.7, 0.1), 0x8a5f3c, s * 0.55, 0.85, 0); part(root, box(1.3, 0.12, 0.14), 0x8a5f3c, 0, 1.7, 0); }
  if (kind === 'goat') {
    part(root, pill(0.27, 0.45), 0xf1eee2, 0, 0.72, 0).rotation.x = Math.PI / 2; part(root, ball(0.2), 0x6b4a33, 0.05, 0.86, -0.2); part(root, ball(0.19), 0xf1eee2, 0, 1.08, 0.5).scale.set(0.9, 1, 1.3); part(root, box(0.1, 0.18, 0.08), 0xcfc8b8, 0, 0.88, 0.68);
    for (const s of [-1, 1]) { part(root, new T.ConeGeometry(0.05, 0.3, 8), 0x7a6a52, s * 0.1, 1.34, 0.42).rotation.x = -0.4; part(root, box(0.16, 0.06, 0.08), 0xd8cfbd, s * 0.22, 1.12, 0.4); eyeball(root, 0.06, 0.06, 0x201418, s * 0.16, 1.14, 0.63); for (const z of [-0.28, 0.28]) { part(root, tube(0.05, 0.05, 0.5), 0xe3ddcf, s * 0.15, 0.27, z); part(root, box(0.1, 0.08, 0.12), 0x3a2f28, s * 0.15, 0.05, z); } }
    part(root, box(0.36, 0.06, 0.3), 0xd8392b, 0, 0.92, 0.34); part(root, box(0.07, 0.2, 0.07), 0xf1eee2, 0, 0.95, -0.52);
  }
  if (kind === 'wicket') { for (const x of [-0.22, 0, 0.22]) part(root, tube(0.04, 0.04, 1.1), 0xe6bd85, x, 0.55, 0); part(root, box(0.56, 0.05, 0.06), 0xc0392b, 0, 1.12, 0); }
  if (kind === 'ball') part(root, ball(0.17), 0xd8392b, 0, 0, 0);
  if (kind === 'bat') { part(root, box(0.2, 0.8, 0.09), 0xe6bd85, 0, 0.75, 0); part(root, tube(0.04, 0.04, 0.35), 0x2456c9, 0, 0.18, 0); }
  return cubes(root, 0.06);
}

export function makeGhost() {
  const root = new T.Group();
  const dark = new T.MeshBasicMaterial({ color: 0x4a1690, transparent: true, opacity: 0.85 });
  part(root, ball(0.55, 18), dark, 0, 1.25, 0);
  part(root, new T.ConeGeometry(0.55, 1.2, 18, 1, true), dark, 0, 0.8, 0).rotation.x = Math.PI;
  for (const s of [-1, 1]) {
    eyeball(root, 0.17, 0.2, 0xff4fd8, s * 0.2, 1.32, 0.58);
    part(root, pill(0.1, 0.4), dark, s * 0.6, 1.15, 0.25).rotation.x = 1.2;
  }
  return cubes(root);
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
    eyeball(root, 0.05, 0.06, 0x201418, s * 0.13, 0.8, 0.4);
  }
  return cubes(root);
}

// It has come about the debt.
export function makeCollector() {
  const root = new T.Group();
  const robe = 0x2a1746, trim = 0xd9a520;
  part(root, new T.ConeGeometry(1.25, 3.6, 20), robe, 0, 1.8, 0);
  part(root, tube(1.2, 1.28, 0.16), trim, 0, 0.12, 0);
  part(root, tube(0.75, 0.85, 0.9), robe, 0, 2.7, 0);
  const head = joint(root, 0, 3.55, 0.1);
  part(head, ball(0.6), robe).scale.set(1, 1.15, 1);
  part(head, ball(0.46), 0x0d0618, 0, -0.05, 0.22);
  part(head, tube(0.62, 0.62, 0.12), trim, 0, 0.5, 0);
  part(head, tube(0.42, 0.46, 0.6), robe, 0, 0.82, 0);
  for (const s of [-1, 1]) eyeball(head, 0.17, 0.09, 0xffc21a, s * 0.2, 0, 0.72).material.color.multiplyScalar(1.6);
  const arms = [-1, 1].map((s) => { const arm = joint(root, s * 0.85, 2.85, 0.1); part(arm, pill(0.2, 0.9), robe, 0, -0.45, 0.1); part(arm, ball(0.17), 0xd8c9a8, 0, -1.1, 0.12); return arm; });
  part(arms[0], box(0.7, 0.9, 0.14), 0x7a2a22, 0, -1.2, 0.4);
  part(arms[0], box(0.56, 0.78, 0.17), 0xf3e6c4, 0, -1.2, 0.42);
  part(arms[1], tube(0.03, 0.03, 0.9), 0xf5f5f5, 0, -1.2, 0.35).rotation.x = 0.7;
  cubes(root);
  return { root, head, arms };
}

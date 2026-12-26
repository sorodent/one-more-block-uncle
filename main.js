import * as T from './vendor/three.js';
import { color, makeChicken, makeChild, makeGhost, makeUncle, makeVillager } from './people.js';
import { setMuted, muted, sound, startSound } from './sound.js';
import * as S from './sim.js';

const $ = (id) => document.getElementById(id);
const COLORS = [0xb8793f, 0x98a3b0, 0xffbe2e, 0x45dcd3, 0x9a3cf0];
const SAVE = 'uncle-save-1';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const any = (list) => list[Math.floor(Math.random() * list.length)];

// ---------- The world ----------
const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
const scene = new T.Scene();
scene.background = new T.Color();
scene.fog = new T.Fog(0, 55, 150);
const camera = new T.PerspectiveCamera(42, 1, 0.5, 260);
const sky = new T.HemisphereLight(0xffffff, 0x8a9a60, 1.6);
const sun = new T.DirectionalLight(0xfff1d6, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 34, bottom: -26, near: 1, far: 120 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sky, sun, sun.target);

const flat = (r, c, x, z, y) => {
  const disc = new T.Mesh(new T.CircleGeometry(r, 48), color(c));
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(x, y, z);
  disc.receiveShadow = true;
  scene.add(disc);
  return disc;
};
const land = new T.Mesh(new T.CylinderGeometry(S.ISLAND, S.ISLAND - 1.5, 2, 72), color(0x7dbb4e));
land.position.y = -1;
land.receiveShadow = true;
const under = new T.Mesh(new T.ConeGeometry(S.ISLAND - 1.5, 26, 14), color(0x8a5f3c));
under.rotation.x = Math.PI;
under.position.y = -15;
scene.add(land, under);
flat(S.DROP.r, 0x9a6bd6, S.DROP.x, S.DROP.z, 0.03);
flat(S.DROP.r - 0.3, 0xd9c6f2, S.DROP.x, S.DROP.z, 0.04);
flat(5.2, 0xc9b183, S.TOWER.x, S.TOWER.z, 0.02);
flat(S.POND.r + 0.5, 0xd8c48f, S.POND.x, S.POND.z, 0.02);
flat(S.POND.r, 0x3fa9d6, S.POND.x, S.POND.z, 0.04);
flat(S.SPOTS.chai.r, 0xe08a3c, S.SPOTS.chai.x, S.SPOTS.chai.z, 0.03);
flat(S.SPOTS.fish.r, 0xb98b56, S.SPOTS.fish.x, S.SPOTS.fish.z, 0.05);
for (const [x, z, r] of [[0, -3, 4], [3, 3, 5.5], [-3, 6, 4], [9, 4, 4.5], [-4, -5, 3.5], [-9, 6, 3], [-17, 6, 4.2]]) flat(r, 0xcdb27c, x, z, 0.012);

const padDiscs = {};
for (const { id, x, z } of S.PADS) {
  flat(1.5, S.usesDust(id) ? 0x5a2d91 : 0x2f6f4f, x, z, 0.045);
  const fill = flat(1.38, S.usesDust(id) ? 0xc38bff : 0xffd84a, x, z, 0.06);
  padDiscs[id] = fill;
}

const loader = new T.GLTFLoader();
const loads = [];
function put(path, spots) { // each spot: x, z, scale, turn, height
  loads.push(loader.loadAsync(`models/${path}.gltf`).then(({ scene: model }) => {
    model.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    for (const [x, z, scale, turn = 0, y = 0] of spots) {
      const copy = model.clone();
      copy.position.set(x, y, z);
      copy.rotation.y = turn;
      copy.scale.setScalar(scale);
      scene.add(copy);
      if (path.includes('cloud')) clouds.push(copy);
    }
  }));
}
const clouds = [];
put('village/building_blacksmith_blue', [[-4.5, 3.8, 1.9]]);
put('village/building_market_blue', [[1, 3.8, 1.7]]);
put('village/building_home_A_blue', [[6.5, 3.8, 2.6], [-22, 17, 4, 2.4], [8, 24, 4, 3.4]]);
put('village/building_home_B_blue', [[12, 3.8, 2.2], [-14, 22, 4, 2.7], [17, 19, 4, 3.8]]);
put('village/building_tavern_blue', [[-5, 16.6, 2.4, Math.PI]]);
put('village/building_windmill_blue', [[-28, 9, 5, 1.9]]);
put('village/building_well_blue', [[1, 21, 2.6]]);
put('spooky/shrine_candles', [[-19, 6.4, 1.7]]);
put('spooky/skull_candle', [[-16.6, 5.6, 0.9, 0.4], [-21.4, 5.6, 0.9, -0.4]]);
put('spooky/gravestone', [[-25, 0.5, 0.9, 0.3], [-27, 2, 0.8, 0.6]]);
put('spooky/lantern_standing', [[-11.5, -4.6, 1.3], [-11.2, 5, 1.1], [16, 5.4, 1.2]]);
put('spooky/tree_dead_large', [[-26.5, -2.5, 1.1, 1], [-23, -21, 1.3, 2]]);
put('village/trees_A_large', [[-28, -9, 3], [-20, -27, 3.4, 1], [29, 1, 3, 2], [-19, 27, 3.2, 1], [22, 24, 3, 2]]);
put('village/trees_B_medium', [[-31, 0, 2.8], [-10, -31, 3, 1], [30, 13, 3, 2], [-3, 30, 3], [-29, 17, 2.6, 1]]);
put('village/tree_single_A', [[14, 27, 3.2], [-9, 26, 3], [26, 17, 3], [-26, 22, 3.4], [-14, -29, 3.4]]);
put('village/tree_single_B', [[4, 28, 3], [-24, -14, 3.2], [31, 7, 2.8], [-33, 5, 3]]);
put('village/rock_single_C', [[-1, -28, 4], [-22, 11, 3], [24, 14, 4]]);
put('village/rock_single_E', [[17, 13, 3], [-30, 14, 3], [10, 15, 2]]);
put('village/barrel', [[-7, 14.4, 4], [-6.6, 4.2, 3.4], [3.2, 4.4, 3.4]]);
put('village/sack', [[3, 5.3, 6], [14.3, 5.2, 6], [-6.5, 5.3, 6]]);
put('village/bucket_water', [[2.6, 20, 4], [17, 6.4, 3.4]]);
put('village/waterlily_A', [[20, 9.5, 6, 0, 0.05], [22.5, 6.5, 7, 1, 0.05], [21, 11, 5, 2, 0.05]]);
put('village/waterplant_A', [[24, 10, 5], [19, 5, 5, 1]]);
put('village/cloud_big', [[-50, -45, 5, 0, 14], [45, -60, 6, 1, 22], [55, 10, 5, 2, 4], [-60, 15, 6, 0, -4], [10, -80, 8, 0, 34]]);
put('village/cloud_small', [[-30, -60, 5, 0, 30], [30, -50, 5, 2, 44], [-45, -10, 4, 1, 24], [25, 45, 5, 0, -8], [-20, -55, 5, 0, 52]]);

// ---------- Blocks ----------
const cube = new T.RoundedBoxGeometry(0.97, 0.97, 0.97, 1, 0.09);
const cubePaint = new T.MeshStandardMaterial({ roughness: 0.6 });
function blocks(most) {
  const mesh = new T.InstancedMesh(cube, cubePaint, most);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.setColorAt(0, new T.Color(1, 1, 1));
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}
const dummy = new T.Object3D();
const tint = new T.Color();
const HIDDEN = new T.Matrix4().makeScale(0, 0, 0);
function setBlock(mesh, i, kind, x, y, z, size = 1, turn = 0, tilt = 0) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(tilt, turn, tilt * 0.7);
  dummy.scale.setScalar(size);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
  tint.set(COLORS[kind]).offsetHSL(0, 0, (((i * 37) % 11) - 5) * 0.008);
  mesh.setColorAt(i, tint);
}
const dirty = (mesh) => { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; };

let hillMesh, towerMesh, firstOf, standing;
const looseMesh = blocks(900);
const stackMesh = blocks(260);
let g, flights = [];

function buildBlocks() {
  for (const old of [hillMesh, towerMesh]) if (old) { scene.remove(old); old.dispose(); }
  hillMesh = blocks(g.total);
  towerMesh = blocks(g.total);
  firstOf = [];
  standing = [];
  let n = 0;
  g.columns.forEach((column, c) => {
    firstOf.push(n);
    standing.push(column.length);
    const at = S.columnAt(c);
    column.forEach((b, y) => setBlock(hillMesh, n++, b.kind, at.x, y + 0.5, at.z));
  });
  hillMesh.count = n;
  dirty(hillMesh);
  flights = [];
  g.tower.forEach((kind, i) => { const at = S.towerSlot(i); setBlock(towerMesh, i, kind, at.x, at.y, at.z, S.TOWER.block); });
  towerMesh.count = g.tower.length;
  dirty(towerMesh);
}

function syncHill() {
  let changed = false;
  g.columns.forEach((column, c) => {
    while (standing[c] > column.length) { hillMesh.setMatrixAt(firstOf[c] + --standing[c], HIDDEN); changed = true; }
  });
  if (changed) hillMesh.instanceMatrix.needsUpdate = true;
}

// ---------- People ----------
const uncle = makeUncle();
const child = makeChild();
scene.add(uncle.root, child.root);
child.root.scale.setScalar(1.35);
const helpers = [], ghosts = [], chickens = [];
function pool(list, count, make) {
  while (list.length < count) { const it = make(list.length); scene.add(it.root ?? it); list.push(it); }
  list.forEach((it, i) => { (it.root ?? it).visible = i < count; });
}

// ---------- Sparks and floating numbers ----------
const bits = new T.InstancedMesh(new T.BoxGeometry(0.16, 0.16, 0.16), new T.MeshBasicMaterial(), 400);
bits.frustumCulled = false;
bits.setColorAt(0, tint);
scene.add(bits);
let sparks = [];
function burst(x, y, z, c, count, speed = 4) {
  for (let i = 0; i < count && sparks.length < 400; i++) {
    const a = Math.random() * 6.28;
    const v = speed * (0.4 + Math.random() * 0.8);
    sparks.push({ x, y, z, vx: Math.sin(a) * v, vy: Math.random() * speed * 1.3, vz: Math.cos(a) * v, life: 0.5 + Math.random() * 0.5, c });
  }
}
const spot = new T.Vector3();
function onScreen(x, y, z) {
  spot.set(x, y, z).project(camera);
  return { x: (spot.x * 0.5 + 0.5) * innerWidth, y: (-spot.y * 0.5 + 0.5) * innerHeight, seen: spot.z < 1 && Math.abs(spot.x) < 1.15 && Math.abs(spot.y) < 1.15 };
}
let pending = 0, pendingAt = 0;
function float(text, x, y, z, className = '') {
  if ($('floats').childElementCount > 24) return;
  const at = onScreen(x, y, z);
  if (!at.seen) return;
  const node = document.createElement('b');
  node.textContent = text;
  node.className = className;
  node.style.left = `${at.x + (Math.random() - 0.5) * 40}px`;
  node.style.top = `${at.y}px`;
  node.onanimationend = () => node.remove();
  $('floats').append(node);
}

// ---------- What they say ----------
const LINES = {
  child: ['More.', 'Taller.', 'One more block, Uncle.', 'I can still see the ground. Fix that.', 'It leans. I like it.', 'You may rest when it touches something.', 'The mountain had its turn.', 'Do not ask what it is for.', 'I counted. It needs more.', 'Your belly is very useful.'],
  uncle: ['My back…', 'My knees!', 'In my day, towers built themselves.', 'Does this come with lunch?', 'Who authorised this tower?', 'I only came out for milk.', 'Is it a permit thing?', 'I am not tired. I am resting my face.'],
};
let speech = { until: 0, who: null, next: 14 };
const say = (who, text, seconds = 3.2) => {
  $('bubble').textContent = text;
  $('bubble').className = `${who} show`;
  speech = { until: clock + seconds, who, next: clock + seconds + 9 + Math.random() * 9 };
};

// ---------- Labels on the ground ----------
const NAMES = {
  belly: ['Samosas', () => `belly ${S.stat(g, 'belly')} → ${S.nextStat(g, 'belly')}`], shoes: ['New slippers', () => 'walk faster'], villagers: ['Enchant a villager', () => 'they dig too'],
  levitate: ['Floating blocks', () => 'they lift themselves'], slam: ['Mighty belly', () => 'bigger slam'], hex: ['Longer hex', () => `${S.stat(g, 'hex')}s → ${S.nextStat(g, 'hex')}s`],
};
const labels = {};
function label(id, x, y, z) {
  const node = document.createElement('div');
  node.className = `label ${S.PADS.some((p) => p.id === id) && S.usesDust(id) ? 'magic' : ''}`;
  $('labels').append(node);
  labels[id] = { node, x, y, z, text: '' };
}
S.PADS.forEach((p) => label(p.id, p.x, 0.2, p.z + 0.4));
label('chai', S.SPOTS.chai.x, 0.3, S.SPOTS.chai.z - 1.8);
label('fish', S.SPOTS.fish.x, 0.3, S.SPOTS.fish.z + 1.7);
label('drop', S.DROP.x, 0.2, S.DROP.z + 2.6);
label('full', 0, 0, 0);

function labelText(id) {
  if (id === 'chai') return [g.chai > 0 ? `Chai power ${Math.ceil(g.chai)}s` : g.chaiWait > 0 ? `Kettle on… ${Math.ceil(g.chaiWait)}s` : 'Chai: work faster'];
  if (id === 'fish') return [g.fish > 0 ? 'Wait for it…' : 'Stand still to fish'];
  if (id === 'drop') return ['Tower blocks here'];
  if (id === 'full') return [g.stack.length ? `${g.stack.length}/${S.capacity(g)}${g.stack.length >= S.capacity(g) ? ' Belly full!' : ''}` : ''];
  const cost = S.costOf(g, id);
  const [name, note] = id === 'tool' ? [S.TOOLS[g.levels.tool + 1]?.name ?? 'Tools', () => 'dig harder'] : NAMES[id];
  if (cost === null) return [name, 'all bought'];
  return [name, note(), `${cost - (g.paid[id] ?? 0)} ${S.usesDust(id) ? 'dust' : 'coins'}`];
}

function drawLabels() {
  for (const [id, l] of Object.entries(labels)) {
    if (id === 'full') Object.assign(l, { x: g.uncle.x, y: 3.1 + g.uncle.y, z: g.uncle.z });
    const at = onScreen(l.x, l.y, l.z);
    l.node.hidden = !at.seen || !playing;
    if (l.node.hidden) continue;
    l.node.style.transform = `translate(-50%, 0) translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
    const lines = labelText(id);
    const text = lines.join('|');
    if (text !== l.text) {
      l.text = text;
      l.node.replaceChildren(...lines.map((t, i) => Object.assign(document.createElement(i ? 'span' : 'b'), { textContent: t })));
      l.node.classList.toggle('empty', !text);
      l.node.classList.toggle('alarm', id === 'full' && g.stack.length >= S.capacity(g));
    }
    if (padDiscs[id]) l.node.classList.toggle('can', S.costOf(g, id) !== null && (S.usesDust(id) ? g.dust : g.coins) >= S.costOf(g, id) - (g.paid[id] ?? 0));
  }
}

// ---------- Input ----------
const keys = new Set();
let slamNow = false, hexNow = false, drag = null;
addEventListener('keydown', (e) => {
  if (!playing || e.metaKey || e.ctrlKey) return;
  if (e.code === 'Space') { slamNow = true; e.preventDefault(); }
  if (e.code === 'KeyE') hexNow = true;
  if (e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); drag = null; });
$('view').addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; $('view').setPointerCapture(e.pointerId); });
$('view').addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId) { drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y; } });
for (const end of ['pointerup', 'pointercancel']) $('view').addEventListener(end, (e) => { if (drag?.id === e.pointerId) drag = null; });
$('slam').onclick = () => { slamNow = true; $('slam').blur(); };
$('hex').onclick = () => { hexNow = true; $('hex').blur(); };

function input() {
  const down = (...codes) => codes.some((c) => keys.has(c));
  let x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft');
  let z = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp');
  $('stick').hidden = !drag;
  if (drag) {
    const d = Math.hypot(drag.dx, drag.dy);
    const m = Math.min(1, d / 55);
    if (d > 6) { x = (drag.dx / d) * m; z = (drag.dy / d) * m; }
    $('stick').style.translate = `${drag.x}px ${drag.y}px`;
    $('stick').firstElementChild.style.translate = `${d ? (drag.dx / d) * m * 40 : 0}px ${d ? (drag.dy / d) * m * 40 : 0}px`;
  } else {
    const d = Math.hypot(x, z);
    if (d > 1) { x /= d; z /= d; }
  }
  const out = { x, z, slam: slamNow, hex: hexNow };
  slamNow = hexNow = false;
  return out;
}

// ---------- Things that happen ----------
let shake = 0, jiggle = 0, jiggleV = 0, combo = 0, comboAt = 0, swingAt = -9, hand = 0;
const HIT = { 0: ['dig1', 'dig2'], 1: ['stone1', 'stone2'], 2: ['metal'], 3: ['glass'], 4: ['glass'] };
function react(e) {
  switch (e.type) {
    case 'swing':
      swingAt = clock;
      sound(g.levels.tool === 3 ? 'pan' : any(HIT[e.kind]), 0.35, 0.9 + Math.random() * 0.25);
      burst(e.x, e.y, e.z, COLORS[e.kind], 3, 2.5);
      break;
    case 'break': burst(e.x, e.y, e.z, COLORS[e.kind], 7); sound(any(HIT[e.kind]), 0.5, 1.1 + Math.random() * 0.3); break;
    case 'helped': case 'pay': if (e.type === 'pay') sound('coin', 0.18, 1.4, 0.06); break;
    case 'pick':
      jiggleV += 2.2;
      sound('pick', 0.45, 0.8 + Math.min(1.2, (e.count / S.capacity(g)) * 1.1));
      if (e.full) { sound('bell', 0.25, 1.5, 1); if (g.time < 60) say('uncle', 'Belly full! To the purple circle.'); }
      break;
    case 'place': {
      if (clock - comboAt > 0.6) combo = 0;
      comboAt = clock;
      combo++;
      flights.push({ ...e, t: 0, long: 0.5 + Math.min(0.5, towerTop() / 60) });
      towerMesh.count = Math.max(towerMesh.count, e.index + 1);
      towerMesh.setMatrixAt(e.index, HIDDEN);
      if (e.byUncle) { jiggleV -= 1.2; sound('place', 0.5, 0.75 + Math.min(1.4, combo * 0.035), 0.035); }
      break;
    }
    case 'coins': pending += e.amount; if (e.y !== 2) { float(`+${e.amount}`, e.x, e.y, e.z, 'big'); pending -= e.amount; } break;
    case 'dust': float('+1 dust', e.x, 3.4, e.z, 'magic'); sound('bust', 0.3, 1.5); break;
    case 'upgrade':
      sound('buy', 0.7); sound('bell', 0.35, 1.2);
      burst(e.x, 1, e.z, S.usesDust(e.id) ? 0xc38bff : 0xffd84a, 40, 7);
      float(e.id === 'tool' ? `${S.TOOLS[e.level].name}!` : NAMES[e.id][0], e.x, 3, e.z, 'big');
      if (e.id === 'belly') { jiggleV += 9; say('uncle', any(['One samosa. Fine, six.', 'This is not fat. It is storage.', 'Load me up.'])); }
      if (e.id === 'tool') say('uncle', ['', 'A teaspoon. For a mountain.', 'My own chappal! Now it is serious.', 'Your auntie must not know about this pan.', 'Finally, a sensible tool.', 'Pickaxe! Mind your toes.', 'Tonight, the mountain is roti.', 'That is not my hand.'][e.level]);
      if (e.id === 'villagers') say('child', any(['Wake up, neighbour.', 'Another pair of hands.', 'They said yes. Sort of.']));
      save();
      break;
    case 'jump': sound('jump', 0.5, 0.8); break;
    case 'slam':
      shake = 0.5; jiggleV += 14;
      sound('slam', 0.9, 0.8);
      ring(g.uncle.x, g.uncle.z, e.reach, 0xffffff);
      burst(g.uncle.x, 0.3, g.uncle.z, 0xe6d3a3, 26, 7);
      break;
    case 'hex': sound('gong', 0.8, 0.7); say('child', 'Now. FASTER.'); ring(g.uncle.x, g.uncle.z, 9, 0xb06bff); shake = 0.3; break;
    case 'hexEnd': say('uncle', 'What… what did I just do?'); break;
    case 'ghost': sound('ghost', 0.5, 0.8, 0.5); if (!told.ghost) { told.ghost = 1; say('child', 'You woke something. Sit on it.'); } break;
    case 'bust': told.bust = 1; burst(e.x, 1, e.z, 0xc38bff, 24, 6); float('+1 dust', e.x, 2.5, e.z, 'magic'); sound('bust', 0.6); break;
    case 'spooked': sound('spook', 0.7); shake = 0.4; say('uncle', e.drop ? 'My blocks!' : 'Hai! Get off!'); break;
    case 'chicken': sound('chicken', 0.6, 1.3); burst(e.x, 0.6, e.z, 0xffffff, 14, 4); float('Got you!', e.x, 1.6, e.z); break;
    case 'chai': sound('chai', 0.7); say('uncle', 'Ahhh. Two sugars. I am twenty again.'); break;
    case 'cast': sound('splash', 0.3, 1.4); break;
    case 'caught': sound(e.what === 'boot' ? 'flush' : 'splash', 0.6); float({ dust: 'Something glowing', boot: 'An old boot', fish: 'A fish!', golden: 'GOLDEN FISH!' }[e.what], g.uncle.x, 3.4, g.uncle.z, e.what === 'golden' ? 'big' : ''); break;
    case 'wish': sound('bell', 0.5, 0.8); say('child', `Bring me ${e.size} ${S.KINDS[e.kind].name} blocks. Quickly.`, 4); break;
    case 'wishDone': sound('biggong', 0.5, 1.4); burst(S.DROP.x, 2, S.DROP.z, 0xffd84a, 50, 9); say('child', any(['Acceptable.', 'Good uncle.', 'You are my second favourite uncle.'])); break;
    case 'wishFailed': sound('nope', 0.3); say('child', 'I will remember this.'); break;
    case 'done': finish(); break;
  }
}
const told = {};

const rings = [];
function ring(x, z, size, c) {
  const mesh = new T.Mesh(new T.RingGeometry(0.86, 1, 48), new T.MeshBasicMaterial({ color: c, transparent: true, side: T.DoubleSide }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.15, z);
  scene.add(mesh);
  rings.push({ mesh, size, t: 0 });
}

const towerTop = () => S.towerHeight(g);

// ---------- Drawing one frame ----------
const DAY = [0x8fd3f0, 0xf6b48a, 0x7a5bb5, 0x2b2358].map((c) => new T.Color(c));
const look = new T.Vector3(0, 1, -4);
const HEX_SKY = new T.Color(0x5a1aa8);
let clock = 0, bellySize = 1, faceNow = Math.PI, height = 0;

function draw(dt) {
  const u = g.uncle, r = uncle;
  const hexed = g.hexLeft > 0;
  r.root.position.set(u.x, u.y, u.z);
  faceNow += Math.atan2(Math.sin(u.face - faceNow), Math.cos(u.face - faceNow)) * ease(14, dt);
  r.root.rotation.y = faceNow;

  // The belly is a spring with an uncle attached.
  jiggleV += (-jiggle * 160 - jiggleV * 9) * dt;
  jiggle += jiggleV * dt;
  bellySize = lerp(bellySize, 0.95 + g.levels.belly * 0.075, ease(5, dt));
  r.belly.scale.set(bellySize * (1 - jiggle * 0.25), bellySize * (1 + jiggle * 0.5), bellySize * (1 + jiggle * 0.35));
  const stride = u.moving ? Math.sin(clock * 13) : 0;
  const load = Math.min(1, g.stack.length / 6);
  r.legs[0].rotation.x = stride * 0.8;
  r.legs[1].rotation.x = -stride * 0.8;
  r.body.position.y = Math.abs(stride) * 0.09;
  r.trunk.rotation.z = stride * 0.06;
  r.trunk.rotation.x = -0.12 * load + (u.stun > 0 ? Math.sin(clock * 40) * 0.1 : 0);
  if (u.moving) jiggleV += stride * 0.9 * dt * 60 * 0.12;
  const swing = Math.max(0, 1 - (clock - swingAt) / 0.3);
  r.arms[0].rotation.x = lerp(-stride * 0.8, -1.2, load);
  r.arms[1].rotation.x = swing > 0 ? -2.6 + Math.sin((1 - swing) * Math.PI) * 2.1 : lerp(stride * 0.8, -1.2, load);
  if (u.slam > 0) { r.arms[0].rotation.x = r.arms[1].rotation.x = -2.9; r.root.rotation.x = 0.5; } else r.root.rotation.x = 0;
  r.tools.forEach((t, i) => { t.visible = i === g.levels.tool; });
  r.eyes.forEach((e) => { e.material.color.set(hexed ? 0xd08bff : 0x201418); e.scale.setScalar(hexed ? 1.7 : 1); });

  // Blocks riding on the belly, three wide and two deep, swaying as they go up.
  stackMesh.count = Math.min(g.stack.length, 260);
  const sin = Math.sin(faceNow), cos = Math.cos(faceNow);
  const size = 0.36, reach = 0.42 + bellySize * 0.38;
  for (let i = 0; i < stackMesh.count; i++) {
    const layer = Math.floor(i / 6);
    const sway = layer * layer * 0.004 * (u.moving ? Math.sin(clock * 6.5 - layer * 0.25) * 1.6 + 1 : Math.sin(clock * 2 - layer * 0.2) * 0.4);
    const side = ((i % 3) - 1) * size, out = reach + (Math.floor(i / 3) % 2) * size - sway;
    setBlock(stackMesh, i, g.stack[i], u.x + sin * out + cos * side, u.y + 1.25 + bellySize * 0.32 + layer * size + jiggle * 0.2, u.z + cos * out - sin * side, size, faceNow);
  }
  dirty(stackMesh);

  looseMesh.count = Math.min(g.loose.length, 900);
  for (let i = 0; i < looseMesh.count; i++) { const b = g.loose[i]; const still = b.y <= 0.31; setBlock(looseMesh, i, b.kind, b.x, b.y, b.z, 0.55, still ? 0.4 : b.age * 7, still ? 0 : b.age * 6); }
  dirty(looseMesh);
  syncHill();

  if (flights.length || dt === 0) {
    flights = flights.filter((f) => {
      f.t += dt / f.long;
      const t = Math.min(1, f.t), to = S.towerSlot(f.index);
      setBlock(towerMesh, f.index, f.kind, lerp(f.x, to.x, t), lerp(f.y, to.y, t) + Math.sin(t * Math.PI) * (3 + to.y * 0.15), lerp(f.z, to.z, t), lerp(0.4, S.TOWER.block, t) * (t === 1 ? 1 : 1.1), t * 6.28, (1 - t) * 3);
      if (t === 1) { if (f.byUncle || Math.random() < 0.3) burst(to.x, to.y, to.z, COLORS[f.kind], 3, 2); return false; }
      return true;
    });
    dirty(towerMesh);
  }

  pool(helpers, g.helpers.length, makeVillager);
  g.helpers.forEach((h, i) => {
    const v = helpers[i], s = h.moving ? Math.sin(clock * 11 + i) : 0;
    v.root.position.set(h.x, Math.abs(s) * 0.08, h.z);
    v.root.rotation.y = h.face ?? 0;
    v.legs[0].rotation.x = s * 0.7; v.legs[1].rotation.x = -s * 0.7;
    const arms = h.state === 'work' ? -1.6 + Math.sin(clock * 14 + i) * 0.8 : h.kind !== null ? -2.9 : -1.45; // sleepwalker arms
    v.arms.forEach((a) => { a.rotation.x = arms; });
    if (h.kind !== null && stackMesh.count < 260) setBlock(stackMesh, stackMesh.count++, h.kind, h.x, 2.25, h.z, 0.6, h.face);
  });
  pool(ghosts, g.ghosts.length, makeGhost);
  g.ghosts.forEach((s, i) => {
    ghosts[i].position.set(s.x, Math.sin(clock * 3 + i) * 0.2 + Math.min(0, s.age - 1) * 2, s.z);
    ghosts[i].rotation.y = Math.atan2(u.x - s.x, u.z - s.z);
  });
  pool(chickens, g.chickens.length, makeChicken);
  g.chickens.forEach((c, i) => {
    chickens[i].visible = c.wait <= 0;
    chickens[i].position.set(c.x, Math.abs(Math.sin(clock * 12 + i)) * 0.1, c.z);
    chickens[i].rotation.y = c.a;
  });

  // The child floats in front of the tower and climbs it at the end.
  height = lerp(height, towerTop(), ease(2, dt));
  const cy = ending ? height + 1.2 : Math.min(height + 1.6, 5.2) + Math.sin(clock * 1.6) * 0.25;
  child.root.position.lerp(spot.set(S.TOWER.x + (ending ? 0 : 1.6), cy, S.TOWER.z + (ending ? 0 : 4.6)), ease(ending ? 1.6 : 4, dt));
  child.root.rotation.y = ending ? clock * 0.8 : Math.atan2(u.x - child.root.position.x, u.z - child.root.position.z);
  child.halo.rotation.z = clock;
  child.halo.scale.setScalar(1 + Math.sin(clock * 4) * 0.06 + (hexed ? 0.6 : 0));

  sparks = sparks.filter((s) => { s.life -= dt; s.vy -= 14 * dt; s.x += s.vx * dt; s.y = Math.max(0.05, s.y + s.vy * dt); s.z += s.vz * dt; return s.life > 0; });
  bits.count = sparks.length;
  sparks.forEach((s, i) => { dummy.position.set(s.x, s.y, s.z); dummy.rotation.set(s.life * 9, s.life * 7, 0); dummy.scale.setScalar(Math.min(1, s.life * 3)); dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix); bits.setColorAt(i, tint.set(s.c)); });
  dirty(bits);
  for (let i = rings.length; i--;) {
    const w = rings[i];
    w.t += dt * 2.6;
    w.mesh.scale.setScalar(Math.max(0.01, w.size * w.t));
    w.mesh.material.opacity = 1 - w.t;
    if (w.t >= 1) { scene.remove(w.mesh); w.mesh.geometry.dispose(); w.mesh.material.dispose(); rings.splice(i, 1); }
  }
  for (const [id, disc] of Object.entries(padDiscs)) disc.scale.setScalar(Math.max(0.001, Math.sqrt((g.paid[id] ?? 0) / (S.costOf(g, id) ?? 1))));
  clouds.forEach((c, i) => { c.position.x += dt * (0.3 + (i % 3) * 0.15); if (c.position.x > 90) c.position.x = -90; });

  // The day fades as the tower rises.
  const progress = g.tower.length / g.total;
  const at = Math.min(2.999, progress * 3);
  scene.background.copy(DAY[Math.floor(at)]).lerp(DAY[Math.floor(at) + 1], at % 1);
  if (hexed) scene.background.lerp(HEX_SKY, 0.7);
  scene.fog.color.copy(scene.background);
  sky.intensity = lerp(1.7, 1.25, progress);
  sky.color.set(hexed ? 0xd9b3ff : 0xffffff);
  sun.intensity = lerp(2.4, 1.3, progress);
  sun.position.set(u.x + 16, 34, u.z + 20);
  sun.target.position.set(u.x, 0, u.z - 4);

  // Near the tower the camera leans back to show how tall it has become.
  const proud = !ending && Math.hypot(u.x - S.DROP.x, u.z - S.DROP.z) < 4.5 ? Math.min(1, height / 12) : 0;
  const portrait = Math.max(1, 1.15 / camera.aspect);
  const back = (15.5 + proud * Math.min(15, height * 0.8) + Math.min(4, g.stack.length * 0.06)) * portrait;
  const up = (13.5 - proud * 6) * portrait;
  if (ending) {
    const a = clock * 0.25;
    goalCam.set(S.TOWER.x + Math.sin(a) * 22, height + 6, S.TOWER.z + Math.cos(a) * 22);
    goalLook.set(S.TOWER.x, height - 3, S.TOWER.z);
  } else {
    goalCam.set(u.x + proud * 3, up, u.z + back);
    goalLook.set(u.x - proud * 2, 1 + proud * Math.min(5.5, height * 0.4), u.z - 3.5);
  }
  if (!playing && !ending) { // title: meet the uncle, with his problem behind him
    goalCam.set(u.x + 0.6, 2.6, u.z + 6.6 * Math.min(1.5, portrait));
    goalLook.set(u.x + 1.1, 0.75 - (portrait - 1) * 0.6, u.z);
  }
  camera.position.lerp(goalCam, dt === 0 ? 1 : ease(ending ? 1.2 : 4.5, dt));
  look.lerp(goalLook, dt === 0 ? 1 : ease(ending ? 1.5 : 4.5, dt));
  camera.lookAt(look);
  shake = Math.max(0, shake - dt * 1.6);
  if (!calm) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
  renderer.render(scene, camera);

  if (pending && clock - pendingAt > 0.16) { float(`+${pending}`, S.DROP.x, 2.6, S.DROP.z); pending = 0; pendingAt = clock; }
  drawLabels();
  drawBubble();
}
const goalCam = new T.Vector3(), goalLook = new T.Vector3();

function drawBubble() {
  const b = $('bubble');
  if (clock > speech.until) b.classList.remove('show');
  if (!playing) return;
  if (clock > speech.next) say(...(Math.random() < 0.55 ? ['child', any(LINES.child)] : ['uncle', any(LINES.uncle)]));
  if (!b.classList.contains('show')) return;
  const p = speech.who === 'child' ? child.root.position : uncle.root.position;
  const at = onScreen(p.x, p.y + (speech.who === 'child' ? 3 : 4), p.z);
  const half = b.offsetWidth / 2 + 10;
  b.style.left = `${Math.max(half, Math.min(innerWidth - half, at.x))}px`;
  b.style.top = `${Math.max(120, Math.min(innerHeight - 170, at.y))}px`;
}

// ---------- Numbers on screen ----------
function hint() {
  if (!told.bust && g.hexLeft === 0 && g.ghosts.some((s) => s.age > 1)) return 'A spirit! Belly slam it before it touches you.';
  if (g.hex >= g.hexNeed) return 'Black magic is ready. Press Hex near the mountain!';
  if (g.stack.length >= S.capacity(g)) return 'Belly full. Carry the blocks to the purple circle.';
  const next = S.PADS.map((p) => ({ id: p.id, cost: S.costOf(g, p.id) })).filter((p) => p.cost !== null && (S.usesDust(p.id) ? g.dust : g.coins) >= p.cost - (g.paid[p.id] ?? 0));
  if (next.length && g.stack.length < S.capacity(g) / 2) { const { id } = next.sort((a, b) => a.cost - b.cost)[0]; return `You can afford: ${labelText(id)[0]}. Stand on its circle.`; }
  if (g.tower.length < 3) return 'Walk up to the mountain. Uncle will do the rest.';
  if (g.columns.every((c) => !c.length)) return 'The mountain is gone! Bring the last blocks.';
  return '';
}
let hudAt = 0;
function hud() {
  if (clock - hudAt < 0.1) return;
  hudAt = clock;
  $('height').textContent = `Tower ${towerTop().toFixed(1)} m`;
  $('progress').style.width = `${(100 * g.tower.length) / g.total}%`;
  $('left').textContent = `${g.total - g.tower.length} blocks to go`;
  $('coins').textContent = `${Math.floor(g.coins)} coins`;
  $('dust').textContent = `${g.dust} dust`;
  $('dust').hidden = !g.dust && !g.levels.slam && !g.levels.levitate && !g.levels.hex;
  const w = g.wish;
  $('wish').hidden = !w;
  if (w) $('wish').textContent = `The child wants ${w.left} more ${S.KINDS[w.kind].name}: ${Math.ceil(w.time)}s`;
  const text = hint();
  if ($('goal').textContent !== text) $('goal').textContent = text;
  $('goal').hidden = !text;
  $('slam').style.setProperty('--ready', 1 - g.uncle.wait / 3.5);
  $('hex').style.setProperty('--ready', g.hexLeft > 0 ? g.hexLeft / S.stat(g, 'hex') : g.hex / g.hexNeed);
  $('hex').classList.toggle('ready', g.hex >= g.hexNeed);
  document.body.classList.toggle('hexing', g.hexLeft > 0);
}

// ---------- Starting, saving, ending ----------
let playing = false, ending = false, savedAt = 0;
function save() {
  if (!playing || ending) return;
  try { localStorage.setItem(SAVE, JSON.stringify({ ...g, events: [] })); } catch { /* no storage: the run just isn't kept */ }
}
function load() {
  try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; }
}
function begin(state) {
  g = state;
  ending = false;
  pending = 0;
  sparks = [];
  height = towerTop();
  faceNow = g.uncle.face;
  buildBlocks();
  looseMesh.count = stackMesh.count = 0;
}
function play() {
  startSound();
  $('card').hidden = true;
  $('hud').hidden = false;
  playing = true;
  if (g.time === 0) say('child', g.loop ? 'Again. Taller.' : 'Uncle. You want to build me a tower.', 4);
}
const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function finish() {
  ending = true;
  sound('biggong', 1, 0.7);
  $('hud').hidden = true;
  try { localStorage.removeItem(SAVE); } catch { /* nothing saved */ }
  say('child', 'It is perfect.', 4);
  const { time, total, caught, loop } = g;
  setTimeout(() => { say('child', 'Now put it back.', 5); sound('flush', 0.6); }, 5500);
  setTimeout(() => {
    playing = false;
    $('card').querySelector('h1').textContent = 'Now put it back.';
    $('story').textContent = `You moved a whole mountain, ${total} blocks, in ${clockText(time)}${caught ? `, and bothered ${caught} chickens` : ''}. The child has decided it looked better before.`;
    $('keys').textContent = 'The next mountain is tougher, but you dig harder and earn more.';
    const again = Object.assign(document.createElement('button'), { type: 'button', textContent: 'One more tower' });
    again.onclick = () => { begin(S.newGame(Date.now() | 0, loop + 1)); play(); };
    $('buttons').replaceChildren(again);
    $('card').hidden = false;
    again.focus();
  }, 10500);
}

$('mute').onclick = () => { setMuted(!muted); $('mute').textContent = muted ? 'Sound off' : 'Sound on'; $('mute').blur(); };
let sure = 0;
$('reset').onclick = () => {
  if (clock - sure > 3) { sure = clock; $('reset').textContent = 'Really?'; setTimeout(() => { $('reset').textContent = 'Start over'; }, 3000); return; }
  $('reset').textContent = 'Start over';
  $('reset').blur();
  begin(S.newGame(Date.now() | 0));
  say('child', 'Uncle. You want to build me a tower.', 4);
};
addEventListener('visibilitychange', save);
addEventListener('pagehide', save);

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const saved = load();
begin(saved?.columns && !saved.done ? saved : S.newGame(Date.now() | 0));
draw(0);
let before = 0, owed = 0;
const STEP = 1 / 60;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  clock += dt;
  if (playing && !ending) {
    owed += dt;
    while (owed >= STEP && !ending) { owed -= STEP; S.step(g, input(), STEP).forEach(react); }
    hud();
    if (clock - savedAt > 5) { savedAt = clock; save(); }
  }
  draw(dt);
});
Promise.allSettled(loads).then((all) => {
  all.filter((r) => r.status === 'rejected').forEach((r) => console.error(r.reason));
  $('start').disabled = false;
  $('start').textContent = saved ? 'Carry on' : 'Fine, I will help';
  $('start').onclick = play;
  $('start').focus();
});
window.uncle = { get g() { return g; }, begin, sim: S }; // for tests and the curious

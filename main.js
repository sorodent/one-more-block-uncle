import * as T from './vendor/three.js';
import * as W from './world.js';
import { blocks, dirty, HIDDEN, setBlock } from './blocks.js';
import { FRAMES, makeChicken, makeChild, makeGoat, makeProp, makeShadow, makeUncle, makeVillager } from './people.js';
import { beginSprites, endSprites, shadow } from './sprites.js';
import { drawClerk, drawSpirit, spooks } from './spooks.js';
import { picture } from './tiles.js';
import { band, chime, fanfare, getLevel, materialSound, setLevel, sound, startSound } from './sound.js';
import * as V from './voice.js';
import { LINES } from './lines.js';
import { asking, headHome, PERK, QUESTS } from './quests.js';
import * as S from './sim.js';

const { scene, camera } = W;
const $ = (id) => document.getElementById(id);
const COLORS = [0x9a6a40, 0xaab6c6, 0xffc531, 0x5fe9e2, 0x9a3cf0, 0x6fbf45, 0x8a6040, 0x5cbdf2, 0xffffff, 0xff7a1c, 0xcdeffc];
const SAVE = 'uncle-save-4';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const any = (list) => list[Math.floor(Math.random() * list.length)];
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- Circles on the ground ----------
const bright = (c, strength = 1.4, opacity = 1) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(strength), transparent: true, opacity, depthWrite: false });
function circle(x, z, r, c, y = 0.04) {
  const spot = new T.Group();
  const disc = new T.Mesh(new T.CircleGeometry(r, 48), bright(c, 1, 0.45)), edge = new T.Mesh(new T.RingGeometry(r * 0.93, r, 64), bright(c, 1.5)), inner = new T.Mesh(new T.RingGeometry(r * 0.72, r * 0.76, 6), bright(c, 1.5, 0.8));
  [disc, edge, inner].forEach((m, i) => { m.position.z = i * 0.012; m.renderOrder = i; spot.add(m); });
  spot.rotation.x = -Math.PI / 2;
  spot.position.set(x, y, z);
  scene.add(spot);
  return Object.assign(spot, { disc, edge, inner });
}
const dropRing = circle(S.DROP.x, S.DROP.z, S.DROP.r, 0xb884ff);
const padRings = Object.fromEntries(S.PADS.map(({ id, x, z }) => [id, circle(x, z, 1.7, S.usesDust(id) ? 0xb06bff : 0x54d98c)]));
circle(S.PEEK.x, S.PEEK.z, S.PEEK.r, 0xffe28a);
circle(S.SPOTS.tea.x, S.SPOTS.tea.z, S.SPOTS.tea.r, 0xffa64d);
circle(S.SPOTS.fish.x, S.SPOTS.fish.z, S.SPOTS.fish.r, 0x4dc3ff, 0.1);

// The whisper stones, each with a light you can see from far away until it has been read.
const stones = S.STONES.map(({ x, z }, i) => {
  const rock = new T.Mesh(new T.CylinderGeometry(0.42, 0.72, 2.7, 6, 3), W.toon({ color: 0x8f9bb5 }));
  const p = rock.geometry.attributes.position;
  for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (1 + Math.sin(k * 7 + i) * 0.08), p.getY(k), p.getZ(k) * (1 + Math.cos(k * 5 + i) * 0.08));
  rock.geometry = rock.geometry.toNonIndexed(); // hard edges
  rock.geometry.computeVertexNormals();
  rock.position.set(x, 1.2, z);
  rock.rotation.set(0.06, i, 0.05);
  rock.castShadow = true;
  const runes = [0.55, 0.1, -0.35].map((y, k) => { const r = new T.Mesh(new T.TorusGeometry(0.13 + k * 0.03, 0.03, 4, 5 + k), bright(0x7ff0ff, 2)); r.position.set(0, y, 0.62); rock.add(r); return r; });
  rock.rotation.y = 0;
  const beam = new T.Mesh(new T.CylinderGeometry(0.35, 0.6, 34, 12, 1, true).translate(0, 17, 0), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'varying float h; varying float away; void main() { h = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); away = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float h; varying float away; void main() { gl_FragColor = vec4(0.35, 0.9, 1.2, pow(1.0 - h, 2.0) * 0.55 * smoothstep(5.0, 14.0, away)); }',
  }));
  beam.position.set(x, 0, z);
  scene.add(rock, beam);
  return { rock, beam, runes };
});

// ---------- Blocks ----------
const dummy = new T.Object3D(), tint = new T.Color();
const turf = new T.InstancedMesh(new T.BoxGeometry(1.05, 0.2, 1.05), W.patch(W.toon({})), S.COLUMNS.length); // grass on top of untouched ground
turf.frustumCulled = false;
turf.receiveShadow = true;
scene.add(turf);
const TURF = [[0x86c24c, 0x9fce58], null, null, [0xd8b04a, 0xe6c465], null, [0x5b4a4a, 0x75605c], [0x5a7fb0, 0x7a74c4]]; // one for each hill

const NEIGHBOURS = S.COLUMNS.map((c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => S.COLUMNS.findIndex((o) => o.x === c.x + x && o.z === c.z + z)));

let hillMesh, towerMesh, standing;
const looseMesh = blocks(900);
const stackMesh = blocks(420);
let g, flights = [];

function buildBlocks() {
  for (const old of [hillMesh, towerMesh]) if (old) { scene.remove(old); old.dispose(); }
  hillMesh = blocks(g.total);
  towerMesh = blocks(g.total);
  S.COLUMNS.forEach((at, c) => { const pair = TURF[at.hill] ?? [0, 0]; turf.setColorAt(c, tint.set(pair[0]).lerp(new T.Color(pair[1]), ((c * 7919) % 13) / 13)); });
  standing = -1;
  syncHill();
  flights = [];
  g.tower.forEach((kind, i) => { const at = S.towerSlot(i); setBlock(towerMesh, i, kind, at.x, at.y, at.z, S.TOWER.block, at.turn); });
  towerMesh.count = g.tower.length;
  dirty(towerMesh);
}

function syncHill() { // draws only the blocks with a side showing
  const left = g.columns.reduce((n, c) => n + c.length, 0);
  if (left === standing) return;
  standing = left;
  let n = 0;
  const heights = g.columns.map((c) => c.length);
  g.columns.forEach((column, c) => {
    const at = S.COLUMNS[c], open = Math.min(...NEIGHBOURS[c].map((o) => (o < 0 ? 0 : heights[o])));
    for (let y = Math.min(open, column.length - 1); y >= 0 && y < column.length; y++) setBlock(hillMesh, n++, column[y].kind, at.x, y + 0.5, at.z, 1, 0, 0, c * 31 + y);
    dummy.position.set(at.x, column.length + 0.02, at.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(TURF[at.hill] && column.length && column.length === g.tops[c] ? 1 : 0); dummy.updateMatrix();
    turf.setMatrixAt(c, dummy.matrix);
  });
  hillMesh.count = n;
  dirty(hillMesh);
  dirty(turf);
}

// ---------- People ----------
// Sprites, not models: see sprites.js. `kid` is where the boy is, `you` where the uncle is.
const uncle = makeUncle(), child = makeChild(), kid = new T.Vector3(S.TOWER.x, 5, S.TOWER.z + 6), you = new T.Vector3();
const crewmates = [], porters = [], shades = [], chickens = [];
const pool = (list, count, make) => { while (list.length < count) list.push(make(list.length)); };
const beat = (fps, off = 0) => Math.floor(clock * fps + off); // everything moves in held drawings, never smoothly
const rod = new T.Mesh(new T.CylinderGeometry(0.02, 0.05, 2.6, 6).translate(0, 1.3, 0), W.toon({ color: 0x8a5a30 }));
const bobber = new T.Mesh(new T.SphereGeometry(0.16, 12, 8), W.toon({ color: 0xff5a3c }));
const string = new T.Line(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(new Float32Array(6), 3)), new T.LineBasicMaterial({ color: 0xffffff }));
string.frustumCulled = false;
scene.add(rod, bobber, string);
const BOB = (() => { const a = Math.atan2(S.LAKE.x - S.SPOTS.fish.x, S.LAKE.z - S.SPOTS.fish.z); return { x: S.SPOTS.fish.x + Math.sin(a) * 6.5, z: S.SPOTS.fish.z + Math.cos(a) * 6.5 }; })();

// Side quests: the person asking, whatever they have lost, and a cricket set.
const givers = QUESTS.map((q, i) => { circle(q.x, q.z, 1.5, 0xffd23f); return makeVillager([0, 5, 2, 4, 3, 1, 5, 4, 3, 0, 1, 4][i] + (i % 2) * 6, 'giver', true); });
const calls = QUESTS.map((q) => { const m = new T.Group(); for (const [y, h] of [[0.55, 0.62], [0, 0.2]]) { const b = new T.Mesh(new T.BoxGeometry(0.2, h, 0.2), bright(0xffd23f, 1.5)); b.position.y = y; m.add(b); } m.position.set(q.x, 3.1, q.z); scene.add(m); return m; });
const props = {}; // made the first time they are needed
const prop = (kind, k = 0) => (props[kind + k] ??= makeProp(kind));
const goat = makeGoat(), porterGoat = makeGoat(), captain = makeChicken('captain'), lost = makeShadow();
const tail = { x: 0, z: 0, yaw: 0, run: false }, hen = { x: 0, z: 0, yaw: 0 }; // whoever is following the uncle
function follow(it, to, gap, speed, dt) {
  const d = far(it, to);
  it.yaw = Math.atan2(to.x - it.x, to.z - it.z);
  it.run = d > gap;
  if (d > 30) { it.x = to.x; it.z = to.z + gap; } else if (it.run) { it.x += Math.sin(it.yaw) * Math.min(d - gap, speed * dt); it.z += Math.cos(it.yaw) * Math.min(d - gap, speed * dt); }
}

// The child's magic: threads from both hands to the blocks in the air, and the ring that cuts them square.
const threads = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(new Float32Array(16 * 6), 3)), new T.LineBasicMaterial({ color: new T.Color(0xb06bff).multiplyScalar(2), transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false }));
threads.frustumCulled = false;
const CUTTER = { x: S.DROP.x, y: 5.6, z: S.DROP.z - 0.4 };
const saw = new T.Group();
for (const [r, sides, w] of [[1.7, 48, 0.05], [1.45, 4, 0.05], [1.45, 4, 0.05], [2.05, 8, 0.04]]) { const m = new T.Mesh(new T.RingGeometry(r - w, r + w, sides), bright(0xc38bff, 1.8, 0.9)); m.material.side = T.DoubleSide; saw.add(m); }
saw.children[2].rotation.z = Math.PI / 4;
saw.position.set(CUTTER.x, CUTTER.y, CUTTER.z);
scene.add(threads, saw);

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
let speech = { until: 0, who: null, next: 14, at: null };
let chatter = 0;
function say(who, group, { at = null, seconds, text = any(LINES[who][group]), note = '', variant = 0, volume = 1, bubble = true } = {}) {
  const long = seconds ?? 2 + text.length * 0.05;
  $('bubble').replaceChildren(text, ...(note ? [Object.assign(document.createElement('small'), { textContent: note })] : []));
  $('bubble').className = bubble ? `${who} show` : who; // no bubble when the words are already on screen
  speech = { until: clock + long, who, at, next: clock + long + 10 + Math.random() * 10 };
  const from = at ?? (who === 'child' ? kid : you);
  V.speak(text, who, { variant, volume, pan: (from.x - camera.position.x) / 25 });
}

// ---------- Labels on the ground ----------
const PAD = {
  tool: () => [S.TOOLS[g.levels.tool + 1]?.name ?? 'Tools', `digs ${times(S.TOOLS[g.levels.tool + 1]?.power / S.TOOLS[g.levels.tool].power)} as hard`],
  belly: () => ['Samosas', `carry ${S.stat(g, 'belly')} → ${S.nextStat(g, 'belly')} blocks`],
  shoes: () => [S.RIDES[g.levels.shoes + 1] ?? S.RIDES[g.levels.shoes], `${Math.round((S.nextStat(g, 'shoes') / S.stat(g, 'shoes') - 1) * 100)}% faster`],
  crew: () => ['Lunch for the crew', `everyone digs ${times(1.75)} as fast and carries more`],
  porter: () => ['A carrying partner', `one neighbour takes ${S.portLoad(g)} blocks at a time off your belly`],
  hands: () => ['Pact of Hands', `lasts ${S.stat(g, 'hands')} → ${S.nextStat(g, 'hands')} seconds`],
  wind: () => ['Pact of Wind', g.levels.wind ? 'stronger wind' : 'new: blocks fly to the tower'],
  many: () => ['Pact of Many', g.levels.many ? 'more shadows' : 'new: shadow uncles dig beside you'],
  slam: () => ['Mightier belly', 'slam wider and harder'],
  debt: () => ['Pay your debt', g.debt ? `${g.debt} of 3 owed` : 'nothing owed'],
};
const times = (n) => (n >= 1.95 && n <= 2.35 ? 'twice' : `${n.toFixed(1)} times`);
const money = (id) => `${S.costOf(g, id)} ${S.usesDust(id) ? 'dust' : 'coins'}`;
const labels = {};
function label(id, x, y, z, reach = 26) {
  const node = document.createElement('div');
  node.className = `label ${padRings[id] && S.usesDust(id) ? 'magic' : ''}`;
  $('labels').append(node);
  labels[id] = { node, x, y, z, reach, text: '' };
}
S.PADS.forEach((p) => label(p.id, p.x, 0.2, p.z + 0.5, 19));
label('tea', S.SPOTS.tea.x, 0.3, S.SPOTS.tea.z - 1.6);
label('fish', S.SPOTS.fish.x, 0.3, S.SPOTS.fish.z + 1.6);
label('drop', S.DROP.x, 0.2, S.DROP.z + 2.8);
label('peek', S.PEEK.x, 0.3, S.PEEK.z + 1.2, 12);
QUESTS.forEach((q, i) => label(`quest${i}`, q.x, 0.2, q.z + 1.3, 20));
label('full', 0, 0, 0, 999);
label('bite', BOB.x, 1.6, BOB.z, 999);
label('collector', 0, 0, 0, 999);

function labelText(id) {
  if (id === 'tea') return ['Tea house', 'pick one of three teas'];
  if (id === 'fish') return ['Fishing spot', `${g.book.filter((n) => n).length} of ${S.FISH.length} fish found`];
  if (id === 'peek') return ['Peek inside', 'how high is it?'];
  if (id.startsWith('quest')) { const i = +id.slice(5); return g.quest?.i === i && !headHome(g) ? [''] : asking(g, i) ? [QUESTS[i].who, QUESTS[i].title] : [QUESTS[i].who]; }
  if (id === 'drop') return ['Tower blocks here'];
  if (id === 'bite') return [g.line?.bite ? '!' : ''];
  if (id === 'collector') return [g.collector ? `The Collector ${'♥'.repeat(g.collector.hp)}` : ''];
  if (id === 'full') return [g.stack.length ? `${g.stack.length}/${S.capacity(g)}${g.stack.length >= S.capacity(g) ? ' Belly full!' : ''}` : ''];
  const [name] = PAD[id]();
  return S.costOf(g, id) === null ? [name, id === 'debt' ? 'nothing owed' : 'all bought'] : [name, money(id)];
}

function drawLabels() {
  for (const [id, l] of Object.entries(labels)) {
    if (id === 'full') Object.assign(l, { x: g.uncle.x, y: 3.3 + g.uncle.y, z: g.uncle.z });
    if (id === 'collector' && g.collector) Object.assign(l, { x: g.collector.x, y: 6, z: g.collector.z });
    const at = onScreen(l.x, l.y, l.z), lines = labelText(id);
    l.node.hidden = !at.seen || !playing || !lines[0] || far(l, g.uncle) > l.reach || (g.offer?.id === id) || g.offer?.type === id;
    if (l.node.hidden) continue;
    l.node.style.transform = `translate(-50%, 0) translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
    const text = lines.join('|');
    if (text !== l.text) {
      l.text = text;
      l.node.replaceChildren(...lines.map((t, i) => Object.assign(document.createElement(i ? 'span' : 'b'), { textContent: t })));
      l.node.classList.toggle('alarm', id === 'bite' || id === 'collector' || (id === 'full' && g.stack.length >= S.capacity(g)));
    }
    if (padRings[id]) l.node.classList.toggle('can', S.canBuy(g, id));
  }
}

// What the uncle can do where he is standing. Nothing is bought without pressing the button.
let offered = '';
function drawOffer() {
  const o = g.offer, box = $('offer');
  let title = '', note = '', prize = '', buttons = [];
  if (o?.type === 'buy') {
    [title, note] = PAD[o.id]();
    const short = S.costOf(g, o.id) - (S.usesDust(o.id) ? g.dust : g.coins);
    buttons = [[short > 0 ? `${Math.ceil(short)} ${S.usesDust(o.id) ? 'dust' : 'coins'} short` : o.id === 'debt' ? 'Pay' : 'Buy', money(o.id), short > 0]];
  } else if (o?.type === 'tea') {
    title = 'Tea house';
    const price = S.teaPrice(g);
    note = g.teaLeft > 0 ? `${S.TEAS[g.tea].name}: ${Math.ceil(g.teaLeft)}s left` : price ? `One minute each, ${price} coins` : 'One minute each. First cup is free.';
    buttons = S.TEAS.map((t, i) => [t.name, `${i + 1}: ${t.note}`, g.coins < price]);
  } else if (o?.type === 'fish') {
    title = 'Fishing spot';
    note = !g.line ? 'Cast, wait for the !, then reel in at once.' : g.line.bite ? 'NOW!' : 'Wait for it…';
    buttons = [[!g.line ? 'Cast' : 'Reel in', 'F', false]];
  } else if (o?.type === 'peek') {
    title = 'A little window';
    note = 'You could put your head in and look up.';
    buttons = [['Peek', 'F', false]];
  } else if (o?.type === 'quest') {
    const q = QUESTS[o.i];
    title = `${q.who}: ${q.title}`;
    note = `${q.text}${q.time ? ` (${q.time} seconds, and you can try again.)` : ''}`;
    prize = `${q.perk}. Also ${Math.round(q.pay * (g.levels.tool + 1))} coins${q.dust ? ` and ${q.dust} dust` : ''}.`;
    buttons = [['Help', 'F', false]];
  } else if (o?.type === 'bat') {
    title = `Ball ${Math.min(6, g.quest.ball.k + 1)} of 6`;
    note = 'Swing as the ball reaches you.';
    buttons = [['Swing!', 'F', false]];
  } else if (o?.type === 'stone') {
    title = 'A whisper stone';
    note = 'Something is scratched into it.';
    buttons = [['Listen', 'F', false]];
  }
  const key = JSON.stringify([title, note, prize, buttons]);
  if (key === offered) return;
  offered = key;
  box.hidden = !title;
  box.classList.toggle('now', !!g.line?.bite);
  box.classList.toggle('wordy', o?.type === 'quest');
  box.querySelector('b').textContent = title;
  box.querySelector('span').textContent = note;
  box.querySelector('em').textContent = prize;
  const row = box.querySelector('div');
  while (row.children.length > buttons.length) row.lastChild.remove(); // keep the buttons, so a press is never lost half way
  buttons.forEach(([text, small, off], i) => {
    const b = row.children[i] ?? row.appendChild(Object.assign(document.createElement('button'), { type: 'button', onclick: () => { if (g.offer?.type === 'tea') pickNow = i; else actNow = true; b.blur(); } }));
    b.disabled = off;
    b.replaceChildren(text, Object.assign(document.createElement('small'), { textContent: o.type === 'buy' && !off ? `${small} (F)` : small }));
  });
}

// ---------- Input ----------
const keys = new Set();
let slamNow = false, murmurNow = false, actNow = false, pickNow = -1, drag = null;
addEventListener('keydown', (e) => {
  if (!playing || e.metaKey || e.ctrlKey) return;
  if (document.querySelector('dialog[open]')) return;
  if (peek && e.code !== 'KeyF') { endPeek(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { $('settings').showModal(); return; }
  if (e.code === 'Space') { slamNow = true; e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'KeyE') murmurNow = true;
  if (e.code === 'KeyF' && g.quest?.ball) swungAt = clock;
  if (e.code === 'KeyF' || (e.code === 'Enter' && e.target === document.body)) actNow = true;
  if (/^Digit[123]$/.test(e.code)) pickNow = e.code.at(-1) - 1;
  if (e.code === 'KeyM' || e.code === 'KeyN') openBook();
  if (e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); drag = null; });
$('view').addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; $('view').setPointerCapture(e.pointerId); });
$('view').addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId) { drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y; } });
for (const end of ['pointerup', 'pointercancel']) $('view').addEventListener(end, (e) => { if (drag?.id === e.pointerId) drag = null; });
$('slam').onclick = () => { slamNow = true; $('slam').blur(); };
$('murmur').onclick = () => { murmurNow = true; $('murmur').blur(); };
const PACT = { hands: 'Hands', wind: 'Wind', many: 'Many' };
const pactButtons = S.PACTS.map((id, i) => $('pacts').appendChild(Object.assign(document.createElement('button'), { type: 'button', textContent: `${i + 1} ${PACT[id]}`, onclick: (e) => { if (g.offer?.type !== 'tea') pickNow = i; e.target.blur(); } })));

function input() {
  const down = (...codes) => codes.some((c) => keys.has(c));
  if (peek) { const go = actNow; slamNow = murmurNow = actNow = false; pickNow = -1; if (go && peek.t > 0.8) endPeek(); return { x: 0, z: 0, pick: -1 }; }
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
  const out = { x, z, slam: slamNow, murmur: murmurNow, act: actNow, pick: pickNow };
  slamNow = murmurNow = actNow = false;
  pickNow = -1;
  return out;
}

// ---------- Things that happen ----------
let shake = 0, jiggle = 0, jiggleV = 0, combo = 0, comboAt = 0, swingAt = -9;
const PACT_NOTE = { hands: 'You dig four times as hard and carry three times as much.', wind: 'Blocks are flying to the tower by themselves.', many: 'Shadow uncles are digging. Stay near a hill!' };
let chapterUntil = 0;
const told = {};
const once = (key) => !told[key] && (told[key] = true);
function react(e) {
  const u = g.uncle;
  switch (e.type) {
    case 'swing':
      swingAt = clock;
      if (e.six) { float('SIX!', e.x, e.y + 1.5, e.z, 'big'); sound('place', 0.9, 1.7); shake = 0.2; ring(e.x, e.z, 2.6, 0xffd23f); }
      if (g.levels.tool === 3) sound('pan', 0.25, 0.9 + Math.random() * 0.25); materialSound(e.kind, 0.35);
      burst(e.x, e.y, e.z, COLORS[e.kind], 3, 2.5);
      break;
    case 'break': burst(e.x, e.y, e.z, COLORS[e.kind], 9); materialSound(e.kind, 0.55); shake = Math.max(shake, 0.05); break;
    case 'taken': burst(e.x, 1, e.z, 0xb06bff, 3, 3); materialSound(e.kind, 0.15, 0.08); break;
    case 'pick':
      jiggleV += 2.2;
      sound('pick', 0.45, 0.8 + Math.min(1.2, (e.count / S.capacity(g)) * 1.1));
      if (e.full) { sound('bell', 0.25, 1.5, 1); if (once('full')) say('uncle', 'full'); }
      break;
    case 'handover':
      jiggleV -= 4; sound('pick', 0.5, 0.6);
      float(`${e.count} handed over`, e.x, 2.6, e.z);
      if (once('handover') || Math.random() < 0.1) say('villager', 'carry', { at: { x: e.x, y: 2, z: e.z }, variant: Math.floor(Math.random() * 4), volume: 0.8 });
      break;
    case 'place': {
      flights.push({ ...e, t: 0, spin: (e.index * 7) % 5, long: 1.15 + Math.min(1.5, towerTop() / 55), cut: false, far: far(e, S.DROP) });
      towerMesh.count = Math.max(towerMesh.count, e.index + 1);
      towerMesh.setMatrixAt(e.index, HIDDEN);
      if (e.counts && playing) {
        if (clock - comboAt > 0.7) combo = 0;
        comboAt = clock;
        combo++;
        jiggleV -= 1.2;
        const near = far(u, S.DROP) < 20;
        chime(combo, near ? 0.17 : 0.05);
        if (near) { sound('place', 0.3, 0.75 + Math.min(1.4, combo * 0.035), 0.035); if (combo > 3) showCombo(); }
      } else if (playing && far(u, S.DROP) < 26) chime(e.index % 5, 0.04);
      break;
    }
    case 'woken': if (Math.random() < 0.4 && clock > chatter) { chatter = clock + 20; say('child', 'woken', { note: `${S.NAMES[e.name]} has joined the crew.` }); } break;
    case 'title': fanfare('big'); burst(u.x, 2.5, u.z, 0xffd84a, 50, 9); slip('Promotion', `Worker 47 is now: ${S.TITLES[e.title][1]}`); say('uncle', 'title'); save(); break;
    case 'shift':
      fanfare('good');
      slip(`Shift ${e.shift} is over`, `The tower is ${towerTop().toFixed(0)} m tall. ${e.best ? `Most blocks of all: ${e.best}.` : 'Most blocks of all: you, somehow.'}`, `You are ${ordinal(e.rank)} of ${e.of}${e.up > 0 ? `, up ${e.up}. Small bonus.` : '.'}`);
      if (clock > chatter) say('child', 'shift');
      save();
      break;
    case 'palled': burst(e.x, e.y, e.z, 0x97f0cb, 3, 2.5); materialSound(e.kind, 0.15); break;
    case 'chapter': {
      const c = S.CHAPTERS[e.chapter];
      sound('biggong', 0.5, 0.9); fanfare('big'); cheerUntil = clock + 4;
      $('chapter').replaceChildren(...[`Chapter ${e.chapter + 1}`, c.name, c.text].map((text, i) => Object.assign(document.createElement(i === 1 ? 'b' : 'span'), { textContent: text })));
      $('chapter').className = 'show'; chapterUntil = clock + 8;
      say('child', `chapter${e.chapter}`, { seconds: 7 });
      save();
      break;
    }
    case 'peek': startPeek(); break;
    case 'questStart': { const q = QUESTS[e.i]; sound('bell', 0.5, 1.2); slip(q.title, q.type === 'touch' ? `Follow the marker: ${q.points.length} stop${q.points.length > 1 ? 's' : ''}.` : q.type === 'bat' ? 'Stay on the pitch. Press F as the ball arrives.' : `${q.need} to go.`); break; }
    case 'questStep': {
      chime(e.n * 2, 0.25); sound('bell', e.item === 'bell' ? 0.8 : 0.3, 1 + e.n * 0.08); burst(e.x, 1.4, e.z, 0xffd84a, 26, 6); ring(e.x, e.z, 3, 0xffd23f);
      if (e.item === 'goat' && e.n === 1) say('uncle', 'goat');
      else if (e.item === 'letter') say('uncle', 'letter', { text: LINES.uncle.letter[e.n - 1], seconds: 5 });
      else float(e.item === 'shadow' ? (e.n < e.of ? 'It ran away, giggling' : 'It takes your hand') : `${e.n} of ${e.of}`, e.x, 2.8, e.z, 'big');
      if (g.quest && headHome(g)) slip(QUESTS[g.quest.i].title, `Now go back to ${QUESTS[g.quest.i].who}.`);
      break;
    }
    case 'questDone': {
      const q = QUESTS[e.i], here = far(q, u) < 16;
      fanfare('big'); burst(u.x, 2, u.z, 0xffd84a, 60, 10); cheerUntil = clock + 3;
      slip(q.perk, `From ${q.who}, for keeps.`);
      say('villager', `done${e.i}`, { at: here ? { x: q.x, y: 2, z: q.z } : null, seconds: 7 });
      if (e.i === PERK.shadow) setTimeout(() => say('child', 'shadow', { seconds: 6 }), 7500);
      Object.assign(hen, { x: u.x, z: u.z + 2 });
      save();
      break;
    }
    case 'questFailed': fanfare('bad'); slip('That did not go well', `${e.why} You can ask to try again.`); say('uncle', 'questFailed'); break;
    case 'batted': sound('place', 0.9, 1.7); shake = e.six ? 0.35 : 0.12; hitAt = clock; hitSix = e.six; burst(u.x, 1.5, u.z - 1, 0xffffff, 16, 7); float(e.six ? 'SIX!' : 'Hit!', u.x, 4, u.z, 'big'); if (e.six) { fanfare('good'); say('uncle', 'six'); } break;
    case 'missed': sound('jump', 0.3, 1.5); float('Missed', u.x, 3.4, u.z); if (Math.random() < 0.35) say('uncle', 'miss'); break;
    case 'coins': if (e.y === 2 && far(e, S.DROP) < 1) { pending += e.amount; flyCoins(e); } else float(`+${e.amount}`, e.x, e.y + 0.8, e.z, e.y > 2 ? 'big' : ''); break;
    case 'dust': float(`+${e.amount} dust`, e.x, 3.4, e.z, 'magic'); sound('bust', 0.3, 1.5); break;
    case 'poor': sound('nope', 0.4); if (clock > chatter) { chatter = clock + 6; say('uncle', 'poor'); } break;
    case 'upgrade':
      sound('buy', 0.7); sound('bell', 0.35, 1.2);
      burst(e.x, 1, e.z, S.usesDust(e.id) ? 0xc38bff : 0xffd84a, 40, 7);
      float(e.id === 'tool' ? `${S.TOOLS[e.level].name}!` : e.id === 'shoes' ? `${S.RIDES[e.level]}!` : PAD[e.id]()[0], e.x, 3, e.z, 'big');
      if (e.id === 'belly') { jiggleV += 9; say('uncle', 'belly'); }
      if (e.id === 'tool' || e.id === 'shoes') say('uncle', `${e.id}${e.level}`);
      if (e.id === 'crew' || e.id === 'porter') say('villager', 'thanks');
      save();
      break;
    case 'jump': sound('jump', 0.5, 0.8); break;
    case 'slam':
      landedAt = clock;
      shake = 0.5; jiggleV += 14;
      sound('slam', 0.9, 0.8);
      ring(u.x, u.z, e.reach, 0xffffff);
      burst(u.x, 0.3, u.z, 0xe6d3a3, 26, 7);
      break;
    case 'pact':
      sound('gong', 0.8, 0.7); ring(u.x, u.z, 9, 0xb06bff); shake = 0.3;
      say('child', 'pact', { note: PACT_NOTE[e.pact], seconds: 4.5 });
      break;
    case 'pactEnd': if (e.debt < 3) say('uncle', 'pactEnd', { note: once('debt') ? 'You now owe the Murmur 1 favour. At 3, it sends someone.' : '' }); break;
    case 'collector': sound('biggong', 0.9, 0.5); shake = 0.6; ring(e.x, e.z, 6, 0xffc21a); say('child', 'collector', { note: 'Belly slam it three times. Do not let it touch you.', seconds: 5 }); break;
    case 'struck': sound('gong', 0.6, 1.3); burst(e.x, 3, e.z, 0xffc21a, 30, 8); if (e.hp > 0) say('uncle', 'struck'); break;
    case 'collectorGone': sound('biggong', 0.7, 1.3); burst(e.x, 2, e.z, 0xffd84a, 70, 11); say('child', 'collectorGone', { note: 'Your debt is gone.' }); break;
    case 'collected': sound('spook', 0.6, 0.7); float(`The Collector took ${e.taken} blocks!`, u.x, 4, u.z, 'big'); say('uncle', 'collected'); break;
    case 'settled': sound('buy', 0.7, 0.8); ring(e.x ?? u.x, e.z ?? u.z, 5, 0xb06bff); say('uncle', 'settled'); save(); break;
    case 'ghost': sound('ghost', 0.5, 0.8, 0.5); if (once('ghost')) say('child', 'ghost'); break;
    case 'bust': told.bust = 1; pops.push({ x: e.x, z: e.z, at: clock }); burst(e.x, 1, e.z, 0xc38bff, 24, 6); sound('bust', 0.6); break;
    case 'spooked': sound('spook', 0.7); shake = 0.4; say('uncle', 'spooked'); break;
    case 'chicken': sound('chicken', 0.6, 1.3); burst(e.x, 0.6, e.z, 0xffffff, 14, 4); if (Math.random() < 0.4) say('uncle', 'chicken'); break;
    case 'tea': sound('chai', 0.7); say('uncle', `tea${e.tea}`, { note: `${S.TEAS[e.tea].name}: ${S.TEAS[e.tea].note} for a minute.` }); break;
    case 'teaEnd': float('The tea has worn off', u.x, 3.6, u.z); break;
    case 'cast': sound('splash', 0.3, 1.4); break;
    case 'bite': sound('splash', 0.6, 1.1); sound('bell', 0.4, 1.8); break;
    case 'escaped': sound('nope', 0.3); say('uncle', e.why); break;
    case 'caught': {
      const fish = S.FISH[e.fish];
      sound(e.fish === 0 ? 'flush' : 'splash', 0.7); burst(BOB.x, 0.2, BOB.z, 0xbff4ff, 20, 5);
      float(`${fish.name}!`, u.x, 4.4, u.z, 'big');
      say('uncle', { 0: 'boot', 5: 'golden', 7: 'mayor' }[e.fish] ?? 'fish', { note: e.fresh ? `New in your notebook: ${fish.name}. You now earn 5% more for good.` : '' });
      save();
      break;
    }
    case 'stone': {
      sound('gong', 0.6, 0.5); ring(u.x, u.z, 7, 0x7ff0ff);
      say('murmur', `stone${e.stone}`, { at: { ...S.STONES[e.stone], y: 2.4 }, seconds: 9, note: `Whisper stone ${e.count} of ${S.STONES.length}. It is written in your notebook.` });
      save();
      break;
    }
    case 'wish': sound('bell', 0.5, 0.8); say('child', `wish${e.kind}`); break;
    case 'wishDone': sound('biggong', 0.5, 1.4); burst(S.DROP.x, 2, S.DROP.z, 0xffd84a, 50, 9); fanfare('good'); cheerUntil = clock + 3; say('child', 'wishDone', { note: `You brought ${e.mine} of the ${e.size}.` }); break;
    case 'done': finish(e.truth); break;
  }
}

const ordinal = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
let slipUntil = 0;
function slip(...lines) { // a paper note from the office of the tower
  $('slip').replaceChildren(...lines.map((text, i) => Object.assign(document.createElement(i ? 'span' : 'b'), { textContent: text })));
  $('slip').classList.remove('show'); void $('slip').offsetWidth; $('slip').classList.add('show');
  slipUntil = clock + 5;
}
function showCombo() {
  const box = $('combo');
  box.textContent = `${combo} in a row`;
  box.className = combo > 40 ? 'show hot' : combo > 15 ? 'show warm' : 'show';
  if (!calm) box.animate([{ scale: 1.35 }, { scale: 1 }], { duration: 160, easing: 'ease-out' });
}
let coinAt = 0;
function flyCoins(e) { // coins hop from the tower to the purse
  if (calm || clock - coinAt < 0.045 || document.hidden) return;
  coinAt = clock;
  const from = onScreen(e.x, 2, e.z);
  if (!from.seen) return;
  const to = $('coins').getBoundingClientRect(), coin = document.createElement('i');
  $('floats').append(coin);
  const x = from.x + (Math.random() - 0.5) * 60, y = from.y;
  coin.animate([{ transform: `translate(${x}px, ${y}px) scale(.5)` }, { transform: `translate(${lerp(x, to.x, 0.3)}px, ${y - 130 - Math.random() * 80}px) scale(1.2)`, offset: 0.35 }, { transform: `translate(${to.x + 20}px, ${to.y + 8}px) scale(.7)` }], { duration: 620, easing: 'ease-in' }).onfinish = () => {
    coin.remove(); sound('coin', 0.13, 1.1 + Math.min(0.9, combo * 0.02), 0.03); $('coins').animate([{ scale: 1.22 }, { scale: 1 }], { duration: 110 });
  };
}

// ---------- Looking up the inside of the tower ----------
const TALL = [[4, 'a very proud elephant'], [6, 'a giraffe'], [26, 'the Gateway of India'], [42, 'India Gate'], [56, 'the Leaning Tower of Pisa'], [73, 'the Taj Mahal'], [96, 'Big Ben'], [137, 'the Great Pyramid'], [182, 'the Statue of Unity'], [227, 'the Golden Gate Bridge']];
let peek = null;
const wipe = (dark) => $('wipe').classList.toggle('dark', dark);
function startPeek() {
  peek = { t: 0, said: 0 };
  wipe(true);
  document.body.classList.add('peeking');
  sound('jump', 0.4, 0.6);
}
function endPeek() {
  if (!peek || peek.t > 11) return;
  peek.t = 11;
  wipe(true);
}
const eased = (t) => { const k = Math.max(0, Math.min(1, t)); return k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; };
function peekCamera(dt) {
  const before = peek.t;
  peek.t += dt;
  const t = peek.t, top = towerTop(), { x, z } = S.TOWER;
  if (before < 0.5 && t >= 0.5) { wipe(false); say('child', 'peek'); }
  if (before < 7.2 && t >= 7.2) {
    fanfare('big');
    const beaten = TALL.findLast(([m]) => top > m);
    $('tall').lastChild.textContent = beaten ? `Taller than ${beaten[1]} (${beaten[0]} m)` : 'Shorter than a very proud elephant';
    say('uncle', 'peek');
  }
  if (before < 10.6 && t >= 10.6) wipe(true);
  if (t >= 11.5) { peek = null; wipe(false); document.body.classList.remove('peeking'); camera.up.set(0, 1, 0); camera.position.copy(goalCam); look.copy(goalLook); camera.lookAt(look); return; }
  if (t < 0.45) return;
  const rise = eased((t - 2) / 4.6), y = lerp(1.2, top + 6, rise), out = eased((t - 6) / 2.2), turn = 0.6 + t * 0.32;
  const fx = Math.sin(turn), fz = Math.cos(turn), tip = Math.max(0, Math.min(1, (y - top + 1) / 6)) * (1 - out) + out; // straight up in the shaft, levelling off at the top
  camera.position.set(x - fx * out * 15, y + out * 2.5, z - fz * out * 15);
  camera.up.set(-fx * (1 - tip), tip + 0.0001, -fz * (1 - tip));
  spot.set(fx * tip, (1 - tip) - tip * 0.45, fz * tip).add(camera.position);
  camera.lookAt(spot);
  $('tall').firstChild.textContent = `${Math.min(top, Math.max(0, y)).toFixed(1)} m`;
  if (rise > 0 && rise < 1 && Math.floor(t * 12) !== Math.floor(before * 12)) chime(Math.floor(rise * 14), 0.12);
}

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
const look = new T.Vector3(0, 1, -4);
let clock = 0, bellySize = 1, faceNow = Math.PI, height = 0, riding = 0, effort = 0, sawHot = 0, landedAt = -9, cheerUntil = -9, footfall = -1, pops = [], hitAt = -9, hitSix = false, swungAt = -9;

function draw(dt) {
  const u = g.uncle, spelled = !!g.active, batting = !!g.quest?.ball;
  const foot = Math.max(-0.7, W.ground(u.x, u.z)), since = clock - swingAt;
  riding = lerp(riding, g.levels.shoes >= 3 && u.moving && since > 0.7 && u.slam === 0 ? 1 : 0, ease(9, dt));
  const ride = riding > 0.5, carry = g.stack.length > 0;
  you.set(u.x, u.y + foot, u.z);
  faceNow += Math.atan2(Math.sin(u.face - faceNow), Math.cos(u.face - faceNow)) * ease(14, dt);

  // The belly is a spring with an uncle attached.
  jiggleV += (-jiggle * 160 - jiggleV * 9) * dt;
  jiggle += jiggleV * dt;
  bellySize = lerp(bellySize, 0.95 + g.levels.belly * 0.075, ease(5, dt));
  beginSprites();
  spooks.begin();
  let clip = 'idle', frame = beat(3);
  if (u.slam > 0) { clip = 'jump'; frame = u.slam > 0.48 ? 0 : u.slam > 0.26 ? 1 : 2; }
  else if (clock - landedAt < 0.34) { clip = 'flat'; frame = clock - landedAt < 0.2 ? 0 : 1; }
  else if (u.stun > 0) { clip = 'stun'; frame = beat(9); }
  else if (batting) { clip = 'bat'; frame = clock - swungAt < 0.09 ? 2 : clock - swungAt < 0.3 ? 3 : beat(4) % 2; }
  else if (g.line) { clip = g.line.bite ? 'bite' : 'fish'; frame = beat(g.line.bite ? 11 : 2); }
  else if (ride) { clip = 'ride'; frame = beat(g.levels.shoes === 3 ? 10 : 6); }
  else if (since < 0.62) { clip = 'dig'; frame = since < 0.08 ? 0 : since < 0.22 ? 1 : since < 0.34 ? 2 : 3; }
  else if (u.moving) { clip = 'walk'; frame = beat(10 + g.levels.shoes); }
  else if (!carry && clock % 11 > 9.4) clip = 'watch';
  if (clip === 'walk' && frame !== footfall) { footfall = frame; if (frame % 4 === 1) jiggleV += 1.5; }
  uncle.show(u.x, u.y + foot, u.z, faceNow, clip, frame % FRAMES[clip], {
    tool: g.line || ride || batting ? -1 : g.levels.tool, batting, ride: ride ? (g.levels.shoes > 3 ? 1 : 0) : -1, spelled,
    lift: !carry ? 0.4 : Math.cos(faceNow) > -0.25 ? -0.6 : 1.3, // all of the blocks are in front of him, or all behind
    carry: carry && (clip === 'walk' || clip === 'idle'), belly: Math.round(bellySize * 20) / 20, bounce: Math.round(Math.max(-0.8, Math.min(0.8, jiggle)) * 6) / 6,
  });

  // Blocks riding on the belly, swaying as they go up. Big loads are stacked wider.
  stackMesh.count = Math.min(g.stack.length, 300);
  const sin = Math.sin(faceNow), cos = Math.cos(faceNow), wide = S.capacity(g) > 24 ? 4 : 3, deep = S.capacity(g) > 60 ? 4 : S.capacity(g) > 24 ? 3 : 2;
  const size = 0.36, reach = 0.42 + bellySize * 0.38;
  for (let i = 0; i < stackMesh.count; i++) {
    const layer = Math.floor(i / (wide * deep));
    const sway = layer * layer * 0.004 * (u.moving ? Math.sin(clock * 6.5 - layer * 0.25) * 1.6 + 1 : Math.sin(clock * 2 - layer * 0.2) * 0.4);
    const side = ((i % wide) - (wide - 1) / 2) * size, out = reach + (Math.floor(i / wide) % deep) * size - sway - (ride ? 0.35 : 0);
    setBlock(stackMesh, i, g.stack[i], u.x + sin * out + cos * side, u.y + foot + (ride ? 0.5 : 0) + 1.25 + bellySize * 0.32 + layer * size + jiggle * 0.2, u.z + cos * out - sin * side, size, faceNow);
  }

  looseMesh.count = Math.min(g.loose.length, 900);
  for (let i = 0; i < looseMesh.count; i++) { const b = g.loose[i]; const still = b.y <= 0.31; setBlock(looseMesh, i, b.kind, b.x, b.y, b.z, 0.55, still ? 0.4 : b.age * 7, still ? 0 : b.age * 6); }
  dirty(looseMesh);
  syncHill();

  // Every block is hauled up to the ring, cut square, and spiralled into its place.
  if (flights.length || dt === 0) {
    flights = flights.filter((f) => {
      f.t += dt;
      const to = S.towerSlot(f.index), lift = 0.42 + Math.min(1.2, f.far / 60), a = f.t / lift, hold = 0.16;
      const cx = CUTTER.x + (f.spin - 2) * 0.34, cy = CUTTER.y + ((f.index * 3) % 5 - 2) * 0.22;
      if (a < 1) { // a rough lump, tumbling
        const k = a * a * (3 - 2 * a);
        setBlock(towerMesh, f.index, f.kind, lerp(f.x, cx, k), lerp(f.y, cy, k) + Math.sin(k * Math.PI) * (1 + f.far * 0.12), lerp(f.z, CUTTER.z, k), 0.45 + 0.42 * k, f.t * 9 + f.index, f.t * 7 + f.index);
        return true;
      }
      if (!f.cut) { f.cut = true; sawHot = 1; if (f.counts || f.index % 3 === 0) { burst(cx, cy, CUTTER.z, 0xe2c4ff, 4, 3); burst(cx, cy, CUTTER.z, COLORS[f.kind], 4, 4); } }
      const after = f.t - lift;
      if (after < hold) { setBlock(towerMesh, f.index, f.kind, cx, cy, CUTTER.z, S.TOWER.block, 0, 0, f.index, 1 - after / hold * 0.5); return true; }
      const b = Math.min(1, (after - hold) / f.long), k = b < 0.5 ? 2 * b * b : 1 - (-2 * b + 2) ** 2 / 2;
      const out = Math.hypot(cx - S.TOWER.x, CUTTER.z - S.TOWER.z), from = Math.atan2(cx - S.TOWER.x, CUTTER.z - S.TOWER.z), turns = to.turn - from + Math.PI * 2;
      const angle = from + turns * k, r = lerp(out, S.TOWER.r, Math.max(0, k * 1.6 - 0.6)), last = Math.max(0, (k - 0.85) / 0.15);
      setBlock(towerMesh, f.index, f.kind, S.TOWER.x + Math.sin(angle) * r, lerp(cy, to.y, Math.min(1, k * 1.08)) + (1 - last) * k * 0.9, S.TOWER.z + Math.cos(angle) * r, S.TOWER.block, angle, 0, f.index, Math.max(0, 0.5 - b) + (b > 0.96 ? 0.6 : 0));
      if (b < 1) return true;
      setBlock(towerMesh, f.index, f.kind, to.x, to.y, to.z, S.TOWER.block, to.turn);
      if (f.counts) burst(to.x, to.y, to.z, COLORS[f.kind], 3, 2);
      return false;
    });
    dirty(towerMesh);
  }
  sawHot = Math.max(0, sawHot - dt * 3);
  saw.children.forEach((m, i) => { m.rotation.z += dt * [0.4, 1.6, -1.2, -0.5][i] * (1 + sawHot * 3); m.material.opacity = 0.28 + sawHot * 0.7; });
  saw.scale.setScalar(1 + sawHot * 0.12);

  const loadOn = (h, y, seed) => h.load?.slice(0, 24).forEach((kind, k) => { if (stackMesh.count < 420) setBlock(stackMesh, stackMesh.count++, kind, h.x + ((k % 2) - 0.5) * 0.42, y + Math.floor(k / 4) * 0.4, h.z + ((Math.floor(k / 2) % 2) - 0.5) * 0.42, 0.4); });
  const crew = (list, people, make, busy, look) => {
    pool(people, list.length, make);
    list.forEach((h, i) => {
      const y = Math.max(-0.6, W.ground(h.x, h.z)), doing = busy(h) ? 'pick' : h.moving ? (h.load?.length ? 'haul' : 'shuffle') : 'sleep';
      if (h.goat) { porterGoat.show(h.x, y, h.z, h.face ?? 0, h.moving ? 'run' : 'stand', beat(h.moving ? 9 : 2) % 4); loadOn(h, y + 1.4); return; }
      people[i].show(h.x, y, h.z, h.face ?? 0, doing, doing === 'pick' ? [0, 1, 2, 2][beat(7, i * 1.7) % 4] : beat(doing === 'sleep' ? 1.5 : 7, i * 0.7) % FRAMES[doing], look);
      loadOn(h, y + 2.35);
    });
  };
  crew(g.crew, crewmates, (i) => makeVillager(i, 'digger'), (h) => h.state === 'work');
  crew(g.porters, porters, (i) => makeVillager(i + 3, 'porter'), () => false);
  drawQuests(dt);
  const many = g.active === 'many' ? S.stat(g, 'many') : 0;
  crew(Array.from({ length: many }, (_, i) => { const a = (i / many) * 6.28 + clock * 0.25; return { x: u.x + Math.sin(a) * 3, z: u.z + Math.cos(a) * 3, face: a, moving: false }; }), shades, (i) => makeVillager(i, 'shade'), () => true, { wash: [0.75, 0.3, 1.6, 0.85], shade: 0 });
  dirty(stackMesh);

  const friendly = S.has(g, 'lamps'), scared = u.slam > 0 || clock - landedAt < 0.5;
  W.wood.lit = friendly;
  g.ghosts.forEach((s, i) => {
    const mood = s.calm ? (friendly ? 'happy' : 'calm') : scared && far(s, u) < 5 ? 'scared' : 'cross', up = Math.min(0, s.age - 1) * 2 + 0.35 + (mood === 'happy' ? Math.abs(Math.sin(beat(8, i * 3) * 0.6)) * 0.7 : Math.sin(beat(8, i * 3) * 0.4) * 0.15);
    drawSpirit(mood, beat(mood === 'cross' ? 10 : 7, i * 2.3), s.x, up, s.z, { flip: s.x > u.x });
    if (s.age > 1) shadow(s.x, s.z, 0.6);
  });
  if (g.pal) { const p = g.pal; drawSpirit('pal', beat(8), p.x, 0.75 + Math.sin(beat(8) * 0.45) * 0.18, p.z, { scale: 0.62, flip: p.x > u.x }); shadow(p.x, p.z, 0.35); }
  pops = pops.filter((p) => clock - p.at < 0.5);
  pops.forEach((p) => drawSpirit('pop', Math.floor((clock - p.at) * 12), p.x, 0.4, p.z, { lift: 1.2 }));
  const c = g.collector;
  if (c) {
    drawClerk(c.daze > 0 ? 'dazed' : far(c, u) < 6 ? 'reach' : 'float', beat(8), c.x, -Math.max(0, c.rise) * 2.4 + 0.1, c.z, u.x < c.x);
    if (c.rise <= 0) shadow(c.x, c.z, 1.5);
  }
  if (S.has(g, 'hen')) { follow(hen, { x: u.x + 1.5, z: u.z + 0.7 }, 0.7, S.pace(g) + 1, dt); captain.show(hen.x, Math.max(-0.2, W.ground(hen.x, hen.z)), hen.z, hen.yaw, 'run', hen.run ? beat(12) % 4 : beat(1.5) % 2, { shade: 0.35 }); }
  if (S.has(g, 'kite') && !peek && !ending) prop('kite', 'mine').show(u.x - 1.5 - Math.sin(faceNow) * 0.8, 4.4 + Math.sin(beat(6) * 0.4) * 0.2, u.z - 0.8, 0.4, 'fly', 0, { shade: 0, scale: 0.55 });

  rod.visible = bobber.visible = string.visible = !!g.line;
  if (g.line) {
    const dip = g.line.bite ? -0.18 + Math.sin(clock * 30) * 0.08 : Math.sin(clock * 2.5) * 0.05;
    rod.position.set(u.x + sin * 0.7 + cos * 0.4, 1.7, u.z + cos * 0.7 - sin * 0.4);
    rod.rotation.set(0.9, Math.atan2(BOB.x - u.x, BOB.z - u.z), 0, 'YXZ');
    rod.updateMatrixWorld();
    bobber.position.set(BOB.x, -0.25 + dip, BOB.z);
    const p = string.geometry.attributes.position;
    spot.set(0, 2.6, 0).applyMatrix4(rod.matrixWorld);
    p.setXYZ(0, spot.x, spot.y, spot.z); p.setXYZ(1, BOB.x, dip - 0.1, BOB.z);
    p.needsUpdate = true;
  }
  pool(chickens, g.chickens.length, makeChicken);
  g.chickens.forEach((c, i) => { if (c.wait <= 0) chickens[i].show(c.x, 0, c.z, c.a, 'run', beat(9, i) % 4, { shade: 0.35 }); });

  // The boy does the building. He circles the tower as he works, arms going, a thread on every block in the air.
  height = lerp(height, towerTop(), ease(2, dt));
  const working = flights.length ? 1 : 0;
  effort = lerp(effort, working, ease(5, dt));
  const round = Math.sin(clock * 0.45) * 0.9, atTop = ending || (peek && peek.t > 1);
  const cy = atTop ? height + (ending ? 1.2 : 2.2) + (climbing ? (clock - climbing) ** 2 * 0.5 : 0) : Math.min(height + 1.8, 7.4) + Math.sin(clock * 1.6) * 0.25;
  const away = atTop ? 0 : S.TOWER.r + 1.9;
  kid.lerp(spot.set(S.TOWER.x + Math.sin(round) * away, cy, S.TOWER.z + Math.cos(round) * away), ease(ending ? 1.6 : 4, dt));
  const turn = ending ? clock * 0.8 : peek ? clock * 0.5 : !playing ? Math.atan2(camera.position.x - kid.x, camera.position.z - kid.z) : lerp(Math.atan2(u.x - kid.x, u.z - kid.z), Math.sin(clock * 0.9) * 0.6, effort);
  const act = ending || clock < cheerUntil ? 'cheer' : effort > 0.4 ? 'build' : 'rest';
  child.show(kid.x, kid.y, kid.z, turn, act, beat({ cheer: 7, build: 9, rest: 3 }[act]) % FRAMES[act], { shade: 0 });
  if (S.has(g, 'shadow') && !atTop) shadow(kid.x, kid.z, 1.1); // only once somebody has brought it home
  {
    const p = threads.geometry.attributes.position, near = flights.slice(-14);
    near.forEach((f, i) => { // from his big hands to the blocks in the air
      child.find(child.hands[i % 2], spot);
      p.setXYZ(i * 2, spot.x, spot.y, spot.z);
      const m = towerMesh.instanceMatrix.array, o = f.index * 16;
      p.setXYZ(i * 2 + 1, m[o + 12], m[o + 13], m[o + 14]);
    });
    threads.geometry.setDrawRange(0, near.length * 2);
    p.needsUpdate = true;
  }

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
  for (const [id, r] of Object.entries(padRings)) {
    const can = S.canBuy(g, id);
    r.visible = S.costOf(g, id) !== null;
    r.disc.material.opacity = can ? 0.45 + Math.sin(clock * 4) * 0.15 : 0.16;
    r.inner.rotation.z = clock * (can ? 1.2 : 0.2);
    r.edge.material.opacity = can ? 1 : 0.45;
  }
  dropRing.inner.rotation.z = clock * 0.5;
  dropRing.disc.material.opacity = g.stack.length ? 0.5 + Math.sin(clock * 5) * 0.15 : 0.3;
  stones.forEach(({ beam, runes }, i) => { const read = g.read.includes(i); beam.visible = !read; runes.forEach((r) => { r.material.opacity = read ? 0.35 : 0.75 + Math.sin(clock * 3 + i) * 0.25; }); });

  // Near the tower the camera leans back to show how tall it has become.
  const proud = !ending && far(u, S.DROP) < 5 ? Math.min(1, height / 12) : 0;
  const portrait = Math.max(1, 1.2 / camera.aspect);
  const back = (13.2 + riding * 3 + proud * Math.min(15, height * 0.8) + Math.min(5, g.stack.length * 0.05)) * portrait;
  const up = (8.6 + riding - proud * 2 + Math.min(2, g.stack.length * 0.02)) * portrait;
  if (ending) {
    const a = clock * 0.25;
    goalCam.set(S.TOWER.x + Math.sin(a) * 22, height + 6, S.TOWER.z + Math.cos(a) * 22);
    goalLook.set(S.TOWER.x, height - 3, S.TOWER.z);
  } else {
    goalCam.set(u.x + proud * 3, up, u.z + back);
    goalLook.set(u.x - proud * 2, 2 + proud * Math.min(5.5, height * 0.4), u.z - 4.5);
  }
  if (g.quest?.ball) { // over the batter's shoulder
    goalCam.set(u.x + 3.2 * portrait, 4.4, u.z + 6.5 * portrait);
    goalLook.set(u.x - 0.6, 1.3, u.z - 6);
  }
  if (!playing && !ending) { // the menu: a slow walk around the tower while everybody works
    const a = 0.35 + Math.sin(clock * 0.06) * 0.7, away = 23 * Math.min(1.5, portrait), side = camera.aspect > 1.1 ? 7.5 : 0;
    goalCam.set(S.TOWER.x + Math.sin(a) * away, 5.5, S.TOWER.z + Math.cos(a) * away);
    goalLook.set(S.TOWER.x - Math.cos(a) * side, camera.aspect > 1.1 ? 9 : 4, S.TOWER.z + Math.sin(a) * side);
  }
  camera.position.lerp(goalCam, dt === 0 ? 1 : ease(ending ? 1.2 : 4.5, dt));
  look.lerp(goalLook, dt === 0 ? 1 : ease(ending ? 1.5 : 4.5, dt));
  camera.lookAt(look);
  shake = Math.max(0, shake - dt * 1.6);
  if (!calm) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
  if (peek) peekCamera(dt);
  camera.updateMatrixWorld();
  W.uniforms.hero.value.set(u.x, u.y + foot, u.z);
  spooks.end();
  endSprites();
  W.paint(dt, g.tower.length / g.total, spelled ? 1 : 0, playing && !peek && !ending);
  W.render();

  if (pending && clock - pendingAt > 0.16) { float(`+${pending}`, S.DROP.x, 3, S.DROP.z); pending = 0; pendingAt = clock; }
  drawLabels();
  drawMarker();
  drawBubble();
}
const goalCam = new T.Vector3(), goalLook = new T.Vector3();

function drawQuests(dt) {
  const w = g.quest, q = w && QUESTS[w.i], u = g.uncle;
  QUESTS[PERK.lamps].points.forEach(([x, z], k) => { if (Math.hypot(u.x - x, u.z - z) < 60) prop('lamp', k).show(x, 0, z, 0, S.has(g, 'lamps') || (q?.item === 'lamp' && w.got.includes(k)) ? 'lit' : 'out', 0, { shade: 0.35 }); });
  if (q?.points && !['goat', 'shadow', 'lamp'].includes(q.item)) q.points.forEach(([x, z], k) => {
    const done = w.got.includes(k), bell = q.item === 'bell';
    if (done && !bell) return;
    prop(q.item, k).show(x, bell ? 0 : 0.35 + Math.sin(beat(8) * 0.4 + k) * 0.12, z, bell ? 0 : beat(6) * 0.26, 'there', 0, { scale: bell && !done && k === w.got.length ? 1.2 : 1, shade: 0.4 });
  });
  if (q?.item === 'goat' || q?.item === 'shadow') { // the goat follows once he is found. The shadow runs off, until it has been found three times.
    const it = q.item === 'goat' ? goat : lost, n = w.got.length, caught = q.item === 'goat' ? n > 0 : n === q.points.length;
    if (caught) follow(tail, u, 2, S.pace(g) * 1.05, dt); else { const [x, z] = q.points[n]; if (Math.hypot(tail.x - x, tail.z - z) > 0.1) Object.assign(tail, { x, z }); tail.yaw = Math.atan2(u.x - x, u.z - z); tail.run = q.item === 'shadow'; }
    it.show(tail.x, Math.max(-0.2, W.ground(tail.x, tail.z)), tail.z, tail.yaw, tail.run ? 'run' : 'stand', beat(tail.run ? 9 : 2) % 4, { shade: q.item === 'goat' ? 0.6 : 0 });
  }
  const cricket = QUESTS[PERK.bat];
  prop('wicket').show(cricket.x, 0, cricket.z + 1.1, 0, 'there', 0, { shade: 0.3 });
  givers.forEach((v, i) => {
    const street = i === PERK.bat, bowl = street && w?.ball, wants = asking(g, i) && !w;
    const x = QUESTS[i].x + (street && !bowl ? 1.6 : 0), z = QUESTS[i].z - (bowl ? 9.5 : street ? 0 : 0.9);
    const t = bowl ? w.ball.t - (w.ball.long ?? 0.8) : 0, clip = bowl ? 'bowl' : wants ? 'wave' : 'idle'; // t: seconds until it leaves the hand
    v.show(x, 0, z, Math.atan2(u.x - x, u.z - z), clip, bowl ? (t > 0.12 ? 0 : t > 0 ? 1 : t > -0.2 ? 2 : 3) : beat(wants ? 6 : 2, i) % 4);
    calls[i].visible = wants && playing;
    calls[i].position.y = 3.3 + Math.abs(Math.sin(clock * 3 + i)) * 0.25;
    calls[i].rotation.y = clock * 2;
  });
  const ball = { position: spot, visible: false };
  if (w?.ball && w.ball.t < (w.ball.long ?? 0.8)) {
    const k = 1 - w.ball.t / (w.ball.long ?? 0.8);
    ball.visible = true;
    ball.position.set(lerp(cricket.x, u.x + 0.3, Math.min(1, k)), k < 0.65 ? lerp(2.4, 0.2, k / 0.65) : 0.2 + Math.sin(((k - 0.65) / 0.35) * 1.57) * 0.9, lerp(cricket.z - 9.3, u.z - 0.8, k));
  } else if (clock - hitAt < 1.2) {
    const k = clock - hitAt;
    ball.visible = true;
    ball.position.set(u.x + k * (hitSix ? 6 : 12), 1 + k * (hitSix ? 24 : 7) - k * k * (hitSix ? 5 : 8), u.z - k * (hitSix ? 34 : 18));
  }
  if (ball.visible) prop('ball').show(spot.x, spot.y - 0.2, spot.z, 0, 'there', 0, { shade: 0.3 });
}

function drawBubble() {
  const b = $('bubble');
  if (clock > speech.until) b.classList.remove('show');
  if (!playing) return;
  if (clock > speech.next && !ending) say(...(Math.random() < 0.55 ? ['child', 'idle'] : ['uncle', 'idle']));
  if (!b.classList.contains('show')) return;
  const p = speech.at ?? (speech.who === 'child' ? kid : you);
  const at = onScreen(p.x, p.y + (speech.who === 'child' ? 3 : speech.at ? 1.4 : 4), p.z), behind = spot.z > 1;
  const half = b.offsetWidth / 2 + 10;
  b.style.left = `${Math.max(half, Math.min(innerWidth - half, behind ? innerWidth / 2 : at.x))}px`;
  b.style.top = `${g.quest?.ball ? 230 : behind ? innerHeight * 0.4 : Math.max(b.offsetHeight + 110, Math.min(innerHeight - 200, at.y))}px`;
}

// A marker for where to go next, kept at the edge of the screen when the place is out of view.
function target() {
  if (g.collector) return null;
  const w = g.quest, q = w && QUESTS[w.i];
  if (w?.ball) return null;
  if (w && headHome(g)) return { x: q.x, z: q.z, y: 2.6, name: q.who };
  if (q?.points) { const left = q.points.map(([x, z], k) => ({ x, z, k, y: 2.6, name: { goat: w.got.length ? 'The Mayor' : 'The goat', shadow: 'Giggling' }[q.item] ?? q.item })).filter((p) => !w.got.includes(p.k)); return q.ordered ? left[0] : left.sort((a, b) => far(a, g.uncle) - far(b, g.uncle))[0]; }
  if (q?.of === 'chicken') return { ...S.FARM, y: 2, name: 'Chickens' };
  if (q?.of === 'bust') { const s = [...g.ghosts].sort((a, b) => far(a, g.uncle) - far(b, g.uncle))[0]; return s ? { ...s, y: 3, name: 'Spirit' } : { ...S.HAUNT, y: 3, name: 'Haunted wood' }; }
  if (q?.of === 'caught') return { ...S.SPOTS.fish, y: 2, name: 'Fishing spot' };
  if (g.stack.length >= S.capacity(g) || (g.stack.length && g.columns.every((c) => !c.length))) return { ...S.DROP, y: 2.5, name: 'Tower' };
  const open = S.HILLS.map((h, i) => ({ ...h, i })).filter((h) => S.hillLeft(g, h.i));
  if (!open.length) return null;
  const h = open.sort((a, b) => far(a, g.uncle) + toughness(a) - far(b, g.uncle) - toughness(b))[0];
  return far(h, g.uncle) > h.r + 9 ? { x: h.x, z: h.z, y: h.h + 2, name: h.name } : null;
}
const toughness = (h) => (Math.max(...h.layers.map(([, kind]) => S.KINDS[kind].hp)) / S.power(g)) * 6; // go where the tools are good enough
function drawMarker() {
  const t = playing && !ending ? target() : null, node = $('marker');
  node.hidden = !t || far(t, g.uncle) < (g.quest ? 3 : 7);
  if (node.hidden) return;
  const at = onScreen(t.x, t.y, t.z);
  let { x, y } = at;
  if (spot.z > 1) { x = innerWidth - x; y = innerHeight; }
  x = Math.max(80, Math.min(innerWidth - 150, x));
  y = Math.max(130, Math.min(innerHeight - 210, y));
  node.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  const text = `${t.name} ${Math.round(far(t, g.uncle))} m`;
  if (node.lastChild.textContent !== text) node.lastChild.textContent = text;
}

// ---------- Maps ----------
const DOT = { hill: '#c58d55', shop: '#54d98c', magic: '#b06bff', stone: '#7ff0ff', tea: '#ffa64d', fish: '#4dc3ff' };
function drawMap(canvas, cx, cz, span, names) {
  const c = canvas.getContext('2d'), size = canvas.width, k = size / span, px = 1024 / 300;
  const to = (p) => [(p.x - cx) * k + size / 2, (p.z - cz) * k + size / 2];
  c.fillStyle = '#3fa7cf'; c.fillRect(0, 0, size, size);
  c.drawImage(W.map.chart, (cx - span / 2 + 150) * px, (cz - span / 2 + 150) * px, span * px, span * px, 0, 0, size, size);
  const dot = (p, color, r, name) => {
    const [x, y] = to(p);
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); c.lineWidth = 2; c.strokeStyle = '#2a1a3a'; c.stroke();
    if (names && name) { c.font = '15px Lilita, sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeText(name, x, y - r - 5); c.fillStyle = '#fff'; c.fillText(name, x, y - r - 5); }
  };
  const s = names ? 1.3 : 1;
  S.HILLS.forEach((h, i) => { if (S.hillLeft(g, i)) dot(h, DOT.hill, Math.max(5, Math.sqrt(S.hillLeft(g, i) / 1000) * h.r * k * 0.8), `${h.name}: ${S.hillLeft(g, i)} left`); });
  dot(S.DROP, '#d9c0ff', 6 * s, 'Tower');
  if (names) { dot({ x: 0, z: 3 }, DOT.shop, 7, 'Shops'); dot({ x: S.SHRINE.x, z: S.SHRINE.z }, DOT.magic, 7, 'Shrine'); }
  else for (const p of S.PADS) if (S.costOf(g, p.id) !== null) dot(p, S.canBuy(g, p.id) ? (S.usesDust(p.id) ? DOT.magic : DOT.shop) : '#8a8494', 3.5);
  dot(S.SPOTS.tea, DOT.tea, 4.5 * s, 'Tea house');
  dot(S.SPOTS.fish, DOT.fish, 4.5 * s, 'Fishing spot');
  QUESTS.forEach((q, i) => { if (asking(g, i)) dot(q, '#ffd23f', 4.5 * s, names ? '!' : ''); });
  if (g.quest) QUESTS[g.quest.i].points?.forEach(([x, z], k) => { if (!g.quest.got.includes(k)) dot({ x, z }, '#ff6a3d', 5 * s); });
  if (names) dot(S.FARM, '#fffaf0', 6, 'Farm');
  S.STONES.forEach((p, i) => { if (!g.read.includes(i)) dot(p, DOT.stone, 4 * s); });
  g.ghosts.forEach((p) => dot(p, p.calm ? '#b79dff' : '#ff4fd8', 4));
  if (g.collector) dot(g.collector, '#ffc21a', 7);
  const [x, y] = to(g.uncle);
  c.save(); c.translate(x, y); c.rotate(Math.PI - g.uncle.face); c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(-6, 7); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.stroke(); c.restore();
}

const list = (id, rows) => $(id).replaceChildren(...rows.map(([text, no]) => Object.assign(document.createElement('li'), { textContent: text, className: no ? 'no' : '' })));
list('tips', [
  ['You are worker 47 of a village that builds all day. The tower grows without you, but it grows faster with you.'],
  ['Walk into a hill to dig, then carry the blocks to the purple circle. The boy cuts them square and builds.'],
  ['There are eleven materials. Orders from the boy go to everyone, and pay well if you bring your share.'],
  ['Shops: stand on a green circle and press F. One press buys one thing.'],
  ['People with a yellow ! need help. Each of them gives you something that lasts for the whole game. More of them wake up in every chapter.'],
  ['The haunted wood is in the west. Its spirits only chase people who come too close.'],
  ['Tea: masala digs harder, ginger walks faster, cardamom pulls blocks to you and hides you from spirits.'],
  ['Fishing: press F to cast, wait for the !, then press F again within a second. Each new fish makes you earn 5% more for good.'],
  ['The Murmur: blocks you dig fill it. Press E to ask a favour. At the shrine in the west, dust buys more kinds of favour.'],
  ['Debt: every favour adds one. At three, the Collector comes. Slam it three times, or pay at the shrine before then.'],
  ['Spirits give dust when you belly slam them (Space). Nothing here is in a hurry: orders never run out of time.'],
  ['Seven whisper stones stand under blue lights. Read all of them before the tower is done and it ends differently.'],
]);

function openBook() {
  if (!playing || ending || $('book').open) return;
  drawMap($('atlas'), 0, 0, 196, true);
  const everyone = [...g.crew.map((h) => ({ who: S.NAMES[h.name], n: h.count })), { who: `You (${S.TITLES[g.title][1]})`, n: g.mine, you: true }].sort((a, b) => b.n - a.n), you = everyone.findIndex((p) => p.you);
  list('ledger', everyone.map((p, i) => ({ ...p, i })).filter(({ i }) => i < 5 || Math.abs(i - you) < 2).map((p) => [`${p.i + 1}. ${p.who}: ${p.n} blocks`, !p.you]));
  $('favours').textContent = `Neighbours helped: ${g.helped.length} of ${QUESTS.length}`;
  list('favourlist', QUESTS.map((q, i) => (g.helped.includes(i) ? [`${q.who}: ${q.perk}`] : asking(g, i) ? [`${q.who}: ${q.title}`, true] : ['Somebody who is still asleep', true])));
  $('tale').textContent = `Chapter ${g.chapter + 1}: ${S.CHAPTERS[g.chapter].name}. ${S.CHAPTERS[g.chapter].text}`;
  $('fishes').textContent = `Fish: ${g.book.filter((n) => n).length} of ${S.FISH.length}`;
  list('fishlist', S.FISH.map((f, i) => (g.book[i] ? [`${f.name} × ${g.book[i]}`] : ['Not found yet', true])));
  $('whispers').textContent = `Whisper stones: ${g.read.length} of ${S.STONES.length}`;
  list('stonelist', S.STONES.map((_, i) => (g.read.includes(i) ? [LINES.murmur[`stone${i}`][0]] : ['Not found yet', true])));
  keys.clear();
  $('book').showModal();
}
$('notes').onclick = openBook;
$('shut').onclick = () => $('book').close();

// ---------- Numbers on screen ----------
const REGIONS = [
  { name: 'The Village', note: 'Everyone here is asleep, and working', x: 0, z: 8, r: 21 },
  ...S.HILLS.map((h, i) => ({ name: h.name, note: ['Ground and stone', 'Leaves outside, wood inside', 'Water that forgot to fall down', 'Stone, with gold inside', 'Somebody has to carry the air', 'Do not touch the middle', 'Crystal, and other things'][i], ...at(h, h.r + 9) })),
  { name: 'The Haunted Wood', note: 'Somebody is giggling', x: S.HAUNT.x, z: S.HAUNT.z, r: S.HAUNT.r - 2 }, { name: 'Mirror Lake', note: 'The fish are patient', ...at(S.LAKE, 20) }, { name: 'Windmill Farm', note: 'Mind the chickens', ...at(S.FARM, 17) }, { name: 'The Shrine', note: 'It listens better here', ...at(S.SHRINE, 12) },
];
function at(p, r) { return { x: p.x, z: p.z, r }; }
let region = null, regionAt = 0;
function hint() {
  if (g.collector) return 'The Collector! Belly slam it three times, and keep away in between.';
  if (!told.bust && !g.active && g.ghosts.some((s) => s.age > 1 && !s.calm)) return 'A spirit! Belly slam it before it touches you.';
  if (g.offer) return '';
  if (g.stack.length >= S.capacity(g)) return 'Belly full. Carry the blocks to the purple circle.';
  if (g.murmur >= g.need && !g.active) return g.debt >= 2 ? 'The Murmur is ready, but one more favour brings the Collector.' : 'The Murmur is ready. Stand by a hill and press E.';
  const next = S.PADS.filter((p) => p.id !== 'debt' && S.canBuy(g, p.id) && (!S.usesDust(p.id) || g.dust > 9)).sort((a, b) => S.costOf(g, a.id) - S.costOf(g, b.id))[0];
  if (next && g.stack.length < S.capacity(g) / 2) return `You can afford: ${PAD[next.id]()[0]} (${S.usesDust(next.id) ? 'at the shrine' : 'at the shops'})`;
  if (g.mine < 3) return 'Everyone is carrying blocks. Follow the yellow marker and join in.';
  if (g.columns.every((c) => !c.length)) return 'The hills are gone! Bring the last blocks.';
  return '';
}
let hudAt = 0, passing = 25;
function hud() {
  drawOffer();
  if (g.offer?.type === 'quest' && once(`asked${g.offer.i}`)) say('villager', `quest${g.offer.i}`, { bubble: false, at: { x: QUESTS[g.offer.i].x, y: 2, z: QUESTS[g.offer.i].z } });
  if (clock > passing && !g.quest && clock > speech.until + 1) { const h = g.crew.find((c) => far(c, g.uncle) < 5); if (h) { passing = clock + 22 + Math.random() * 20; say('villager', 'pass', { at: { x: h.x, y: 2, z: h.z }, variant: h.name % 2, volume: 0.8 }); } }
  if (clock - comboAt > 0.8) $('combo').className = '';
  if (clock > chapterUntil) $('chapter').className = '';
  if (clock > slipUntil) $('slip').classList.remove('show');
  const w0 = g.quest, q0 = w0 && QUESTS[w0.i];
  $('quest').hidden = !q0;
  if (q0) $('quest').textContent = `${q0.title}: ${q0.type === 'touch' ? `${w0.got.length} of ${q0.points.length}` : `${w0.n} of ${q0.need}`}${w0.left !== null ? ` · ${Math.ceil(w0.left)}s` : ''}`;
  if (clock - hudAt < 0.1) return;
  hudAt = clock;
  $('height').textContent = `Tower ${towerTop().toFixed(1)} m`;
  $('progress').style.width = `${(100 * g.tower.length) / g.total}%`;
  $('left').textContent = `${g.total - g.tower.length} blocks to go`;
  $('coins').textContent = `${Math.floor(g.coins)} coins`;
  $('dust').textContent = `${g.dust} dust`;
  $('rank').textContent = `Worker 47 · ${S.TITLES[g.title][1]} · ${ordinal(S.rankOf(g))} of ${g.crew.length + 1}`;
  $('dust').hidden = !g.dust && !g.debt;
  $('tea').textContent = g.teaLeft > 0 ? `${S.TEAS[g.tea].name} ${Math.ceil(g.teaLeft)}s` : '';
  const w = g.wish;
  $('wish').hidden = !w;
  if (w) { $('wish').lastChild.textContent = `Everyone: ${w.left} more ${S.KINDS[w.kind].name}. Yours: ${w.mine}`; $('wish').firstChild.src = picture(w.kind); }
  const text = hint();
  if ($('goal').textContent !== text) $('goal').textContent = text;
  $('goal').hidden = !text;
  $('slam').style.setProperty('--ready', 1 - g.uncle.wait / S.slamWait(g));
  $('murmur').style.setProperty('--ready', g.active ? g.left / S.pactLength(g, g.active) : g.murmur / g.need);
  $('murmur').classList.toggle('ready', !g.active && g.murmur >= g.need);
  $('murmur').lastElementChild.textContent = g.active ? `${Math.ceil(g.left)}s left` : `E · debt ${g.debt}/3`;
  pactButtons.forEach((b, i) => { const id = S.PACTS[i]; b.hidden = i > 0 && !g.levels[id]; b.setAttribute('aria-pressed', g.pact === id); });
  $('pacts').hidden = !g.levels.wind && !g.levels.many;
  document.body.classList.toggle('spelled', !!g.active);
  const here = REGIONS.filter((r) => far(r, g.uncle) < r.r).sort((a, b) => far(a, g.uncle) / a.r - far(b, g.uncle) / b.r)[0];
  if (here && here !== region) { region = here; regionAt = clock; $('place').firstChild.textContent = here.name; $('place').lastChild.textContent = here.note; }
  $('place').classList.toggle('show', clock - regionAt < 2.6 && clock > chapterUntil && g.time > 6 && !g.collector);
  drawMap($('chart'), g.uncle.x, g.uncle.z, 90, false);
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
  g.tops ??= g.columns.map((c) => c.length); // where the untouched ground is
  ending = false;
  pending = 0;
  sparks = [];
  height = towerTop();
  faceNow = g.uncle.face;
  buildBlocks();
  looseMesh.count = stackMesh.count = 0;
}
function play(state) {
  startSound();
  V.enableVoices(getLevel('voice') > 0);
  begin(state);
  for (const k of Object.keys(told)) delete told[k];
  $('title').hidden = $('card').hidden = true;
  $('hud').hidden = false;
  playing = true;
  clock += 1;
  region = null;
  speech.next = clock + 12;
  passing = clock + 20;
  if (g.time === 0) { say('child', g.loop ? 'again' : 'start', { seconds: 5 }); slip('Notice of employment', 'You are worker 47.', 'Please do not ask what the tower is for.'); }
}
// Behind the menu, a copy of the village gets on with it. Nothing it does is kept.
function menu() {
  if (playing) save();
  playing = ending = false;
  peek = null;
  wipe(false);
  document.body.classList.remove('peeking', 'spelled');
  const saved = load(), show = saved ? structuredClone(saved) : S.newGame(4);
  if (!saved) for (let n = 0, c = 0; n < 1300; c = (c + 7) % show.columns.length) { const b = show.columns[c].pop(); if (b) { show.tower.push(b.kind); n++; } }
  Object.assign(show, { quest: null, collector: null, ghosts: [], line: null, active: null });
  begin(show);
  $('hud').hidden = $('card').hidden = true;
  $('title').hidden = false;
  $('continue').hidden = !saved;
  if (saved) $('continue').lastChild.textContent = `${S.towerHeight(saved).toFixed(0)} m, ${Math.round((100 * saved.tower.length) / saved.total)}% done`;
  $('bubble').classList.remove('show');
}
const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function finish(truth) {
  ending = true;
  sound('biggong', 1, 0.7);
  $('hud').hidden = true;
  try { localStorage.removeItem(SAVE); } catch { /* nothing saved */ }
  say('child', 'end', { seconds: 4 });
  const { time, total, caught, loop, book, mine } = g;
  setTimeout(() => { say('child', truth ? 'truth' : 'putBack', { seconds: 5 }); sound(truth ? 'gong' : 'flush', 0.6, truth ? 0.5 : 1); if (truth) climbing = clock; }, 5500);
  setTimeout(() => {
    playing = false;
    climbing = 0;
    $('card').querySelector('h1').textContent = truth ? 'It only wanted to see the sky.' : 'Now, put it back.';
    const did = `The village moved seven hills, ${total} blocks, ${mine} of them on your belly, in ${clockText(time)}, found ${book.filter((n) => n).length} kinds of fish${caught ? ` and bothered ${caught} chickens` : ''}.`;
    $('story').textContent = truth ? `${did} Something old climbed the tower, looked around for a while, and said thank you. The village woke up very confused.` : `${did} The child has decided it looked better before. Something under the ground is still humming.`;
    $('keys').textContent = truth ? 'The child would still like another tower. The next hills are tougher, but you dig harder and earn more.' : 'The next hills are tougher, but you dig harder and earn more. Seven whisper stones might explain a few things.';
    const again = Object.assign(document.createElement('button'), { type: 'button', textContent: 'One more tower' });
    again.onclick = () => play(S.newGame(Date.now() | 0, loop + 1));
    $('buttons').replaceChildren(again);
    $('card').hidden = false;
    again.focus();
  }, truth ? 13500 : 10500);
}
let climbing = 0;

// ---------- Menu ----------
{
  const kinds = [S.STONE, S.WOOD, S.WATER, S.LEAVES, S.LAVA, S.ICE, S.GROUND, S.GOLD, S.CRYSTAL];
  let n = 0;
  $('logo').append(...['One More', 'Block,', 'Uncle!'].map((line) => {
    const row = document.createElement('span');
    row.append(...[...line].map((letter) => {
      const tile = Object.assign(document.createElement('i'), { textContent: letter });
      if (letter === ' ') tile.className = 'gap'; else { tile.style.backgroundImage = `url(${picture(kinds[n * 4 % 9])})`; tile.style.animationDelay = `${n++ * 45}ms`; }
      return tile;
    }));
    return row;
  }));
  $('swatches').append(...S.KINDS.map((k, i) => Object.assign(document.createElement('img'), { src: picture(i), alt: k.name, title: k.name })));
}
const sureOf = (button, action) => { let at = -9999; const text = button.textContent; button.onclick = () => { if (!load() || performance.now() - at < 3000) { button.textContent = text; action(); return; } at = performance.now(); button.textContent = 'Lose the old tower?'; setTimeout(() => { button.textContent = text; }, 3000); }; };
$('continue').onclick = () => play(load());
sureOf($('new'), () => play(S.newGame(Date.now() | 0)));
for (const id of ['help', 'settings', 'credits']) document.querySelectorAll(`[data-open=${id}]`).forEach((b) => { b.onclick = () => { $(id).showModal(); b.blur(); }; });
document.querySelectorAll('dialog [data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
$('quit').onclick = () => { $('settings').close(); menu(); };
$('settings').addEventListener('toggle', () => { $('quit').hidden = !playing; });
{
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem('uncle-settings')) ?? {}; } catch { /* the usual levels */ }
  if (navigator.connection?.saveData) kept.voice ??= 0;
  for (const kind of ['music', 'sound', 'voice']) {
    const slider = $(`level-${kind}`);
    if (Number.isFinite(kept[kind])) setLevel(kind, kept[kind]);
    slider.value = getLevel(kind) * 100;
    slider.oninput = () => {
      setLevel(kind, slider.value / 100);
      if (kind === 'voice') V.enableVoices(slider.value > 0);
      try { localStorage.setItem('uncle-settings', JSON.stringify(Object.fromEntries(['music', 'sound', 'voice'].map((k) => [k, getLevel(k)])))); } catch { /* not kept */ }
    };
  }
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, startSound, { once: true });
addEventListener('visibilitychange', save);
addEventListener('pagehide', save);

addEventListener('resize', W.resize);
W.resize();
menu();
draw(0);
let before = 0, prior = 0;
W.renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  if (document.querySelector('dialog[open]')) return;
  clock += dt;
  band(g.crew.length, clock - comboAt < 2);
  if (!playing && !ending) S.step(g, { x: 0, z: 0, pick: -1 }, dt).forEach((e) => { if (e.type === 'place') react(e); });
  if (playing && !ending) {
    // Exactly as much time as the picture shows. Fixed steps made him judder, which looked like blur. Slow frames are cut up.
    for (let n = Math.ceil(dt * 30), k = n; k-- > 0 && !ending;) S.step(g, input(), dt / n).forEach(react);
    hud();
    if (clock - savedAt > 5) { savedAt = clock; save(); }
  }
  W.keepUp((now - prior) / 1000);
  prior = now;
  draw(dt);
});
Promise.allSettled(W.loads).then((all) => {
  all.filter((r) => r.status === 'rejected').forEach((r) => console.error(r.reason));
  document.body.classList.add('ready');
  $('new').disabled = $('continue').disabled = false;
  ($('continue').hidden ? $('new') : $('continue')).focus();
});
window.uncle = { get g() { return g; }, begin, play, startPeek, get peek() { return peek; }, sim: S, voice: V, camera, draw, world: W }; // for tests and the curious

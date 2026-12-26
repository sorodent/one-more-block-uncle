// The painted world: sky, sea, grass, trees and light. Nothing here changes the game.
import * as T from './vendor/three.js';
import * as S from './sim.js';

const small = matchMedia('(pointer: coarse)').matches; // phones and tablets get less grass and no glow
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- Noise ----------
const hash = (x, z) => { const h = Math.imul(x, 374761393) + Math.imul(z, 668265263); const k = Math.imul(h ^ (h >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967295; };
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
const cloudy = (x, z) => noise(x, z) * 0.55 + noise(x * 2.1 + 9, z * 2.1) * 0.3 + noise(x * 4.3, z * 4.3 + 5) * 0.15;

// ---------- The shape of the land ----------
const WIDE = 300; // the drawn land is a square this wide
const WATER = -0.3;
const northOf = (x, z, d) => smooth(-0.25, 0.45, -z / (d || 1));
export function water(x, z) { // metres into the water. Below zero is land.
  const d = Math.hypot(x, z), n = noise(x * 0.12, z * 0.12) - 0.5;
  const lake = S.LAKE.r + 0.4 + n * 0.8 - Math.hypot(x - S.LAKE.x, z - S.LAKE.z);
  const river = 2.3 + n * 1.6 - S.lineDistance(S.RIVER, x, z);
  const sea = d - 95 - n * 12 - northOf(x, z, d) * 90;
  return Math.max(lake, river, sea);
}
export function ground(x, z) {
  const d = Math.hypot(x, z), north = northOf(x, z, d);
  const cliffs = smooth(90, 122, d) * north * (12 + 30 * cloudy(x * 0.035 + 3, z * 0.035)) * (1 - smooth(2, 9, -S.lineDistance(S.RIVER, x, z) + 11));
  return cliffs - Math.max(0, Math.min(2.4, (water(x, z) + 0.9) * 0.36));
}

// ---------- Light that falls in soft steps, like paint ----------
const ramp = new T.DataTexture(Uint8Array.from({ length: 64 }, (_, i) => { const x = i / 63; return 255 * (0.78 * smooth(0.47, 0.57, x) + 0.22 * smooth(0.72, 0.95, x)); }), 64, 1, T.RedFormat);
ramp.minFilter = ramp.magFilter = T.LinearFilter;
ramp.needsUpdate = true;
export const toon = (options) => new T.MeshToonMaterial({ gradientMap: ramp, ...options });

export const uniforms = { time: { value: 0 }, hero: { value: new T.Vector3() }, heroView: { value: new T.Vector3(0, 0, -10) }, night: { value: 0 }, spell: { value: 0 }, light: { value: new T.Color(1, 1, 1) }, hazeFrom: { value: 45 }, hazeTo: { value: 330 }, gloom: { value: 0 } };
const WINDOW = `
  uniform vec3 heroView;
  void window() { // a clean round window through anything between the camera and the uncle
    vec3 p = -vViewPosition;
    float along = p.z / heroView.z;
    if (along < 0.9 && length(p.xy / along - heroView.xy) < 1.9 + smoothstep(0.85, 0.45, along) * 7.0) discard;
  }`;
export function patch(material, { head = '', vertex, fragmentHead = '', color = '', glow = '', see = true, extra } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, extra);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nuniform float time; uniform vec3 hero;\n${head}`);
    if (vertex) shader.vertexShader = vertex(shader.vertexShader);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform float time; uniform float night;\n${see ? WINDOW : ''}\n${fragmentHead}\nvoid main() {${see ? 'window();' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`);
  };
  material.customProgramCacheKey = () => head + vertex + fragmentHead + color + glow + see;
  return material;
}

// ---------- Scene ----------
export const renderer = new T.WebGLRenderer({ canvas: document.getElementById('view'), antialias: small, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.4));
renderer.shadowMap.enabled = true;
renderer.toneMapping = T.NeutralToneMapping;
export const scene = new T.Scene();
scene.fog = new T.Fog(0xbfe6f5, 45, 330);
export const camera = new T.PerspectiveCamera(48, 1, 0.5, 1500);
const fill = new T.HemisphereLight(0xc3d6ff, 0x9fae74, 2);
const sun = new T.DirectionalLight(0xffefcc, 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 40, bottom: -30, near: 1, far: 150 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.05;
scene.add(fill, sun, sun.target);

export let composer = null, bloom = null;
if (!small) {
  composer = new T.EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }));
  // The scene is drawn into one smoothed buffer, then copied out. The passes after it don't need smoothing.
  const smoothed = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const first = new T.RenderPass(scene, camera);
  first.setSize = (w, h) => smoothed.setSize(w, h);
  const copy = new T.FullScreenQuad(new T.ShaderMaterial({ uniforms: { t: { value: smoothed.texture } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main() { gl_FragColor = texture2D(t, v); }' }));
  first.render = (r, _, to) => { r.setRenderTarget(smoothed); r.render(scene, camera); r.setRenderTarget(to); copy.render(r); };
  composer.addPass(first);
  bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), 0.32, 0.7, 0.92);
  const full = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => full(w / 2, h / 2); // a glow is blurry anyway
  composer.addPass(bloom);
  composer.addPass(new T.OutputPass());
}
export function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer?.setPixelRatio(renderer.getPixelRatio());
  composer?.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
renderer.shadowMap.autoUpdate = false;
let frames = 0;
export function render() {
  renderer.shadowMap.needsUpdate = frames++ % 2 === 0; // shadows every other frame. Nobody who moves is in them: sprites bring their own
  if (composer) composer.render(); else renderer.render(scene, camera);
}

// If the computer can't keep up, draw fewer pixels, then less grass, until it can.
let grassMesh = null, slow = 0, seen = 0;
export let quality = 3;
export function keepUp(dt) {
  if (dt > 0.09) return; // a hiccup, not a slow computer
  seen++;
  slow += dt > 0.0215 ? 1 : 0;
  if (seen < 120) return;
  if (slow > 70 && quality > 0) {
    quality--;
    renderer.setPixelRatio(Math.min(renderer.getPixelRatio(), [0.75, 0.9, 1.1][quality]));
    if (quality < 2) { grassMesh.geometry.instanceCount = grassMesh.userData.most * (quality === 1 ? 0.6 : 0.35); if (bloom) bloom.enabled = quality > 0; }
    resize();
  }
  seen = slow = 0;
}

// ---------- Painting the ground ----------
export const map = document.createElement('canvas'); // also used for the little map on screen
map.width = map.height = 1024;
const groundTexture = new T.CanvasTexture(map);
groundTexture.colorSpace = T.SRGBColorSpace;
groundTexture.anisotropy = 8;
const MASK = 512;
const maskData = new Uint8Array(MASK * MASK * 4); // red: how tall the grass is. green: water depth. blue: what grows there.
const mask = new T.DataTexture(maskData, MASK, MASK);
mask.minFilter = mask.magFilter = T.LinearFilter;

const mixInto = (out, c, t) => { out[0] += (c[0] - out[0]) * t; out[1] += (c[1] - out[1]) * t; out[2] += (c[2] - out[2]) * t; };
const rgb = (hex) => [hex >> 16, (hex >> 8) & 255, hex & 255];
const C = Object.fromEntries(Object.entries({ light: 0xa3cc55, grass: 0x7fb84a, deep: 0x55a05a, path: 0xe2c793, worn: 0xc9a56c, sand: 0xf3e3b5, bed: 0x6fc7bd, soil: 0xb0804f, gold: 0xd9bd55, amber: 0xc99a43, murk: 0x4f8f86, dusk: 0x5f6fa6, crop: 0xb98f4e, rock: 0xa4a9b3, moss: 0x7a9f6a, sea: 0x3fa7cf, ash: 0x6a5a58, pale: 0xcfe3e8, lush: 0x4f9a3f }).map(([k, v]) => [k, rgb(v)]));
const [, GROVE, WAVE, RIDGE, CLOUDS, STOVE, SPIRE] = S.HILLS;

function paintLand() {
  const context = map.getContext('2d'), image = context.createImageData(1024, 1024), pixel = image.data, out = [0, 0, 0];
  for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) {
    const x = ((i + 0.5) / 1024 - 0.5) * WIDE, z = ((j + 0.5) / 1024 - 0.5) * WIDE, d = Math.hypot(x, z);
    const at = (j * 1024 + i) * 4;
    if (d > 175) { pixel.set([...C.sea, 255], at); continue; }
    const broad = cloudy(x * 0.045, z * 0.045), brush = noise(x * 0.5 + z * 0.22, z * 0.9 - x * 0.1), wobble = (noise(x * 0.4, z * 0.4) - 0.5) * 1.5;
    out[0] = C.grass[0]; out[1] = C.grass[1]; out[2] = C.grass[2];
    mixInto(out, C.light, smooth(0.5, 0.62, broad + brush * 0.1) * 0.85);
    mixInto(out, C.deep, smooth(0.42, 0.3, broad + brush * 0.08) * 0.8);
    const ridge = smooth(34, 18, Math.hypot(x - RIDGE.x, z - RIDGE.z) + wobble * 3), wood = smooth(46, 26, Math.hypot(x - SPIRE.x, z - SPIRE.z) + wobble * 4);
    mixInto(out, broad > 0.5 ? C.gold : C.amber, ridge * 0.85);
    mixInto(out, broad > 0.5 ? C.murk : C.dusk, wood * 0.85);
    let grass = 1;
    const farm = Math.max(Math.abs(x - S.FARM.x + 1), Math.abs(z - S.FARM.z) * 1.2);
    const crop = farm < 10 && Math.hypot(x + 38, z - 46) > 5;
    if (crop) { mixInto(out, C.crop, 0.8); if (Math.floor(z / 1.7) % 2 === 0) mixInto(out, C.soil, 0.7); }
    if (d < 178) for (const p of S.PATHS) { const near = S.lineDistance(p, x, z) + wobble; mixInto(out, C.worn, smooth(2.5, 1.9, near)); mixInto(out, C.path, smooth(1.9, 1.4, near)); grass *= smooth(1.6, 2.6, near); }
    for (const h of S.HILLS) { const near = Math.hypot(x - h.x, z - h.z) - h.r + wobble; mixInto(out, { [SPIRE.name]: C.dusk, [STOVE.name]: C.ash, [CLOUDS.name]: C.pale, [WAVE.name]: C.bed, [GROVE.name]: C.lush }[h.name] ?? C.soil, smooth(2.4, 0.6, near) * 0.9); grass *= smooth(1.4, 3.4, near); }
    for (const [a, b, r] of [[S.TOWER.x, S.TOWER.z, 7], [S.DROP.x, S.DROP.z, 5], [S.SHRINE.x, S.SHRINE.z + 1, 8.5], [-16, -13.5, 3.6]]) { const near = Math.hypot(x - a, z - b) - r + wobble; mixInto(out, C.path, smooth(1, 0, near) * 0.8); grass *= smooth(0, 1.4, near); }
    const wet = water(x, z);
    mixInto(out, C.sand, smooth(d > 80 ? -7 : -1.7, d > 80 ? -4 : -0.9, wet + wobble * 0.5));
    mixInto(out, C.bed, smooth(-0.2, 1.8, wet));
    grass *= smooth(d > 80 ? -4.5 : -0.9, d > 80 ? -6.5 : -2, wet);
    const height = d > 90 ? ground(x, z) : 0;
    if (height > 3) { const steep = Math.abs(height - ground(x + 1.5, z)) + Math.abs(height - ground(x, z + 1.5)); mixInto(out, brush > 0.5 ? C.rock : C.moss, smooth(1.1, 2.1, steep) * 0.9); }
    const light = 0.97 + brush * 0.06;
    pixel[at] = out[0] * light; pixel[at + 1] = out[1] * light; pixel[at + 2] = out[2] * light; pixel[at + 3] = 255;
    if (i % 2 === 0 && j % 2 === 0) {
      const m = ((j / 2) * MASK + i / 2) * 4;
      maskData[m] = 255 * grass * (crop ? 1 : 0.62 + broad * 0.35);
      maskData[m + 2] = crop ? 255 : wood > 0.4 ? 90 : ridge > 0.4 ? 170 : 0;
    }
  }
  for (let j = 0; j < MASK; j++) for (let i = 0; i < MASK; i++) maskData[(j * MASK + i) * 4 + 1] = 255 * Math.max(0, Math.min(1, water(((i + 0.5) / MASK - 0.5) * WIDE, ((j + 0.5) / MASK - 0.5) * WIDE) / 24 + 0.5));
  context.putImageData(image, 0, 0);
  groundTexture.needsUpdate = mask.needsUpdate = true;
}
paintLand();
groundTexture.flipY = false;

const land = new T.PlaneGeometry(WIDE, WIDE, 260, 260).rotateX(-Math.PI / 2);
{
  const p = land.attributes.position, uv = land.attributes.uv;
  for (let i = 0; i < p.count; i++) { p.setY(i, ground(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i) / WIDE + 0.5, p.getZ(i) / WIDE + 0.5); }
  land.computeVertexNormals();
}
const landMesh = new T.Mesh(land, toon({ map: groundTexture }));
landMesh.receiveShadow = true;
scene.add(landMesh);
// The small map shows water as water.
{
  const c = map.cloneNode().getContext('2d'); // a copy, so the ground texture keeps its sandy river bed
  c.drawImage(map, 0, 0);
  const image = c.getImageData(0, 0, 1024, 1024);
  for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) if (maskData[((j >> 1) * MASK + (i >> 1)) * 4 + 1] > 128) image.data.set(C.sea, (j * 1024 + i) * 4);
  c.putImageData(image, 0, 0);
  map.chart = c.canvas;
}

// ---------- Water ----------
const NOISE = `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
const waterPaint = new T.ShaderMaterial({
  transparent: true,
  uniforms: { ...uniforms, mask: { value: mask }, haze: { value: new T.Color() }, sunDir: { value: new T.Vector3(0.45, 0.75, -0.5).normalize() } },
  vertexShader: 'varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.0); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `
    uniform float time; uniform float night; uniform float spell; uniform sampler2D mask; uniform vec3 haze; uniform vec3 sunDir; varying vec3 at;
    ${NOISE}
    void main() {
      vec2 p = at.xz;
      float wet = (texture2D(mask, p / ${WIDE.toFixed(1)} + 0.5).g - 0.5) * 24.0;
      wet = mix(wet, 12.0, smoothstep(0.93, 0.99, max(abs(p.x), abs(p.y)) * 2.0 / ${WIDE.toFixed(1)})); // open sea past the edge of the map
      float a = noise(p * 0.55 + vec2(time * 0.35, time * 0.2)), b = noise(p * 1.3 - vec2(time * 0.3, -time * 0.4));
      float ripple = a * 0.6 + b * 0.4;
      vec3 color = mix(vec3(0.42, 0.86, 0.80), vec3(0.10, 0.55, 0.74), smoothstep(0.3, 4.0, wet + ripple));
      color = mix(color, vec3(0.04, 0.27, 0.56), smoothstep(4.0, 11.0, wet));
      color += 0.10 * smoothstep(0.56, 0.6, ripple) * vec3(0.7, 1.0, 1.0);
      float wave = sin(wet * 3.2 - time * 1.4 + a * 3.0);
      float foam = smoothstep(0.55, 0.35, wet + (a - 0.5) * 0.7) + smoothstep(0.8, 0.95, wave) * smoothstep(2.6, 0.6, wet) * 0.7;
      color = mix(color, vec3(0.96, 1.0, 0.98), clamp(foam, 0.0, 1.0));
      vec3 eye = normalize(cameraPosition - at);
      vec3 n = normalize(vec3((a - 0.5) * 0.5, 1.0, (b - 0.5) * 0.5));
      float glint = pow(max(dot(n, normalize(eye + sunDir)), 0.0), 260.0);
      color = mix(color, haze, 0.5 * pow(1.0 - max(eye.y, 0.0), 4.0)) + glint * vec3(1.6, 1.4, 1.0);
      color *= mix(vec3(1.0), vec3(0.42, 0.46, 0.85), night);
      color = mix(color, haze, smoothstep(60.0, 520.0, distance(cameraPosition, at)));
      gl_FragColor = vec4(color, mix(0.62, 0.95, smoothstep(0.0, 3.5, wet)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sea = new T.Mesh(new T.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), waterPaint);
sea.position.y = WATER;
scene.add(sea);

// ---------- Sky ----------
const skyPaint = new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false,
  uniforms: { ...uniforms, top: { value: new T.Color() }, low: { value: new T.Color() }, cloud: { value: new T.Color() }, under: { value: new T.Color() }, sunDir: waterPaint.uniforms.sunDir },
  vertexShader: 'varying vec3 dir; void main() { dir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
  fragmentShader: `
    uniform float time; uniform float night; uniform vec3 top; uniform vec3 low; uniform vec3 cloud; uniform vec3 under; uniform vec3 sunDir; varying vec3 dir;
    ${NOISE}
    float puff(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.07 + 3.1; a *= 0.5; } return v; }
    void main() {
      vec3 d = normalize(dir);
      float h = max(d.y, 0.0);
      vec3 color = mix(low, top, pow(smoothstep(0.0, 0.75, h), 0.62));
      float sunny = max(dot(d, sunDir), 0.0);
      color += (1.0 - night) * (vec3(1.0, 0.85, 0.55) * pow(sunny, 14.0) * 0.28 + vec3(1.5, 1.35, 1.0) * smoothstep(0.9975, 0.9985, sunny));
      vec2 star = floor(vec2(atan(d.x, d.z) * 90.0, d.y * 130.0));
      color += night * step(0.9955, hash(star)) * (0.6 + 0.4 * sin(time * 2.0 + hash(star + 3.0) * 40.0)) * 1.3;
      // Tall clouds stacked along the horizon, flat underneath and lit from the sun's side.
      vec2 p = vec2(atan(d.x, -d.z) * 3.2 + time * 0.004, h * 7.5);
      float shape = puff(p * vec2(1.0, 1.25)) - smoothstep(0.1, 3.6, p.y) * 0.34 - smoothstep(0.35, 0.0, p.y) * 0.1;
      float body = smoothstep(0.43, 0.475, shape) * smoothstep(0.0, 0.035, d.y);
      float lit = smoothstep(-0.05, 0.07, shape - puff((p + vec2(0.12, 0.2)) * vec2(1.0, 1.25)) + 0.02);
      color = mix(color, mix(under, cloud, lit), body * 0.94);
      gl_FragColor = vec4(color, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sky = new T.Mesh(new T.SphereGeometry(900, 32, 20), skyPaint);
sky.frustumCulled = false;
sky.renderOrder = -1;
scene.add(sky);

// ---------- Mountains far away ----------
{
  const peaks = [];
  for (const [angle, away, wide, tall] of [[-0.75, 430, 120, 150], [-0.36, 560, 170, 235], [-0.05, 470, 95, 120], [0.27, 600, 190, 270], [0.62, 450, 120, 160], [1.05, 520, 150, 150], [-1.2, 540, 160, 170], [2.3, 640, 90, 70], [-2.5, 660, 110, 80]]) {
    const cone = new T.ConeGeometry(wide, tall, 40, 14, true), p = cone.attributes.position, shade = [];
    for (let i = 0; i < p.count; i++) {
      const up = p.getY(i) / tall + 0.5, turn = Math.atan2(p.getX(i), p.getZ(i));
      const crag = 0.72 + 0.62 * noise(turn * 3 + away, up * 5) + 0.2 * noise(turn * 11 + away, up * 13);
      p.setXYZ(i, p.getX(i) * crag * (1 - up * 0.12), p.getY(i) + (noise(turn * 5, away) - 0.5) * 18 * (1 - up), p.getZ(i) * crag);
      const c = up + noise(turn * 8, up * 9 + away) * 0.24 > 0.72 ? [1, 1, 1] : up < 0.32 ? [0.32, 0.55, 0.38] : [0.42, 0.5, 0.62];
      shade.push(...c);
    }
    cone.setAttribute('color', new T.Float32BufferAttribute(shade, 3));
    cone.translate(Math.sin(angle) * away, tall / 2 - 12, -Math.cos(angle) * away);
    cone.computeVertexNormals();
    peaks.push(cone);
  }
  const far = new T.Mesh(T.mergeGeometries(peaks), toon({ vertexColors: true, fog: false }));
  patch(far.material, { see: false, fragmentHead: 'uniform vec3 haze;', extra: { haze: waterPaint.uniforms.haze } });
  const before = far.material.onBeforeCompile; // their own gentler haze, stronger near the ground
  far.material.onBeforeCompile = (shader) => {
    before(shader);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float tall;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntall = position.y;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying float tall;\nvoid main() {').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, haze, mix(0.93, 0.5, smoothstep(0.0, 170.0, tall)));');
  };
  scene.add(far);
}

// ---------- Grass ----------
const PATCH = small ? 44 : 64;
{
  const tuft = new T.InstancedBufferGeometry(), position = [], tip = [];
  for (let b = 0; b < 4; b++) {
    const a = b * 1.7 + 0.4, r = 0.13 + (b % 3) * 0.05, x = Math.sin(a) * r, z = Math.cos(a) * r, w = 0.075, tall = 0.8 + ((b * 7) % 4) * 0.12;
    const cx = Math.cos(a * 2.3) * w, cz = Math.sin(a * 2.3) * w * 0.5;
    position.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x + Math.sin(a) * 0.14, tall, z + Math.cos(a) * 0.14);
    tip.push(0, 0, 1);
  }
  tuft.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  tuft.setAttribute('normal', new T.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  tuft.setAttribute('tip', new T.Float32BufferAttribute(tip, 1));
  const count = small ? 14000 : 42000;
  tuft.setAttribute('seat', new T.InstancedBufferAttribute(Float32Array.from({ length: count * 3 }, () => Math.random()), 3));
  tuft.instanceCount = count;
  const grass = new T.Mesh(tuft, patch(toon({ side: T.DoubleSide }), {
    see: false,
    extra: { mask: { value: mask }, painted: { value: groundTexture }, centre: { value: new T.Vector2() } },
    head: `attribute float tip; attribute vec3 seat; uniform sampler2D mask; uniform sampler2D painted; varying vec3 blade;`,
    vertex: (code) => code.replace('#include <begin_vertex>', `
      vec2 middle = hero.xz + vec2(0.0, -${(PATCH * 0.24).toFixed(1)});
      vec2 at = seat.xy * ${PATCH.toFixed(1)};
      at += floor((middle - at) / ${PATCH.toFixed(1)} + 0.5) * ${PATCH.toFixed(1)};
      vec2 uvAt = at / ${WIDE.toFixed(1)} + 0.5;
      vec4 here = texture2D(mask, uvAt);
      vec2 edge = abs(at - middle) / ${(PATCH / 2).toFixed(1)};
      float tall = here.r * smoothstep(1.0, 0.82, max(edge.x, edge.y)) * (0.65 + seat.z * 0.6);
      float crop = smoothstep(0.85, 0.95, here.b);
      tall *= mix(0.82, 1.7, crop);
      float spin = seat.z * 40.0;
      vec3 transformed = position;
      transformed.xz = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * transformed.xz * (0.7 + 0.5 * tall);
      transformed.y *= tall;
      float gust = sin(at.x * 0.16 + at.y * 0.1 - time * 1.5) * 0.5 + 0.5;
      gust = gust * gust * (0.6 + 0.4 * sin(at.y * 0.23 - time * 0.8));
      vec2 lean = vec2(0.34, 0.12) * gust + 0.06 * vec2(sin(time * 3.1 + seat.z * 30.0), cos(time * 2.7 + seat.x * 30.0));
      vec2 away = at - hero.xz;
      lean += normalize(away + 0.001) * 0.75 * smoothstep(1.7, 0.3, length(away)) * step(hero.y, 1.2);
      transformed.xz += lean * tip * tall;
      transformed.y -= dot(lean, lean) * tip * tall * 0.45;
      if (tall < 0.08) transformed *= 0.0;
      transformed += vec3(at.x, 0.0, at.y);
      vec3 base = texture2D(painted, uvAt).rgb;
      vec3 top = mix(base * 1.28 + vec3(0.03, 0.045, 0.0), vec3(0.93, 0.70, 0.22), crop * 0.85);
      top += gust * vec3(0.10, 0.12, 0.04);
      float bloomy = step(0.972, fract(seat.z * 57.0)) * step(0.45, noiseAt(at * 0.09)) * (1.0 - crop);
      vec3 petal = here.b > 0.25 && here.b < 0.5 ? vec3(0.35, 1.5, 1.7) : fract(seat.x * 91.0) < 0.5 ? vec3(1.0, 0.98, 0.9) : fract(seat.y * 77.0) < 0.5 ? vec3(1.0, 0.75, 0.15) : vec3(0.95, 0.5, 0.75);
      blade = mix(base * 0.93, mix(top, petal, bloomy), tip);
      ${''}`).replace('#include <common>', `#include <common>
      float hashAt(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noiseAt(vec2 p) { vec2 i = floor(p), f = fract(p); return mix(mix(hashAt(i), hashAt(i + vec2(1, 0)), f.x), mix(hashAt(i + vec2(0, 1)), hashAt(i + vec2(1, 1)), f.x), f.y); }`),
    fragmentHead: 'varying vec3 blade;',
    color: 'diffuseColor.rgb = blade;',
  }));
  const compile = grass.material.onBeforeCompile;
  grass.material.onBeforeCompile = (shader) => { compile(shader); shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  grassMesh = grass;
  grass.userData.most = count;
  grass.frustumCulled = false;
  grass.receiveShadow = true;
  scene.add(grass);
}

// ---------- Trees ----------
function leafCard() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), c = canvas.getContext('2d');
  c.fillStyle = '#fff'; c.globalAlpha = 0.004; c.fillRect(0, 0, 128, 128); c.globalAlpha = 1; // keeps the see-through parts white
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 7 + (i / 26) * 41, v = 215 + ((i * 53) % 40);
    c.save(); c.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); c.rotate(a + 0.6);
    c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.ellipse(0, 0, 14, 7, 0, 0, 7); c.fill(); c.restore();
  }
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const leaves = patch(toon({ map: leafCard(), alphaTest: 0.5, side: T.DoubleSide, vertexColors: true }), {
  see: false,
  vertex: (code) => code.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec3 root = instanceMatrix[3].xyz;
    transformed.xz += (sin(time * 1.6 + root.x + position.y * 1.7) * 0.05 + sin(time * 4.3 + position.x * 5.0) * 0.02) * position.y * 0.4;`),
});
{
  const compile = leaves.onBeforeCompile; // the cards share the round shape's light, whichever way they face
  leaves.onBeforeCompile = (shader) => { compile(shader); shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
}
const barkPaint = patch(toon({ color: 0x8a6248 }), { see: false });

function crown(blobs, cards) {
  const position = [], normal = [], uv = [], shade = [], index = [], v = new T.Vector3(), n = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
  const low = Math.min(...blobs.map((b) => b[1] - b[3])), high = Math.max(...blobs.map((b) => b[1] + b[3]));
  let k = 0;
  const rnd = () => hash(k++, 91);
  for (const [x, y, z, r, squash = 0.85] of blobs) for (let i = 0; i < cards * r * r; i++) {
    n.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
    const out = r * (0.62 + rnd() * 0.36), cx = x + n.x * out, cy = y + n.y * out * squash, cz = z + n.z * out, size = 0.72 + rnd() * 0.38;
    q.setFromEuler(e.set((rnd() - 0.5) * 1.6 + n.y * -0.7, Math.atan2(n.x, n.z) + (rnd() - 0.5) * 1.4, rnd() * 6.28, 'YXZ'));
    const at = position.length / 3, light = lerp(0.62, 1.08, smooth(low, high, cy)) * (0.93 + rnd() * 0.12);
    n.y += 0.25; n.normalize();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(a * size, b * size, 0).applyQuaternion(q);
      position.push(cx + v.x, cy + v.y, cz + v.z); normal.push(n.x, n.y, n.z); uv.push(a * 0.5 + 0.5, b * 0.5 + 0.5); shade.push(light, light, light);
    }
    index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(shade, 3)); g.setIndex(index);
  return g;
}
const limb = (from, to, a, b) => {
  const f = new T.Vector3(...from), t = new T.Vector3(...to), g = new T.CylinderGeometry(b, a, f.distanceTo(t), 7).translate(0, f.distanceTo(t) / 2, 0);
  return g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), t.sub(f).normalize())).translate(...from);
};
const trunkOf = (list) => T.mergeGeometries(list.map((l) => limb(...l)));
const LOOKS = {
  round: [crown([[0, 4.6, 0, 1.9], [1.5, 3.7, 0.3, 1.35], [-1.4, 3.9, -0.3, 1.4], [0.2, 3.7, 1.2, 1.2], [0.3, 6, 0, 1.25]], small ? 7 : 11), trunkOf([[[0, -0.3, 0], [0.15, 2.4, 0], 0.36, 0.24], [[0.15, 2.3, 0], [1.3, 3.7, 0.2], 0.17, 0.08], [[0.12, 2.1, 0], [-1.2, 3.8, -0.2], 0.16, 0.07], [[0.15, 2.4, 0], [0, 4.4, 0], 0.22, 0.1]])],
  pine: [crown([[0, 2.2, 0, 1.7, 0.45], [0, 3.6, 0, 1.4, 0.5], [0, 4.9, 0, 1.08, 0.55], [0, 6.1, 0, 0.75, 0.7], [0, 7, 0, 0.42, 1]], small ? 9 : 15), trunkOf([[[0, -0.3, 0], [0, 5.5, 0], 0.27, 0.08]])],
};
const groves = [];
const LEAF = { leaf: [0x6fbf45, 0x8ccf4e], pine: [0x3f9a63, 0x58ab62], blossom: [0xffa9c6, 0xffc4d6], amber: [0xf0a13a, 0xf6c04a], murk: [0x4b87b8, 0x7a6fd0] };
{
  const backdrop = []; // extra trees on the cliffs, out of reach
  for (let i = 0; i < 150; i++) {
    const a = (hash(i, 5) - 0.5) * 2.7, d = 93 + hash(i, 6) * 42, x = Math.sin(a) * d, z = -Math.cos(a) * d;
    if (S.lineDistance(S.RIVER, x, z) > 8 && water(x, z) < -3) backdrop.push({ x, z, size: 1 + hash(i, 7) * 0.9, turn: i, kind: hash(i, 8) < 0.5 ? 'pine' : 'leaf' });
  }
  const all = [...S.TREES, ...backdrop], at = new T.Object3D(), tint = new T.Color();
  for (const [look, [crownShape, trunk]] of Object.entries(LOOKS)) {
    const list = all.filter((t) => (t.kind === 'pine') === (look === 'pine'));
    const top = new T.InstancedMesh(crownShape, leaves, list.length), bark = new T.InstancedMesh(trunk, barkPaint, list.length);
    for (const t of list) {
      at.position.set(t.x, ground(t.x, t.z), t.z); at.rotation.y = t.turn; at.scale.setScalar(t.size); at.updateMatrix();
      t.matrix = at.matrix.clone();
      t.tint = tint.set(LEAF[t.kind][0]).lerp(new T.Color(LEAF[t.kind][1]), hash(Math.round(t.x * 9), 44)).clone();
      t.ball = new T.Sphere(new T.Vector3(t.x, at.position.y + 3.5, t.z), 9);
    }
    top.setColorAt(0, tint);
    for (const m of [top, bark]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
    bark.receiveShadow = true;
    groves.push({ list, top, bark });
  }
}
// Only the trees that can be seen, or that throw a shadow near the uncle, are sent to be drawn.
// A tree that stands between the camera and the uncle politely ducks.
const view = new T.Frustum(), lens = new T.Matrix4(), squat = new T.Matrix4(), sight = new T.Line3(), nearest = new T.Vector3();
function cull(dt) {
  view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const hero = uniforms.hero.value, watching = uniforms.heroView.value.z < -1;
  sight.set(camera.position, nearest.copy(hero).setY(hero.y + 1.2)); // copied by set()
  for (const { list, top, bark } of groves) {
    let n = 0;
    for (const t of list) {
      if (!view.intersectsSphere(t.ball) && Math.hypot(t.x - hero.x - 8, t.z - hero.z - 6) > 26) { t.duck = 0; continue; }
      const blocking = watching && Math.abs(t.x - hero.x) < 12 && t.z > hero.z + 0.6 && t.z < camera.position.z + 5 && sight.closestPointToPoint(t.ball.center, true, nearest).distanceTo(t.ball.center) < 2.5 * t.size + 1;
      t.duck = lerp(t.duck ?? 0, blocking ? 0.88 : 0, dt === 0 ? 1 : 1 - Math.exp(-7 * dt));
      squat.copy(t.matrix);
      if (t.duck > 0.01) squat.scale(nearest.setScalar(1 - t.duck));
      top.setMatrixAt(n, squat); bark.setMatrixAt(n, squat); top.setColorAt(n++, t.tint);
    }
    top.count = bark.count = n;
    top.instanceMatrix.needsUpdate = bark.instanceMatrix.needsUpdate = top.instanceColor.needsUpdate = true;
  }
}

// ---------- Buildings and odds and ends ----------
const loader = new T.GLTFLoader();
export const loads = [];
const painted = new Map();
function put(path, spots) { // each spot: x, z, scale, turn, height
  loads.push(loader.loadAsync(`models/${path}.gltf`).then(({ scene: model }) => {
    model.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      const key = m.material.map?.name ?? path;
      if (!painted.has(key)) painted.set(key, patch(toon({ map: m.material.map })));
      m.material = painted.get(key);
    });
    for (const [x, z, scale, turn = 0, y] of spots) {
      const copy = model.clone();
      copy.position.set(x, y ?? Math.min(0, ground(x, z)), z);
      copy.rotation.y = turn;
      copy.scale.setScalar(scale);
      scene.add(copy);
    }
  }));
}
const [blacksmith, market, slippers, diggers, porters] = [-14, -7, 0, 7, 14];
put('village/building_blacksmith_blue', [[blacksmith, 5, 1.9]]);
put('village/building_market_blue', [[market, 5, 1.7]]);
put('village/building_home_A_blue', [[slippers, 5, 2.4], [porters, 5, 2.4], [-15, 17, 4, 2.4]]);
put('village/building_home_B_blue', [[diggers, 5, 2.2], [-5, 21, 4, 2.7], [7, 20, 4, 3.8]]);
put('village/building_tavern_blue', [[20, 21, 2.7, Math.PI]]);
put('village/building_windmill_blue', [[-38, 46, 5, 2.6]]);
put('village/building_well_blue', [[3.5, 12, 2.6]]);
put('spooky/shrine_candles', [[S.SHRINE.x, S.SHRINE.z - 1, 2]]);
put('spooky/skull_candle', [[-45, -26.4, 1, 0.4], [-39, -26.4, 1, -0.4], [-54, -36, 1], [-60, -33, 0.9, 1]]);
put('spooky/gravestone', [[-52, -27, 0.9, 0.3], [-54, -24, 0.8, 0.6], [-49, -36, 0.9, 1], [-46, -39, 0.8], [-31, -29, 0.8, 0.5], [-71, -31, 1, 0.8], [-44.6, -43.4, 0.9, 0.2], [-58.3, -33.2, 0.9, 0.5]]);
put('spooky/lantern_standing', [[-5, -9, 1.3], [5, -9, 1.3], [-10.5, 7, 1.1], [10.5, 7, 1.1], [16.5, 14.6, 1.2], [-31, -13, 1.2], [-20, -10, 1.2], [-49, -33, 1.2], [28, 31, 1.1], [41, -8, 1.1]]);
put('spooky/tree_dead_large', [[-50, -52, 1.2, 1], [-73, -46, 1.4, 2], [-57, -30, 1.1, 0.4], [-34, -31, 1.1, 3], [-70, -58, 1.3, 1.2]]);
put('village/rock_single_C', [[18, -34, 4], [-22, 9, 3], [57, 10, 4], [73, -12, 5], [-27, 47, 4], [28, 48, 4], [-51, -57, 5]]);
put('village/rock_single_E', [[14, 26, 3], [-30, 14, 3], [49, 28, 4], [-60, -56, 4], [79, 6, 4], [-3, -36, 4]]);
put('village/barrel', [[-16.6, 4.4, 3.4], [2.6, 5.4, 3.4], [23, 18.6, 4], [23.6, 19.6, 3.6], [29, 38, 3.6]]);
put('village/sack', [[-4.6, 5.6, 6], [16.6, 5.4, 6], [9.4, 5.4, 6], [-41, 42, 6], [-35, 42.4, 6]]);
put('village/bucket_water', [[5.4, 11.4, 4], [27.8, 35, 3.6], [-34, 43.5, 4]]);
put('village/waterlily_A', [[36, 40, 7, 0, WATER], [39, 35, 6, 1, WATER], [35, 49, 8, 2, WATER], [47, 36, 7, 1, WATER]]);
put('village/waterplant_A', [[32, 45, 6], [46, 32, 6, 1], [40, 57, 6]]);
{
  const wood = toon({ color: 0xb98556 }), dark = toon({ color: 0x8a5f3c });
  const plank = (x, y, z, w, h, d, m = wood) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; scene.add(b); };
  for (let i = 0; i < 9; i++) plank(41.2 + i * 0.86, 0.02, -5, 0.78, 0.12, 3.4); // the bridge
  for (const z of [-6.8, -3.2]) { plank(44.6, 0.75, z, 8, 0.12, 0.14, dark); for (const x of [41, 44.6, 48.2]) plank(x, 0.4, z, 0.2, 0.95, 0.2, dark); }
const jetty = new T.Group(); // reaches out towards the middle of the lake
  jetty.position.set(S.SPOTS.fish.x, 0, S.SPOTS.fish.z);
  jetty.rotation.y = Math.atan2(S.LAKE.x - S.SPOTS.fish.x, S.LAKE.z - S.SPOTS.fish.z);
  for (let i = 0; i < 6; i++) { const b = new T.Mesh(new T.BoxGeometry(2, 0.12, 0.62), wood); b.position.set(0, 0, 0.6 + i * 0.7); b.castShadow = b.receiveShadow = true; jetty.add(b); }
  for (const x of [-0.9, 0.9]) for (const z of [1, 4.2]) { const b = new T.Mesh(new T.BoxGeometry(0.2, 1.6, 0.2), dark); b.position.set(x, -0.3, z); b.castShadow = true; jetty.add(b); }
  scene.add(jetty);
}

// ---------- Mushrooms that light up the haunted wood ----------
{
  const spots = [];
  for (let i = 0; spots.length < 110 && i < 900; i++) {
    const a = hash(i, 71) * 6.28, d = Math.sqrt(hash(i, 72)) * (S.HAUNT.r + 2), x = S.HAUNT.x + Math.sin(a) * d, z = S.HAUNT.z + Math.cos(a) * d;
    if (water(x, z) > -1.5 || Math.hypot(x - SPIRE.x, z - SPIRE.z) < SPIRE.r + 1.2 || S.PATHS.some((p) => S.lineDistance(p, x, z) < 2.4) || Math.hypot(x - S.SHRINE.x, z - S.SHRINE.z) < 9) continue;
    for (let k = 0; k < 3; k++) spots.push([x + (hash(i, 73 + k) - 0.5) * 1.3, z + (hash(i, 77 + k) - 0.5) * 1.3, 0.55 + hash(i, 81 + k) * 0.9, hash(i, 90)]);
  }
  const cap = new T.InstancedMesh(new T.SphereGeometry(0.3, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.42, 0), new T.MeshBasicMaterial(), spots.length), stem = new T.InstancedMesh(new T.CylinderGeometry(0.08, 0.11, 0.5, 7).translate(0, 0.2, 0), toon({ color: 0xe6dcf5 }), spots.length), at = new T.Object3D(), tint = new T.Color();
  spots.forEach(([x, z, size, c], i) => { at.position.set(x, Math.min(0, ground(x, z)), z); at.scale.setScalar(size); at.updateMatrix(); cap.setMatrixAt(i, at.matrix); stem.setMatrixAt(i, at.matrix); cap.setColorAt(i, tint.set(c < 0.45 ? 0x4ff0dc : c < 0.8 ? 0xa06bff : 0xff7ad0).multiplyScalar(1.15)); });
  scene.add(cap, stem);
}

// ---------- Drifting pollen ----------
const motes = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms,
  vertexShader: `uniform float time; uniform vec3 hero; varying float seen; void main() {
    vec3 p = position * vec3(46.0, 9.0, 46.0); p.x += time * 0.8; p.z += sin(time * 0.3 + position.y * 20.0) * 2.0; p.y += sin(time * 0.7 + position.x * 30.0) * 0.5;
    p.xz += floor((hero.xz + vec2(0.0, -8.0) - p.xz) / 46.0 + 0.5) * 46.0;
    vec4 v = viewMatrix * vec4(p, 1.0); seen = 0.5 + 0.5 * sin(time * 1.3 + position.z * 60.0);
    gl_PointSize = min(9.0, 90.0 / -v.z); gl_Position = projectionMatrix * v; }`,
  fragmentShader: `uniform float night; uniform float spell; uniform float gloom; varying float seen; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(mix(mix(vec3(1.0, 0.95, 0.7), vec3(0.6, 1.0, 0.7), night), vec3(0.8, 0.4, 1.0), spell) * 1.2 + vec3(-0.6, 0.35, 0.5) * gloom, smoothstep(0.5, 0.0, d) * seen * (0.75 + gloom * 0.25)); }`,
}));
motes.geometry.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: 160 * 3 }, () => Math.random()), 3));
motes.frustumCulled = false;
scene.add(motes);

// ---------- Morning to night, following the tower ----------
const TIMES = [ // top of the sky, horizon, cloud, cloud shadow, sunlight, fill light
  [0x2f86e0, 0xc9eef7, 0xffffff, 0xb9d3ee, 0xffefcc, 0xc3d6ff],
  [0x4a86d8, 0xffe3b8, 0xfff4de, 0xe2bfc4, 0xffdf9f, 0xc9cdf5],
  [0x5a55b8, 0xff9f7a, 0xffc9a0, 0xa06aa8, 0xffb070, 0xbba6e6],
  [0x101a4c, 0x3d5a9e, 0x6f86c4, 0x2c3a78, 0x9fb8ff, 0x7f8fd8],
].map((row) => row.map((c) => new T.Color(c)));
const now = TIMES[0].map((c) => c.clone());
const SPELL = new T.Color(0x6a22c0), glowing = new T.Color(), GLOOM = [new T.Color(0x1d1747), new T.Color(0x4a3b8c)], WHITE = new T.Color(1, 1, 1);
export const wood = { lit: false }; // whether somebody has lit the lamps

export function paint(dt, progress, spell, see = true) { // call once per frame, before drawing
  uniforms.time.value += dt;
  uniforms.spell.value = lerp(uniforms.spell.value, spell, 1 - Math.exp(-4 * dt));
  const hero = uniforms.hero.value, at = Math.min(2.999, progress * 3), i = Math.floor(at), sp = uniforms.spell.value;
  const gloom = uniforms.gloom.value = lerp(uniforms.gloom.value, see ? smooth(S.HAUNT.r + 4, S.HAUNT.r - 9, Math.hypot(hero.x - S.HAUNT.x, hero.z - S.HAUNT.z)) * (wood.lit ? 0.45 : 1) : 0, dt === 0 ? 1 : 1 - Math.exp(-1.6 * dt));
  now.forEach((c, k) => { c.copy(TIMES[i][k]).lerp(TIMES[i + 1][k], at - i); if (k < 4) c.lerp(SPELL, sp * 0.55); if (k < 2) c.lerp(GLOOM[k], gloom * 0.8); });
  const [top, low, cloud, under, warm, cool] = now;
  Object.assign(skyPaint.uniforms, { top: { value: top }, low: { value: low }, cloud: { value: cloud }, under: { value: under } });
  uniforms.night.value = smooth(0.72, 1, progress);
  waterPaint.uniforms.haze.value.copy(low);
  scene.fog.color.copy(low);
  sun.color.copy(warm);
  fill.color.copy(cool);
  sun.intensity = lerp(2.7, 1.5, uniforms.night.value) * (1 - gloom * 0.6);
  fill.intensity = lerp(2, 1.5, uniforms.night.value) * (1 - gloom * 0.12);
  scene.fog.near = uniforms.hazeFrom.value = lerp(45, 14, gloom);
  scene.fog.far = uniforms.hazeTo.value = lerp(330, 95, gloom);
  uniforms.light.value.copy(warm).multiplyScalar(sun.intensity * 0.27).add(glowing.copy(cool).multiplyScalar(fill.intensity * 0.26)).lerp(WHITE, 0.25); // what falls on the sprites
  sky.position.copy(camera.position);
  
  const snap = (v) => Math.round(v * 13) / 13; // stops the shadow edges crawling
  sun.position.set(snap(hero.x) + 26, 44, snap(hero.z) + 18);
  sun.target.position.set(snap(hero.x), 0, snap(hero.z) - 6);
  uniforms.heroView.value.set(hero.x, hero.y + 1.4, hero.z).applyMatrix4(camera.matrixWorldInverse);
  if (!see) uniforms.heroView.value.set(0, 0, -0.01); // nobody to keep in view
  cull(dt);
}

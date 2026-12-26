// Pixel-art sprites. Every person is a small puppet, posed one frame at a time like a stop-motion film.
// Whenever the pose changes, the puppet is drawn very small into a square of a big sheet with a few flat shades,
// then given an outline. The world only ever shows those little drawings, standing up and facing the camera.
import * as T from './vendor/three.js';
import { camera, ground, renderer, scene, uniforms } from './world.js';

const CELL = 128, SHEET = 2048, ROW = SHEET / CELL, FOOT = 20, PITCH = 0.36; // the last two: pixels under the feet, and how far the camera looks down
export const PX = 0.042; // metres to a pixel
const half = (CELL * PX) / 2;
const lens = new T.OrthographicCamera(-half, half, (CELL - FOOT) * PX, -FOOT * PX, 0.1, 30);
lens.position.set(0, Math.sin(PITCH) * 12, Math.cos(PITCH) * 12);
lens.lookAt(0, 0, 0);
const target = (options) => new T.WebGLRenderTarget(SHEET, SHEET, { generateMipmaps: false, ...options });
const raw = target({ minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: new T.DepthTexture(SHEET, SHEET) });
export const sheet = target({ depthBuffer: false });

// ---------- Puppets ----------
// tint: the colour. tag.x: which limb it is, for the lines between them. tag.y: 0 plain, 1 glows, 2 checked cloth.
const puppet = new T.ShaderMaterial({
  side: T.DoubleSide,
  vertexShader: `attribute vec3 tint; attribute vec2 tag; varying vec3 colour; varying vec3 n; varying vec3 at; flat varying vec2 kind;
    void main() { colour = tint; kind = tag; at = position; n = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec3 colour; varying vec3 n; varying vec3 at; flat varying vec2 kind;
    const float bayer[4] = float[4](-0.375, 0.125, 0.375, -0.125);
    void main() {
      vec3 c = colour;
      if (kind.y > 1.5) { vec2 k = fract(vec2(atan(at.x, at.z) * 2.55, at.y * 6.2)); c = k.x < 0.24 || k.y < 0.26 ? vec3(0.95, 0.77, 0.36) : c; }
      if (kind.y < 0.5 || kind.y > 1.5) {
        ivec2 p = ivec2(gl_FragCoord.xy) & 1;
        float l = dot(normalize(gl_FrontFacing ? n : -n), normalize(vec3(-0.5, 0.75, 0.62))) + bayer[p.x + p.y * 2] * 0.16;
        if (l < -0.08) c = c * vec3(0.56, 0.47, 0.64); else if (l < 0.3) c = c * vec3(0.78, 0.70, 0.80); else if (l > 0.9) c = min(vec3(1.0), c * vec3(1.14, 1.12, 1.02) + 0.05);
      }
      gl_FragColor = vec4(c, (kind.x + (kind.y == 1.0 ? 128.0 : 0.0)) / 255.0);
    }`,
});
const outliner = new T.FullScreenQuad(new T.ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { raw: { value: raw.texture }, far: { value: raw.depthTexture } },
  vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D raw; uniform sampler2D far;
    const ivec2 way[4] = ivec2[4](ivec2(0, 1), ivec2(1, 0), ivec2(-1, 0), ivec2(0, -1));
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      vec4 c = texelFetch(raw, p, 0);
      if (c.a == 0.0) { // the line round the outside takes its colour from what it surrounds
        vec4 n = vec4(0.0);
        for (int i = 0; i < 4; i++) { vec4 o = texelFetch(raw, p + way[i], 0); if (o.a > 0.0 && o.a < 0.5) n = o; }
        gl_FragColor = n.a > 0.0 ? vec4(n.rgb * 0.26 + vec3(0.05, 0.02, 0.09), 1.0) : vec4(0.0);
        return;
      }
      if (c.a > 0.5) { gl_FragColor = vec4(c.rgb * 0.8, 0.8); return; } // glowing: marked by a little less alpha
      float z = texelFetch(far, p, 0).r;
      for (int i = 0; i < 4; i++) { // a line where one limb passes in front of another
        vec4 o = texelFetch(raw, p + way[i], 0);
        if (o.a > 0.0 && o.a < 0.5 && abs(o.a - c.a) > 0.001 && texelFetch(far, p + way[i], 0).r < z - 0.0022) { c.rgb *= vec3(0.5, 0.42, 0.56); break; }
      }
      if (texelFetch(raw, p + ivec2(0, 1), 0).a == 0.0) c.rgb = min(vec3(1.0), c.rgb * 1.16 + 0.03); // lit along the top edge
      gl_FragColor = vec4(c.rgb, 1.0);
    }`,
}));

export function part(parent, geometry, colour, x = 0, y = 0, z = 0, kind = 0) {
  const mesh = new T.Mesh(geometry, puppet);
  mesh.position.set(x, y, z);
  mesh.userData = { colour, kind };
  parent.add(mesh);
  return mesh;
}
export function joint(parent, x = 0, y = 0, z = 0) {
  const group = new T.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}
// Joins the shapes of each limb into one, so a puppet is only a handful of things to draw.
export function bake(root) {
  const limbs = [];
  root.traverse((o) => { if (o.children.some((c) => c.isMesh)) limbs.push(o); });
  limbs.forEach((limb, i) => {
    const shapes = limb.children.filter((c) => c.isMesh).map((m) => {
      m.updateMatrix();
      const g = m.geometry.applyMatrix4(m.matrix), n = g.attributes.position.count, { colour, kind } = m.userData, c = [(colour >> 16) / 255, ((colour >> 8) & 255) / 255, (colour & 255) / 255];
      g.deleteAttribute('uv');
      g.setAttribute('tint', new T.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, k) => c[k % 3]), 3));
      g.setAttribute('tag', new T.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, k) => (k % 2 ? kind : i + 1)), 2));
      limb.remove(m);
      return g;
    });
    limb.add(new T.Mesh(T.mergeGeometries(shapes), puppet));
  });
  return root;
}

// ---------- Showing them ----------
const quad = new T.PlaneGeometry(1, 1).translate(0.5, 0.5, 0);
function crowd(texture, size, most) {
  const geometry = new T.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  const seat = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4), rect = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4), wash = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4), extra = new T.InstancedBufferAttribute(new Float32Array(most * 3), 3);
  const all = Object.entries({ seat, rect, wash, extra });
  for (const [name, a] of all) { a.setUsage(T.DynamicDrawUsage); geometry.setAttribute(name, a); }
  const mesh = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { ...uniforms, sheet: { value: texture }, haze: { value: scene.fog.color } },
    vertexShader: `attribute vec4 seat; attribute vec4 rect; attribute vec4 wash; attribute vec3 extra; varying vec2 texel; varying vec4 tone; varying float away;
      void main() {
        vec2 q = position.xy * rect.zw; q.x -= rect.z * 0.5; q.y -= extra.x;
        texel = rect.xy + vec2(extra.y > 0.5 ? 1.0 - position.x : position.x, position.y) * rect.zw;
        tone = wash;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 side = seat.xyz + right * q.x * ${PX} * seat.w;
        vec4 flatly = viewMatrix * vec4(side + up * q.y * ${PX} * seat.w, 1.0);
        // It is drawn facing the camera, but hides and is hidden as if it stood up straight.
        vec4 upright = viewMatrix * vec4(side + vec3(0.0, q.y * ${(PX / Math.cos(PITCH)).toFixed(4)} * seat.w, 0.0), 1.0);
        upright.z += extra.z;
        away = -flatly.z;
        gl_Position = projectionMatrix * flatly;
        vec4 depth = projectionMatrix * upright;
        gl_Position.z = depth.z / depth.w * gl_Position.w;
      }`,
    fragmentShader: `uniform sampler2D sheet; uniform vec3 haze; uniform vec3 light; uniform float hazeFrom; uniform float hazeTo; varying vec2 texel; varying vec4 tone; varying float away;
      void main() {
        vec2 t = texel - 0.5, w = max(fwidth(texel), vec2(0.0001)), k = clamp((fract(t) - 0.5) / min(w, vec2(1.0)) + 0.5, 0.0, 1.0); // even pixels at any size
        vec4 c = texture2D(sheet, (floor(t) + 0.5 + k) / ${size.toFixed(1)});
        if (c.a < 0.5) discard;
        float glow = texelFetch(sheet, ivec2(texel), 0).a < 0.9 && c.a < 0.95 ? 1.0 : 0.0;
        vec3 p = pow(c.rgb / c.a, vec3(2.2));
        p = mix(p, tone.rgb * (0.35 + dot(p, vec3(0.5, 0.9, 0.3))), tone.a);
        p *= mix(light, vec3(1.7), glow);
        p = mix(p, haze, smoothstep(hazeFrom, hazeTo, away) * (1.0 - glow * 0.6));
        gl_FragColor = vec4(p, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  let n = 0;
  return {
    begin() { n = 0; },
    add(x, y, z, scale, [rx, ry, rw, rh], foot, { flip = false, wash: [r, g, b, a] = [0, 0, 0, 0], lift = 0.4 } = {}) {
      if (n === most) return;
      seat.setXYZW(n, x, y, z, scale); rect.setXYZW(n, rx, ry, rw, rh); wash.setXYZW(n, r, g, b, a); extra.setXYZ(n++, foot, flip ? 1 : 0, lift);
    },
    end() { geometry.instanceCount = n; for (const [, a] of all) a.needsUpdate = true; },
  };
}
const people = crowd(sheet.texture, SHEET, 256);

// Round shadows, in the same chunky pixels.
const spots = (() => {
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 at; varying float size; void main() { at = position.xz; size = length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 at; varying float size; void main() { float k = size / 0.07; vec2 p = (floor(at * k) + 0.5) / k; if (length(p) > 1.0) discard; gl_FragColor = vec4(0.05, 0.03, 0.14, 0.34); }',
  }), 300);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
})();
const place = new T.Matrix4();
let dark = 0;
export function shadow(x, z, r, y = Math.max(-0.2, ground(x, z)) + 0.05) {
  if (dark < 300) spots.setMatrixAt(dark++, place.makeScale(r, 1, r * 0.8).setPosition(x, y, z));
}

let cells = 0;
const stage = new T.Scene(), view = new T.Frustum(), both = new T.Matrix4(), point = new T.Vector3();
// pose(clip, frame, options) moves the joints. It is only asked for when the picture has to change.
export class Actor {
  constructor(puppet, scale = 1) { Object.assign(this, puppet, { scale, cell: cells++, key: '', yaw: 0, x: 0, y: 0, z: 0, shown: false }); }
  // clip and frame: which drawing. options: anything else that changes it.
  show(x, y, z, yaw, clip, frame = 0, { shade = 0.55, wash, lift, scale = 1, ...options } = {}) {
    Object.assign(this, { x, y, z, yaw });
    point.set(x, y + 1.5, z);
    if (!view.containsPoint(point) && point.distanceTo(camera.position) > 14 && camera.position.distanceTo(point) > 0) { point.project(camera); if (Math.abs(point.x) > 1.25 || Math.abs(point.y) > 1.5 || point.z > 1) return; }
    const turn = Math.round(((yaw - Math.atan2(camera.position.x - x, camera.position.z - z)) / (Math.PI * 2)) * 16);
    const key = `${clip}${frame}|${((turn % 16) + 16) % 16}|${Object.values(options).join()}`;
    if (key !== this.key) { this.key = key; this.pose(clip, frame, options); this.root.rotation.y = (turn / 16) * Math.PI * 2; waiting.push(this); }
    const size = this.scale * scale;
    people.add(x, y, z, size, [(this.cell % ROW) * CELL, Math.floor(this.cell / ROW) * CELL, CELL, CELL], FOOT, { wash, lift });
    if (shade) shadow(x, z, shade * size);
  }
  // Where a joint is in the world, near enough.
  find(joint, out, x = 0, y = 0, z = 0) {
    this.root.updateMatrixWorld();
    joint.localToWorld(out.set(x, y, z));
    const c = Math.cos(this.yaw - this.root.rotation.y), s = Math.sin(this.yaw - this.root.rotation.y);
    return out.set(this.x + (out.x * c + out.z * s) * this.scale, this.y + out.y * this.scale, this.z + (out.z * c - out.x * s) * this.scale);
  }
}
const waiting = [];
export function beginSprites() {
  people.begin();
  dark = 0;
  view.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}
const clear = new T.Color();
export function endSprites() { // draws the sprites whose pose has changed
  people.end();
  spots.count = dark;
  spots.instanceMatrix.needsUpdate = true;
  if (!waiting.length) return;
  renderer.getClearColor(clear);
  const alpha = renderer.getClearAlpha();
  renderer.setClearColor(0, 0);
  for (const a of waiting) {
    const x = (a.cell % ROW) * CELL, y = Math.floor(a.cell / ROW) * CELL;
    for (const t of [raw, sheet]) { t.viewport.set(x, y, CELL, CELL); t.scissor.set(x, y, CELL, CELL); t.scissorTest = true; }
    stage.children.length = 0;
    stage.add(a.root);
    renderer.setRenderTarget(raw);
    renderer.clear();
    renderer.render(stage, lens);
    renderer.setRenderTarget(sheet);
    outliner.render(renderer);
  }
  waiting.length = 0;
  renderer.setRenderTarget(null);
  renderer.setClearColor(clear, alpha);
}
export { crowd };

// Draws every block in the game. Plain cubes, painted with the pixel art in tiles.js.
import * as T from './vendor/three.js';
import * as W from './world.js';
import { FRAMES, tiles } from './tiles.js';

const cube = new T.BoxGeometry(0.99, 0.99, 0.99);
const paint = W.patch(W.toon({}), { // the instance colour isn't a colour: red is the material, green a random number, blue the flash of being cut
  extra: { tiles: { value: tiles } },
  head: 'varying vec2 tileAt; varying float onTop;',
  vertex: (code) => code.replace('#include <begin_vertex>', '#include <begin_vertex>\ntileAt = uv; onTop = step(0.5, abs(normal.y));'),
  fragmentHead: 'uniform highp sampler2DArray tiles; varying vec2 tileAt; varying float onTop; float shine;',
  color: `
    float kind = floor(vColor.r + 0.5), frame = mod(floor(time * 8.0 + vColor.g * 8.0), ${FRAMES}.0);
    vec2 at = tileAt; if (vColor.g > 0.5 && kind != 7.0) at.x = 1.0 - at.x;
    vec4 art = texture(tiles, vec3(at, (kind * 2.0 + onTop) * ${FRAMES}.0 + frame));
    if (kind == 8.0 && art.a < 0.35) { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard; art.rgb = vec3(0.42, 0.70, 0.90); } // half there
    shine = (kind == 2.0 || kind == 3.0 || kind == 4.0 || kind == 9.0) ? clamp((1.0 - art.a) * 2.0, 0.0, 1.0) : 0.0;
    diffuseColor.rgb = art.rgb * (0.94 + 0.12 * vColor.g);
    vec2 rim = abs(tileAt - 0.5); float line = step(0.44, max(rim.x, rim.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), vColor.b * 0.6);`,
  glow: 'totalEmissiveRadiance += art.rgb * shine * (kind == 9.0 ? 1.15 : 0.8) + vec3(1.3, 0.9, 1.8) * vColor.b * (0.25 + line * 1.4);',
});
export function blocks(most) {
  const mesh = new T.InstancedMesh(cube, paint, most);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.setColorAt(0, new T.Color(0, 0, 0));
  mesh.count = 0;
  W.scene.add(mesh);
  return mesh;
}
const dummy = new T.Object3D();
export const HIDDEN = new T.Matrix4().makeScale(0, 0, 0);
export function setBlock(mesh, i, kind, x, y, z, size = 1, turn = 0, tilt = 0, shade = i, flash = 0) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(tilt, turn, tilt * 0.7);
  dummy.scale.setScalar(size);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
  const c = mesh.instanceColor.array;
  c[i * 3] = kind; c[i * 3 + 1] = ((shade * 37) % 64) / 64; c[i * 3 + 2] = flash;
}
export const dirty = (mesh) => { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; };

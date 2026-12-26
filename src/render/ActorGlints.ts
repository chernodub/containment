import * as T from 'three';
import { markerMaterial, worldMarkerMaterial } from './markers/MarkerArt';
import { applySurfacePolygonOffset } from './world/surfaceDepthLayers';

// A broad, soft reflection under the body and three broken patches at the feet.
// The centres are independent so the light has no common perimeter.
const glazes = [
  [-.04, .03, 1.09, .84, .19],
  [-.64, .29, .59, .38, .30],
  [.48, .55, .54, .31, .35],
  [.26, -.62, .68, .28, .22],
] as const;

/** One indexed mesh per actor cue. Only the small position range for the
 * moving flecks changes. The model owns both resources through disposeModel. */
export function actorGlints(root: T.Group, count: number, deckRadius = 0) {
  const pos: number[] = [], colors: number[] = [], indices: number[] = [];
  const tint = new T.Color();
  function vertex(x: number, z: number, color: number, opacity: number) {
    tint.setHex(color);
    pos.push(x, 0, z);
    colors.push(tint.r, tint.g, tint.b, opacity);
  }
  if (deckRadius) for (const [x, z, w, h, opacity] of glazes) {
    const base = pos.length / 3;
    vertex(x * deckRadius, z * deckRadius, 0xffc15d, opacity);
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      const dz = Math.sin(a) * h * (1 + .21 * Math.cos(a * 3 + x));
      vertex((x + w * Math.cos(a) + dz * .43) * deckRadius, (z + dz) * deckRadius, 0xff7c12, 0);
      indices.push(base, base + i + 1, base + (i + 1) % 9 + 1);
    }
  }

  const first = pos.length / 3;
  for (let i = 0; i < count; i++) {
    const v = first + i * 5;
    vertex(0, 0, 0xff9229, 0);
    vertex(0, 0, 0xffb539, .76);
    vertex(0, 0, 0xffed9a, .86);
    vertex(0, 0, 0xffd36a, .94);
    vertex(0, 0, 0xfffee1, 1);
    indices.push(v, v+1, v+4, v+1, v+2, v+4, v+2, v+3, v+4, v+3, v, v+4);
  }
  const positions = new T.Float32BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  const material = deckRadius ? worldMarkerMaterial() : markerMaterial();
  material.userData.actorMaterial = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.name = deckRadius ? 'elite-ground-halo' : 'warden-wall-stun';
  mesh.renderOrder = deckRadius ? 0 : 900;
  mesh.frustumCulled = false;
  root.add(mesh);

  function spark(i: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, width: number) {
    const v = first + i * 5;
    const gain = width / Math.max(.001, Math.hypot(dx, dz));
    const sx = -dz * gain, sz = dx * gain;
    positions.setXYZ(v, x - dx, y - dy, z - dz);
    positions.setXYZ(v+1, x - dx * .35 + sx, y - dy * .35, z - dz * .35 + sz);
    positions.setXYZ(v+2, x, y, z);
    positions.setXYZ(v+3, x - dx * .19 - sx * .79, y - dy * .19, z - dz * .19 - sz * .79);
    positions.setXYZ(v+4, x - dx * .26, y - dy * .26, z - dz * .26);
  }
  function finish() {
    positions.clearUpdateRanges();
    positions.addUpdateRange(first * 3, count * 15);
    positions.needsUpdate = true;
  }
  return { mesh, spark, finish };
}

/** Brass filings catch the light close to the plated feet, then drift
 * upward and cool. Ground light stays still as the animal turns. */
export function eliteDeckLight(root: T.Group, radius: number) {
  const light = actorGlints(root, 9, radius);
  const { mesh } = light;
  mesh.position.y = .045;
  applySurfacePolygonOffset(mesh.material, 'thresholdTrim');
  let lastTime = -1;
  function update(time: number, calm: boolean) {
    if (!mesh.visible) return;
    mesh.rotation.y = -root.rotation.y;
    const clock = calm ? .57 : time;
    if (clock === lastTime) return;
    lastTime = clock;
    mesh.material.opacity = .93 + .07 * Math.sin(clock * 2.1);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + .32 * Math.sin(i * 3.7);
      const t = (i * .618 + clock * (.68 + .18 * Math.sin(i * 1.6))) % 1;
      const heat = Math.sin(t * Math.PI);
      const span = radius * (.86 + .15 * Math.cos(i * 2.2) + .09 * t);
      const dx = Math.cos(a), dz = Math.sin(a);
      const wind = .13 * t * Math.sin(a + 3.1 * t);
      light.spark(i, span * dx - dz * wind, .037 + t * (.21 + .11 * dx), span * dz + dx * wind,
        (.08 * dx - .15 * dz) * heat, (.034 + .082 * t) * heat, -.096 * heat,
        (.026 + .019 * heat) * heat);
    }
    light.finish();
  }
  function reset() {
    mesh.visible = true;
    mesh.castShadow = mesh.receiveShadow = false;
    lastTime = -1;
    update(0, true);
  }
  reset();
  return { mesh, update, reset };
}

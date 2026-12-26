import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Profile = readonly (readonly [number, number])[];

/** A single instanced, double-faced armour cassette, one metre along X.
 * Through-pieces key into the spine, so the braces sit on both sides of
 * the wall without extra draws or coincident backplates. */
export function buildBulwarkPanel(): T.BufferGeometry {
  const parts: T.BufferGeometry[] = [];
  function panel(path: Profile, depth: number, bevel: number, light: number): void {
    const shape = new T.Shape(path.map(([x, y]) => new T.Vector2(x, y)));
    const part = new T.ExtrudeGeometry(shape, {
      depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1,
    });
    part.translate(0, 0, -.5 * depth);
    const pos = part.getAttribute('position'), normals = part.getAttribute('normal');
    // Match the source kit's channel convention for emitter, bevel, occlusion
    // and emissive weight. Keep the recessed spine dark under the key light.
    const color = new T.BufferAttribute(new Float32Array(pos.count * 4), 4);
    for (let i = 0; i < pos.count; i++) {
      const z = Math.abs(normals.getZ(i));
      const edge = z > .15 && z < .95;
      color.setXYZW(i, light, edge ? 1 : .16, .17 + pos.getY(i) * .63, light * .56);
    }
    part.setAttribute('color', color);
    parts.push(part);
  }

  panel([
    [-.466, .034], [.466, .034], [.466, .87], [.35, 1.10],
    [.26, 1.10], [.23, 1.19], [-.23, 1.19], [-.26, 1.10], [-.35, 1.10], [-.466, .87],
  ], .12, .034, 0);
  // Opposed diagonal shoulder pads leave a recessed chevron in the spine.
  for (const sign of [-1, 1]) {
    panel([
      [.055 * sign, .45], [.414 * sign, .73], [.414 * sign, .88],
      [.32 * sign, 1.054], [.055 * sign, 1.054],
    ], .19, .026, .15);
    panel([
      [.066 * sign, .17], [.414 * sign, .17], [.414 * sign, .586], [.066 * sign, .32],
    ], .193, .022, .04);
    panel([
      [.126 * sign, .66], [.354 * sign, .828], [.318 * sign, .913], [.093 * sign, .74],
    ], .257, .009, 1);
  }
  panel([[-.414, .04], [.414, .04], [.414, .104], [-.414, .104]], .244, .016, .12);
  panel([
    [-.308, 1.139], [.308, 1.139], [.265, 1.23], [-.265, 1.23],
  ], .223, .02, .38);
  // Two dark louvres break up the cap's broad top face at the
  // overhead gameplay angle. The centre stays clear for the pilot light.
  for (const sign of [-1, 1]) {
    const x = .178 * sign;
    panel([
      [x - .042, 1.235], [x + .042, 1.235], [x + .042, 1.278], [x - .042, 1.278],
    ], .175, .007, .01);
  }
  panel([[-.082, 1.23], [.082, 1.23], [.071, 1.27], [-.071, 1.27]], .27, .008, 1);
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  if (!merged) throw Error('Bulwark panel geometry has incompatible vertex attributes');
  return merged;
}

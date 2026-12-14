import type {RoomCutawayTargets} from './RoomCutawayTargets';
import * as T from 'three';

type Body = {x:number; y:number; radius:number};
type Actor = Body & {id:number; windupMs?:number; chargeMs?:number};
type Model = {height:number; root?:T.Object3D};
export type InteriorCutaway = {bounds:T.Box3; actorsOnly?:boolean};

const MAX_CUTAWAY_LENSES = 6;
const cutawayConfig = { value: new T.Vector4(0, 1, 0.30, 0) };
const cutawayBounds = { value: new T.Vector4() };
// Both passes read the same view-space capsules. Store the vec4 arrays
// in GPU order once, and skip their upload when the loop has no lenses.
const cutawayLensA = new Float32Array(MAX_CUTAWAY_LENSES * 4);
const cutawayLensB = new Float32Array(MAX_CUTAWAY_LENSES * 4);
const activeSlotX = new Float64Array(MAX_CUTAWAY_LENSES);
const activeSlotZ = new Float64Array(MAX_CUTAWAY_LENSES);
type CutawayOptions = Readonly<{ vertexPlinthAlpha?: boolean; defaultPlinth?: number }>;
const hookedMaterials = new WeakMap<T.Material, CutawayOptions>();

/** Depth and color must discard precisely the same fragments. */
export function interiorCutawayOptions(source: T.Material): CutawayOptions | undefined {
  return hookedMaterials.get(source);
}

type SecondaryTracker = {
  active: boolean;
  key: number;
  x: number;
  z: number;
  yBottom: number;
  yTop: number;
  radius: number;
  maxWeight: number;
  weight: number;
  touched: boolean;
};

type State = {
  pieces: InteriorCutaway[];
  marineWeight: number;
  lastMarineX: number;
  lastMarineZ: number;
  trackers: SecondaryTracker[];
  selected: number[];
};

const states = new WeakMap<T.Object3D, State>();
const scratchA = new T.Vector3();
const scratchB = new T.Vector3();

function createTracker(): SecondaryTracker {
  return {
    active: false, key: 0, x: 0, z: 0, yBottom: 0, yTop: 1,
    radius: 1, maxWeight: 0.85, weight: 0, touched: false,
  };
}

/** Reset active GPU sightline lenses (title screen, room reflection capture, unloaded kit). */
export function clearInteriorCutaways(): void {
  cutawayConfig.value.x = 0;
}

/** Attach localized 3D sightline cutaway + IGN dither shader to a room-owned material. */
export function applyInteriorCutaway(
  material: T.Material,
  options: CutawayOptions = {},
): void {
  if (hookedMaterials.has(material)) return;
  const vertexPlinthAlpha = options.vertexPlinthAlpha ?? false;
  const defaultPlinth = options.defaultPlinth ?? 0.08;
  hookedMaterials.set(material, {vertexPlinthAlpha, defaultPlinth});
  const cacheSuffix = `:interior-cutaway-v1-${vertexPlinthAlpha ? 'va' : defaultPlinth.toFixed(3)}`;
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    if (shader.fragmentShader.includes('CONTAINMENT_INTERIOR_CUTAWAY')) return;
    shader.uniforms.cutawayConfig = cutawayConfig;
    shader.uniforms.cutawayBounds = cutawayBounds;
    // Standard finishes can also reuse the previous material's upload
    // within a light refresh. The depth shader has no lighting uniforms.
    const lights = shader.uniforms.directionalLights as (T.IUniform & {needsUpdate?: boolean}) | undefined;
    const lens = (value: Float32Array) => ({
      value,
      get needsUpdate() { return cutawayConfig.value.x > 0 && lights?.needsUpdate !== false; },
    });
    shader.uniforms.cutawayLensA = lens(cutawayLensA);
    shader.uniforms.cutawayLensB = lens(cutawayLensB);
    shader.vertexShader = 'varying vec3 vCutawayWorld;\nvarying vec3 vCutawayView;\nvarying float vCutawayPlinth;\n' +
      shader.vertexShader;
    if (vertexPlinthAlpha) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        vCutawayPlinth = 1.0;
        #ifdef USE_COLOR_ALPHA
          vCutawayPlinth = color.a;
          vColor.a = 1.0;
        #endif`,
      );
    } else {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCutawayPlinth = ${defaultPlinth.toFixed(4)};`,
      );
    }
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vCutawayView = mvPosition.xyz;
      #ifdef USE_INSTANCING
        vCutawayWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vCutawayWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif`,
    );

    const cutawayComputation = /* glsl */ `
      #include <clipping_planes_fragment>
      float cutawayFade = 1.0;
      float boundsScale = mix(1.0, -vCutawayView.z, cutawayConfig.y);
      vec2 outside = max(cutawayBounds.xy*boundsScale - vCutawayView.xy,
                         vCutawayView.xy - cutawayBounds.zw*boundsScale);
      if (vCutawayPlinth < 0.98 && cutawayConfig.x > 0.5 && vCutawayWorld.y > vCutawayPlinth
          && max(outside.x, outside.y) <= cutawayConfig.w) {
        float plinthMask = smoothstep(vCutawayPlinth, vCutawayPlinth + 0.22, vCutawayWorld.y);
        for (int i = 0; i < 6; i++) {
          if (float(i) >= cutawayConfig.x) break;
          vec4 lensA = cutawayLensA[i];
          vec4 lensB = cutawayLensB[i];
          if (lensB.w <= 0.004) continue;
          float scaleA = mix(1.0, vCutawayView.z / min(lensA.z, -0.01), cutawayConfig.y);
          float scaleB = mix(1.0, vCutawayView.z / min(lensB.z, -0.01), cutawayConfig.y);
          vec2 a = lensA.xy * scaleA;
          vec2 b = lensB.xy * scaleB;
          vec2 ab = b - a;
          float t = clamp(dot(vCutawayView.xy - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
          float targetZ = mix(lensA.z, lensB.z, t);
          float frontDepth = vCutawayView.z - targetZ;
          if (frontDepth <= 0.06) continue;
          float depthRamp = smoothstep(0.06, 0.32, frontDepth);
          vec2 delta = (vCutawayView.xy - (a + ab * t)) * lensA.w;
          delta.y *= 1.12;
          float r = length(delta);
          if (r >= 1.0) continue;
          float radialClear = 1.0 - smoothstep(cutawayConfig.z, 1.0, r);
          radialClear = radialClear * radialClear * (3.0 - 2.0 * radialClear);
          cutawayFade = min(cutawayFade, 1.0 - radialClear * depthRamp * plinthMask * lensB.w);
        }
      }
    `;
    const opaqueDither = material.transparent ? '' : /* glsl */ `
      if (cutawayFade < 0.999) {
        float cutawayDither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (cutawayFade <= cutawayDither * 0.98 + 0.01) discard;
      }
    `;

    shader.fragmentShader = /* glsl */ `
      #define CONTAINMENT_INTERIOR_CUTAWAY
      uniform vec4 cutawayConfig;
      uniform vec4 cutawayBounds;
      uniform vec4 cutawayLensA[6];
      uniform vec4 cutawayLensB[6];
      varying vec3 vCutawayWorld;
      varying vec3 vCutawayView;
      varying float vCutawayPlinth;
    ` + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', cutawayComputation + opaqueDither)
      .replace(
        '#include <color_fragment>',
        material.transparent
          ? `#include <color_fragment>\ndiffuseColor.a *= cutawayFade;\nif (diffuseColor.a < 0.004) discard;`
          : `#include <color_fragment>\ndiffuseColor.rgb *= mix(0.68, 1.0, cutawayFade);`,
      );
    if (shader.fragmentShader.includes('#include <emissivemap_fragment>')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= cutawayFade * cutawayFade;`,
      );
    }
  };
  material.customProgramCacheKey = () => key.includes(':interior-cutaway-v1-') ? key : `${key}${cacheSuffix}`;
  material.needsUpdate = true;
}

/** Room-owned cutaway bounding boxes drive 3D sightline ray checks without per-frame VBO writes. */
export function registerOriginalInteriorCutaways(root: T.Object3D, pieces: InteriorCutaway[], replace = false): void {
  if (!pieces.length && !replace) return;
  const existing = states.get(root);
  if (existing) { if (replace) existing.pieces.length = 0; existing.pieces.push(...pieces); return; }
  states.set(root, {
    pieces: [...pieces],
    marineWeight: 0,
    lastMarineX: Number.NaN,
    lastMarineZ: Number.NaN,
    trackers: Array.from({ length: 16 }, createTracker),
    selected: new Array(MAX_CUTAWAY_LENSES).fill(-1),
  });
}

/** Register independently bounded parts from a merged opaque assembly. */
export function registerInteriorPartCutaways(root: T.Object3D, mesh: T.Mesh): void {
  const ranges = mesh.geometry.userData.cutawayRanges as { bounds: T.Box3; start: number; end: number }[] | undefined;
  if (!ranges) return;
  mesh.updateWorldMatrix(true, false);
  registerOriginalInteriorCutaways(
    root,
    ranges
      .filter(range => range.bounds.max.y > 0.08)
      .map(({ bounds }) => ({ bounds: bounds.clone().applyMatrix4(mesh.matrixWorld) })),
  );
}

function projectBox(
  minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number,
  viewProjection: T.Matrix4, point: T.Vector3, out: Float64Array, offset: number,
): void {
  const m = viewProjection.elements;
  // In an orthographic view each screen coordinate is affine. The extrema
  // of the box are its projected centre plus or minus its projected extent.
  if (m[3] === 0 && m[7] === 0 && m[11] === 0 && m[15] === 1) {
    const x = (minX + maxX) * 0.5, y = (minY + maxY) * 0.5, z = (minZ + maxZ) * 0.5;
    const hx = (maxX - minX) * 0.5, hy = (maxY - minY) * 0.5, hz = (maxZ - minZ) * 0.5;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const ex = Math.abs(m[0]) * hx + Math.abs(m[4]) * hy + Math.abs(m[8]) * hz;
    const ey = Math.abs(m[1]) * hx + Math.abs(m[5]) * hy + Math.abs(m[9]) * hz;
    out[offset] = cx - ex; out[offset + 1] = cy - ey; out[offset + 2] = cx + ex; out[offset + 3] = cy + ey;
    return;
  }
  out[offset] = out[offset + 1] = Infinity; out[offset + 2] = out[offset + 3] = -Infinity;
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) for (let z = 0; z < 2; z++) {
    point.set(x ? maxX : minX, y ? maxY : minY, z ? maxZ : minZ).applyMatrix4(viewProjection);
    out[offset] = Math.min(out[offset], point.x); out[offset + 1] = Math.min(out[offset + 1], point.y);
    out[offset + 2] = Math.max(out[offset + 2], point.x); out[offset + 3] = Math.max(out[offset + 3], point.y);
  }
}

const bodyViewProjection = new T.Matrix4();
export function projectBody(
  body: Body, height: number, camera: T.Camera, point: T.Vector3, out: Float64Array, offset: number,
  viewProjection = bodyViewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
): void {
  projectBox(
    (body.x - body.radius) / 32, (body.x + body.radius) / 32, 0, height,
    (body.y - body.radius) / 32, (body.y + body.radius) / 32, viewProjection, point, out, offset,
  );
  const m = camera.matrixWorld.elements;
  out[offset + 5] = (body.x * m[8] + body.y * m[10]) / 32;
  out[offset + 4] = out[offset + 5] - body.radius * Math.hypot(m[8], m[10]) / 32;
}

function overlapsHeight(b: T.Box3, oy: number, ty: number, tMin: number, tMax: number): boolean {
  const dy = ty - oy;
  if (Math.abs(dy) < 1e-8) return oy >= b.min.y && oy <= b.max.y;
  const invY = 1 / dy;
  const a = (b.min.y - oy) * invY, c = (b.max.y - oy) * invY;
  return Math.max(tMin, a < c ? a : c) < Math.min(tMax, a > c ? a : c);
}

// Head, chest and feet share the same horizontal ray. Intersect each box
// once in XZ, then test the original discrete heights against that interval.
function isOccluded(
  pieces: readonly InteriorCutaway[],
  camera: T.Camera,
  perspective: boolean,
  tx: number, tz: number,
  padX: number, padZ: number,
  isActor: boolean,
  low: number, mid?: number, high?: number,
): boolean {
  const m = camera.matrixWorld.elements;
  const ox = perspective ? m[12] : tx + m[8] * 60;
  const oz = perspective ? m[14] : tz + m[10] * 60;
  const dx = tx - ox, dz = tz - oz;
  const invX = Math.abs(dx) >= 1e-8 ? 1 / dx : 0;
  const invZ = Math.abs(dz) >= 1e-8 ? 1 / dz : 0;

  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i];
    if (piece.actorsOnly && !isActor) continue;
    const b = piece.bounds;
    if (b.min.y < 0.20 && b.max.y <= 0.78) continue;

    let tMin = 0, tMax = 0.985;
    if (invX === 0) {
      if (ox < b.min.x - padX || ox > b.max.x + padX) continue;
    } else {
      const a = (b.min.x - padX - ox) * invX, c = (b.max.x + padX - ox) * invX;
      tMin = Math.max(tMin, a < c ? a : c);
      tMax = Math.min(tMax, a > c ? a : c);
      if (tMin >= tMax) continue;
    }
    if (invZ === 0) {
      if (oz < b.min.z - padZ || oz > b.max.z + padZ) continue;
    } else {
      const a = (b.min.z - padZ - oz) * invZ, c = (b.max.z + padZ - oz) * invZ;
      tMin = Math.max(tMin, a < c ? a : c);
      tMax = Math.min(tMax, a > c ? a : c);
      if (tMin >= tMax) continue;
    }
    if (overlapsHeight(b, perspective ? m[13] : low + m[9] * 60, low, tMin, tMax) ||
        (mid !== undefined && overlapsHeight(b, perspective ? m[13] : mid + m[9] * 60, mid, tMin, tMax)) ||
        (high !== undefined && overlapsHeight(b, perspective ? m[13] : high + m[9] * 60, high, tMin, tMax))) return true;
  }
  return false;
}

function upsertTracker(
  trackers: SecondaryTracker[],
  key: number,
  x: number,
  z: number,
  yBottom: number,
  yTop: number,
  radius: number,
  maxWeight: number,
): void {
  let empty = -1;
  for (let i = 0; i < trackers.length; i++) {
    const t = trackers[i];
    if (t.active && t.key === key) {
      t.x = x; t.z = z; t.yBottom = yBottom; t.yTop = yTop;
      t.radius = radius; t.maxWeight = maxWeight; t.touched = true;
      return;
    }
    if (!t.active && empty < 0) empty = i;
  }
  if (empty < 0) {
    let lowest = 0;
    for (let i = 1; i < trackers.length; i++) if (trackers[i].weight < trackers[lowest].weight) lowest = i;
    empty = lowest;
  }
  const slot = trackers[empty];
  slot.active = true; slot.key = key; slot.x = x; slot.z = z;
  slot.yBottom = yBottom; slot.yTop = yTop; slot.radius = radius;
  slot.maxWeight = maxWeight; slot.weight = 0; slot.touched = true;
}

function pushLens(
  camera: T.Camera,
  slot: number,
  x: number,
  z: number,
  yBottom: number,
  yTop: number,
  radius: number,
  weight: number,
): void {
  scratchA.set(x, yBottom, z).applyMatrix4(camera.matrixWorldInverse);
  scratchB.set(x, yTop, z).applyMatrix4(camera.matrixWorldInverse);
  const offset = slot * 4;
  scratchA.toArray(cutawayLensA, offset);
  scratchB.toArray(cutawayLensB, offset);
  cutawayLensA[offset + 3] = 1 / Math.max(0.25, radius);
  cutawayLensB[offset + 3] = weight;
  // All capsules lie inside the endpoint bounds at the fragment's depth,
  // expanded by the largest view-space radius. Include external lenses too.
  const perspective = (camera as T.PerspectiveCamera).isPerspectiveCamera;
  const a = perspective ? 1 / Math.max(-scratchA.z, .01) : 1;
  const b = perspective ? 1 / Math.max(-scratchB.z, .01) : 1;
  const bounds = cutawayBounds.value;
  if (!slot) {
    bounds.set(Infinity, Infinity, -Infinity, -Infinity);
    cutawayConfig.value.w = 0;
  }
  bounds.x = Math.min(bounds.x, scratchA.x*a, scratchB.x*b);
  bounds.y = Math.min(bounds.y, scratchA.y*a, scratchB.y*b);
  bounds.z = Math.max(bounds.z, scratchA.x*a, scratchB.x*b);
  bounds.w = Math.max(bounds.w, scratchA.y*a, scratchB.y*b);
  cutawayConfig.value.w = Math.max(cutawayConfig.value.w, Math.max(.25, radius) + .001);
  activeSlotX[slot] = x;
  activeSlotZ[slot] = z;
}

/** Merge an external overhead occluder lens (e.g. warning repeater gantry) into the current frame. */
export function ensureExternalCutawayLens(
  camera: T.Camera,
  x: number,
  z: number,
  yBottom: number,
  yTop: number,
  radius: number,
  weight: number,
): void {
  if (weight <= 0.004) return;
  const count = Math.round(cutawayConfig.value.x);
  for (let i = 0; i < count; i++) {
    if (Math.hypot(activeSlotX[i] - x, activeSlotZ[i] - z) < 0.35) {
      const offset = i * 4 + 3;
      cutawayLensB[offset] = Math.max(cutawayLensB[offset], weight);
      return;
    }
  }
  if (count >= MAX_CUTAWAY_LENSES) return;
  pushLens(camera, count, x, z, yBottom, yTop, radius, weight);
  cutawayConfig.value.x = count + 1;
  cutawayConfig.value.y = (camera as T.PerspectiveCamera).isPerspectiveCamera ? 1 : 0;
}

type CollapsingBody = {id: number; x: number; y: number; age: number; model: {root: T.Object3D; height: number}};

/** Update localized 3D sightline cutaway lenses with temporal smoothing and hysteresis. */
export function updateOriginalInteriorCutaways(
  root: T.Object3D | undefined,
  camera: T.Camera,
  marine: Body,
  marineHeight: number,
  enemies: readonly Actor[],
  models: ReadonlyMap<number, Model>,
  targets?: RoomCutawayTargets,
  dt = 1 / 60,
  reducedMotion = false,
  corpses: readonly CollapsingBody[] = [],
): void {
  if (!root) { clearInteriorCutaways(); return; }
  const state = states.get(root);
  if (!state) { clearInteriorCutaways(); return; }

  const perspective = Boolean((camera as T.PerspectiveCamera).isPerspectiveCamera);
  const step = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.05)) : 0;
  const mx = marine.x / 32, mz = marine.y / 32;
  const padX = state.marineWeight > 0.05 ? 0.46 : 0.34;
  const padZ = state.marineWeight > 0.05 ? 0.15 : 0.08;
  const headHeight = Math.max(1.55, marineHeight - 0.15);
  const marineOccluded =
    isOccluded(state.pieces, camera, perspective, mx, mz, padX, padZ, true, 0.42, 1.15, headHeight);

  const teleported = !Number.isFinite(state.lastMarineX) || Math.hypot(mx - state.lastMarineX, mz - state.lastMarineZ) > 2.5;
  if (teleported || step <= 0) {
    state.marineWeight = marineOccluded ? 1 : 0;
  } else {
    const target = marineOccluded ? 1 : 0;
    const rate = marineOccluded ? (reducedMotion ? 28 : 15) : (reducedMotion ? 24 : 9.5);
    state.marineWeight += (target - state.marineWeight) * (1 - Math.exp(-rate * step));
    if (state.marineWeight < 0.003) state.marineWeight = 0;
    if (state.marineWeight > 0.997) state.marineWeight = 1;
  }
  state.lastMarineX = mx;
  state.lastMarineZ = mz;

  const trackers = state.trackers;
  for (let i = 0; i < trackers.length; i++) trackers[i].touched = false;

  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    const model = models.get(enemy.id);
    if (model?.root?.visible === false) continue;
    const ex = enemy.x / 32, ez = enemy.y / 32;
    const distSq = (ex - mx) * (ex - mx) + (ez - mz) * (ez - mz);
    if (distSq > 13.5 * 13.5 && !((enemy.windupMs ?? 0) > 0 || (enemy.chargeMs ?? 0) > 0)) continue;
    const eh = model?.height ?? 2.2;
    if (isOccluded(state.pieces, camera, perspective, ex, ez, 0.28, 0.08, true,
        0.35, Math.min(1.5, eh * 0.55), Math.max(0.8, eh * 0.9))) {
      upsertTracker(
        trackers, 1_000_000 + enemy.id, ex, ez, 0.36,
        Math.max(0.9, eh * 0.95),
        Math.min(1.48, Math.max(0.82, enemy.radius / 32 + 0.52)),
        0.88 - 0.04 * Math.min(1, Math.sqrt(distSq) / 13.5),
      );
    }
  }

  for (const corpse of corpses) {
    if (corpse.age >= 2 || !corpse.model.root.visible) continue;
    // Corpse coordinates already follow the renderer's physics anchor in metres.
    const {x, y: z} = corpse;
    const bottom = Math.max(0.2, corpse.model.root.position.y + 0.25);
    const top = bottom + Math.max(0.7, corpse.model.height * 0.45);
    if (isOccluded(state.pieces, camera, perspective, x, z, 0.28, 0.08, true, bottom, top)) {
      upsertTracker(trackers, 1_000_000 + corpse.id, x, z, bottom, top, 1.15, 0.88);
    }
  }

  if (targets) {
    for (let i = 0; i < targets.count; i++) {
      const tb = targets.bodies[i];
      const tx = tb.x / 32, tz = tb.y / 32;
      const distSq = (tx - mx) * (tx - mx) + (tz - mz) * (tz - mz);
      const maxDist = tb.pickup ? 14 : 7.5;
      if (distSq > maxDist * maxDist) continue;
      if (isOccluded(state.pieces, camera, perspective, tx, tz, 0.22, 0.06, false, 0.28)) {
        const key = 2_000_000 + ((Math.round(tx * 2) + 512) << 10) + (Math.round(tz * 2) + 512);
        upsertTracker(trackers, key, tx, tz, 0.10, 0.72, 0.82, 0.82);
      }
    }
  }

  const openRate = reducedMotion ? 26 : 13;
  const closeRate = reducedMotion ? 22 : 9;
  for (let i = 0; i < trackers.length; i++) {
    const t = trackers[i];
    if (!t.active) continue;
    const target = t.touched ? t.maxWeight : 0;
    if (step <= 0) {
      t.weight = target;
    } else {
      const rate = t.touched ? openRate : closeRate;
      t.weight += (target - t.weight) * (1 - Math.exp(-rate * step));
      if (Math.abs(target - t.weight) < 0.003) t.weight = target;
    }
    if (!t.touched && t.weight < 0.004) t.active = false;
  }

  let count = 0;
  if (state.marineWeight > 0.004) {
    pushLens(camera, count++, mx, mz, 0.42, headHeight, 1.35, state.marineWeight);
  }

  const remaining = MAX_CUTAWAY_LENSES - count;
  if (remaining > 0) {
    const selected = state.selected;
    let selectedCount = 0;
    for (let i = 0; i < trackers.length; i++) {
      const t = trackers[i];
      if (!t.active || t.weight <= 0.004) continue;
      let pos = selectedCount;
      while (pos > 0 && trackers[selected[pos - 1]].weight < t.weight) pos--;
      if (pos < remaining) {
        for (let j = Math.min(selectedCount, remaining - 1); j > pos; j--) selected[j] = selected[j - 1];
        selected[pos] = i;
        if (selectedCount < remaining) selectedCount++;
      }
    }
    for (let i = 0; i < selectedCount; i++) {
      const t = trackers[selected[i]];
      pushLens(camera, count++, t.x, t.z, t.yBottom, t.yTop, t.radius, t.weight);
    }
  }

  cutawayConfig.value.set(count, perspective ? 1 : 0, 0.30, cutawayConfig.value.w);
}

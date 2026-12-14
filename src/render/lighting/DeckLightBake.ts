import {arenaKeySource} from './ArenaKey';
import {arenaAperture} from './ArenaAperture';
import {deckWindow,windowTransmission} from './DeckWindows';
import {incidentApertures,incidentTransmission} from './IncidentAperture';
import * as T from 'three';
import {landmarkHousing,laneWorklight} from './LaneWorklight';
import type { RoomTemplate } from '../../game/roguelike/types';

type Bake = { key:string; pixels:Uint8Array; bounds:T.Vector4 };
const bakes = new WeakMap<RoomTemplate,Bake>();

/** Bake stable fixture falloff and construction proximity once at room build.
 * RG stores key-pool coverage and enclosure occlusion, B the worklight and
 * A the window projection. Both tiers share this 256² field. */
export function bakeDeckLighting(t: RoomTemplate, pools: readonly T.Vector4[], exitGain = .8): { texture: T.DataTexture; bounds: T.Vector4 } {
  const key=JSON.stringify([pools.map(pool=>pool.toArray()),exitGain]);
  let bake=bakes.get(t);
  if(bake?.key!==key){
    bake={key,...buildDeckLighting(t,pools,exitGain)};
    bakes.set(t,bake);
  }
  const texture = new T.DataTexture(bake.pixels, 256, 256, T.RGBAFormat);
  texture.name = 'e10-static-room-irradiance'; texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = false; texture.needsUpdate = true;
  return {texture, bounds:bake.bounds.clone()};
}

function buildDeckLighting(t:RoomTemplate,pools:readonly T.Vector4[],exitGain:number) {
  const hull = t.boundary ?? [{x: 0, y: 0}, {x: t.width, y: 0}, {x: t.width, y: t.height}, {x: 0, y: t.height}];
  const xs = hull.map(p => p.x / 32), zs = hull.map(p => p.y / 32);
  const x0 = Math.min(...xs), z0 = Math.min(...zs), width = Math.max(...xs) - x0, depth = Math.max(...zs) - z0;
  const size = 256, pixels = new Uint8Array(size * size * 4);
  const edgeRange = 1.7;
  const segments = t.arenaSeed !== undefined ? [] : [hull, ...t.voids ?? []].flatMap(p => p.map((a, i) => {
    const b = p[(i + 1) % p.length];
    const dx = (b.x - a.x) / 32, dz = (b.y - a.y) / 32;
    return {ax:a.x / 32, az:a.y / 32, dx, dz, lengthSq:dx * dx + dz * dz || 1};
  }));
  // Enclosure occlusion reaches full transmission at edgeRange. Most of
  // the hull can be skipped for an entire row, including all distant pits.
  const edges = Array.from({length:size}, (_, row) => {
    const z = z0 + (row + .5) / size * depth;
    return segments.filter(({az,dz}) => z >= az + Math.min(0,dz) - edgeRange && z <= az + Math.max(0,dz) + edgeRange);
  });
  const smooth = (lo: number, hi: number, value: number) => {
    const a = Math.max(0, Math.min(1, (value - lo) / (hi - lo))); return a * a * (3 - 2 * a);
  };
  const bank = deckWindow(t.id);
  const sunlight = bank && windowTransmission(bank);
  const head = arenaKeySource(t.id);
  const [span, length, taper, slots] = arenaAperture(t.id);
  const apertureProfile=incidentApertures[t.id];
  const lamps=[laneWorklight(t.id),landmarkHousing(t.id)].flatMap(lamp=>lamp?[{
    x:lamp.x/32,z:lamp.z/32,sin:Math.sin(lamp.angle),cos:Math.cos(lamp.angle),
  }]:[]);
  for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
    const x = x0 + (column + .5) / size * width, z = z0 + (row + .5) / size * depth;
    let pool = 0, nearestSq = edgeRange * edgeRange;
    for (const source of pools) {
      if (source.z < 1) continue;
      pool = Math.max(pool, (1 - smooth(.22, 1.45, Math.abs(x - source.x) / source.z)) * (1 - smooth(.16, 1.35, Math.abs(z - source.y) / source.w)));
    }
    pool = Math.max(pool, exitGain * (1 - smooth(.4, 3.5, Math.hypot(x - t.exit.x / 32, z - t.exit.y / 32))));
    for (const {ax, az, dx, dz, lengthSq} of edges[row]) {
      const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lengthSq));
      const sx = x - ax - dx * f, sz = z - az - dz * f;
      nearestSq = Math.min(nearestSq, sx * sx + sz * sz);
    }
    // The hanging head throws a tapered pool onto the fighting deck.
    // Its split reflectors share the worklight channel on both tiers.
    let aperture=0;
    if (head) {
      const along = (z - head.z) / (length * 5);
      if (along > -.35 && along < 1.4) {
        const across = Math.abs(x - head.x) / (span * (2.6 + taper * along * 3));
        if (across < 1) {
          const slot = Math.abs(((across + 1) * slots * .5) % 1 - .5);
          const beam = 1 - smooth(.28, .52, slot);
          aperture = .65 * smooth(-.35, 0, along) * (1 - smooth(0, 1.4, along))
            * (1 - smooth(.50, 1, across)) * (.44 + .56 * beam);
        }
      }
    }
    for(const lamp of lamps){
      const along=(x-lamp.x)*lamp.sin+(z-lamp.z)*lamp.cos;
      const across=(x-lamp.x)*lamp.cos-(z-lamp.z)*lamp.sin;
      if(apertureProfile)aperture=Math.max(aperture,incidentTransmission(apertureProfile,along*32,across*32));
    }
    const index = (row * size + column) * 4;
    pixels[index] = Math.round(pool * 255);
    pixels[index + 1] = Math.round(smooth(.1, edgeRange, Math.sqrt(nearestSq)) * 255);
    pixels[index + 2] = Math.round(aperture * 255);
    pixels[index + 3] = sunlight ? Math.round(sunlight(x, z) * 255) : 0;
  }
  return {pixels, bounds: new T.Vector4(x0, z0, width, depth)};
}

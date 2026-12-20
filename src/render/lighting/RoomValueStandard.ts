import * as T from 'three';

/**
 * LIGHT13 value hierarchy: "the ship is dark; actors carry the light".
 * A room adopts the standard by adding one profile below. Every value is a
 * uniform on materials that already exist, so a profile adds no draw, pass,
 * light or shader variant; unprofiled rooms keep the neutral defaults.
 * See docs/nextgen/LIGHT13-HANDOFF.md for target luminance bands.
 */
export type RoomValueProfile = Readonly<{
  /** Deck albedo multiplier inside baked fixture pools, outside them, and at hull/void edges. */
  /** Three fixture centres in native room units; the fight circle remains pool zero. */
  /** Landmark source in native units; bounded self-light and deck spill, below actor plates. */
  landmark?: Readonly<{at:readonly [number,number];color:number;radius:number;body:number;spill:number;height?:number;keyColor?:number;keyGain?:number}>;
  fixturesAt?: readonly (readonly [number, number])[];
  floor: Readonly<{lit:number; unlit:number; edge:number}>;
  /** Fight-circle falloff from the authored arena centre (metres) toward the perimeter multiplier. */
  perimeter: Readonly<{inner:number; outer:number; value:number; lane?:number}>;
  /* lane: radius scale of the secondary named-space pools relative to the fight circle (default .55). */
  /** Final multiplier and saturation of lit architecture/props (floors take saturation only). */
  wall: Readonly<{value:number; saturation:number}>;
  floorSaturation: number;
  /** Colour identity, multiplied into lit environment surfaces after desaturation. */
  tint: number;
  /** Scale of neutral (white/pale) emissive fixtures; coloured warning/route emitters are kept. */
  fixtures: number;
  /** Scale of the four pooled practical point lights and the directional fill/ambient. */
  practicals: number;
  ambient: number;
  /** Marine rig-lamp floor glow gain on this room's surfaces (0 disables). */
  marineGlow: number;
  /** Extra baked exit light (0..1) so the exit is signalled by a pool. */
  exit: number;
}>;

export const ROOM_VALUE_PROFILES: Readonly<Record<string, RoomValueProfile>> = Object.freeze({
});

export function roomValueProfile(templateId?: string): RoomValueProfile | undefined {
  return templateId ? ROOM_VALUE_PROFILES[templateId] : undefined;
}

/** Shared per-room analytic value field: up to four light pools (XZ, inner, outer radius;
 * pool 0 is the fight circle, the rest the room's named-space fixtures) plus exit XZ/radius/gain. */
// Scalar uniforms use Three's vec4 value cache. Uniform arrays upload again
// whenever a draw changes material, even when their shared values are identical.
export const ARENA_APERTURE = {value:new T.Vector4(1,1,0,1)};
export const ROOM_VALUE_FIELD = Array.from({length:4},()=>({value:new T.Vector4(0,0,1e4,2e4)}));
export const ROOM_LANDMARK = {value:new T.Vector4()};
export const ROOM_LANDMARK_COLOR = {value:new T.Color(0)};
export const ROOM_LANDMARK_GAINS = {value:new T.Vector2()};
/** SURFACE22: world height (m) of the landmark's lit accent trim. */
export const ROOM_LANDMARK_TRIM = {value:.32};
export const ROOM_VALUE_EXIT = {value: new T.Vector4(0, 0, 1, 0)};
export function setRoomValueField(pools: readonly {x:number; z:number}[], exitX: number, exitZ: number, profile?: RoomValueProfile): void {
  const landmark=profile?.landmark;
  ROOM_LANDMARK.value.set((landmark?.at[0]??0)/32,(landmark?.at[1]??0)/32,landmark?.radius??1,landmark?1:0);
  ROOM_LANDMARK_COLOR.value.setHex(landmark?.color??0);
  ROOM_LANDMARK_GAINS.value.set(landmark?.body??0,landmark?.spill??0);
  ROOM_LANDMARK_TRIM.value=Math.max(.24,Math.min(1.1,(landmark?.height??.9)*.42));
  ROOM_VALUE_FIELD.forEach(({value:pool}, i) => {
    const source = pools[i], lane = i > 0 ? profile?.perimeter.lane ?? .55 : 1;
    if (!profile) pool.set(0, 0, 1e4, 2e4);
    else if (!source) pool.set(0, 0, 0, 0);
    else pool.set(source.x, source.z, profile.perimeter.inner * lane, profile.perimeter.outer * lane);
  });
  ROOM_VALUE_EXIT.value.set(exitX, exitZ, 3.2, profile?.exit ?? 0);
}

/** World XZ, radius (m) and intensity of the marine rig lamp; one shared uniform for every surface. */
export const MARINE_FLOOR_GLOW = {value: new T.Vector4(0, 0, 3.0, 0)};
export const MARINE_FLOOR_GLOW_COLOR = {value: new T.Color(0xbfe6ff)};
const white = new T.Color(0xffffff);
let glowColor:number|undefined;
export function setMarineFloorGlow(x: number, z: number, color?: number): void {
  MARINE_FLOOR_GLOW.value.x = x; MARINE_FLOOR_GLOW.value.y = z; MARINE_FLOOR_GLOW.value.w = 1.3;
  if (color !== undefined && color!==glowColor) {
    MARINE_FLOOR_GLOW_COLOR.value.setHex(color).lerp(white,.55);
    glowColor=color;
  }
}

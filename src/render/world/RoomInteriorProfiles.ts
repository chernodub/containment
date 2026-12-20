import { ACT2_INTERIOR_PROFILES } from './RoomInteriorAct2';
/** Original room-specific interior color/function direction. No simulation state. */
export type FunctionKind = string;
export type InteriorProfile = {
    kind: FunctionKind;
    deck: number;
    zone: number;
    trim: number;
    key: number;
    landmark: string;
};
export const INTERIOR_PROFILES: Record<string, InteriorProfile> = {
    ...ACT2_INTERIOR_PROFILES,
};
/** Main casing and lighter cap paint; floors deliberately use another family. */
export const INTERIOR_WALL_FINISHES: Record<string, readonly [
    number,
    number
]> = {
    'shielding-gate': [0xc7c4a8, 0xdfddc3],
    'containment-annulus': [0x493b50, 0xb6a9c6],
    'manual-control-chamber': [0x263f53, 0xa2b6bd],
    'overload-floor': [0xa88d70, 0xd1bea0],
};

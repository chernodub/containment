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
    'swarm-junction': { kind: 'ventilation', deck: 0x857055, zone: 0x5d6055, trim: 0xb0a58b, key: 0xb286d1, landmark: 'Raised ventilation plenums split by rooted growth' },
};
/** Main casing and lighter cap paint; floors deliberately use another family. */
export const INTERIOR_WALL_FINISHES: Record<string, readonly [
    number,
    number
]> = {
    'swarm-junction': [0x4b4651, 0xa59a82],
    'safety-interlock-station': [0xc3b68d, 0xd8cda8],
    'coolant-plant': [0x294653, 0x9ebfc2],
    'service-shaft-landing': [0x87a6ad, 0xb8cbd0],
    'infested-workshop': [0x789b8e, 0xabc3b0],
    'shielding-gate': [0xc7c4a8, 0xdfddc3],
    'containment-annulus': [0x493b50, 0xb6a9c6],
    'manual-control-chamber': [0x263f53, 0xa2b6bd],
    'overload-floor': [0xa88d70, 0xd1bea0],
};

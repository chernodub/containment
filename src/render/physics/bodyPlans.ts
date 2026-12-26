import {isBroodSpecies, SPECIES_RIG} from '../../game/enemies/species';
import {bodyClass} from './bodyTypes';

/** What a simulated part is for. Density, shape and joint stiffness follow it. */
export type PartRole = 'core' | 'spine' | 'sac' | 'head' | 'upper' | 'lower';

export type PartSpec = Readonly<{
  /** Bone name without dots, exactly as the loaded rig spells it. */
  bone: string;
  role: PartRole;
  /** Joint parent. Rigs with detached IK feet cannot infer this from the scene. */
  parent?: string;
  /** Ball joints: half angles about the limb and across it, in radians. */
  twist?: number;
  swing?: number;
  /** Hinges: turn between the two segments, 0 being straight. */
  flex?: readonly [number, number];
  /** Bent segments need their hull; a capsule would let the elbow sink. */
  hull?: boolean;
  /** This limb carries weight until its muscle fails. */
  leg?: boolean;
  /** Left attached to its parent on Low. */
  fine?: boolean;
}>;

export type BodyPlan = Readonly<{
  parts: readonly PartSpec[];
  /** Second beat: this part stays up after the legs have gone. */
  hang?: {part: string; until: number};
  /** Top and bottom of the trunk. A corpse never rests with this line upright. */
  trunk?: readonly [string, string];
  /** Least upward speed of a launch, m/s. */
  hop: number;
  /** Share of the launch height returned by the first landing. */
  rebound: number;
  /** Share of muscle tone spent in the legs. */
  legTone: number;
  /** Knees fold inward once the animal is dead, in radians past the death pose. */
  curl: number;
  /** Whole-body tumble from a launch, rad/s. */
  tumble: number;
  /** Share of the native flight arc this body is light enough to ride. */
  loft: number;
  /** Seconds from the first core contact until the body must be still. */
  settle: number;
  maxSpeed: number;
  maxSpin: number;
}>;

const limb = (bone: string, parent: string, next: string, options: Partial<PartSpec> = {}): PartSpec[] => [
  {bone, parent, role: 'upper', swing: .95, twist: .45, ...options},
  {bone: next, parent: bone, role: 'lower', flex: [.12, 2.5], fine: true},
];
const sides = (build: (side: string) => PartSpec[], names = ['L', 'R']) => names.flatMap(build);

const PLANS: Record<string, BodyPlan> = {
  crawler: {
    parts: [
      {bone: 'chest', role: 'core'},
      {bone: 'tail', parent: 'chest', role: 'spine', swing: .5, twist: .3},
      ...[0, 5, 1, 4, 2, 3].flatMap(i => limb(`leg${i}_upper`, 'chest', `leg${i}_lower`, {leg: true, swing: 1.35})),
    ],
    hop: 1.4, rebound: 0, legTone: .65, curl: 1.35, tumble: 5.2, loft: .72, settle: .8, maxSpeed: 6.5, maxSpin: 9.0,
  },
  stalker: {
    parts: [
      {bone: 'torso', role: 'core'},
      {bone: 'chest', parent: 'torso', role: 'spine', swing: .65, twist: .4},
      {bone: 'neck_lo', parent: 'chest', role: 'head', swing: .95, twist: .6},
      {bone: 'big_butt', parent: 'torso', role: 'sac', swing: .6, twist: .35},
      ...sides(s => limb(`arm_up${s}`, 'chest', `arm_mid${s}`)),
      ...sides(s => [
        ...limb(`leg_back_up${s}`, 'torso', `leg_back_mid${s}`, {leg: true, hull: true}),
        ...limb(`leg_front_up${s}`, 'torso', `leg_front_mid${s}`, {leg: true, hull: true}),
      ]),
    ],
    trunk: ['neck_lo', 'torso'], hop: 1.0, rebound: 0, legTone: 2.4, curl: .4, tumble: 3.6, loft: .55, settle: .85, maxSpeed: 5.8, maxSpin: 7.5,
  },
  viper: {
    parts: [
      {bone: 'vertebra', role: 'core', hull: true},
      {bone: 'girdle', parent: 'vertebra', role: 'spine', swing: .88, twist: .55},
      {bone: 'chord', parent: 'girdle', role: 'spine', swing: .85, twist: .48},
      {bone: 'nape', parent: 'chord', role: 'spine', swing: .68, twist: .45, fine: true},
      {bone: 'headCrest', parent: 'nape', role: 'head', swing: .88, twist: .62},
      {bone: 'coil', parent: 'vertebra', role: 'spine', swing: .78, twist: .48},
      {bone: 'whip', parent: 'coil', role: 'spine', swing: .92, twist: .51},
      {bone: 'rattle', parent: 'whip', role: 'lower', swing: 1.16, twist: .83, fine: true},
    ],
    trunk: ['headCrest', 'vertebra'], hop: .6, rebound: 0, legTone: 0, curl: 0, tumble: 3.1, loft: .45, settle: .85, maxSpeed: 5.4, maxSpin: 6.7,
  },
  spitter: {
    parts: [
      {bone: 'bum', role: 'core'},
      {bone: 'spine2', parent: 'bum', role: 'spine', swing: .4, twist: .3},
      {bone: 'head', parent: 'spine2', role: 'head', swing: .55, twist: .4},
      ...sides(s => [
        {bone: `hand${s}`, parent: 'spine2', role: 'upper', swing: .8, twist: .3, hull: true} as PartSpec,
        ...limb(`leg_m${s}`, 'bum', `leg_m4${s}`, {leg: true, hull: true, swing: .75}),
        ...limb(`leg_b${s}`, 'bum', `leg_b4${s}`, {leg: true, hull: true, swing: .75}),
      ]),
    ],
    trunk: ['head', 'bum'], hop: .85, rebound: 0, legTone: 1.8, curl: .4, tumble: 2.8, loft: .45, settle: .85, maxSpeed: 5.2, maxSpin: 6.2,
  },
  carrier: {
    parts: [
      {bone: 'body', role: 'core'},
      {bone: 'body002', parent: 'body', role: 'spine', swing: .22, twist: .15},
      {bone: 'tail', parent: 'body002', role: 'sac', swing: .34, twist: .2},
      {bone: 'tail001', parent: 'tail', role: 'sac', swing: .45, twist: .25},
      {bone: 'head', parent: 'body', role: 'head', swing: .45, twist: .3},
      ...sides(s => [
        {bone: `upper_arm${s}`, parent: 'body', role: 'upper', swing: 1.4, twist: .6, hull: true} as PartSpec,
        ...limb(`leg_front${s}`, 'body', `leg_front002${s}`, {leg: true, hull: true, swing: 1.25, twist: .65}),
        ...limb(`leg_middle${s}`, 'body', `leg_middle002${s}`, {leg: true, hull: true, swing: 1.25, twist: .65}),
        ...limb(`leg_back${s}`, 'body002', `leg_back002${s}`, {leg: true, hull: true, swing: 1.25, twist: .65}),
      ]),
    ],
    trunk: ['head', 'body002'], hop: .35, rebound: 0, legTone: .34, curl: .2, tumble: 1.8, loft: .25, settle: .64, maxSpeed: 4.0, maxSpin: 4.0,
  },
  brute: {
    parts: [
      {bone: 'chest', role: 'core'},
      {bone: 'tail', parent: 'chest', role: 'spine', swing: .42, twist: .22},
      {bone: 'neck', parent: 'chest', role: 'head', swing: .75, twist: .4},
      ...sides(s => limb(`shoulder${s}`, 'chest', `forearm${s}`, {hull: true, swing: 1.15, twist: .45}), ['l', 'r']),
      ...sides(s => limb(`legback${s}`, 'tail', `footback${s}`, {leg: true, hull: true, swing: 1.1, twist: .4}), ['l', 'r']),
    ],
    hang: {part: 'chest', until: .56}, trunk: ['neck', 'tail'], hop: .18, rebound: 0, legTone: .3,
    curl: .2, tumble: 1.3, loft: .12, settle: .64, maxSpeed: 3.2, maxSpin: 2.8,
  },
  marine: {
    parts: [
      {bone: 'hips', role: 'core'},
      {bone: 'spine', parent: 'hips', role: 'spine', swing: .55, twist: .4},
      {bone: 'head', parent: 'spine', role: 'head', swing: .6, twist: .6},
      ...sides(s => limb(`upper_arm${s}`, 'spine', `forearm${s}`, {swing: 1.1, twist: .6})),
      ...sides(s => [
        ...limb(`thigh${s}`, 'hips', `shin${s}`, {leg: true, swing: .8, twist: .3}),
        {bone: `ankle${s}`, parent: `shin${s}`, role: 'lower', swing: .4, twist: .2, hull: true} as PartSpec,
      ]),
    ],
    trunk: ['head', 'hips'], hop: 2.6, rebound: 0, legTone: .75, curl: 0, tumble: 3.4, loft: .85, settle: .9, maxSpeed: 9, maxSpin: 10,
  },
};

const FALLBACK: BodyPlan = {...PLANS.crawler, parts: []};

export function bodyPlan(family: string): BodyPlan {
  return PLANS[family] ?? (isBroodSpecies(family) ? PLANS[SPECIES_RIG[family]] : FALLBACK);
}

/** Relative density. Bone and plate outweigh a fluid sac of the same size. */
export const DENSITY: Readonly<Record<PartRole, number>> = {
  core: 1.35, spine: 1.15, head: 1, sac: .7, upper: .85, lower: .7,
};

/** Density times volume, scaled so the whole animal weighs its class mass. No
 * part drops below a share the solver can hold on the end of a chain. */
export function distributeMass(family: string, roles: readonly PartRole[], volumes: readonly number[]): number[] {
  const raw = volumes.map((volume, i) => Math.max(1e-6, volume) * DENSITY[roles[i]]);
  const total = raw.reduce((sum, value) => sum + value, 0);
  const shares = raw.map(value => Math.max(.016, value / total));
  const scale = bodyClass(family).kg / shares.reduce((sum, value) => sum + value, 0);
  return shares.map(share => share * scale);
}

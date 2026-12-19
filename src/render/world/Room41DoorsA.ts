import type {ShipPlan} from '../../game/roguelike/shipArchitecturePlan';

const bay = (space: string, x: number, near: number, far: number) => ({
  space, from: {x, y: near}, to: {x, y: far},
});

/** Visual mouths for the breached loading bay. */
export const room41DoorBaysA: Readonly<Partial<Record<string, ShipPlan['bays']>>> = {
  'breached-loading-bay': [bay('Docking apron', 40, 380, 500), bay('Pressure lock', 1160, 460, 580)],
};

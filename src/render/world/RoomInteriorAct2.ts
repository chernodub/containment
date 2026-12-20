import * as T from 'three';
import type {Point} from '../../game/roguelike/types';
import type {ShipPlan} from '../../game/roguelike/shipArchitecturePlan';
import type {InteriorProfile} from './RoomInteriorProfiles';
import type {InteriorDeckPaint} from './InteriorDeckPaint';

/** Direction for retained machinery; this module does not activate any room. */
export const ACT2_INTERIOR_PROFILES: Record<string, InteriorProfile> = {
  'overload-floor': {
    kind: 'overload', deck: 0x23384c, zone: 0x3b5367, trim: 0xd1bea0, key: 0xf1d29e,
    landmark: 'Hot reactor core with reaction feed and exhaust galleries',
  },
};

/** Quiet, flush, room-specific engineering diagrams. The receiving deck
 * clips the complete diagram at voids and machine bases. */
export function buildAct2InteriorInlay(
  id: string, plan: ShipPlan, chart: InteriorDeckPaint, base: T.Color, trim: T.Color,
): boolean {
  if (!Object.hasOwn(ACT2_INTERIOR_PROFILES, id)) return false;
  const a = plan.arena;
  const ink = base.clone().lerp(trim, .15);
  const recess = base.clone().multiplyScalar(.84);
  const faint = base.clone().lerp(trim, .07);
  const at = (x: number, y: number): Point => ({x: a.x + x, y: a.y + y});
  const line = (points: readonly (readonly [number, number])[], width: number, color = ink) => {
    for (let i = 1; i < points.length; i++) chart.strip(at(...points[i - 1]), at(...points[i]), width, color);
  };

  // Long interlocking expansion joints flex toward the reaction feed.
  // Broad doglegs give a mechanical heat story without hot floor graphics.
  for (const row of [-1, 1]) {
    const y = row * 75;
    const joint: [number, number][] = [[-220, y], [-158, y], [-133, y - row * 22], [-78, y - row * 22], [-53, y + row * 14], [30, y + row * 14], [55, y - row * 22], [127, y - row * 22], [152, y], [220, y]];
    line(joint, 10, recess);
    line(joint.map(([x, z]) => [x, z + row * 3]), 2, faint);
  }
  // A slotted datum separates the joint halves at the central anchor.
  chart.polygon([at(-39, -22), at(30, -22), at(39, -13), at(39, 22), at(-30, 22), at(-39, 13)], base.clone().multiplyScalar(.93));
  line([[-24, 0], [24, 0]], 4, ink);
  return true;
}

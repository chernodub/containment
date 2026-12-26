import type { GameEffect } from '../../DepthGame';
import type { ExpeditionGeometry } from '../../game/world/expeditionGeometry';
import type { EscalationProfile } from './BoonEscalation';
import type { VfxEngine } from './core/VfxEngine';
import { ParticleKind } from './core/VfxParticlePool';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { DECK_Y_BURST } from './core/VfxMotion';
import { drawFracture, drawShear, kickDust, throwSwarf } from './kineticMotion';
import { drawOrdnanceBurst, drawOrdnanceDrive, drawOrdnanceGravityGrenade } from './ordnanceFx';

const UNIT = 32;
const ORDNANCE = new Set([
  'implosion-grenade', 'demolition-protocol', 'aftershock', 'fragmentation',
  'seismic-impact', 'chain-reaction', 'ricochet-rounds', 'bull-rush', 'deck-vise',
  'breacher', 'stampede', 'wrecking-ball', 'seismic-slam', 'railbreaker', 'bulwark',
  'ram', 'fault-line', 'reinforced-bulwark', 'afterquake', 'siege-plow',
]);

/** The receipt's id distinguishes a pin being pulled from a live blast.
 * Some Breacher pickups also emit 'field', 'arc' or 'combustion' events. */
export function isOrdnanceEvent(e: GameEffect): boolean {
  const id = e.meta?.id ?? e.protocol;
  if (id === 'volatile-remains') return e.boon === 'charge';
  return id ? ORDNANCE.has(id) : e.boon === 'impact';
}

function fragmentFan(vfx: VfxEngine, x: number, z: number, a: number, r: number, wide: boolean): void {
  const n = vfx.isLow ? 3 : 5;
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n - .5;
    const ang = a + t * (wide ? 1.56 : 1.12);
    const reach = r * (.89 - .46 * Math.abs(t));
    vfx.ribbons.segment({
      palette: 'breacher', x0: x, y0: .64, z0: z,
      x1: x + Math.cos(ang) * reach, y1: .38 + .17 * (i % 3), z1: z + Math.sin(ang) * reach,
      w0: .156, w1: .022, life: .205, delay: Math.abs(t) * .083,
      headDurationFrac: .53, tailStartFrac: .12, hdr: .94,
    });
  }
  throwSwarf(vfx, x, .51, z, a, 8, 10.1, wide ? 1.53 : 1.08);
}

export function drawOrdnanceEvent(
  vfx: VfxEngine, e: GameEffect, esc: EscalationProfile,
  implode?: (x: number, z: number, r: number, s: number, d: number) => void,
  room?: ExpeditionGeometry,
): void {
  const id = e.meta?.id ?? e.protocol;
  const x = e.x / UNIT, z = e.y / UNIT, a = e.angle ?? 0;
  const r = Math.max(.65, (e.radius ?? 54) / UNIT);
  const form = e.meta?.form;
  // Card receipts can accompany the same hit, sometimes at the player's
  // position. Keep the receipt small and let the native hit own the force.
  if (e.type !== 'boon' || id === 'implosion-grenade' && e.boon === 'charge') {
    vfx.particles.spawn({
      kind: ParticleKind.StarGlint, palette: 'breacher', x, y: .82, z,
      vx: .26, vy: 1.8, vz: 0, size: .23, life: .33, hdr: 1.03,
    });
    return;
  }
  if (id === 'implosion-grenade' && e.boon === 'blast') {
    drawOrdnanceGravityGrenade(vfx, x, z, r, a, implode, form === 'b', room);
    return;
  }

  if (e.targetX !== undefined && e.targetY !== undefined && id !== 'demolition-protocol') {
    const tx = e.targetX / UNIT, tz = e.targetY / UNIT;
    const angle = Math.atan2(tz - z, tx - x);
    if (id === 'chain-reaction' || id === 'deck-vise') {
      drawOrdnanceDrive(vfx, x, z, tx, tz, id === 'deck-vise' ? .61 : .76);
    } else if (id === 'implosion-grenade') {
      vfx.ribbons.tracer(tx, .75, tz, x, .38, z, 'breacher', .13, .22, 1.04);
    } else {
      const fragment = id === 'fragmentation';
      const pal = e.boon === 'burn' ? 'pyro' : 'breacher';
      vfx.ribbons.tracer(x, .76, z, tx, .67, tz, pal, fragment ? .092 : .155, .19, 1.08);
      throwSwarf(vfx, tx, .57, tz, angle, fragment ? 3 : 6, 6.7, 1.42, .049);
      if (!fragment) {
        throwSwarf(vfx, x, .62, z, angle, 4, 5, 1.38);
        drawShear(vfx, x, .75, z, angle, Math.hypot(tx - x, tz - z), .66, .18);
      }
    }
    return;
  }
  if (id === 'aftershock' || id === 'demolition-protocol' || id === 'volatile-remains') {
    // The persistent visitor refreshes the physical charge. Field plus
    // charge may arrive in the same frame and must not create two devices.
    if (e.boon === 'field') return;
    if (e.boon === 'charge') {
      kickDust(vfx, x, z, a + Math.PI, .73);
      throwSwarf(vfx, x, .12, z, a, 5, 3.75, Math.PI * 2);
      return;
    }
    if (id === 'aftershock') {
      vfx.stamps.spawn({
        kind: StampKind.ElectricBurst, palette: 'arc', x, y: .24, z,
        scale0: r * .27, scale1: r * 1.56, life: .22, rotation: -a,
        orient: StampOrient.Deck, erodeStart: .18, hdr: .92,
      });
    } else {
      drawFracture(vfx, x, z, a, r, r * .48, .74);
      throwSwarf(vfx, x, .32, z, a, 16, 11.6, 1.92);
    }
    drawOrdnanceBurst(vfx, x, z, r, a, esc);
    return;
  }
  if (id === 'fragmentation') {
    if (form === 'b') {
      fragmentFan(vfx, x, z, a - Math.PI / 2, r, true);
      fragmentFan(vfx, x, z, a + Math.PI / 2, r, true);
    } else fragmentFan(vfx, x, z, a, r, false);
    return;
  }
  if (id === 'seismic-impact') {
    const lateral = form === 'a', rays = lateral ? 2 : 5;
    for (let i = 0; i < rays; i++) {
      const ang = a + (lateral ? (i - .5) * Math.PI : (i - 2) * .41);
      drawFracture(vfx, x, z, ang, r, 1.46, .71);
      throwSwarf(vfx, x, .27, z, ang, 5, 9.1, .49);
      kickDust(vfx, x + Math.cos(ang) * r * .66, z + Math.sin(ang) * r * .66, ang, .92, .112);
      if (lateral) drawShear(vfx, x, .31, z, ang, r, 1.2, .28);
    }
    if (!lateral) vfx.ribbons.arcSlash(x, .31, z, r * .82, a - .86, 1.72, 'breacher', .20, .34, 10);
    return;
  }
  if (id === 'bull-rush') {
    drawShear(vfx, x - Math.cos(a) * .87, .78, z - Math.sin(a) * .87, a, 2.27, 1.8, .26);
    vfx.stamps.spawn({
      kind: StampKind.ShockCrescent, palette: 'breacher', x, y: DECK_Y_BURST, z,
      scale0: .78, scale1: 2.26, rotation: -a, life: .23, orient: StampOrient.Deck, hdr: 1,
    });
  }
  // An ordinary bullet's push has no area damage.
  throwSwarf(vfx, x, .6, z, a, id === 'bull-rush' ? 10 : 4, 7.3, 1.53);
}

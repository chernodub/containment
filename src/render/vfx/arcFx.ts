import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_DECAL, DECK_Y_ZONE, hash1 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE } from './core/VfxPalette';
import type { EscalationProfile } from './BoonEscalation';

let arcSeed = 37;

export function isArcProtocolId(id?: string): boolean {
  return !!id && (
    id.startsWith('arc-') ||
    id === 'overload' ||
    id === 'overclock' ||
    id === 'chain-lightning' ||
    id === 'ball-lightning' ||
    id === 'lightning-rod' ||
    id === 'storm-network' ||
    id === 'hive-mind' ||
    id === 'thunderhead' ||
    id === 'live-wire' ||
    id === 'weapon-circuit' ||
    id === 'weapon-fork' ||
    id === 'weapon-halo' ||
    id === 'weapon-gravity'
  );
}

function upsertArcRing(
  vfx: VfxEngine,
  key: string,
  cx: number, y: number, cz: number,
  radius: number,
  startAngle: number,
  sweep: number,
  palette: 'arc' | 'cryo' | 'pyro' | 'breacher',
  width: number,
  hdr: number,
  segs = 6,
): void {
  const n = vfx.isLow ? Math.min(4, segs) : segs;
  for (let i = 0; i < n; i++) {
    const a0 = startAngle + (sweep * i) / n;
    const a1 = startAngle + (sweep * (i + 1)) / n;
    vfx.upsertPersistentRibbon(`${key}:r${i}`, {
      palette,
      x0: cx + Math.cos(a0) * radius, y0: y, z0: cz + Math.sin(a0) * radius,
      x1: cx + Math.cos(a1) * radius, y1: y, z1: cz + Math.sin(a1) * radius,
      w0: width, w1: width,
      orient: RibbonOrient.DeckAligned,
      capStart: i === 0,
      capEnd: i === n - 1,
      inkWidth: 0.14,
      hdr,
      fadeInSec: 0.12,
      fadeOutSec: 0.20,
    });
  }
}

export function drawArcBurst(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius = 1.4,
  esc?: EscalationProfile,
): void {
  const sc = esc?.scale ?? 1;
  const hdr = Math.min(1.16, esc?.hdr ?? 1.12);
  const r = radius * sc;
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst,
    palette: 'arc',
    x, y: 0.58, z,
    scale0: r * 0.48, scale1: r * 1.14,
    life: 0.20 * (esc?.linger ?? 1), overshoot: 1.06, erodeStart: 0.34, inkWidth: 0.068, hdr,
  });
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint,
    palette: 'arc',
    x, y: 0.62, z, vx: 0, vy: 0.28, vz: 0,
    size: 0.22 + r * 0.05, life: 0.18, hdr: Math.min(1.16, hdr * 1.02),
  });
  const baseSparks = 4;
  const sparks = vfx.isLow ? 2 : Math.min(8, Math.max(2, Math.round(baseSparks * (esc?.density ?? 1))));
  for (let i = 0; i < sparks; i++) {
    const a = (i / sparks) * Math.PI * 2 + hash1(arcSeed++) * 0.6;
    const spd = 3.2 + hash1(arcSeed++) * 3.0;
    vfx.particles.spawn({
      kind: ParticleKind.Spark,
      palette: 'arc',
      x, y: 0.55, z,
      vx: Math.cos(a) * spd, vy: 1.2 + hash1(arcSeed++) * 1.4, vz: Math.sin(a) * spd,
      size: 0.068, life: 0.18, drag: 3.0, stretch: 2.5, hdr: Math.min(1.14, hdr),
    });
  }
}

export function drawArcBolt(
  vfx: VfxEngine,
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  seed = 1,
  delay = 0,
  width = 0.18,
): void {
  vfx.ribbons.lightningBolt(x0, y0, z0, x1, y1, z1, 'arc', width, 0.20, seed, 1, delay, 1.14);
}

/** Smooth Overload chain hopping across targets with at most ONE midpoint CastPulse. */
export function drawArcChain(
  vfx: VfxEngine,
  startX: number, startZ: number,
  targets: readonly { readonly x: number; readonly z: number }[],
  seedBase = 1,
): void {
  if (!targets.length) return;
  let px = startX, pz = startZ;
  let sumX = 0, sumZ = 0;
  for (let i = 0; i < targets.length; i++) {
    const tx = targets[i].x, tz = targets[i].z;
    sumX += tx; sumZ += tz;
    const delay = i * 0.028;
    drawArcBolt(vfx, px, 0.78, pz, tx, 0.78, tz, seedBase + i * 7.3, delay, i === 0 ? 0.20 : 0.16);
    vfx.stamps.spawn({
      kind: StampKind.ElectricBurst,
      palette: 'arc',
      x: tx, y: 0.65, z: tz,
      scale0: 0.58, scale1: 1.18, overshoot: 1.06,
      life: 0.20, delay, erodeStart: 0.34, inkWidth: 0.064, hdr: 1.12,
    });
    px = tx; pz = tz;
  }
  const midX = sumX / targets.length;
  const midZ = sumZ / targets.length;
  emitCastPulse(midX, midZ, 3.2, VFX_PALETTE.arc.lightHex, 0.36 * vfx.currentFlashScale, 0.22, vfx.isLow);
}

/** Minimum-spanning-tree lightning network (max 6 smooth arcs, zero 21-bolt clique strobe!). */
export function drawArcStormNetwork(
  vfx: VfxEngine,
  nodes: readonly { readonly x: number; readonly z: number }[],
  seedBase = 1,
): void {
  const count = Math.min(nodes.length, vfx.isLow ? 4 : 7);
  if (count === 0) return;
  for (let i = 0; i < count; i++) {
    drawArcBurst(vfx, nodes[i].x, nodes[i].z, 0.85);
  }
  if (count < 2) return;
  const visited = new Uint8Array(count);
  visited[0] = 1;
  let edges = 0;
  const maxEdges = Math.min(6, count - 1);
  while (edges < maxEdges) {
    let bestFrom = -1, bestTo = -1, bestDist = 8.5;
    for (let i = 0; i < count; i++) {
      if (!visited[i]) continue;
      for (let j = 0; j < count; j++) {
        if (visited[j]) continue;
        const d = Math.hypot(nodes[j].x - nodes[i].x, nodes[j].z - nodes[i].z);
        if (d < bestDist) {
          bestDist = d;
          bestFrom = i;
          bestTo = j;
        }
      }
    }
    if (bestFrom < 0 || bestTo < 0) break;
    visited[bestTo] = 1;
    const a = nodes[bestFrom], b = nodes[bestTo];
    drawArcBolt(vfx, a.x, 0.78, a.z, b.x, 0.78, b.z, seedBase + bestFrom * 11 + bestTo * 3, 0, 0.14);
    edges++;
  }
}

/** Persistent standing Tesla Pylon: calm keyed 3D tesla_coil + steady zone perimeter (zero respawn blink!). */
export function upsertTeslaPylon(vfx: VfxEngine, key: string, x: number, z: number, radius = 3.2): void {
  vfx.upsertPersistentMesh(`${key}:coil`, {
    kind: 'tesla_coil',
    palette: 'arc',
    x, y: 0, z,
    scale: [1.15, 1.42, 1.15],
    hdr: 1.08,
    fadeInSec: 0.16,
    fadeOutSec: 0.24,
  });
  vfx.upsertPersistentStamp(`${key}:zone`, {
    kind: StampKind.TacticalZone,
    palette: 'arc',
    x, y: DECK_Y_ZONE, z,
    scale: radius * 1.92,
    orient: StampOrient.Deck,
    inkWidth: Math.max(0.022, Math.min(0.048, 0.14 / Math.max(1.5, radius))),
    hdr: 1.02,
    fadeInSec: 0.16,
    fadeOutSec: 0.24,
  });
}

/** Standing Tesla Pylon / turret one-shot cast signature. */
export function drawTeslaPylon(vfx: VfxEngine, x: number, z: number, radius = 3.2, life = 0.24, spark = true): void {
  vfx.meshes.spawn({
    kind: 'tesla_coil',
    palette: 'arc',
    x, y: 0, z,
    scale0: [1.15, 1.42, 1.15],
    scale1: [1.15, 1.42, 1.15],
    life,
    dissolveStart: 0.85,
    hdr: 1.10,
  });
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'arc',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.88, scale1: radius * 1.96,
    life: life * 1.15, orient: StampOrient.Deck,
    erodeStart: 0.5, inkWidth: 0.062, hdr: 1.04,
  });
  if (spark) {
    vfx.stamps.spawn({
      kind: StampKind.ElectricBurst,
      palette: 'arc',
      x, y: 1.48, z,
      scale0: 0.48, scale1: 0.86, overshoot: 1.06,
      life: 0.20, erodeStart: 0.34, inkWidth: 0.064, hdr: 1.12,
    });
  }
}

/** Persistent sculpted 3D ion_orb for Ball Lightning Form A/B orb sites. */
export function upsertArcOrb(vfx: VfxEngine, key: string, x: number, z: number, radius = 1.0, form?: 'a' | 'b', phase = 0): void {
  const isB = form === 'b';
  vfx.upsertPersistentMesh(`${key}:orb`, {
    kind: 'ion_orb',
    palette: 'arc',
    x, y: 0.85 + Math.sin(phase * 2.2) * 0.06, z,
    scale: Math.max(0.45, radius * 0.52),
    rotY: phase * (isB ? 1.8 : 1.2),
    rotX: Math.sin(phase * 1.1) * 0.25,
    hdr: 1.10,
    emissive: 0.82,
    fadeInSec: 0.14,
    fadeOutSec: 0.22,
  });
  vfx.upsertPersistentStamp(`${key}:zone`, {
    kind: StampKind.TacticalZone,
    palette: 'arc',
    x, y: DECK_Y_ZONE, z,
    scale: radius * 1.92,
    rotation: phase * (isB ? -0.55 : 0.40),
    orient: StampOrient.Deck,
    inkWidth: 0.058,
    hdr: 1.02,
    fadeInSec: 0.14,
    fadeOutSec: 0.22,
  });
  upsertArcRing(vfx, `${key}:halo`, x, 0.85, z, Math.max(0.55, radius * 0.58), phase * 1.6, Math.PI * 1.15, 'arc', 0.10, 1.08, 4);
}

/** Sculpted 3D ion_orb one-shot burst for Ball Lightning Form A/B. */
export function drawArcOrb(vfx: VfxEngine, x: number, z: number, radius = 1.0, liveSite = false, form?: 'a' | 'b', phase = 0): void {
  const isB = form === 'b';
  vfx.meshes.spawn({
    kind: 'ion_orb',
    palette: 'arc',
    x, y: 0.85 + Math.sin(phase * 2.2) * 0.06, z,
    scale0: Math.max(0.45, radius * 0.52), scale1: Math.max(0.50, radius * 0.56),
    spinY: isB ? 2.4 : 1.8, spinX: 0.8,
    life: liveSite ? 0.26 : 0.34, dissolveStart: liveSite ? 0.85 : 0.58, hdr: 1.12, emissive: 0.82,
  });
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst,
    palette: 'arc',
    x, y: 0.85, z,
    scale0: Math.max(0.70, radius * 0.90), scale1: Math.max(0.96, radius * (isB ? 1.28 : 1.15)),
    rotation: phase * 1.8, life: 0.20, erodeStart: 0.34, inkWidth: 0.064, hdr: 1.12,
  });
  if (!liveSite) {
    drawArcBurst(vfx, x, z, radius * 1.05);
  }
}

/** Persistent live-wire tether (wire signature / pylon link). */
export function upsertArcWire(vfx: VfxEngine, key: string, x0: number, z0: number, x1: number, z1: number, y0 = 0.72, y1 = 0.72, width = 0.14): void {
  vfx.upsertPersistentRibbon(`${key}:main`, {
    palette: 'arc',
    x0, y0, z0, x1, y1, z1,
    w0: width, w1: width * 0.88,
    orient: RibbonOrient.CameraFacing,
    inkWidth: 0.16,
    hdr: 1.10,
    fadeInSec: 0.08,
    fadeOutSec: 0.18,
  });
}

/** Crackling twin-strand live-wire tether one-shot. */
export function drawArcWire(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, seed = 1): void {
  drawArcBolt(vfx, x0, 0.72, z0, x1, 0.72, z1, seed, 0, 0.16);
  if (!vfx.isLow) {
    drawArcBolt(vfx, x0, 0.86, z0, x1, 0.86, z1, seed + 17.3, 0.02, 0.10);
  }
}

/** Radial Arc pulse (pulse signature). */
export function drawArcPulse(vfx: VfxEngine, x: number, z: number, radius = 2.0, seed = 1): void {
  vfx.stamps.spawn({
    kind: StampKind.ShockRing, palette: 'arc',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.28, scale1: radius * 1.85,
    life: 0.28, orient: StampOrient.Deck, erodeStart: 0.36, inkWidth: 0.064, hdr: 1.12,
  });
  drawArcBurst(vfx, x, z, Math.max(1.2, radius * 0.62));
  void seed;
}

/** Vertical sky-to-deck Thunderhead strike (thunder signature). */
export function drawArcThunder(vfx: VfxEngine, x: number, z: number, radius = 2.6, seed = 1): void {
  drawArcBolt(vfx, x + (hash1(seed) - 0.5) * 0.45, 6.4, z + (hash1(seed + 1) - 0.5) * 0.45, x, 0.12, z, seed, 0, 0.30);
  if (!vfx.isLow) {
    drawArcBolt(vfx, x - 0.35, 5.2, z + 0.25, x, 0.12, z, seed + 9.2, 0.02, 0.16);
  }
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst, palette: 'arc',
    x, y: 0.62, z,
    scale0: radius * 0.52, scale1: radius * 1.25, overshoot: 1.06,
    life: 0.24, erodeStart: 0.32, inkWidth: 0.068, hdr: 1.16,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing, palette: 'arc',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.35, scale1: radius * 1.95,
    life: 0.30, orient: StampOrient.Deck, erodeStart: 0.36, inkWidth: 0.064, hdr: 1.10,
  });
  vfx.stamps.spawn({
    kind: StampKind.ScorchCrack, palette: 'smoke',
    x, y: DECK_Y_DECAL, z,
    scale0: radius * 0.72, scale1: radius * 1.28,
    life: 0.58, orient: StampOrient.Deck, erodeStart: 0.52, inkWidth: 0.056, hdr: 0.94,
  });
  emitCastPulse(x, z, radius * 2.4, VFX_PALETTE.arc.lightHex, 0.42 * vfx.currentFlashScale, 0.28, vfx.isLow);
}

/** High-energy violet-cyan rail beam (rail signature). */
export function drawArcRail(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, width = 0.55): void {
  vfx.ribbons.kineticLance(x0, 0.82, z0, x1, 0.82, z1, 'arc', Math.max(0.38, width), 0.26);
  const steps = vfx.isLow ? 2 : 3;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    vfx.stamps.spawn({
      kind: StampKind.ElectricBurst, palette: 'arc',
      x: x0 + (x1 - x0) * t, y: 0.82, z: z0 + (z1 - z0) * t,
      scale0: 0.45, scale1: 0.98, life: 0.20, delay: i * 0.025, hdr: 1.12,
    });
  }
}

/** Persistent Circuit Anchor pylon. */
export function upsertArcCircuitAnchor(vfx: VfxEngine, key: string, x: number, z: number, radius = 2.2, phase = 0): void {
  vfx.upsertPersistentMesh(`${key}:coil`, {
    kind: 'tesla_coil', palette: 'arc',
    x, y: 0, z,
    scale: [0.95, 1.18, 0.95],
    hdr: 1.08,
    fadeInSec: 0.14,
    fadeOutSec: 0.24,
  });
  vfx.upsertPersistentStamp(`${key}:zone`, {
    kind: StampKind.TacticalZone, palette: 'arc',
    x, y: DECK_Y_ZONE, z,
    scale: radius * 1.92,
    rotation: phase * 0.45,
    orient: StampOrient.Deck,
    inkWidth: 0.062,
    hdr: 1.04,
    fadeInSec: 0.14,
    fadeOutSec: 0.24,
  });
}

/** Circuit Anchor / Lightning Rod pylon anchor (one-shot). */
export function drawArcCircuitAnchor(vfx: VfxEngine, x: number, z: number, radius = 2.2, phase = 0): void {
  vfx.meshes.spawn({
    kind: 'tesla_coil', palette: 'arc',
    x, y: 0, z,
    scale0: [0.95, 1.18, 0.95], scale1: [0.95, 1.18, 0.95],
    life: 0.24, dissolveStart: 0.85, hdr: 1.10,
  });
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone, palette: 'arc',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.85, scale1: radius * 1.96,
    rotation: phase * 0.45, life: 0.24, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.062, hdr: 1.04,
  });
}

/** Persistent Lightning Rod marker attached to an enemy body. */
export function upsertArcRodAnchor(vfx: VfxEngine, key: string, x: number, z: number, phase = 0): void {
  vfx.upsertPersistentStamp(`${key}:zone`, {
    kind: StampKind.ReticleMarker, palette: 'arc',
    x, y: DECK_Y_ZONE, z,
    scale: 1.25,
    rotation: phase * 0.8,
    orient: StampOrient.Deck,
    inkWidth: 0.062,
    hdr: 1.08,
    fadeInSec: 0.12,
    fadeOutSec: 0.20,
  });
  upsertArcRing(vfx, `${key}:ring`, x, 1.08, z, 0.55, phase * 1.8, Math.PI * 1.3, 'arc', 0.08, 1.08, 4);
}

/** Lightning Rod live state one-shot. */
export function drawArcRodAnchor(vfx: VfxEngine, x: number, z: number, phase = 0): void {
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst, palette: 'arc',
    x, y: 1.12, z,
    scale0: 0.52, scale1: 0.88, rotation: phase * 1.8, life: 0.20, hdr: 1.14,
  });
}

/** Arc Echo legend snap ribbon + diamond glint (echo signature). */
export function drawArcEcho(vfx: VfxEngine, x: number, z: number, endX: number, endZ: number, seed = 1): void {
  vfx.ribbons.tracer(x, 0.78, z, endX, 0.78, endZ, 'arc', 0.22, 0.20, 1.14);
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint, palette: 'arc',
    x: endX, y: 0.82, z: endZ, vx: 0, vy: 0.2, vz: 0,
    size: 0.28, life: 0.22, hdr: 1.14,
  });
  void seed;
}

/** Persistent orbiting smooth Arc halo (halo signature). */
export function upsertArcHalo(vfx: VfxEngine, key: string, x: number, z: number, radius = 1.6, phase = 0): void {
  upsertArcRing(vfx, `${key}:a`, x, 0.95, z, radius, phase * 1.9, Math.PI * 0.92, 'arc', 0.16, 1.10, 5);
  if (!vfx.isLow) {
    upsertArcRing(vfx, `${key}:b`, x, 0.95, z, radius, phase * 1.9 + Math.PI, Math.PI * 0.92, 'arc', 0.14, 1.06, 5);
  }
}

/** Orbiting crackling Arc halo (one-shot). */
export function drawArcHalo(vfx: VfxEngine, x: number, z: number, radius = 1.6, phase = 0): void {
  vfx.ribbons.arcSlash(x, 0.95, z, radius, phase * 1.9, Math.PI * 0.92, 'arc', 0.20, 0.24, 8, 1.12, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.95, z, radius, phase * 1.9 + Math.PI, Math.PI * 0.92, 'arc', 0.16, 0.24, 8, 1.08, RibbonOrient.DeckAligned);
  }
}

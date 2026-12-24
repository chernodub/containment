import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_ZONE, hash1 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE } from './core/VfxPalette';
import type { EscalationProfile } from './BoonEscalation';

let cryoSeed = 23;

export function isCryoProtocolId(id?: string): boolean {
  return !!id && (
    id.startsWith('cryo-') ||
    id === 'whiteout' ||
    id === 'frostbite' ||
    id === 'permafrost' ||
    id === 'cryo-nova' ||
    id === 'cryogenic' ||
    id === 'brittle-impact' ||
    id === 'shattershot' ||
    id === 'zero-kelvin' ||
    id === 'black-hole' ||
    id === 'weapon-rime' ||
    id === 'weapon-sleet' ||
    id === 'weapon-hail' ||
    id === 'weapon-prism'
  );
}

function upsertCryoRing(
  vfx: VfxEngine,
  key: string,
  cx: number, y: number, cz: number,
  radius: number,
  startAngle: number,
  sweep: number,
  palette: 'cryo' | 'arc',
  width: number,
  hdr: number,
  segs = 5,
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
      fadeInSec: 0.14,
      fadeOutSec: 0.24,
    });
  }
}

export function drawCryoBurst(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius = 1.6,
  angle = 0,
  esc?: EscalationProfile,
): void {
  const sc = esc?.scale ?? 1;
  const hdr = Math.min(1.15, esc?.hdr ?? 1.10);
  const r = radius * sc;
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale0: r * 0.42, scale1: r * 1.20,
    rotation: angle, life: 0.34 * (esc?.linger ?? 1), orient: StampOrient.Deck, overshoot: 1.06,
    erodeStart: 0.44, inkWidth: 0.062, hdr,
  });
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint,
    palette: 'cryo',
    x, y: 0.56, z, vx: 0, vy: 0.35, vz: 0,
    size: 0.24 + r * 0.06, life: 0.26, hdr: Math.min(1.15, hdr * 1.02),
  });
  const baseCount = 5;
  const count = vfx.isLow ? 3 : Math.min(10, Math.max(3, Math.round(baseCount * (esc?.density ?? 1))));
  for (let i = 0; i < count; i++) {
    const a = angle + (i / count) * Math.PI * 2;
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.Shard : ParticleKind.StarGlint,
      palette: 'cryo',
      x, y: 0.38, z,
      vx: Math.cos(a) * 2.6, vy: 1.7 + hash1(cryoSeed++) * 1.2, vz: Math.sin(a) * 2.6,
      size: i % 2 === 0 ? 0.10 : 0.11, life: 0.32, gravity: i % 2 === 0 ? 8.2 : 1.5, drag: 1.5, hdr: Math.min(1.14, hdr),
    });
  }
  if (esc && esc.step >= 2 && !vfx.isLow) {
    vfx.meshes.spawn({
      kind: 'ice_shard', palette: 'cryo',
      x, y: 0.42, z,
      vx: Math.cos(angle) * 2.2, vy: 3.0, vz: Math.sin(angle) * 2.2,
      gravity: 11.5, scale0: 0.68, scale1: 0.54, spinX: 7, spinZ: 5, life: 0.40, dissolveStart: 0.55, hdr: 1.08,
    });
  }
}

/** Elemental impact accents for brittle-impact / shattershot / zero-kelvin. */
export function drawCryoImpact(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius: number,
  angle: number,
  kind?: string,
  esc?: EscalationProfile,
): void {
  if (kind === 'zero-kelvin') {
    drawCryoNovaSpireRing(vfx, x, z, Math.max(2.0, radius * 0.9), angle);
    return;
  }
  drawCryoBurst(vfx, x, z, radius, angle, esc);
  if (kind === 'shattershot' || kind === 'brittle-impact') {
    vfx.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette: 'cryo',
      x, y: 0.72, z,
      scale0: 0.52, scale1: Math.max(1.05, radius * 0.80), overshoot: 1.06,
      rotation: 0, life: 0.18, erodeStart: 0.30, inkWidth: 0.062, seed: 0.22, hdr: 1.12,
    });
    const shards = vfx.isLow ? 2 : 3;
    for (let i = 0; i < shards; i++) {
      const a = angle + (i - (shards - 1) * 0.5) * 0.65;
      vfx.meshes.spawn({
        kind: 'ice_shard', palette: 'cryo',
        x, y: 0.62, z,
        vx: Math.cos(a) * 3.8, vy: 2.6 + i * 0.35, vz: Math.sin(a) * 3.8,
        gravity: 11.5, scale0: 0.62, scale1: 0.48, spinX: 8, spinY: 6, life: 0.42, dissolveStart: 0.55, hdr: 1.08,
      });
    }
  }
}

/** Cryo Nova: diamond ImpactStar + FrostHex + ring of 3D crystal_spires with overshoot thrust + frost-blade arcSlash. */
export function drawCryoNovaSpireRing(vfx: VfxEngine, x: number, z: number, radius = 3.2, seedOffset = 0): void {
  const s = hash1(cryoSeed++ + seedOffset);
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'cryo',
    x, y: 0.62, z,
    scale0: 0.80, scale1: radius * 0.78, overshoot: 1.06,
    rotation: 0, life: 0.22, erodeStart: 0.30, inkWidth: 0.064, seed: 0.22, hdr: 1.14,
  });
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.45, scale1: radius * 1.98, overshoot: 1.06,
    rotation: s * Math.PI, life: 0.46, orient: StampOrient.Deck,
    erodeStart: 0.48, inkWidth: 0.062, hdr: 1.08,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing,
    palette: 'cryo',
    x, y: DECK_Y_BURST + 0.005, z,
    scale0: radius * 0.28, scale1: radius * 2.1,
    life: 0.32, orient: StampOrient.Deck, erodeStart: 0.38, inkWidth: 0.062, hdr: 1.10,
  });

  const spires = vfx.isLow ? 4 : 8;
  for (let i = 0; i < spires; i++) {
    const a = (i / spires) * Math.PI * 2 + s * 0.6;
    const dist = radius * (0.58 + (i % 2) * 0.18);
    const h = 1.35 + (i % 2) * 0.48;
    vfx.meshes.spawn({
      kind: 'crystal_spire',
      palette: 'cryo',
      x: x + Math.cos(a) * dist,
      y: 0,
      z: z + Math.sin(a) * dist,
      scale0: [1.05, 0.25, 1.05],
      scale1: [1.12, h, 1.12],
      rotY: -a,
      rotX: 0.22,
      overshoot: 1.06,
      delay: i * 0.018,
      life: 0.50,
      dissolveStart: 0.50,
      hdr: 1.10,
    });
  }

  vfx.ribbons.arcSlash(x, 0.56, z, radius * 0.85, s * Math.PI * 2, Math.PI * 1.4, 'cryo', 0.32, 0.30, 12, 1.12, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.72, z, radius * 0.62, s * Math.PI * 2 + Math.PI, -Math.PI * 1.3, 'cryo', 0.24, 0.28, 10, 1.10, RibbonOrient.DeckAligned, 0.03);
  }

  const shards = vfx.isLow ? 5 : 12;
  for (let i = 0; i < shards; i++) {
    const a = (i / shards) * Math.PI * 2 + hash1(cryoSeed++) * 0.35;
    const spd = 3.0 + hash1(cryoSeed++) * 4.2;
    const isGlint = i % 3 === 0;
    vfx.particles.spawn({
      kind: isGlint ? ParticleKind.StarGlint : ParticleKind.Shard,
      palette: 'cryo',
      x: x + Math.cos(a) * 0.35, y: 0.45, z: z + Math.sin(a) * 0.35,
      vx: Math.cos(a) * spd, vy: (isGlint ? 1.4 : 2.4) + hash1(cryoSeed++) * 2.0, vz: Math.sin(a) * spd,
      size: isGlint ? 0.18 : 0.105, life: 0.38 + hash1(cryoSeed++) * 0.16,
      gravity: isGlint ? 1.2 : 9.8, drag: 1.4, bounce: 0.4, hdr: isGlint ? 1.14 : 1.08,
    });
  }

  emitCastPulse(x, z, radius * 2.1, VFX_PALETTE.cryo.lightHex, 0.38 * vfx.currentFlashScale, 0.28, vfx.isLow);
}

/** Persistent standing Glacier ice wall: keyed 3D ice_wall + flanking crystal_spires (dissolve=0 while live!). */
export function upsertCryoGlacierWall(vfx: VfxEngine, key: string, x: number, z: number, angle: number, length = 3.2): void {
  const tx = -Math.sin(angle), tz = Math.cos(angle);
  const segments = vfx.isLow ? 2 : Math.max(3, Math.min(5, Math.round(length / 0.9)));
  for (let i = 0; i < segments; i++) {
    const f = segments === 1 ? 0 : (i / (segments - 1)) - 0.5;
    const sx = x + tx * f * length;
    const sz = z + tz * f * length;
    const isEnd = i === 0 || i === segments - 1;
    vfx.upsertPersistentMesh(`${key}:s${i}`, {
      kind: isEnd ? 'crystal_spire' : 'ice_wall',
      palette: 'cryo',
      x: sx, y: 0, z: sz,
      scale: isEnd ? [1.25, 1.55, 1.25] : [1.05, 1.35, 1.05],
      rotY: -angle + (isEnd ? 0.3 : 0),
      hdr: 1.06,
      fadeInSec: 0.14,
      fadeOutSec: 0.26,
    });
  }
  vfx.upsertPersistentStamp(`${key}:base`, {
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale: length * 0.64,
    rotation: angle,
    orient: StampOrient.Deck,
    inkWidth: 0.058,
    hdr: 1.02,
    fadeInSec: 0.14,
    fadeOutSec: 0.26,
  });
}

/** Standing Glacier ice wall: row of faceted 3D ice_wall + flanking crystal_spires + FrostHex base. */
export function drawCryoGlacierWall(vfx: VfxEngine, x: number, z: number, angle: number, length = 3.2, life = 0.24): void {
  const tx = -Math.sin(angle), tz = Math.cos(angle);
  const segments = vfx.isLow ? 2 : Math.max(3, Math.min(5, Math.round(length / 0.9)));
  for (let i = 0; i < segments; i++) {
    const f = segments === 1 ? 0 : (i / (segments - 1)) - 0.5;
    const sx = x + tx * f * length;
    const sz = z + tz * f * length;
    const isEnd = i === 0 || i === segments - 1;
    vfx.meshes.spawn({
      kind: isEnd ? 'crystal_spire' : 'ice_wall',
      palette: 'cryo',
      x: sx, y: 0, z: sz,
      scale0: isEnd ? [1.25, 1.55, 1.25] : [1.05, 1.35, 1.05],
      scale1: isEnd ? [1.25, 1.55, 1.25] : [1.05, 1.35, 1.05],
      rotY: -angle + (isEnd ? 0.3 : 0),
      life,
      dissolveStart: 0.92,
      hdr: 1.18,
    });
  }
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale0: length * 0.62, scale1: length * 0.66,
    rotation: angle, life, orient: StampOrient.Deck,
    erodeStart: 0.65, inkWidth: 0.068,
  });
}

/** Glacier shatter: ImpactStar + ShockRing + explosive tumbling 3D ice_shard chunks + Shard/StarGlint spray. */
export function drawCryoGlacierShatter(vfx: VfxEngine, x: number, z: number, radius = 2.6, angle = 0): void {
  vfx.emitExplosion(x, 0.62, z, radius, angle, 'cryo', { decal: true, chunks: true, distortion: true, flameLicks: 3 });
  const shards = vfx.isLow ? 3 : 7;
  for (let i = 0; i < shards; i++) {
    const a = angle + (i / shards) * Math.PI * 2 + (hash1(cryoSeed++) - 0.5) * 0.4;
    const spd = 3.2 + hash1(cryoSeed++) * 4.4;
    vfx.meshes.spawn({
      kind: 'ice_shard',
      palette: 'cryo',
      x: x + Math.cos(a) * 0.35, y: 0.58, z: z + Math.sin(a) * 0.35,
      vx: Math.cos(a) * spd, vy: 3.8 + hash1(cryoSeed++) * 3.0, vz: Math.sin(a) * spd,
      gravity: 12.2, drag: 1.0,
      scale0: 1.15, scale1: 0.9,
      spinX: (hash1(cryoSeed++) - 0.5) * 14,
      spinY: (hash1(cryoSeed++) - 0.5) * 10,
      spinZ: (hash1(cryoSeed++) - 0.5) * 14,
      life: 0.54, dissolveStart: 0.55, hdr: 1.10,
    });
  }
}

/** Persistent Whiteout blizzard perimeter (zero respawn blink!). */
export function upsertCryoBlizzardZone(vfx: VfxEngine, key: string, x: number, z: number, radius: number, phase: number): void {
  vfx.upsertPersistentStamp(`${key}:zone`, {
    kind: StampKind.TacticalZone,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale: radius * 1.96,
    rotation: -phase * 0.32,
    orient: StampOrient.Deck,
    inkWidth: Math.max(0.022, Math.min(0.048, 0.14 / Math.max(1.5, radius))),
    hdr: 1.02,
    fadeInSec: 0.18,
    fadeOutSec: 0.28,
  });
  upsertCryoRing(vfx, `${key}:a`, x, 0.58, z, radius * 0.90, phase * 0.95, Math.PI * 0.85, 'cryo', 0.22, 1.08, 5);
  if (!vfx.isLow) {
    upsertCryoRing(vfx, `${key}:b`, x, 0.82, z, radius * 0.68, phase * 0.95 + Math.PI, Math.PI * 0.72, 'cryo', 0.18, 1.04, 5);
  }
}

/** Whiteout blizzard perimeter one-shot. */
export function drawCryoBlizzardZone(vfx: VfxEngine, x: number, z: number, radius: number, phase: number): void {
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.92, scale1: radius * 2.0,
    rotation: -phase * 0.32, life: 0.30, orient: StampOrient.Deck,
    erodeStart: 0.48, inkWidth: 0.062, hdr: 1.04,
  });
  vfx.ribbons.arcSlash(x, 0.58, z, radius * 0.90, phase * 0.95, Math.PI * 0.85, 'cryo', 0.24, 0.28, 10, 1.08, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.82, z, radius * 0.68, phase * 0.95 + Math.PI, Math.PI * 0.72, 'cryo', 0.18, 0.26, 8, 1.06, RibbonOrient.DeckAligned);
  }
  const gusts = vfx.isLow ? 2 : 5;
  for (let i = 0; i < gusts; i++) {
    const a = phase * 1.1 + (i / gusts) * Math.PI * 2;
    const dist = radius * (0.45 + hash1(cryoSeed++) * 0.45);
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.StarGlint : ParticleKind.Shard,
      palette: 'cryo',
      x: x + Math.cos(a) * dist, y: 0.45 + hash1(cryoSeed++) * 0.75, z: z + Math.sin(a) * dist,
      vx: -Math.sin(a) * 3.2, vy: 0.2, vz: Math.cos(a) * 3.2,
      size: i % 2 === 0 ? 0.12 : 0.085, life: 0.28, stretch: i % 2 === 0 ? 1 : 2.0, hdr: 1.08,
    });
  }
}

/** Persistent frost-trail / ice-road hexagonal deck tiles along strip zone. */
export function upsertCryoStripTiles(vfx: VfxEngine, key: string, x0: number, z0: number, x1: number, z1: number, width: number, iceRoad = false): void {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const steps = Math.max(2, Math.min(vfx.isLow ? 3 : 5, Math.ceil(len / 1.4)));
  const ang = Math.atan2(dz, dx);
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 0.5 : i / (steps - 1);
    const px = x0 + dx * t, pz = z0 + dz * t;
    vfx.upsertPersistentStamp(`${key}:t${i}`, {
      kind: StampKind.FrostHex,
      palette: 'cryo',
      x: px, y: DECK_Y_ZONE, z: pz,
      scale: Math.max(0.88, width * 0.96),
      rotation: ang,
      orient: StampOrient.Deck,
      inkWidth: 0.058,
      hdr: 1.02,
      fadeInSec: 0.14,
      fadeOutSec: 0.24,
    });
  }
  if (iceRoad) {
    vfx.upsertPersistentRibbon(`${key}:road`, {
      palette: 'cryo',
      x0, y0: DECK_Y_ZONE + 0.02, z0,
      x1, y1: DECK_Y_ZONE + 0.02, z1,
      w0: 0.16, w1: 0.16,
      orient: RibbonOrient.DeckAligned,
      inkWidth: 0.12,
      hdr: 1.08,
      fadeInSec: 0.14,
      fadeOutSec: 0.24,
    });
  }
}

/** Frost-trail / ice-road hexagonal deck tiles along strip zone. */
export function drawCryoStripTiles(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, width: number, iceRoad = false): void {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const steps = Math.max(2, Math.min(vfx.isLow ? 3 : 5, Math.ceil(len / 1.4)));
  const ang = Math.atan2(dz, dx);
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 0.5 : i / (steps - 1);
    const px = x0 + dx * t, pz = z0 + dz * t;
    vfx.stamps.spawn({
      kind: StampKind.FrostHex,
      palette: 'cryo',
      x: px, y: DECK_Y_ZONE, z: pz,
      scale0: Math.max(0.85, width * 0.95), scale1: Math.max(0.92, width * 1.02),
      rotation: ang, life: 0.28, orient: StampOrient.Deck, erodeStart: 0.52, inkWidth: 0.068,
    });
    if (iceRoad && i % 2 === 0) {
      vfx.particles.spawn({
        kind: ParticleKind.StarGlint, palette: 'cryo',
        x: px, y: 0.22, z: pz, vx: Math.cos(ang) * 2.2, vy: 0.4, vz: Math.sin(ang) * 2.2,
        size: 0.14, life: 0.24, hdr: 1.12,
      });
    }
  }
  if (iceRoad) {
    vfx.ribbons.tracer(x0, DECK_Y_ZONE + 0.02, z0, x1, DECK_Y_ZONE + 0.02, z1, 'cryo', 0.18, 0.24, 1.25);
  }
}

/** Persistent live Cryo ice field site (zero respawn blink!). */
export function upsertCryoIceZone(vfx: VfxEngine, key: string, x: number, z: number, radius: number, phase = 0, form?: 'a' | 'b'): void {
  const isB = form === 'b';
  vfx.upsertPersistentStamp(`${key}:hex`, {
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale: radius * (isB ? 1.82 : 1.74),
    rotation: phase * (isB ? 0.30 : 0.12),
    orient: StampOrient.Deck,
    inkWidth: 0.058,
    hdr: isB ? 1.06 : 1.0,
    fadeInSec: 0.16,
    fadeOutSec: 0.26,
  });
  vfx.upsertPersistentStamp(`${key}:zone`, {
    kind: StampKind.TacticalZone,
    palette: 'cryo',
    x, y: DECK_Y_ZONE + 0.005, z,
    scale: radius * 1.96,
    rotation: -phase * 0.24,
    orient: StampOrient.Deck,
    inkWidth: 0.058,
    hdr: 1.02,
    fadeInSec: 0.16,
    fadeOutSec: 0.26,
  });
}

/** Live Cryo ice field site one-shot. */
export function drawCryoIceZone(vfx: VfxEngine, x: number, z: number, radius: number, phase = 0, form?: 'a' | 'b'): void {
  const isB = form === 'b';
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.72, scale1: radius * (isB ? 1.86 : 1.78),
    rotation: phase * (isB ? 0.3 : 0.12), life: 0.30, orient: StampOrient.Deck,
    erodeStart: 0.52, inkWidth: 0.062, hdr: isB ? 1.08 : 1.02,
  });
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'cryo',
    x, y: DECK_Y_ZONE + 0.005, z,
    scale0: radius * 1.94, scale1: radius * 2.0,
    rotation: -phase * 0.24, life: 0.30, orient: StampOrient.Deck,
    erodeStart: 0.48, inkWidth: 0.058, hdr: 1.02,
  });
}

/** Icicle Lance (icicle signature): flying 3D ice_shard + zipping ribbon + StarGlint trail. */
export function drawCryoIcicle(vfx: VfxEngine, x: number, z: number, endX: number, endZ: number, radius = 0.8): void {
  const dx = endX - x, dz = endZ - z;
  const ang = Math.atan2(dz, dx);
  vfx.ribbons.tracer(x, 0.72, z, endX, 0.72, endZ, 'cryo', Math.max(0.20, radius * 0.32), 0.20, 1.12);
  vfx.meshes.spawn({
    kind: 'ice_shard',
    palette: 'cryo',
    x, y: 0.72, z,
    vx: dx * 3.8, vy: 0, vz: dz * 3.8,
    scale0: [0.85, 0.85, 1.65], scale1: [0.65, 0.65, 1.35],
    rotY: Math.atan2(dx, dz),
    life: 0.28, dissolveStart: 0.58, hdr: 1.10,
  });
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint, palette: 'cryo',
    x: endX, y: 0.72, z: endZ, vx: Math.cos(ang) * 1.4, vy: 0.3, vz: Math.sin(ang) * 1.4,
    size: 0.20, life: 0.22, hdr: 1.12,
  });
}

/** Glacial Wave (wave signature): sweeping ShockCrescent + FrostHex trail + arcSlash crest. */
export function drawCryoWave(vfx: VfxEngine, x: number, z: number, endX: number, endZ: number, radius = 2.0): void {
  const ang = Math.atan2(endZ - z, endX - x);
  vfx.stamps.spawn({
    kind: StampKind.ShockCrescent,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    vx: Math.cos(ang) * 4.2, vz: Math.sin(ang) * 4.2,
    scale0: radius * 0.95, scale1: radius * 1.58, overshoot: 1.06,
    rotation: -ang, life: 0.30, orient: StampOrient.Deck, erodeStart: 0.34, inkWidth: 0.062, hdr: 1.10,
  });
  vfx.ribbons.arcSlash(x, 0.62, z, radius * 0.95, ang - 0.8, 1.6, 'cryo', 0.28, 0.28, 10, 1.12, RibbonOrient.DeckAligned);
  drawCryoStripTiles(vfx, x, z, endX, endZ, Math.max(0.95, radius * 0.55), true);
}

/** Persistent Time Debt reticle while ticking. */
export function upsertCryoDebt(vfx: VfxEngine, key: string, x: number, z: number, radius = 1.6, remainingMs = 0): void {
  const k = Math.max(0.25, Math.min(1, remainingMs / 1800));
  vfx.upsertPersistentStamp(`${key}:ret`, {
    kind: StampKind.ReticleMarker,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale: radius * (0.92 + k * 0.50),
    rotation: (1 - k) * Math.PI * 0.5,
    orient: StampOrient.Deck,
    inkWidth: 0.060,
    hdr: 1.06,
    fadeInSec: 0.14,
    fadeOutSec: 0.22,
  });
}

/** Time Debt one-shot / shatter when paid. */
export function drawCryoDebt(vfx: VfxEngine, x: number, z: number, radius = 1.6, remainingMs = 0, paid = false): void {
  if (paid) {
    drawCryoGlacierShatter(vfx, x, z, Math.max(1.8, radius), 0);
    return;
  }
  const k = Math.max(0.25, Math.min(1, remainingMs / 1800));
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * (0.95 + k * 0.55), scale1: radius * (0.85 + k * 0.45),
    rotation: (1 - k) * Math.PI * 0.5, life: 0.24, orient: StampOrient.Deck,
    erodeStart: 0.58, inkWidth: 0.062, hdr: 1.08,
  });
}

/** Persistent Cryo-Gravity Black Hole (well legend). */
export function upsertCryoWell(vfx: VfxEngine, key: string, x: number, z: number, radius = 3.2, phase = 0): void {
  vfx.upsertPersistentStamp(`${key}:vortex`, {
    kind: StampKind.GravityVortex,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale: radius * 1.72,
    rotation: phase * 1.15,
    orient: StampOrient.Deck,
    inkWidth: 0.064,
    hdr: 1.08,
    fadeInSec: 0.16,
    fadeOutSec: 0.26,
  });
  upsertCryoRing(vfx, `${key}:c1`, x, 0.55, z, radius * 0.72, phase * 1.4, Math.PI * 1.15, 'cryo', 0.22, 1.08, 5);
  if (!vfx.isLow) {
    upsertCryoRing(vfx, `${key}:c2`, x, 0.78, z, radius * 0.45, -phase * 1.6, Math.PI * 0.95, 'arc', 0.18, 1.06, 5);
  }
}

/** Cryo-Gravity Black Hole one-shot / collapse eruption. */
export function drawCryoWell(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius = 3.2,
  collapsing = false,
  phase = 0,
  implode?: (x: number, z: number, r: number, s: number, d: number) => void,
): void {
  if (collapsing) {
    implode?.(x, z, radius * 1.45, 0.008 * vfx.currentFlashScale, 0.28);
    drawCryoNovaSpireRing(vfx, x, z, Math.max(2.6, radius * 0.95), phase);
    return;
  }
  vfx.stamps.spawn({
    kind: StampKind.GravityVortex,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 1.65, scale1: radius * 1.76,
    rotation: phase * 1.15, life: 0.28, orient: StampOrient.Deck,
    erodeStart: 0.5, inkWidth: 0.064, hdr: 1.10,
  });
  vfx.ribbons.arcSlash(x, 0.55, z, radius * 0.72, phase * 1.4, Math.PI * 1.15, 'cryo', 0.22, 0.26, 10, 1.10, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.78, z, radius * 0.45, -phase * 1.6, Math.PI * 0.95, 'arc', 0.18, 0.24, 8, 1.06, RibbonOrient.DeckAligned);
  }
}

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

export function drawCryoBurst(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius = 1.6,
  angle = 0,
  esc?: EscalationProfile,
): void {
  const sc = esc?.scale ?? 1;
  const hdr = esc?.hdr ?? 1.22;
  const r = radius * sc;
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale0: r * 0.42, scale1: r * 1.24,
    rotation: angle, life: 0.30 * (esc?.linger ?? 1), orient: StampOrient.Deck, overshoot: 1.2,
    erodeStart: 0.42, inkWidth: 0.068, hdr,
  });
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint,
    palette: 'cryo',
    x, y: 0.56, z, vx: 0, vy: 0.4, vz: 0,
    size: 0.28 + r * 0.08, life: 0.22, hdr: Math.min(1.42, hdr * 1.08),
  });
  const baseCount = 6;
  const count = vfx.isLow ? 3 : Math.min(14, Math.max(3, Math.round(baseCount * (esc?.density ?? 1))));
  for (let i = 0; i < count; i++) {
    const a = angle + (i / count) * Math.PI * 2;
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.Shard : ParticleKind.StarGlint,
      palette: 'cryo',
      x, y: 0.38, z,
      vx: Math.cos(a) * 2.9, vy: 1.9 + hash1(cryoSeed++) * 1.4, vz: Math.sin(a) * 2.9,
      size: i % 2 === 0 ? 0.11 : 0.12, life: 0.30, gravity: i % 2 === 0 ? 8.2 : 1.5, drag: 1.5, hdr: Math.min(1.36, hdr),
    });
  }
  if (esc && esc.step >= 2 && !vfx.isLow) {
    vfx.meshes.spawn({
      kind: 'ice_shard', palette: 'cryo',
      x, y: 0.42, z,
      vx: Math.cos(angle) * 2.4, vy: 3.4, vz: Math.sin(angle) * 2.4,
      gravity: 11.5, scale0: 0.72, scale1: 0.56, spinX: 9, spinZ: 7, life: 0.38, dissolveStart: 0.55, hdr: 1.24,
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
      scale0: 0.55, scale1: Math.max(1.15, radius * 0.85), overshoot: 1.32,
      rotation: 0, life: 0.14, erodeStart: 0.28, inkWidth: 0.072, seed: 0.22, hdr: 1.35,
    });
    const shards = vfx.isLow ? 2 : 4;
    for (let i = 0; i < shards; i++) {
      const a = angle + (i - (shards - 1) * 0.5) * 0.65;
      vfx.meshes.spawn({
        kind: 'ice_shard', palette: 'cryo',
        x, y: 0.62, z,
        vx: Math.cos(a) * 4.2, vy: 2.8 + i * 0.4, vz: Math.sin(a) * 4.2,
        gravity: 11.5, scale0: 0.65, scale1: 0.48, spinX: 11, spinY: 8, life: 0.40, dissolveStart: 0.52, hdr: 1.24,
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
    scale0: 0.85, scale1: radius * 0.82, overshoot: 1.36,
    rotation: 0, life: 0.16, erodeStart: 0.25, inkWidth: 0.072, seed: 0.22, hdr: 1.32,
  });
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.45, scale1: radius * 2.05, overshoot: 1.18,
    rotation: s * Math.PI, life: 0.42, orient: StampOrient.Deck,
    erodeStart: 0.46, inkWidth: 0.068, hdr: 1.18,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing,
    palette: 'cryo',
    x, y: DECK_Y_BURST + 0.005, z,
    scale0: radius * 0.28, scale1: radius * 2.2,
    life: 0.28, orient: StampOrient.Deck, erodeStart: 0.35, inkWidth: 0.068, hdr: 1.2,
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
      overshoot: 1.14,
      delay: i * 0.015,
      life: 0.48,
      dissolveStart: 0.45,
      hdr: 1.18,
    });
  }

  vfx.ribbons.arcSlash(x, 0.56, z, radius * 0.85, s * Math.PI * 2, Math.PI * 1.4, 'cryo', 0.36, 0.28, 12, 1.25, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.72, z, radius * 0.62, s * Math.PI * 2 + Math.PI, -Math.PI * 1.3, 'cryo', 0.28, 0.26, 10, 1.22, RibbonOrient.DeckAligned, 0.03);
  }

  const shards = vfx.isLow ? 6 : 16;
  for (let i = 0; i < shards; i++) {
    const a = (i / shards) * Math.PI * 2 + hash1(cryoSeed++) * 0.35;
    const spd = 3.2 + hash1(cryoSeed++) * 4.8;
    const isGlint = i % 3 === 0;
    vfx.particles.spawn({
      kind: isGlint ? ParticleKind.StarGlint : ParticleKind.Shard,
      palette: 'cryo',
      x: x + Math.cos(a) * 0.35, y: 0.45, z: z + Math.sin(a) * 0.35,
      vx: Math.cos(a) * spd, vy: (isGlint ? 1.4 : 2.6) + hash1(cryoSeed++) * 2.2, vz: Math.sin(a) * spd,
      size: isGlint ? 0.20 : 0.115, life: 0.36 + hash1(cryoSeed++) * 0.16,
      gravity: isGlint ? 1.2 : 9.8, drag: 1.4, bounce: 0.4, hdr: isGlint ? 1.35 : 1.18,
    });
  }

  emitCastPulse(x, z, radius * 2.1, VFX_PALETTE.cryo.lightHex, 0.8 * vfx.currentFlashScale, 0.28, vfx.isLow);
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
      life: 0.54, dissolveStart: 0.55, hdr: 1.24,
    });
  }
}

/** Whiteout blizzard perimeter: swirling frost-wind arcSlash ribbons + diagonal Shard/StarGlint streaks. */
export function drawCryoBlizzardZone(vfx: VfxEngine, x: number, z: number, radius: number, phase: number): void {
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.92, scale1: radius * 2.02,
    rotation: -phase * 0.45, life: 0.28, orient: StampOrient.Deck,
    erodeStart: 0.48, inkWidth: 0.068,
  });
  vfx.ribbons.arcSlash(x, 0.58, z, radius * 0.90, phase * 2.2, Math.PI * 0.85, 'cryo', 0.28, 0.25, 10, 1.2, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.82, z, radius * 0.68, phase * 2.2 + Math.PI, Math.PI * 0.72, 'cryo', 0.22, 0.23, 8, 1.22, RibbonOrient.DeckAligned);
  }
  const gusts = vfx.isLow ? 3 : 6;
  for (let i = 0; i < gusts; i++) {
    const a = phase * 1.8 + (i / gusts) * Math.PI * 2;
    const dist = radius * (0.45 + hash1(cryoSeed++) * 0.45);
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.StarGlint : ParticleKind.Shard,
      palette: 'cryo',
      x: x + Math.cos(a) * dist, y: 0.45 + hash1(cryoSeed++) * 0.85, z: z + Math.sin(a) * dist,
      vx: -Math.sin(a) * 3.8, vy: 0.2, vz: Math.cos(a) * 3.8,
      size: i % 2 === 0 ? 0.14 : 0.09, life: 0.26, stretch: i % 2 === 0 ? 1 : 2.0, hdr: 1.24,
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
        size: 0.14, life: 0.22, hdr: 1.32,
      });
    }
  }
  if (iceRoad) {
    vfx.ribbons.tracer(x0, DECK_Y_ZONE + 0.02, z0, x1, DECK_Y_ZONE + 0.02, z1, 'cryo', 0.18, 0.24, 1.25);
  }
}

/** Live Cryo ice field site: hollow FrostHex + TacticalZone perimeter + diamond StarGlints. */
export function drawCryoIceZone(vfx: VfxEngine, x: number, z: number, radius: number, phase = 0, form?: 'a' | 'b'): void {
  const isB = form === 'b';
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.72, scale1: radius * (isB ? 1.88 : 1.80),
    rotation: phase * (isB ? 0.5 : 0.15), life: 0.26, orient: StampOrient.Deck,
    erodeStart: 0.52, inkWidth: 0.068, hdr: isB ? 1.2 : 1.12,
  });
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'cryo',
    x, y: DECK_Y_ZONE + 0.005, z,
    scale0: radius * 1.94, scale1: radius * 2.02,
    rotation: -phase * 0.35, life: 0.26, orient: StampOrient.Deck,
    erodeStart: 0.48, inkWidth: 0.064,
  });
  const glints = vfx.isLow ? 1 : isB ? 3 : 2;
  for (let i = 0; i < glints; i++) {
    const a = phase * 1.3 + (i / glints) * Math.PI * 2;
    const dist = radius * 0.62;
    vfx.particles.spawn({
      kind: ParticleKind.StarGlint, palette: 'cryo',
      x: x + Math.cos(a) * dist, y: 0.32, z: z + Math.sin(a) * dist,
      vx: 0, vy: 0.65, vz: 0, size: 0.15, life: 0.24, hdr: 1.32,
    });
  }
}

/** Icicle Lance (icicle signature): flying 3D ice_shard + zipping ribbon + StarGlint trail. */
export function drawCryoIcicle(vfx: VfxEngine, x: number, z: number, endX: number, endZ: number, radius = 0.8): void {
  const dx = endX - x, dz = endZ - z;
  const ang = Math.atan2(dz, dx);
  vfx.ribbons.tracer(x, 0.72, z, endX, 0.72, endZ, 'cryo', Math.max(0.22, radius * 0.35), 0.18, 1.34);
  vfx.meshes.spawn({
    kind: 'ice_shard',
    palette: 'cryo',
    x, y: 0.72, z,
    vx: dx * 3.8, vy: 0, vz: dz * 3.8,
    scale0: [0.85, 0.85, 1.65], scale1: [0.65, 0.65, 1.35],
    rotY: Math.atan2(dx, dz),
    life: 0.26, dissolveStart: 0.55, hdr: 1.28,
  });
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint, palette: 'cryo',
    x: endX, y: 0.72, z: endZ, vx: Math.cos(ang) * 1.4, vy: 0.3, vz: Math.sin(ang) * 1.4,
    size: 0.24, life: 0.18, hdr: 1.36,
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
    scale0: radius * 0.95, scale1: radius * 1.65, overshoot: 1.24,
    rotation: -ang, life: 0.28, orient: StampOrient.Deck, erodeStart: 0.32, inkWidth: 0.068, hdr: 1.25,
  });
  vfx.ribbons.arcSlash(x, 0.62, z, radius * 0.95, ang - 0.8, 1.6, 'cryo', 0.32, 0.26, 10, 1.3, RibbonOrient.DeckAligned);
  drawCryoStripTiles(vfx, x, z, endX, endZ, Math.max(0.95, radius * 0.55), true);
}

/** Time Debt (debt / paid signature): contracting crystal reticle while ticking -> shatter burst when paid. */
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
    rotation: (1 - k) * Math.PI * 0.5, life: 0.20, orient: StampOrient.Deck,
    erodeStart: 0.58, inkWidth: 0.068, hdr: 1.22,
  });
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint, palette: 'cryo',
    x, y: 1.05, z, vx: 0, vy: 0.2, vz: 0,
    size: 0.22 + (1 - k) * 0.14, life: 0.18, hdr: 1.35,
  });
}

/** Cryo-Gravity Black Hole (well / collapse signature): GravityVortex + swirling inward ribbons -> crystal eruption! */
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
    implode?.(x, z, radius * 1.45, 0.012 * vfx.currentFlashScale, 0.28);
    drawCryoNovaSpireRing(vfx, x, z, Math.max(2.6, radius * 0.95), phase);
    return;
  }
  vfx.stamps.spawn({
    kind: StampKind.GravityVortex,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 1.65, scale1: radius * 1.78,
    rotation: phase * 3.2, life: 0.24, orient: StampOrient.Deck,
    erodeStart: 0.5, inkWidth: 0.072, hdr: 1.28,
  });
  vfx.ribbons.arcSlash(x, 0.55, z, radius * 0.72, phase * 3.8, Math.PI * 1.15, 'cryo', 0.26, 0.22, 10, 1.3, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.78, z, radius * 0.45, -phase * 4.4, Math.PI * 0.95, 'arc', 0.20, 0.20, 8, 1.24, RibbonOrient.DeckAligned);
  }
  const specks = vfx.isLow ? 2 : 4;
  for (let i = 0; i < specks; i++) {
    const a = phase * 3.1 + (i / specks) * Math.PI * 2;
    const dist = radius * 0.82;
    vfx.particles.spawn({
      kind: ParticleKind.StarGlint, palette: i % 2 === 0 ? 'cryo' : 'arc',
      x: x + Math.cos(a) * dist, y: 0.48, z: z + Math.sin(a) * dist,
      vx: -Math.cos(a) * 3.4, vy: 0.35, vz: -Math.sin(a) * 3.4,
      size: 0.14, life: 0.22, hdr: 1.32,
    });
  }
}

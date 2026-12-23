import type { BoonMeshSpawn } from './BoonMeshPool';
import { CelInkPalette, CelStrip } from './CelVfxAssets';
import type { CelFlipbookSpawn } from './CelFlipbookPool';
import { CelParticleShape, type CelParticleSpawn } from './CelParticlePool';
import type { CelRibbonPool } from './CelRibbonPool';

const TAU = Math.PI * 2;

function hash(seed: number, i: number): number {
  const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Shared minimal sink so BoonVisuals and Ability renderers reuse the exact 4 Hero signatures. */
export interface HeroCelSink {
  low: boolean;
  calm: boolean;
  spawnMesh?: (spec: BoonMeshSpawn) => boolean;
  spawnFlipbook: (spec: CelFlipbookSpawn) => boolean;
  spawnParticle: (spec: CelParticleSpawn) => boolean;
  ribbons: CelRibbonPool;
  flash?: (x: number, y: number, z: number, color: number, intensity: number, radius: number, duration: number, priority: number) => void;
  bounce?: (x: number, z: number, radius: number, colorHex: number, strength: number, duration: number) => void;
  shock?: (x: number, z: number, radius: number, strength: number, duration: number, heat?: boolean) => void;
}

/** Build a smooth cubic Bezier polyline with calligraphic belly taper (no linear stick lines!). */
function bezierWhip(
  p0: readonly [number, number, number],
  p1: readonly [number, number, number],
  p2: readonly [number, number, number],
  p3: readonly [number, number, number],
  steps: number,
  maxWidth: number,
  tipWidth = 0.025,
): { pts: [number, number, number][]; widths: number[] } {
  const pts: [number, number, number][] = [];
  const widths: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const o = 1 - u;
    const x = o * o * o * p0[0] + 3 * o * o * u * p1[0] + 3 * o * u * u * p2[0] + u * u * u * p3[0];
    const y = o * o * o * p0[1] + 3 * o * o * u * p1[1] + 3 * o * u * u * p2[1] + u * u * u * p3[1];
    const z = o * o * o * p0[2] + 3 * o * o * u * p1[2] + 3 * o * u * u * p2[2] + u * u * u * p3[2];
    pts.push([x, y, z]);
    // Full calligraphic belly swelling fast from root, whipping down to a razor sickle tip
    const w = tipWidth + (maxWidth - tipWidth) * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.88) ** 0.72 * (1 - 0.78 * u ** 1.45);
    widths.push(Math.max(tipWidth, w));
  }
  return { pts, widths };
}

/**
 * HERO 1 — Pyro (Solar Fire): matches `target-pyro.png`.
 * Espresso-inked radial scorch cracks + sweeping S-curve solar flame whips +
 * FireBurst flipbooks + dark soot curls + fast velocity-stretched needle embers.
 * Strictly solar gold-amber + espresso ink (zero hostile red-orange #ff5a36!).
 */
export function spawnPyroHeroBurst(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  scale = 1,
  major = true,
): void {
  const low = sink.low;
  const r = Math.max(1.8, radius) * scale;
  const hdr = (v: number) => (low ? Math.min(1.25, v) : v);
  const PYRO_INK = 0x28170e;
  const PYRO_AMBER = 0xf57c00;
  const PYRO_GOLD = 0xffb703;
  const PYRO_CORE = 0xfff6cc;

  // 1. Dark espresso radial scorch cracks radiating across the deck
  if (major) {
    sink.spawnFlipbook({
      strip: CelStrip.CrackDecal,
      x, y: 0.040, z: z - 0.15,
      scale: r * 1.48, endScale: r * 1.62,
      rot: seed * 0.7,
      life: 1.45,
      orient: 'deck',
      color: 0xf57c00, coreColor: 0xffd447, palette: CelInkPalette.Pyro,
      hdr: hdr(1.72), startProgress: 0.34,
    });
    // Wide warm golden solar floor flash & bounce light
    sink.flash?.(x, 1.42, z - 0.35, 0xffa61a, 54, Math.max(11, r * 4.2), 0.38, 3);
    sink.bounce?.(x, z - 0.3, Math.max(6.2, r * 2.3), 0xffa61a, 0.95, 0.36);
    sink.shock?.(x, z, r * 1.35, 0.72, 0.36, true);
  }

  // 2. Unified roaring FireBurst flame bed hugging the deck beneath the Brutes
  sink.spawnFlipbook({
    strip: CelStrip.FireBurst,
    x, y: major ? 0.56 : 0.48, z: z - (major ? 0.32 : 0.12),
    scale: major ? r * 1.15 : r * 0.62, endScale: major ? r * 1.34 : r * 0.78,
    rot: (hash(seed, 1) - 0.5) * 0.32,
    life: major ? 0.58 : 0.42,
    orient: 'upright', tilt: 0.72,
    color: PYRO_AMBER, coreColor: PYRO_CORE, palette: CelInkPalette.Pyro,
    hdr: hdr(2.45), startProgress: major ? 0.18 : 0.18,
  });

  if (!low && major) {
    // Low overlapping deck-plane flame bed unifying the sweeping S-curve tongues
    sink.spawnFlipbook({
      strip: CelStrip.FireBurst,
      x, y: 0.12, z: z - 0.25,
      scale: r * 1.08, endScale: r * 1.24,
      rot: seed * 0.45 + 0.55,
      life: 0.56,
      orient: 'deck',
      color: PYRO_GOLD, coreColor: PYRO_CORE, palette: CelInkPalette.Pyro,
      hdr: hdr(2.3), startProgress: 0.22,
    });
    // Twin overlapping flank FireBurst beds widening the base into a single roaring sheet
    for (const side of [-1, 1] as const) {
      sink.spawnFlipbook({
        strip: CelStrip.FireBurst,
        x: x + side * r * 0.66, y: 0.48, z: z - 0.16,
        scale: r * 0.86, endScale: r * 1.02,
        rot: side * 0.62 + seed * 0.15,
        life: 0.54,
        orient: 'upright', tilt: 0.76,
        color: side < 0 ? PYRO_AMBER : PYRO_GOLD, coreColor: PYRO_CORE, palette: CelInkPalette.Pyro,
        hdr: hdr(2.4), startProgress: 0.22,
      });
    }
  }

  // 3. Sweeping S-curved calligraphic solar flame whips (exact target-pyro.png silhouette!)
  const whipLife = major ? 0.50 : 0.34;
  const steps = low ? 6 : 11;
  const whips: readonly {
    p0: [number, number, number];
    p1: [number, number, number];
    p2: [number, number, number];
    p3: [number, number, number];
    w: number;
    col: number;
  }[] = major
    ? [
        // Towering central sickle hook behind middle brute — curls dramatically INSIDE the frame!
        { p0: [x, 0.35, z + 0.7], p1: [x - 1.25, 0.92, z - 1.2], p2: [x + 1.85, 1.72, z - 2.95], p3: [x + 0.45, 2.05, z - 3.65], w: 0.96 * scale, col: PYRO_AMBER },
        { p0: [x + 0.15, 0.42, z + 0.55], p1: [x + 1.35, 0.88, z - 1.3], p2: [x - 0.95, 1.52, z - 2.75], p3: [x + 0.65, 1.88, z - 3.45], w: 0.58 * scale, col: PYRO_GOLD },
        // Wide sweeping left low curl
        { p0: [x - 0.1, 0.38, z + 0.95], p1: [x - 2.35, 0.52, z + 0.18], p2: [x - 4.45, 0.68, z - 1.15], p3: [x - 3.55, 0.92, z - 2.75], w: 0.92 * scale, col: PYRO_AMBER },
        { p0: [x - 0.2, 0.32, z + 0.75], p1: [x - 1.9, 0.44, z - 0.28], p2: [x - 3.45, 0.56, z - 1.55], p3: [x - 2.65, 0.72, z - 2.55], w: 0.48 * scale, col: PYRO_GOLD },
        // Wide sweeping right low curl
        { p0: [x + 0.1, 0.38, z + 0.95], p1: [x + 2.45, 0.52, z + 0.12], p2: [x + 4.55, 0.68, z - 1.0], p3: [x + 3.65, 0.92, z - 2.5], w: 0.92 * scale, col: PYRO_AMBER },
        { p0: [x + 0.2, 0.32, z + 0.75], p1: [x + 1.95, 0.45, z - 0.32], p2: [x + 3.55, 0.56, z - 1.4], p3: [x + 2.8, 0.74, z - 2.25], w: 0.48 * scale, col: PYRO_GOLD },
        // Lower muzzle bridge linking marine fire straight into the hit core
        { p0: [x, 0.62, z + 2.35], p1: [x - 0.18, 0.55, z + 1.35], p2: [x + 0.12, 0.48, z + 0.6], p3: [x, 0.44, z - 0.15], w: 0.78 * scale, col: PYRO_GOLD },
      ]
    : [
        { p0: [x, 0.42, z + 0.2], p1: [x - 1.1, 0.65, z - 0.6], p2: [x - 1.6, 0.85, z - 1.4], p3: [x - 0.8, 1.05, z - 2.1], w: 0.44 * scale, col: PYRO_AMBER },
        { p0: [x, 0.42, z + 0.2], p1: [x + 1.1, 0.65, z - 0.55], p2: [x + 1.65, 0.85, z - 1.3], p3: [x + 0.9, 1.05, z - 2.0], w: 0.44 * scale, col: PYRO_GOLD },
      ];

  for (let i = 0; i < whips.length; i++) {
    if (low && i >= 3) break;
    const w = whips[i];
    const { pts, widths } = bezierWhip(w.p0, w.p1, w.p2, w.p3, steps, w.w, 0.03);
    sink.ribbons.curveSmear(pts, widths, w.col, PYRO_CORE, PYRO_INK, whipLife, hdr(2.55), 0.98);
  }

  // 4. Sweeping golden-orange flame-tip sparks & fast licking embers (ZERO wingtip smoke puffs!)
  if (!low && major) {
    const tipZones: readonly [number, number, number][] = [
      [x - 3.6, 0.72, z - 1.7],
      [x + 3.7, 0.72, z - 1.6],
      [x + 0.5, 1.75, z - 3.2],
    ];
    for (let i = 0; i < tipZones.length; i++) {
      const tz = tipZones[i];
      for (let j = 0; j < 6; j++) {
        const a = (i === 0 ? Math.PI : i === 1 ? 0 : -Math.PI * 0.5) + (hash(seed + i * 19, j) - 0.5) * 1.1;
        const spd = 3.8 + hash(seed + i * 29, j) * 5.6;
        sink.spawnParticle({
          shape: j % 2 === 0 ? CelParticleShape.Ember : CelParticleShape.Spark,
          x: tz[0] + (hash(seed, i * 11 + j) - 0.5) * 0.65,
          y: tz[1] + (hash(seed + 5, j) - 0.5) * 0.35,
          z: tz[2] + (hash(seed + 9, j) - 0.5) * 0.65,
          vx: Math.cos(a) * spd,
          vy: 1.8 + hash(seed + 13, j) * 2.8,
          vz: Math.sin(a) * spd,
          life: 0.48 + hash(seed + 17, j) * 0.18,
          size: 0.15 + hash(seed + 23, j) * 0.07,
          color: j % 3 === 0 ? PYRO_CORE : j % 2 === 0 ? PYRO_GOLD : PYRO_AMBER,
          inkColor: PYRO_INK,
          gravity: -4.5,
          drag: 1.6,
          bounce: 0.35,
          stretch: 0.34,
          hdr: hdr(2.65),
        });
      }
    }
  }

  // 5. Dense razor-sharp velocity-stretched needle embers & action streaks (ZERO round dots!)
  const emberCount = low ? 10 : major ? 42 : 14;
  for (let i = 0; i < emberCount; i++) {
    const a = -Math.PI * 0.5 + (hash(seed, i * 3 + 1) - 0.5) * (major ? 2.65 : TAU);
    const spd = (major ? 4.8 : 2.8) + hash(seed, i * 5 + 2) * (major ? 7.8 : 4.0);
    const isLine = i % 4 === 0;
    sink.spawnParticle({
      shape: isLine ? CelParticleShape.SpeedLine : i % 2 === 0 ? CelParticleShape.Spark : CelParticleShape.Ember,
      x: x + Math.cos(a) * (0.25 + hash(seed, i) * 0.8),
      y: 0.42 + hash(seed, i + 9) * 0.85,
      z: z + Math.sin(a) * (0.2 + hash(seed, i + 3) * 0.6),
      vx: Math.cos(a) * spd,
      vy: 1.4 + hash(seed, i + 7) * 3.8,
      vz: Math.sin(a) * spd,
      life: (isLine ? 0.30 : 0.48) + hash(seed, i + 15) * 0.22,
      size: isLine ? 0.22 : 0.14 + hash(seed, i + 19) * 0.08,
      color: i % 3 === 0 ? PYRO_CORE : i % 2 === 0 ? PYRO_GOLD : PYRO_AMBER,
      inkColor: PYRO_INK,
      gravity: isLine ? -2 : -7.5,
      drag: isLine ? 1.4 : 1.9,
      bounce: 0.42,
      stretch: isLine ? 0.42 : 0.28,
      hdr: hdr(2.75),
    });
  }
}

/**
 * HERO 2 — Cryo (Crystalline Shatter): matches `target-cryo.png`.
 * Tall faceted 3D sapphire/cyan crystal spires framing struck actors +
 * dark navy branching frost fractures + broken white-cyan curved shatter arcs +
 * flying 3D ice shards + razor 4-point star glints. Zero blurry blue mist!
 */
export function spawnCryoHeroBurst(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  scale = 1,
  major = true,
): void {
  const low = sink.low;
  const r = Math.max(1.8, radius) * scale;
  const hdr = (v: number) => (low ? Math.min(1.25, v) : v);
  const CRYO_INK = 0x061d40;
  const CRYO_DEEP = 0x004ca8;
  const CRYO_CYAN = 0x0cd6ff;
  const CRYO_WHITE = 0xf4ffff;

  // 1. Dark navy branching frost fracture cracks + icy cyan glowing lips
  if (major) {
    sink.spawnFlipbook({
      strip: CelStrip.CrackDecal,
      x, y: 0.042, z: z - 0.15,
      scale: r * 1.45, endScale: r * 1.62,
      rot: seed * 0.9,
      life: 1.6,
      orient: 'deck',
      color: CRYO_CYAN, coreColor: CRYO_WHITE, palette: CelInkPalette.Cryo,
      hdr: hdr(1.95), startProgress: 0.24,
    });
    sink.flash?.(x, 1.35, z - 0.35, 0x0cd8ff, 44, Math.max(10, r * 4.0), 0.42, 3);
    sink.bounce?.(x, z - 0.3, Math.max(5.5, r * 2.1), 0x0cd0ff, 0.78, 0.38);
    sink.shock?.(x, z, r * 1.28, -0.76, 0.36, false);
  }

  // 2. Hero faceted 3D crystal spires: 2 towering central spears + fanning shorter outer blades!
  if (sink.spawnMesh) {
    if (major) {
      // Two towering hero spears framing the central brute's head (tips stay cleanly inside viewport!)
      for (const side of [-1, 1] as const) {
        sink.spawnMesh({
          kind: 'vfx_crystal_obelisk',
          x: x + side * 0.76 * scale, y: 0.0, z: z - 0.85 * scale,
          scale: [0.86 * scale, (2.25 + (side > 0 ? 0.26 : 0)) * scale, 0.86 * scale],
          endScale: 1.10,
          rotX: -0.18,
          rotY: side * 0.42 + seed * 0.1,
          rotZ: -side * 0.26,
          life: 0.92,
          color: CRYO_DEEP, rimColor: CRYO_CYAN,
          roughness: 0.10, metallic: 0.08, subsurface: 0.96, emissiveCore: 0.95,
          fresnel: 2.3, rimStrength: 1.0, hdr: hdr(2.5), curve: 'snap',
        });
      }
    }
    // Fanning shorter crystal clusters flanking outward (wider spread framing outer Brutes!)
    const blades = low ? 2 : major ? 6 : 2;
    for (let i = 0; i < blades; i++) {
      const fan = major
        ? -Math.PI * 0.5 + ((i / (blades - 1)) - 0.5) * 2.55
        : seed + i * Math.PI;
      const dist = (major ? 1.82 + (i % 2) * 1.18 : 0.46) * scale;
      const h = (major ? 1.12 + (1 - Math.abs(i - (blades - 1) * 0.5) / blades) * 0.88 : 0.90) * scale;
      sink.spawnMesh({
        kind: i % 2 === 0 ? 'vfx_crystal_cluster' : 'vfx_crystal_obelisk',
        x: x + Math.cos(fan) * dist,
        y: 0.0,
        z: z + Math.sin(fan) * dist,
        scale: [0.68 * scale, h, 0.68 * scale],
        endScale: 1.10,
        rotX: Math.sin(fan) * 0.48,
        rotY: -fan,
        rotZ: -Math.cos(fan) * 0.48,
        life: 0.84,
        color: i % 2 === 0 ? 0x0b4fd6 : CRYO_DEEP,
        rimColor: i % 2 === 0 ? CRYO_CYAN : 0x7ef2ff,
        roughness: 0.11, metallic: 0.06, subsurface: 0.95, emissiveCore: 0.88,
        fresnel: 2.35, rimStrength: 0.98, hdr: hdr(2.4), curve: 'snap',
      });
    }
    // Ballistic 3D cut ice splinters flying outward
    const shard3D = low ? 0 : major ? 12 : 4;
    for (let i = 0; i < shard3D; i++) {
      const a = i * 2.39996 + seed;
      const spd = 4.2 + hash(seed + 7, i) * 6.4;
      sink.spawnMesh({
        kind: 'vfx_ice_shard',
        x: x + Math.cos(a) * 0.35, y: 0.65, z: z + Math.sin(a) * 0.35,
        vx: Math.cos(a) * spd * scale,
        vy: 3.1 + hash(seed + 13, i) * 4.5,
        vz: Math.sin(a) * spd * scale,
        gravity: -14,
        scale: (0.42 + hash(seed + 17, i) * 0.24) * scale,
        endScale: 0.38,
        rotX: a, rotY: i * 1.1, spinX: 6.5, spinY: 4.5, spinZ: 3.2,
        life: 0.68,
        color: 0x0b5eb5, rimColor: CRYO_CYAN,
        roughness: 0.08, metallic: 0.06, subsurface: 0.95, emissiveCore: 0.85,
        hdr: hdr(2.45), curve: 'burst',
      });
    }
  }

  // 3. Sharp FrostShatter cel flipbook burst (zero cloudy mist!)
  sink.spawnFlipbook({
    strip: CelStrip.FrostShatter,
    x, y: major ? 1.05 : 0.78, z: z - 0.25,
    scale: major ? r * 0.95 : r * 0.52, endScale: major ? r * 1.15 : r * 0.68,
    rot: (hash(seed, 3) - 0.5) * 0.5,
    life: major ? 0.54 : 0.38,
    orient: 'upright', tilt: 0.55,
    color: CRYO_CYAN, coreColor: CRYO_WHITE, palette: CelInkPalette.Cryo,
    hdr: hdr(2.5), startProgress: 0.20,
  });

  // 4. Forward-fanning ~170° directional V-arc shatter smears (clear of the marine's shoulders!)
  const arcLife = major ? 0.46 : 0.32;
  const arcCount = low ? 2 : major ? 3 : 2;
  for (let i = 0; i < arcCount; i++) {
    const a0 = -Math.PI * 0.96 + i * 0.96 + (hash(seed + 29, i) - 0.5) * 0.14;
    const span = 0.72 + hash(seed + 31, i) * 0.24;
    sink.ribbons.arcSmear(
      x, 0.30 + (i % 2) * 0.32, z - 0.25,
      r * (1.02 + (i % 2) * 0.22),
      a0, a0 + span,
      (major ? 0.22 : 0.14) * scale,
      CRYO_CYAN, CRYO_WHITE, CRYO_INK,
      arcLife, hdr(2.55), 10,
    );
  }

  // 5. Cut angular diamond ice chips + 4 crisp smaller star glints kept clear of brute faces!
  const chipCount = low ? 10 : major ? 30 : 10;
  for (let i = 0; i < chipCount; i++) {
    const a = i * 2.39996 + seed;
    const spd = 3.8 + hash(seed, i * 7 + 5) * (major ? 7.2 : 4.0);
    const isGlint = major && i < 4;
    const glintPos: readonly [number, number, number][] = [
      [x - 1.6, 1.75, z - 2.3],
      [x + 1.5, 1.85, z - 2.1],
      [x - 2.8, 0.95, z - 0.5],
      [x + 2.9, 1.05, z - 0.4],
    ];
    sink.spawnParticle({
      shape: isGlint ? CelParticleShape.StarGlint : i % 5 === 0 ? CelParticleShape.SpeedLine : CelParticleShape.Chip,
      x: isGlint ? glintPos[i][0] : x + Math.cos(a) * 0.4,
      y: isGlint ? glintPos[i][1] : 0.52 + hash(seed + 11, i) * 0.75,
      z: isGlint ? glintPos[i][2] : z + Math.sin(a) * 0.3,
      vx: isGlint ? Math.cos(a) * 0.35 : Math.cos(a) * spd,
      vy: isGlint ? 0.25 : 2.2 + hash(seed + 13, i) * 4.2,
      vz: isGlint ? Math.sin(a) * 0.35 : Math.sin(a) * spd,
      life: isGlint ? 0.56 : 0.54 + hash(seed + 17, i) * 0.22,
      size: isGlint ? 0.19 : 0.14 + hash(seed + 37, i) * 0.08,
      color: isGlint ? CRYO_WHITE : i % 2 === 0 ? CRYO_CYAN : 0x0b6ed6,
      inkColor: CRYO_INK,
      gravity: isGlint ? 0 : -13.5,
      drag: isGlint ? 2.5 : 1.5,
      bounce: isGlint ? 0 : 0.55,
      stretch: 0.26,
      spin: isGlint ? 1.2 : 7.5,
      hdr: hdr(isGlint ? 2.8 : 2.25),
    });
  }
}

/**
 * HERO 3 — Arc (Ball Lightning / Overload): matches `target-arc.png`.
 * Swirling broken deep-violet crescent orbit ribbons + blazing multi-forked jagged
 * white-cyan comic lightning bolts + blinding core starburst + needle spark streaks.
 * Zero scorch decal so the charge feels airborne!
 */
export function spawnArcHeroBurst(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  scale = 1,
  major = true,
): void {
  const low = sink.low;
  const r = Math.max(1.8, radius) * scale;
  const hdr = (v: number) => (low ? Math.min(1.25, v) : v);
  const ARC_INK = 0x160534;
  const ARC_VIOLET = 0x6d28d9;
  const ARC_DEEP = 0x9333ea;
  const ARC_LIGHT = 0xc084fc;
  const ARC_CYAN = 0x22eeff;
  const ARC_WHITE = 0xffffff;

  // 1. Vivid violet-cyan bounce light hitting deck, chairs, AND nearby right-side metal rail/walls!
  if (major) {
    sink.flash?.(x, 1.48, z, 0x8b5cf6, 62, Math.max(13, r * 4.0), 0.34, 3);
    sink.bounce?.(x, z, Math.max(7.2, r * 2.35), 0x8b5cf6, 1.0, 0.34);
    sink.shock?.(x, z, r * 1.15, 0.65, 0.28, false);
  }

  // 2. Swirling ElectricVortex flipbook (NO scorch decal so it reads airborne!)
  sink.spawnFlipbook({
    strip: CelStrip.ElectricVortex,
    x, y: 0.14, z,
    scale: r * 0.90, endScale: r * 1.08,
    rot: seed,
    life: major ? 0.52 : 0.34,
    orient: 'deck',
    color: ARC_VIOLET, coreColor: ARC_LIGHT, palette: CelInkPalette.Arc,
    hdr: hdr(2.05), startProgress: 0.22,
  });

  // 3. Blinding incandescent cyan-white plasma core flash directly behind each orb (target-arc.png!)
  sink.spawnFlipbook({
    strip: CelStrip.ImpactFlash,
    x, y: 0.88, z,
    scale: major ? r * 0.68 : r * 0.44, endScale: major ? r * 0.82 : r * 0.54,
    rot: seed * 0.8,
    life: major ? 0.36 : 0.22,
    orient: 'billboard',
    color: ARC_CYAN, coreColor: ARC_WHITE, palette: CelInkPalette.Arc,
    hdr: hdr(3.2), startProgress: 0.03,
  });
  sink.spawnFlipbook({
    strip: CelStrip.ElectricCrack,
    x, y: 0.90, z,
    scale: major ? r * 0.64 : r * 0.46, endScale: major ? r * 0.78 : r * 0.58,
    rot: seed * 1.7,
    life: major ? 0.44 : 0.30,
    orient: 'billboard',
    color: ARC_CYAN, coreColor: ARC_WHITE, palette: CelInkPalette.Arc,
    hdr: hdr(3.1), startProgress: 0.08,
  });

  // 4. Broken swirling deep-violet crescent orbit ribbons with crisp dark negative-space gaps!
  const orbits = low ? 3 : major ? 5 : 3;
  const orbitLife = major ? 0.46 : 0.30;
  for (let i = 0; i < orbits; i++) {
    const a0 = seed * 0.6 + i * (TAU / orbits) + hash(seed, i) * 0.35;
    const span = 0.76 + hash(seed + 13, i) * 0.48;
    const rr = r * (0.48 + (i % 3) * 0.22);
    sink.ribbons.arcSmear(
      x, 0.22 + (i % 3) * 0.18, z,
      rr, a0, a0 + span,
      (major ? 0.42 : 0.26) * scale,
      i % 2 === 0 ? ARC_VIOLET : ARC_DEEP,
      ARC_LIGHT,
      ARC_INK,
      orbitLife,
      hdr(1.95),
      9,
    );
  }

  // 5. Crisp asymmetric jagged white-cyan comic lightning bolts (5 bolts, razor-tapered tips, open negative space!)
  const boltCount = low ? 3 : major ? 5 : 3;
  const boltLife = major ? 0.40 : 0.28;
  for (let i = 0; i < boltCount; i++) {
    const a = seed * 0.35 + (i * TAU) / boltCount + (hash(seed + 7, i) - 0.5) * 0.52;
    const reach = r * (1.02 + hash(seed + 17, i) * 0.44);
    sink.ribbons.lightningBolt({
      ax: x + Math.cos(a) * 0.10,
      ay: 0.88,
      az: z + Math.sin(a) * 0.10,
      bx: x + Math.cos(a) * reach,
      by: 0.35 + hash(seed + 23, i) * 0.62,
      bz: z + Math.sin(a) * reach,
      segments: low ? 4 : 6,
      jitter: Math.min(0.62, reach * 0.16),
      width: (major ? 0.34 : 0.24) * scale,
      forks: major && !low && (i === 0 || i === 3) ? 1 : 0,
      color: i === 2 ? ARC_VIOLET : ARC_CYAN,
      coreColor: ARC_WHITE,
      inkColor: ARC_INK,
      hdr: hdr(3.15),
      life: boltLife,
      seed: seed * 11 + i * 7,
    });
  }

  // 6. Snapping radial needle electric sparks & speed lines (10-16+ per burst!)
  const sparkCount = low ? 8 : major ? 26 : 12;
  for (let i = 0; i < sparkCount; i++) {
    const a = hash(seed + 41, i) * TAU;
    const spd = 5.2 + hash(seed + 43, i) * 7.8;
    const isLine = i % 3 === 0;
    sink.spawnParticle({
      shape: isLine ? CelParticleShape.SpeedLine : CelParticleShape.Spark,
      x: x + Math.cos(a) * (0.28 + hash(seed + 47, i) * 0.6),
      y: 0.55 + hash(seed + 53, i) * 0.72,
      z: z + Math.sin(a) * (0.28 + hash(seed + 59, i) * 0.6),
      vx: Math.cos(a) * spd,
      vy: 0.6 + hash(seed + 61, i) * 2.4,
      vz: Math.sin(a) * spd,
      life: isLine ? 0.28 : 0.38 + hash(seed + 67, i) * 0.16,
      size: isLine ? 0.24 : 0.13,
      color: i % 2 === 0 ? ARC_WHITE : ARC_CYAN,
      inkColor: ARC_INK,
      gravity: isLine ? 0 : -8.5,
      drag: 1.6,
      bounce: 0.65,
      stretch: isLine ? 0.44 : 0.34,
      hdr: hdr(3.0),
    });
  }
}

/** Draw an inked 3-band jagged Arc link bolt between two enemies (zero washed-out additive haze). */
export function spawnArcHeroLink(
  sink: HeroCelSink,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  seed: number,
  width = 0.30,
  life = 0.34,
): void {
  const hdr = (v: number) => (sink.low ? Math.min(1.25, v) : v);
  sink.ribbons.lightningBolt({
    ax, ay: 0.88, az,
    bx, by: 0.88, bz,
    segments: sink.low ? 4 : 6,
    jitter: 0.48,
    width,
    forks: sink.low ? 0 : 1,
    color: 0x38e8ff,
    coreColor: 0xffffff,
    inkColor: 0x1e0a3c,
    hdr: hdr(3.0),
    life,
    seed,
  });
}

/**
 * HERO 4 — Ordnance (Seismic Slam / Afterquake): matches `target-ordnance.png`.
 * Massive beveled gunmetal 3D deck slabs with glowing tungsten-gold fracture edges +
 * bold black crater cracks splitting a blazing white floor flash + broken white/black
 * concentric kinetic shock rings + tungsten-gold speed wedges + chunky 2-tone cel dust banks!
 */
export function spawnOrdnanceHeroBurst(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  scale = 1,
  major = true,
): void {
  const low = sink.low;
  const r = Math.max(2.6, radius) * scale;
  const hdr = (v: number) => (low ? Math.min(1.25, v) : v);
  const ORD_INK = 0x18191e;
  const ORD_STEEL = 0x827c78;
  const ORD_GOLD = 0xffc341;
  const ORD_WHITE = 0xfff7e9;

  // 1. Moderate warm tungsten bounce light (keeps Marine crisp gold/gunmetal!) + double-lip shockwave!
  if (major) {
    sink.flash?.(x, 1.45, z, 0xffd072, 24, Math.max(11, r * 2.5), 0.28, 3);
    sink.bounce?.(x, z, Math.max(6.8, r * 1.8), 0xffd27a, 0.55, 0.30);
    sink.shock?.(x, z, r * 1.32, 0.90, 0.42, false);
  }

  // 2. Incandescent cream-white floor flash split by BOLD black radial crater fissures (>= 4mm layer gap!)
  sink.spawnFlipbook({
    strip: CelStrip.ImpactFlash,
    x, y: 0.046, z,
    scale: r * 0.58, endScale: r * 0.72,
    rot: seed * 0.5,
    life: major ? 0.42 : 0.28,
    orient: 'deck',
    color: 0xffe4a0, coreColor: 0xfffef8, palette: CelInkPalette.Ordnance,
    hdr: hdr(2.6), startProgress: 0.05,
  });
  sink.spawnFlipbook({
    strip: CelStrip.CrackDecal,
    x, y: 0.058, z,
    scale: r * 1.02, endScale: r * 1.12,
    rot: seed,
    life: major ? 1.8 : 1.0,
    orient: 'deck',
    color: ORD_GOLD, coreColor: ORD_WHITE, palette: CelInkPalette.Ordnance,
    hdr: hdr(2.35), startProgress: 0.34,
  });

  // 3. Broken concentric white-with-black-ink pressure shockwave smear rings!
  const ringCount = low ? 3 : major ? 6 : 3;
  const ringLife = major ? 0.48 : 0.32;
  for (let i = 0; i < ringCount; i++) {
    const a0 = seed * 0.4 + i * (TAU / ringCount) + hash(seed, i) * 0.28;
    const span = 0.72 + hash(seed + 13, i) * 0.55;
    const ringR = r * (i % 2 === 0 ? 0.92 : 1.06);
    sink.ribbons.arcSmear(
      x, 0.18 + (i % 2) * 0.12, z,
      ringR, a0, a0 + span,
      (major ? 0.40 : 0.24) * scale,
      0xe6e0d8, 0xfffdf8, ORD_INK,
      ringLife, hdr(2.35), 11,
    );
    if (!low && major && i % 2 === 0) {
      sink.ribbons.arcSmear(
        x, 0.14, z,
        r * 0.76, a0 + 0.22, a0 + span * 0.72,
        0.16 * scale,
        0xd8d0c4, 0xfffdf8, ORD_INK,
        ringLife * 0.92, hdr(2.1), 8,
      );
    }
  }

  // 4. Three asymmetric slim tungsten-gold wedges slashing diagonally past the slabs (no pinwheel!)
  const wedgeAngles = low ? [0.6, 3.6] : major ? [-0.82, 0.96, 2.72] : [0.55, 3.5];
  for (let i = 0; i < wedgeAngles.length; i++) {
    const a = seed * 0.18 + wedgeAngles[i];
    const r0 = r * 0.52;
    const r1 = r * (1.12 + hash(seed + 31, i) * 0.18);
    sink.ribbons.speedWedge(
      x + Math.cos(a) * r0, 0.28, z + Math.sin(a) * r0,
      x + Math.cos(a) * r1, 0.34, z + Math.sin(a) * r1,
      (major ? 0.26 : 0.18) * scale,
      ORD_GOLD, ORD_WHITE, ORD_INK,
      major ? 0.42 : 0.28, hdr(2.65),
    );
  }

  // 5. Three asymmetric overlapping multi-scale billowing dust banks (target-ordnance.png!)
  if (low) {
    for (let i = 0; i < 3; i++) {
      const a = seed * 0.4 + [-2.25, 0.72, 2.65][i];
      const dr = r * 0.96;
      sink.spawnFlipbook({
        strip: CelStrip.SmokeBillow,
        x: x + Math.cos(a) * dr, y: 0.46, z: z + Math.sin(a) * dr,
        vx: Math.cos(a) * 0.9, vy: 0.38, vz: Math.sin(a) * 0.9,
        scale: 1.05, endScale: 1.48, rot: hash(seed + 59, i) * TAU,
        life: 0.68, orient: 'billboard',
        color: 0xa6947c, coreColor: 0xd4c3ab, palette: CelInkPalette.Neutral,
        alpha: 0.94, hdr: hdr(0.84), startProgress: 0.22,
      });
    }
  } else {
    const banks: readonly { ang: number; puffs: readonly { da: number; dr: number; s: number; end: number; prog: number }[] }[] = [
      // Top-left sweeping dust bank
      { ang: -2.28, puffs: [
        { da: -0.14, dr: 0.96, s: 1.72, end: 2.25, prog: 0.14 },
        { da: 0.12, dr: 1.04, s: 1.24, end: 1.75, prog: 0.26 },
        { da: -0.28, dr: 1.06, s: 0.92, end: 1.38, prog: 0.36 },
      ]},
      // Bottom-right billowing dust bank
      { ang: 0.74, puffs: [
        { da: 0.0, dr: 0.98, s: 1.68, end: 2.18, prog: 0.18 },
        { da: 0.22, dr: 1.05, s: 1.18, end: 1.66, prog: 0.30 },
        { da: -0.18, dr: 0.92, s: 0.88, end: 1.32, prog: 0.40 },
      ]},
      // Mid-left trailing dust cluster
      { ang: 2.86, puffs: [
        { da: -0.06, dr: 0.94, s: 1.28, end: 1.76, prog: 0.20 },
        { da: 0.18, dr: 1.02, s: 0.86, end: 1.30, prog: 0.34 },
      ]},
    ];
    for (let bi = 0; bi < banks.length; bi++) {
      const bank = banks[bi];
      for (let pi = 0; pi < bank.puffs.length; pi++) {
        const pf = bank.puffs[pi];
        const a = bank.ang + pf.da;
        const dr = r * pf.dr;
        sink.spawnFlipbook({
          strip: CelStrip.SmokeBillow,
          x: x + Math.cos(a) * dr,
          y: 0.42 + pi * 0.14,
          z: z + Math.sin(a) * dr,
          vx: Math.cos(a) * 0.95,
          vy: 0.36,
          vz: Math.sin(a) * 0.95,
          scale: pf.s * (major ? 1 : 0.62),
          endScale: pf.end * (major ? 1 : 0.62),
          rot: hash(seed + bi * 19, pi) * TAU,
          life: major ? 0.80 : 0.48,
          orient: 'billboard',
          color: 0xa6947c, coreColor: 0xd4c3ab, palette: CelInkPalette.Neutral,
          alpha: 0.95, hdr: hdr(0.84), startProgress: pf.prog,
        });
      }
    }
  }

  // 6. Angular flying gunmetal/rock debris chips (bounce + deck clatter!)
  const chipCount = low ? 10 : major ? 30 : 12;
  for (let i = 0; i < chipCount; i++) {
    const a = i * 2.39996 + seed;
    const spd = 4.2 + hash(seed + 71, i) * 6.8;
    const isLine = i % 5 === 0;
    sink.spawnParticle({
      shape: isLine ? CelParticleShape.SpeedLine : CelParticleShape.Chip,
      x: x + Math.cos(a) * (0.4 + hash(seed + 73, i) * r * 0.55),
      y: 0.28 + hash(seed + 79, i) * 0.55,
      z: z + Math.sin(a) * (0.4 + hash(seed + 83, i) * r * 0.55),
      vx: Math.cos(a) * spd,
      vy: isLine ? 0.8 : 2.6 + hash(seed + 89, i) * 4.4,
      vz: Math.sin(a) * spd,
      life: isLine ? 0.28 : 0.62 + hash(seed + 97, i) * 0.22,
      size: isLine ? 0.26 : 0.14 + hash(seed + 101, i) * 0.12,
      color: isLine ? ORD_WHITE : i % 3 === 0 ? ORD_GOLD : ORD_STEEL,
      inkColor: ORD_INK,
      gravity: isLine ? 0 : -16.5,
      drag: 1.4,
      bounce: 0.52,
      stretch: 0.36,
      spin: 8.0,
      hdr: hdr(isLine ? 2.6 : 1.15),
    });
  }
}

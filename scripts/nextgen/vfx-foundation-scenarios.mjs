/**
 * Milestone 1 Foundation VFX showcase scenarios (Returnal / Hades II hybrid).
 * All scenarios set `vfxReview: true` so capture.mjs writes crisp 480x270 box-filtered thumbnails.
 */

const PALETTES = {
  cryo: 0x7ef2ff,
  cryoRim: 0x2f9eff,
  pyro: 0xffb833,
  pyroRim: 0xc85a10,
  arc: 0xb480ff,
  arcRim: 0x4ee6ff,
  breacher: 0xf5be54,
  breacherRim: 0x8da6bf,
  logistics: 0x49ffce,
  logisticsRim: 0x22a88d,
};

function makeCutsGalleryScenario(id, quality) {
  return {
    id,
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setupArgument: { quality, palettes: PALETTES },
    setup: async ({ quality, palettes }) => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'arc',
        quality,
        preStepMs: 120,
      });
      const px = g.player.x / 32;
      const pz = g.player.y / 32;
      const boons = d.renderer.effects.boons;
      const divs = [
        palettes.cryo,
        palettes.pyro,
        palettes.arc,
        palettes.breacher,
        palettes.logistics,
      ];
      // 8 new cuts (15..22) across all 5 Division palettes in a crisp 2-row readable board on deck + air.
      const entries = [];
      const cuts = [
        { cut: 15, name: 'Crescent', layer: 'air', y: 1.05, w: 1.25, h: 1.25, phase: 0.25 },
        { cut: 16, name: 'Starburst', layer: 'air', y: 1.05, w: 1.25, h: 1.25, phase: 0.2 },
        { cut: 17, name: 'Glyph', layer: 'deck', y: 0.045, w: 1.35, h: 1.35, phase: 0.72 },
        { cut: 18, name: 'Chevron', layer: 'deck', y: 0.045, w: 1.35, h: 1.35, phase: 0.35 },
        { cut: 19, name: 'Corona', layer: 'deck', y: 0.045, w: 1.35, h: 1.35, phase: 0.4 },
        { cut: 20, name: 'Beam', layer: 'air', y: 1.05, w: 1.4, h: 0.65, phase: 0.6 },
        { cut: 21, name: 'Plume', layer: 'air', y: 1.05, w: 1.15, h: 1.15, phase: 0.3 },
        { cut: 22, name: 'Reticle', layer: 'deck', y: 0.045, w: 1.25, h: 1.25, phase: 0.62 },
      ];
      for (let i = 0; i < cuts.length; i++) {
        const spec = cuts[i];
        const col = i % 4;
        const row = Math.floor(i / 4);
        const x = px + (col - 1.5) * 3.15;
        const z = pz - 5.2 + row * 3.35;
        const color = divs[i % divs.length];
        entries.push({
          cut: spec.cut,
          layer: spec.layer,
          x,
          y: spec.y,
          z,
          w: spec.w,
          h: spec.h,
          color,
          alpha: 0.96,
          phase: spec.phase,
          hdr: quality === 'low' ? 1.0 : 1.18,
        });
      }
      boons.stageShowcaseCuts(entries, 3.0);
      d.refresh();
    },
  };
}

function makeMeshesScenario(id, quality) {
  return {
    id,
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setupArgument: { quality, palettes: PALETTES },
    setup: async ({ quality }) => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality,
        preStepMs: 120,
      });
      const px = g.player.x / 32;
      const pz = g.player.y / 32;
      const boons = d.renderer.effects.boons;
      const isLow = quality === 'low';
      const hdrCap = (v) => (isLow ? Math.min(1.22, v) : v);

      // All 15 Blender-sculpted 3D VFX meshes arranged in a crisp 3x5 showcase gallery:
      // Row 0 (back): 5 Volumetric Erosion Shells (Group A)
      // Row 1 (mid):  3 Volumetric Shells (Group A) + 2 Lit Cryo Solids (Group B)
      // Row 2 (front):5 Lit Sculpted Solids (Group B)
      const items = [
        // Row 0 — Volumetric Shells (Group A)
        { kind: 'vfx_flame_funnel', ringCol: 0xe67e00, color: 0xe66800, rim: 0xffb833, mode: 0, scale: [1.45, 1.68, 1.45], y: 0.04, scrollU: 0.35, scrollV: 2.1, noiseScale: 1.6, dispAmp: 0.08, fresnel: 1.5, cover: 0.82, hdr: 2.1, spinY: 0.9 },
        { kind: 'vfx_flame_lick', ringCol: 0xe67e00, color: 0xe66800, rim: 0xffb833, mode: 0, scale: [2.25, 2.25, 2.25], y: 0.06, rotX: 0.14, rotY: 0.45, scrollU: 0.2, scrollV: 2.4, noiseScale: 1.7, dispAmp: 0.06, fresnel: 1.5, cover: 0.84, hdr: 2.1, spinY: 1.1 },
        { kind: 'vfx_blast_dome', ringCol: 0x8a5cff, color: 0x7038ff, rim: 0x38e2ff, mode: 1, scale: [0.95, 1.05, 0.95], y: 0.04, scrollU: 0.45, scrollV: 2.4, noiseScale: 2.0, dispAmp: 0.05, fresnel: 1.85, cover: 0.72, hdr: 2.1, spinY: 0.8 },
        { kind: 'vfx_shock_torus', ringCol: 0x8da6bf, color: 0x6c8eb2, rim: 0xffa838, mode: 2, scale: 0.98, y: 0.42, rotX: 0.28, scrollU: 0.25, scrollV: 2.6, noiseScale: 1.8, dispAmp: 0.04, fresnel: 1.9, cover: 0.74, hdr: 2.0, spinY: 1.6 },
        { kind: 'vfx_shock_wedge', ringCol: 0xffb454, color: 0x6c8eb2, rim: 0xffb454, mode: 2, scale: [1.02, 1.18, 1.14], y: 0.44, rotY: 0.55, scrollU: 0.15, scrollV: 2.8, noiseScale: 1.8, dispAmp: 0.04, fresnel: 1.85, cover: 0.76, hdr: 2.05, spinY: 1.0 },
        // Row 1 — Remaining 3 Shells + 2 Lit Cryo Solids
        { kind: 'vfx_slash_crescent', ringCol: 0x28d6a8, color: 0x10b88c, rim: 0x52ffcf, mode: 4, scale: 0.96, y: 0.52, rotX: 0.22, scrollU: 0.6, scrollV: 1.6, noiseScale: 1.6, dispAmp: 0.025, fresnel: 1.75, cover: 0.76, hdr: 1.95, spinY: 1.3 },
        { kind: 'vfx_vortex_funnel', ringCol: 0xe67e00, color: 0xe66800, rim: 0xffb833, mode: 0, scale: [0.92, 1.42, 0.92], y: 0.04, scrollU: 0.8, scrollV: 2.5, noiseScale: 1.9, dispAmp: 0.07, fresnel: 1.6, cover: 0.80, hdr: 2.1, spinY: 2.2 },
        { kind: 'vfx_shield_baffle', ringCol: 0x28d6a8, color: 0x10b88c, rim: 0x52ffcf, mode: 4, scale: [1.05, 1.22, 1.05], y: 0.04, rotY: 0.3, scrollU: 0.18, scrollV: 1.4, noiseScale: 1.5, dispAmp: 0.02, fresnel: 1.8, cover: 0.72, hdr: 1.95, spinY: 0.6 },
        { kind: 'vfx_crystal_obelisk', ringCol: 0x7ef2ff, color: 0x165e9c, rim: 0x7ef2ff, roughness: 0.14, metallic: 0.05, subsurface: 0.92, emissiveCore: 0.82, fresnel: 2.4, rimStrength: 1.0, scrollSpeed: 0.18, scale: [1.32, 1.55, 1.32], y: 0.04, hdr: 2.2, spinY: 1.1 },
        { kind: 'vfx_crystal_cluster', ringCol: 0x7ef2ff, color: 0x165e9c, rim: 0x7ef2ff, roughness: 0.14, metallic: 0.05, subsurface: 0.92, emissiveCore: 0.82, fresnel: 2.4, rimStrength: 1.0, scrollSpeed: 0.18, scale: 1.25, y: 0.04, hdr: 2.2, spinY: 0.9 },
        // Row 2 — Remaining 5 Lit Sculpted Solids (Group B)
        { kind: 'vfx_ice_shard', ringCol: 0xb8f8ff, color: 0x2278bd, rim: 0xb8f8ff, roughness: 0.12, metallic: 0.05, subsurface: 0.88, emissiveCore: 0.72, fresnel: 2.2, rimStrength: 0.95, scrollSpeed: 0.1, scale: 1.15, y: 0.65, hdr: 2.1 },
        { kind: 'vfx_slag_chunk', ringCol: 0xffb454, color: 0x3d4754, rim: 0xffa638, roughness: 0.36, metallic: 0.62, subsurface: 0.0, emissiveCore: 1.45, fresnel: 2.4, rimStrength: 0.95, scrollSpeed: 0.15, scale: 1.55, y: 0.56, rotX: 0.38, spinX: 0.5, spinY: 1.1, hdr: 2.2 },
        { kind: 'vfx_molten_core', ringCol: 0xff9a1a, color: 0x261a14, rim: 0xff8c14, roughness: 0.42, metallic: 0.22, subsurface: 0.18, emissiveCore: 1.85, fresnel: 2.2, rimStrength: 0.78, scrollSpeed: 0.45, scale: 1.32, y: 0.68, spinX: 0.45, spinY: 1.2, hdr: 2.5 },
        { kind: 'vfx_arc_insulator', ringCol: 0x68e8ff, color: 0x38506b, rim: 0x56ecff, roughness: 0.30, metallic: 0.64, subsurface: 0.15, emissiveCore: 2.0, fresnel: 2.1, rimStrength: 1.15, scrollSpeed: 0.6, scale: 1.32, y: 0.04, hdr: 2.4, spinY: 1.0 },
        { kind: 'vfx_holo_beacon', ringCol: 0x49ffce, color: 0x2f4d59, rim: 0x42ffd0, roughness: 0.32, metallic: 0.68, subsurface: 0.38, emissiveCore: 1.75, fresnel: 2.1, rimStrength: 0.98, scrollSpeed: 0.3, scale: 1.22, y: 0.04, hdr: 2.25, spinY: 1.1 },
      ];

      for (let i = 0; i < items.length; i++) {
        const a = items[i];
        const col = i % 5;
        const row = Math.floor(i / 5);
        const x = px + (col - 2) * 2.45;
        const z = pz - 6.75 + row * 2.75;
        if (a.kind === 'vfx_ice_shard') {
          // Fan of 5 sculpted beveled ice daggers on High (omitted on Low by cap).
          for (let s = 0; s < 5; s++) {
            const ang = (s / 5) * Math.PI * 2 + 0.3;
            boons.spawnMesh({
              kind: 'vfx_ice_shard',
              x: x + Math.cos(ang) * 0.48,
              y: 0.56 + (s % 2) * 0.32,
              z: z + Math.sin(ang) * 0.48,
              scale: 1.0 + (s % 3) * 0.2,
              endScale: 1.0,
              rotX: s * 0.7 + 0.35,
              rotY: ang,
              rotZ: 0.42,
              spinX: 1.5 + s * 0.3,
              spinY: 2.0,
              life: 1.4,
              color: a.color,
              rimColor: a.rim,
              roughness: a.roughness,
              metallic: a.metallic,
              subsurface: a.subsurface,
              emissiveCore: a.emissiveCore,
              fresnel: a.fresnel,
              rimStrength: a.rimStrength,
              scrollSpeed: a.scrollSpeed,
              hdr: hdrCap(a.hdr),
              curve: 'hold',
            });
          }
        } else {
          boons.spawnMesh({
            kind: a.kind,
            x,
            y: a.y,
            z,
            scale: a.scale,
            endScale: 1.04,
            rotX: a.rotX ?? 0,
            rotY: a.rotY ?? 0,
            spinX: a.spinX ?? 0,
            spinY: a.spinY ?? 0,
            life: 1.4,
            color: a.color,
            rimColor: a.rim,
            hdr: hdrCap(a.hdr),
            cover: a.cover,
            fresnel: a.fresnel,
            mode: a.mode,
            scrollU: a.scrollU,
            scrollV: a.scrollV,
            noiseScale: a.noiseScale,
            dispAmp: a.dispAmp,
            roughness: a.roughness,
            metallic: a.metallic,
            subsurface: a.subsurface,
            emissiveCore: a.emissiveCore,
            rimStrength: a.rimStrength,
            scrollSpeed: a.scrollSpeed,
            curve: 'hold',
          });
        }
      }
      // Subtle grounded Glyph seals beneath each archetype for crisp spatial anchoring.
      boons.stageShowcaseCuts(
        items.map((a, i) => ({
          cut: 17,
          layer: 'deck',
          x: px + ((i % 5) - 2) * 2.45,
          y: 0.045,
          z: pz - 6.75 + Math.floor(i / 5) * 2.75,
          w: 0.92,
          h: 0.92,
          color: a.ringCol,
          alpha: 0.42,
          phase: 0.8,
          hdr: 1.15,
        })),
        1.6,
      );
      d.refresh();
    },
  };
}

function makeDacEngineScenario(id, quality) {
  return {
    id,
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setupArgument: { quality },
    setup: async ({ quality }) => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'pyro',
        quality,
        pack: [
          { type: 'brute', dx: -115, dy: -165 },
          { type: 'brute', dx: 0, dy: -175 },
          { type: 'brute', dx: 115, dy: -165 },
        ],
        preStepMs: 140,
      });
      const px = g.player.x / 32;
      const pz = g.player.y / 32;
      const boons = d.renderer.effects.boons;
      const flips = boons.celFlipbooks;
      const parts = boons.celParticles;
      const ribbons = boons.celRibbons;
      const isLow = quality === 'low';
      const hdr = (v) => (isLow ? Math.min(1.25, v) : v);

      // Row 0 (back): all 8 Cel Flipbook strips frozen at expressive hero mid-burst frames!
      const stripSpecs = [
        { strip: 0, color: 0xffb826, core: 0xfff6cc, palette: 0, orient: 'billboard', prog: 0.28, scale: 1.55, y: 1.05 }, // FireBurst
        { strip: 1, color: 0xbab0a6, core: 0xefe9df, palette: 5, orient: 'billboard', prog: 0.34, scale: 1.50, y: 1.00 }, // SmokeBillow
        { strip: 2, color: 0xffb826, core: 0xfff8dc, palette: 0, orient: 'billboard', prog: 0.28, scale: 1.55, y: 1.05 }, // SlashSmear
        { strip: 3, color: 0xa868ff, core: 0xeefbff, palette: 2, orient: 'billboard', prog: 0.34, scale: 1.55, y: 1.05 }, // ElectricVortex
        { strip: 4, color: 0x3ce8ff, core: 0xf4fcff, palette: 1, orient: 'billboard', prog: 0.28, scale: 1.55, y: 1.05 }, // FrostShatter
        { strip: 5, color: 0xffb826, core: 0xfff5c0, palette: 3, orient: 'deck', prog: 0.26, scale: 1.48, y: 0.044 },     // CrackDecal
        { strip: 6, color: 0x4aeaff, core: 0xf6fcff, palette: 2, orient: 'billboard', prog: 0.22, scale: 1.55, y: 1.05 }, // ElectricCrack
        { strip: 7, color: 0xffc83e, core: 0xfff8e2, palette: 3, orient: 'billboard', prog: 0.14, scale: 1.60, y: 1.05 }, // ImpactFlash
      ];
      for (let i = 0; i < stripSpecs.length; i++) {
        const s = stripSpecs[i];
        const col = i % 4;
        const row = Math.floor(i / 4);
        const x = px + (col - 1.5) * 3.15;
        const z = pz - 6.8 + row * 2.9;
        flips.spawn({
          strip: s.strip, x, y: s.y, z, scale: s.scale, life: 2.0,
          orient: s.orient, color: s.color, coreColor: s.core, palette: s.palette,
          hdr: hdr(2.4), startProgress: s.prog, freeze: true,
        });
      }

      // Hero Dynamic Bounce Lights + Analytical CastPulse throwing colored bounce across brutes & deck!
      const lights = d.renderer.lighting.pool;
      if (!isLow) {
        lights.flash({ x: px - 3.6, y: 1.4, z: pz - 5.2, color: 0xffae2e, intensity: 72, distance: 12, duration: 2.0, priority: 3 });
        lights.flash({ x: px, y: 1.4, z: pz - 5.4, color: 0x3ce8ff, intensity: 68, distance: 12, duration: 2.0, priority: 3 });
        lights.flash({ x: px + 3.6, y: 1.4, z: pz - 5.2, color: 0x9c56ff, intensity: 74, distance: 12, duration: 2.0, priority: 3 });
      }

      // CelRibbonPool: ink-bordered sweeping arc smear + jagged comic lightning bolts!
      ribbons.arcSmear(px - 3.2, 0.72, pz - 1.4, 1.55, -2.1, 0.85, 0.42, 0xffb826, 0xfff8dc, 0x140905, 2.0, hdr(2.3), 12);
      ribbons.arcSmear(px, 0.68, pz - 1.4, 1.5, -1.9, 1.0, 0.36, 0x3ee8ff, 0xf2fcff, 0x08162c, 2.0, hdr(2.3), 12);
      ribbons.lightningBolt({
        ax: px + 1.9, ay: 0.95, az: pz - 2.3,
        bx: px + 4.8, by: 0.9, bz: pz - 0.6,
        segments: 8, jitter: 0.42, width: 0.28,
        color: 0x4ee8ff, coreColor: 0xf8fcff, inkColor: 0x100828, hdr: hdr(2.7), life: 2.0, seed: 7,
      });
      ribbons.lightningBolt({
        ax: px + 1.9, ay: 0.85, az: pz - 0.7,
        bx: px + 4.8, by: 1.05, bz: pz - 2.1,
        segments: 7, jitter: 0.36, width: 0.24,
        color: 0xa266ff, coreColor: 0xf8fcff, inkColor: 0x100828, hdr: hdr(2.6), life: 2.0, seed: 19,
      });

      // CelParticlePool: high-density sparks, embers, diamond chips, speed-lines, inked puffs!
      for (let i = 0; i < (isLow ? 40 : 120); i++) {
        const a = (i / (isLow ? 40 : 120)) * Math.PI * 2;
        const cluster = i % 3;
        const cx = px + (cluster - 1) * 3.4;
        const cz = pz - 1.4;
        const spd = 2.2 + (i % 7) * 0.9;
        const shape = i % 5;
        const col = cluster === 0 ? 0xffc83a : cluster === 1 ? 0x4ce8ff : 0xb072ff;
        const ink = cluster === 0 ? 0x140905 : cluster === 1 ? 0x08162c : 0x100828;
        parts.spawn({
          shape,
          x: cx + Math.cos(a) * 0.35,
          y: 0.45 + (i % 4) * 0.28,
          z: cz + Math.sin(a) * 0.35,
          vx: Math.cos(a) * spd,
          vy: 1.8 + (i % 5) * 0.65,
          vz: Math.sin(a) * spd,
          life: 1.8,
          size: shape === 4 ? 0.28 : shape === 3 ? 0.20 : 0.14,
          color: col,
          inkColor: ink,
          gravity: shape === 1 ? 1.8 : shape === 4 ? 0.4 : -12,
          bounce: shape === 0 || shape === 2 ? 0.55 : 0,
          stretch: shape === 3 ? 0.34 : 0.22,
          spin: shape === 2 ? 6 : 0,
          hdr: hdr(2.5),
        });
      }

      d.refresh();
    },
  };
}

export const VFX_FOUNDATION_SCENARIOS = [
  makeDacEngineScenario('vfx-dac-engine', 'high'),
  makeDacEngineScenario('vfx-dac-engine-low', 'low'),
  makeCutsGalleryScenario('vfx1-cuts-gallery', 'high'),
  makeCutsGalleryScenario('vfx1-cuts-gallery-low', 'low'),
  makeMeshesScenario('vfx1-meshes-3d', 'high'),
  makeMeshesScenario('vfx1-meshes-3d-low', 'low'),
  {
    id: 'vfx1-escalation-tiers',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      const cx = 1060;
      const cy = 760;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'high',
        boons: ['cryogenic', 'shattershot', 'incendiary', 'combustion'],
        preStepMs: 120,
        trigger: 'replay',
        replayEvents: [
          // Top row: Cryo Shattershot — Standard Lv1 vs Overclocked Lv3 vs Experimental Lv4 + Resonance
          { type: 'boon', boon: 'shatter', x: cx - 178, y: cy - 185, radius: 72, meta: { id: 'shattershot', rarity: 0, level: 1, tier: 2 } },
          { type: 'boon', boon: 'shatter', x: cx, y: cy - 185, radius: 72, meta: { id: 'shattershot', rarity: 2, level: 3, resonant: true, tier: 2 } },
          { type: 'boon', boon: 'shatter', x: cx + 178, y: cy - 185, radius: 72, meta: { id: 'shattershot', rarity: 3, level: 4, resonant: true, tier: 4 } },
          // Bottom row: Pyro Combustion — Standard Lv1 vs Overclocked Lv3 vs Experimental Lv4 + Resonance
          { type: 'boon', boon: 'combustion', x: cx - 178, y: cy - 55, radius: 76, meta: { id: 'combustion', rarity: 0, level: 1, tier: 2 } },
          { type: 'boon', boon: 'combustion', x: cx, y: cy - 55, radius: 76, meta: { id: 'combustion', rarity: 2, level: 3, resonant: true, tier: 2 } },
          { type: 'boon', boon: 'combustion', x: cx + 178, y: cy - 55, radius: 76, meta: { id: 'combustion', rarity: 3, level: 4, resonant: true, tier: 4 } },
        ],
      });
      // Layer genuine 3D volumetric domes, shock collars, crystal clusters & flame funnels over the 3 escalation tiers!
      const boons = d.renderer.effects.boons;
      const tierCols = [(cx - 178) / 32, cx / 32, (cx + 178) / 32];
      const cryoZ = (cy - 185) / 32;
      const pyroZ = (cy - 55) / 32;
      for (let t = 0; t < 3; t++) {
        const s = 0.72 + t * 0.34;
        const x = tierCols[t];
        // Cryo escalation: bold sculpted crystal clusters + razor shock torus (ZERO cloudy blue bowl!)
        boons.spawnMesh({ kind: 'vfx_crystal_cluster', x, y: 0.02, z: cryoZ, scale: [s * 1.15, s * 1.45, s * 1.15], endScale: 1.08, life: 1.2, color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, metallic: 0.05, subsurface: 0.92, emissiveCore: 0.85 + t * 0.25, fresnel: 2.4, rimStrength: 0.95, hdr: 2.1 + t * 0.2, curve: 'hold' });
        boons.spawnMesh({ kind: 'vfx_shock_torus', x, y: 0.14, z: cryoZ, scale: s * 1.25, endScale: 1.42, life: 0.9, color: 0x1b7ed6, rimColor: 0x7ef2ff, mode: 3, scrollU: 0.3, scrollV: 2.4, noiseScale: 1.9, dispAmp: 0.04, fresnel: 2.1, cover: 0.56, hdr: 2.15 + t * 0.15, curve: 'burst' });
        // Pyro escalation: towering vivid solar flame funnel + molten obsidian core + tilted flame licks + heat shock torus (ZERO cloudy dome!)
        boons.spawnMesh({ kind: 'vfx_molten_core', x, y: 0.36 * s, z: pyroZ, scale: s * 0.44, endScale: 1.06, life: 1.1, color: 0x140f0c, rimColor: 0xffa81f, roughness: 0.48, metallic: 0.18, subsurface: 0.12, emissiveCore: 1.95 + t * 0.2, fresnel: 2.2, rimStrength: 0.85, scrollSpeed: 0.45, hdr: 2.35 + t * 0.15, curve: 'hold' });
        boons.spawnMesh({ kind: 'vfx_flame_funnel', x, y: 0.02, z: pyroZ, scale: [s * 1.05, s * 1.75, s * 1.05], endScale: 1.16, spinY: 4.5, life: 1.1, color: 0xff9e1b, rimColor: 0xffd452, mode: 0, scrollU: 0.45, scrollV: 2.6, noiseScale: 2.1, dispAmp: 0.1, fresnel: 1.4, cover: 0.78, hdr: 2.3 + t * 0.15, curve: 'hold' });
        for (let k = 0; k < 4; k++) {
          const ka = (k * Math.PI) / 2 + t * 0.6;
          boons.spawnMesh({ kind: 'vfx_flame_lick', x: x + Math.cos(ka) * 0.45 * s, y: 0.06, z: pyroZ + Math.sin(ka) * 0.45 * s, scale: [s * 0.72, s * 1.15, s * 0.72], endScale: 1.24, rotX: 0.52, rotY: Math.PI * 0.5 - ka, life: 1.0, color: 0xff9e1b, rimColor: 0xffd452, mode: 0, scrollU: 0.3, scrollV: 2.8, noiseScale: 2.0, dispAmp: 0.09, fresnel: 1.35, cover: 0.78, hdr: 2.3, curve: 'hold' });
        }
        if (t >= 1) {
          boons.spawnMesh({ kind: 'vfx_shock_torus', x, y: 0.18, z: pyroZ, scale: s * 1.3, endScale: 1.46, life: 0.95, color: 0xff9e1b, rimColor: 0xffd452, mode: 0, scrollU: 0.45, scrollV: 2.6, noiseScale: 2.0, dispAmp: 0.06, fresnel: 2.0, cover: 0.6, hdr: 2.3, curve: 'burst' });
        }
      }
      d.refresh();
    },
  },
  {
    id: 'vfx1-color-discipline',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      const cx = 1060;
      const cy = 760;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'pyro',
        quality: 'high',
        boons: ['combustion', 'incendiary'],
        pack: [
          // Hostile brute right in front so its melee/charge warning overlaps Pyro combustion!
          { type: 'brute', dx: -42, dy: -115, elite: true },
          { type: 'spitter', dx: 118, dy: -120 },
        ],
        preStepMs: 120,
      });
      // Inject a live hostile acid pool (#9dff5a acid-green) beside Logistics emerald-teal (#49ffce)
      g.pools.push({
        id: 9001,
        x: cx + 96,
        y: cy - 95,
        radius: 68,
        life: 6,
        warning: 0,
        damage: 5,
        tick: 0,
      });
      // Inject a live hostile boss-style telegraph ring (#ff5a36 red-orange) directly overlapping Pyro combustion (#ffb833 gold-amber)!
      d.renderer.effects.setBossWarning((cx - 42) / 32, (cy - 115) / 32, 2.3, 0.72, true);
      // Fire player Pyro combustion + Logistics shield glyph directly underneath/overlapping the hostile cues
      d.renderer.effects.event({
        type: 'boon',
        boon: 'combustion',
        x: cx - 55,
        y: cy - 115,
        radius: 88,
        meta: { id: 'combustion', rarity: 2, level: 3, resonant: true, tier: 3 },
      });
      d.renderer.effects.event({
        type: 'boon',
        boon: 'shield',
        x: cx + 82,
        y: cy - 95,
        radius: 72,
        durationMs: 2000,
        meta: { id: 'breach-harvest', rarity: 2, level: 3, tier: 2 },
      });
      d.refresh();
    },
  },
];

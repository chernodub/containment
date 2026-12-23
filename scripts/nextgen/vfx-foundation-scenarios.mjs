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
    setup: async ({ quality, palettes }) => {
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
      const archetypes = [
        { kind: 'crystal', color: palettes.cryo, rim: palettes.cryoRim, scale: [0.85, 1.85, 0.85], y: 0.05, cover: 0.86, spinY: 1.4 },
        { kind: 'shard', color: palettes.cryo, rim: palettes.cryoRim, scale: 1.25, y: 1.05, cover: 0.88, spinX: 2.2, spinY: 2.8 },
        { kind: 'cone', color: palettes.breacher, rim: palettes.breacherRim, scale: [1.15, 1.15, 1.55], y: 0.95, cover: 0.56, rotY: 0.65, spinY: 1.2 },
        { kind: 'ring', color: palettes.arc, rim: palettes.arcRim, scale: 1.18, y: 0.85, cover: 0.48, rotX: 0.45, spinY: 2.0 },
        { kind: 'orb', color: palettes.pyro, rim: palettes.pyroRim, scale: 1.28, y: 1.0, cover: 0.72, spinY: 1.6, spinX: 0.7 },
        { kind: 'beacon', color: palettes.logistics, rim: palettes.logisticsRim, scale: 1.35, y: 0.05, cover: 0.78, spinY: 1.3 },
      ];
      for (let i = 0; i < archetypes.length; i++) {
        const a = archetypes[i];
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = px + (col - 1) * 3.4;
        const z = pz - 5.1 + row * 3.3;
        if (a.kind === 'shard') {
          // Showcase a dynamic fan of 5 razor-chiseled tumbling shards on High (omitted on Low).
          for (let s = 0; s < 5; s++) {
            const ang = (s / 5) * Math.PI * 2 + 0.3;
            boons.spawnMesh({
              kind: 'shard',
              x: x + Math.cos(ang) * 0.65,
              y: 0.72 + (s % 2) * 0.42,
              z: z + Math.sin(ang) * 0.65,
              scale: 0.95 + (s % 3) * 0.25,
              endScale: 0.92,
              rotX: s * 0.8,
              rotY: ang,
              rotZ: 0.45,
              spinX: 2.2 + s * 0.4,
              spinY: 2.8,
              life: 1.2,
              color: s % 2 ? palettes.cryo : 0xf4fbff,
              rimColor: palettes.cryoRim,
              hdr: quality === 'low' ? 1.1 : 2.3,
              cover: 0.9,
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
            endScale: 1.12,
            rotX: a.rotX ?? 0,
            rotY: a.rotY ?? 0,
            spinX: a.spinX ?? 0,
            spinY: a.spinY ?? 0,
            life: 1.2,
            color: a.color,
            rimColor: a.rim,
            hdr: quality === 'low' ? 1.1 : 2.35,
            cover: a.cover,
            curve: 'hold',
          });
        }
      }
      // Subtle grounded Glyph rings beneath each archetype for spatial grounding
      boons.stageShowcaseCuts(
        archetypes.map((a, i) => ({
          cut: 17,
          layer: 'deck',
          x: px + ((i % 3) - 1) * 3.4,
          y: 0.045,
          z: pz - 5.1 + Math.floor(i / 3) * 3.3,
          w: 1.15,
          h: 1.15,
          color: a.color,
          alpha: 0.58,
          phase: 0.8,
          hdr: 1.35,
        })),
        1.5,
      );
      d.refresh();
    },
  };
}

export const VFX_FOUNDATION_SCENARIOS = [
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

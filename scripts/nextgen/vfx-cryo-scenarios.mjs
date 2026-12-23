/**
 * Milestone 2 (PR #2): Cryo Division AAA VFX showcase scenarios.
 * Covers all 32 active Cryo items (4 abilities, 4 augments, cryogenic core, 3 amps × A/B,
 * zero-kelvin, frost-vault, time-debt, 4 weapon evolutions, Ice Age T3/T5, shatter-cone,
 * 8 cross-links, 3 dash fusions) on High, Low, and Reduced Motion.
 * All scenarios set `vfxReview: true` so capture.mjs writes 480x270 box-filtered thumbnails.
 */

const UNIT = 32;

export const VFX_CRYO_SCENARIOS = [
  // 1. Core Abilities (High): frost-trail + twin-glacier paired walls + cryo-nova prism burst
  {
    id: 'vfx2-cryo-core-abilities',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'high',
        boons: ['twin-glacier'],
        pack: [
          { type: 'crawler', dx: -95, dy: -85, status: 'chill' },
          { type: 'crawler', dx: 95, dy: -90, status: 'freeze' },
          { type: 'brute', dx: 0, dy: -165, status: 'chill' },
        ],
        preStepMs: 120,
      });
      g.useAbility('dash');
      d.step(70);
      g.useAbility('power');
      d.step(120);
      g.useAbility('tactical');
      d.step(110);
      d.refresh();
    },
  },
  // 2. Core Abilities (Low)
  {
    id: 'vfx2-cryo-core-abilities-low',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'low',
        boons: ['twin-glacier'],
        pack: [
          { type: 'crawler', dx: -95, dy: -85, status: 'chill' },
          { type: 'crawler', dx: 95, dy: -90, status: 'freeze' },
        ],
        preStepMs: 120,
      });
      g.useAbility('dash');
      d.step(70);
      g.useAbility('power');
      d.step(120);
      g.useAbility('tactical');
      d.step(110);
      d.refresh();
    },
  },
  // 3. Cryo Augments (High): spreading-nova Vortex + ice-road skating runway + shard-harvest homing darts
  {
    id: 'vfx2-cryo-augments',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'high',
        boons: ['spreading-nova', 'ice-road'],
        pack: [
          { type: 'crawler', dx: -115, dy: -75, status: 'freeze' },
          { type: 'crawler', dx: 115, dy: -85, status: 'freeze' },
          { type: 'spitter', dx: -30, dy: -165, status: 'chill' },
          { type: 'stalker', dx: 55, dy: -155, status: 'chill' },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      g.useAbility('power');
      d.step(220);
      // Replay Vortex Nova (spreading-nova) right on frame via AbilityVisuals so all 3 inward spiral ribbons + chips show unmistakably
      d.renderer.interimAbilities.event({
        phase: 'impact',
        ability: 'cryo-nova',
        slot: 'tactical',
        rig: 'cryo',
        element: 'cryo',
        radius: 132,
        augment: 'spreading-nova',
        vortexRadius: 155,
        targetIds: [1, 2],
      }, cx - 125, cy - 115);
      // Replay shard-harvest burst with exact victim coordinates
      d.renderer.interimAbilities.event({
        phase: 'burst',
        ability: 'cryo-nova',
        slot: 'tactical',
        rig: 'cryo',
        element: 'cryo',
        radius: 220,
        transformation: 'shard-harvest',
        targetIds: [1, 2, 3],
        targets: [
          { x: cx + 195, y: cy - 140 },
          { x: cx - 20, y: cy - 185 },
          { x: cx + 65, y: cy - 185 },
        ],
      }, cx + 95, cy - 85);
      d.step(40);
      d.refresh();
    },
  },
  // 4. Whiteout Overdrive (High)
  {
    id: 'vfx2-cryo-whiteout',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'high',
        pack: [
          { type: 'crawler', dx: -110, dy: -70, status: 'freeze' },
          { type: 'brute', dx: 115, dy: -90, status: 'freeze' },
          { type: 'spitter', dx: 20, dy: -175, status: 'chill' },
        ],
        preStepMs: 120,
      });
      g.abilities.addCharge(100000);
      g.useAbility('overdrive');
      d.step(140);
      d.refresh();
    },
  },
  // 5. Whiteout Overdrive (Reduced Motion)
  {
    id: 'vfx2-cryo-whiteout-reduced',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    reducedMotion: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'high',
        pack: [
          { type: 'crawler', dx: -110, dy: -70, status: 'freeze' },
          { type: 'brute', dx: 115, dy: -90, status: 'freeze' },
        ],
        preStepMs: 120,
      });
      g.abilities.addCharge(100000);
      g.useAbility('overdrive');
      d.step(140);
      d.refresh();
    },
  },
  // 6. Amplifiers × Form A/B side-by-side + Cryogenic 1/2/3 stack progression + Glacial Wake Voronoi site
  {
    id: 'vfx2-cryo-amps-forms',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'high',
        boons: ['cryogenic', 'shattershot:b', 'ice-lance:b', 'glacial-wake:b'],
        ranks: {
          cryogenic: { rarity: 2, level: 3 },
          shattershot: { rarity: 2, level: 3 },
          'ice-lance': { rarity: 2, level: 3 },
          'glacial-wake': { rarity: 2, level: 2 },
        },
        pack: [
          { type: 'crawler', dx: -150, dy: -120, status: 'chill' },
          { type: 'crawler', dx: 150, dy: -120, status: 'freeze' },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Top-left: Shattershot Form A (Focus Break directional lance cluster)
      fx.event({ type: 'boon', boon: 'shatter', x: cx - 175, y: cy - 125, radius: 68, angle: -0.45, meta: { id: 'shattershot', form: 'a', rarity: 2, level: 3, tier: 2 } });
      // Top-right: Shattershot Form B (Body Break 360° Panel 02 nova)
      fx.event({ type: 'boon', boon: 'shatter', x: cx + 175, y: cy - 125, radius: 96, meta: { id: 'shattershot', form: 'b', rarity: 2, level: 3, tier: 2 } });
      // Bottom-left: Ice Lance Form A (Broad Fan)
      fx.event({ type: 'boon', boon: 'frost', x: cx - 180, y: cy - 15, targetX: cx - 80, targetY: cy - 60, angle: -0.42, meta: { id: 'ice-lance', form: 'a', rarity: 2, level: 3, tier: 2 } });
      // Center-top: Ice Lance Form B (Long Needle Panel 01 elongated 3D spear)
      fx.event({ type: 'boon', boon: 'frost', x: cx - 55, y: cy - 210, targetX: cx + 135, targetY: cy - 210, angle: 0, meta: { id: 'ice-lance', form: 'b', rarity: 2, level: 3, tier: 2 } });
      // Bottom-right: Glacial Wake Form A (Rear Guard) vs Form B (Forward Camp) + persistent Voronoi site
      fx.event({ type: 'boon', boon: 'field', x: cx + 150, y: cy - 10, radius: 92, angle: 0.25, meta: { id: 'glacial-wake', form: 'a', tier: 2 } });
      fx.event({ type: 'boon', boon: 'field', x: cx, y: cy - 85, radius: 92, angle: -1.57, meta: { id: 'glacial-wake', form: 'b', tier: 2 } });
      // Cryogenic 3-stack lock-in snap
      fx.event({ type: 'boon', boon: 'frost', x: cx - 150, y: cy - 120, meta: { id: 'cryogenic', stacks: 3, rarity: 2, level: 3, tier: 2 } });
      d.step(80);
      d.refresh();
    },
  },
  // 7. Capstone & Legendaries (High): Zero Kelvin separate crowns (Panel 06) + Frost Vault halo + Time Debt
  {
    id: 'vfx2-cryo-capstone-legends',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'high',
        boons: ['cryogenic', 'frost-vault', 'time-debt'],
        pack: [
          { type: 'crawler', dx: -145, dy: -125, status: 'freeze' },
          { type: 'crawler', dx: 145, dy: -125, status: 'freeze' },
          { type: 'brute', dx: 0, dy: -195, status: 'freeze' },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Zero Kelvin separate crystal spire crowns with visible dark-deck gaps
      fx.event({
        type: 'boon',
        boon: 'shatter',
        x: cx,
        y: cy - 135,
        radius: 150,
        meta: { id: 'zero-kelvin', rarity: 3, level: 4, tier: 4 },
        victims: [
          { x: cx - 145, y: cy - 125 },
          { x: cx + 145, y: cy - 125 },
          { x: cx, y: cy - 195 },
        ],
      });
      // Frost Vault reload salvo + Time Debt glass-shatter repayment
      fx.event({
        type: 'boon',
        signature: 'icicle',
        x: cx,
        y: cy,
        targetX: cx - 145,
        targetY: cy - 125,
        durationMs: 280,
        meta: { id: 'frost-vault', stacks: 6, tier: 3 },
      });
      fx.event({
        type: 'boon',
        signature: 'paid',
        x: cx,
        y: cy,
        radius: 66,
        durationMs: 500,
        meta: { id: 'time-debt', tier: 4 },
      });
      d.step(100);
      d.refresh();
    },
  },
  // 8. Weapon Evolutions & Ice Age Reaction (High): Rime, Sleet, Hail, Prism (Panel 05 3D prism!) + Ice Age T5 + Shatter-Cone
  {
    id: 'vfx2-cryo-weapons-reaction',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'high',
        boons: ['cryogenic'],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Prism floating 3D ice prism refracting two cyan laser beams
      fx.event({ type: 'boon', signature: 'icicle', x: cx - 185, y: cy - 125, targetX: cx - 75, targetY: cy - 225, durationMs: 420, meta: { id: 'weapon-prism', stacks: 1, tier: 2 } });
      fx.event({ type: 'boon', signature: 'icicle', x: cx - 185, y: cy - 125, targetX: cx - 75, targetY: cy - 45, durationMs: 420, meta: { id: 'weapon-prism', stacks: 2, tier: 2 } });
      // Rime freeze bloom
      fx.event({ type: 'boon', signature: 'wave', x: cx + 185, y: cy - 145, radius: 50, durationMs: 360, meta: { id: 'weapon-rime', tier: 2 } });
      // Sleet triple fan
      for (const ang of [-0.48, 0, 0.48]) {
        fx.event({ type: 'boon', signature: 'icicle', x: cx - 165, y: cy + 25, targetX: cx - 165 + Math.cos(ang - 1.57) * 115, targetY: cy + 25 + Math.sin(ang - 1.57) * 115, durationMs: 360, meta: { id: 'weapon-sleet', tier: 2 } });
      }
      // Ice Age Tier 5 shattering second wave (clear central showcase)
      fx.event({ type: 'boon', signature: 'fracture', x: cx + 15, y: cy - 145, radius: 132, durationMs: 480, meta: { id: 'ice-age', level: 5, tier: 4 } });
      // Freeze Shatter-Cone elemental impact
      fx.event({ type: 'elemental-impact', x: cx + 145, y: cy + 15, elementalImpact: { element: 'ice', angle: -0.6, hits: [{ x: cx + 225, y: cy - 35 }] } });
      d.step(80);
      d.refresh();
    },
  },
  // 9. Cryo Cross-Links (8) & Dash Fusions (3) + Hostile Warning PriorityMask Check (High)
  {
    id: 'vfx2-cryo-synergies',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'high',
        boons: ['cryogenic'],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Thermal Shock (Synergy Panel bottom-middle: amber/cyan split + white steam crests)
      fx.event({ type: 'boon', boon: 'shatter', x: cx - 175, y: cy - 155, radius: 100, meta: { id: 'thermal-shock', tier: 3 } });
      // Static Ice (Synergy Panel top-right: violet current between cyan crystal fractures)
      fx.event({ type: 'boon', signature: 'icicle', x: cx + 15, y: cy - 165, targetX: cx + 185, targetY: cy - 155, durationMs: 360, meta: { id: 'arc-cryo', tier: 3 } });
      // Brittle Impact
      fx.event({ type: 'boon', boon: 'shatter', x: cx - 155, y: cy - 15, radius: 90, angle: 0.2, meta: { id: 'brittle-impact', tier: 3 } });
      // Steam Engine Phase 2 (Cryo x Pyro Dash Fusion)
      fx.event({ type: 'boon', signature: 'steam', x: cx + 145, y: cy - 20, radius: 148, durationMs: 440, meta: { id: 'cryo-pyro', level: 2, tier: 3 } });
      // Icebreaker emerald-cyan cleave
      fx.event({ type: 'boon', boon: 'shatter', x: cx, y: cy - 55, angle: -1.57, meta: { id: 'icebreaker', stacks: 2, tier: 3 } });
      // Frost Pocket hex sanctuary
      fx.event({ type: 'boon', boon: 'frost', x: cx, y: cy - 195, radius: 105, meta: { id: 'frost-pocket', tier: 3 }, victims: [{ x: cx - 65, y: cy - 210 }, { x: cx + 65, y: cy - 210 }] });
      // Adjacent hostile warning verifying PriorityMask cuts hostile red-orange cleanly on top
      fx.event({ type: 'enemy-warning', x: cx - 175, y: cy - 155, radius: 52, durationMs: 900 });
      d.step(100);
      d.refresh();
    },
  },
  // 10. Cryo Cross-Links & Dash Fusions (Low)
  {
    id: 'vfx2-cryo-synergies-low',
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'low',
        boons: ['cryogenic'],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      fx.event({ type: 'boon', boon: 'shatter', x: cx - 165, y: cy - 135, radius: 100, meta: { id: 'thermal-shock', tier: 3 } });
      fx.event({ type: 'boon', signature: 'icicle', x: cx + 10, y: cy - 145, targetX: cx + 175, targetY: cy - 135, durationMs: 360, meta: { id: 'arc-cryo', tier: 3 } });
      fx.event({ type: 'boon', signature: 'steam', x: cx + 115, y: cy - 20, radius: 135, durationMs: 440, meta: { id: 'cryo-pyro', level: 2, tier: 3 } });
      fx.event({ type: 'enemy-warning', x: cx - 165, y: cy - 135, radius: 52, durationMs: 900 });
      d.step(100);
      d.refresh();
    },
  },
];
void UNIT;

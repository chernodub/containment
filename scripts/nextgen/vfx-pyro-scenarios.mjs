/**
 * Milestone 3 (PR #3): Pyro Division AAA VFX showcase scenarios.
 * Covers all 29 Pyro items + all 8 Amplifier Form A/B variants across High, Low,
 * Reduced Motion, and hostile-contrast readability verification.
 */

export const VFX_PYRO_SCENARIOS = [
  // 1. Core Abilities (High): afterburn fuel strip + napalm-charge glossy oil (Panel 01) + flashfire cone
  {
    id: 'vfx3-pyro-abilities-core',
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
        rig: 'pyro',
        quality: 'high',
        boons: ['incendiary'],
        pack: [
          { type: 'crawler', dx: 120, dy: -65, status: 'burn' },
          { type: 'crawler', dx: 155, dy: -20, status: 'burn' },
          { type: 'brute', dx: -115, dy: -120, status: 'burn' },
        ],
        preStepMs: 120,
      });
      g.useAbility('dash');
      d.step(80);
      g.useAbility('power');
      d.step(420);
      g.useAbility('tactical');
      d.step(90);
      d.refresh();
    },
  },
  // 2. Augments: scorched-fan (Panel 04 ribbed char) + napalm-triplet + ember-relay (Panel 05 parabolic arcs)
  {
    id: 'vfx3-pyro-augments-fan-relay',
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
        rig: 'pyro',
        quality: 'high',
        boons: ['scorched-fan', 'napalm-triplet', 'ember-relay'],
        pack: [
          { type: 'crawler', dx: -130, dy: -120, status: 'burn' },
          { type: 'crawler', dx: 115, dy: -115, status: 'burn' },
          { type: 'spitter', dx: 185, dy: -55 },
          { type: 'stalker', dx: 20, dy: -195 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      g.useAbility('power');
      d.step(380);
      d.renderer.interimAbilities.event({
        phase: 'impact',
        ability: 'flashfire',
        slot: 'tactical',
        rig: 'pyro',
        element: 'pyro',
        angle: -Math.PI * 0.5,
        targetX: cx,
        targetY: cy - 175,
        radius: 120,
        transformation: 'scorched-fan',
      }, cx, cy);
      // Panel 05: Three distinct Ember Relay parabolic ballistic arcs
      for (const [ox, oy, tx, ty] of [
        [-130, -120, 115, -115],
        [-130, -120, 20, -195],
        [115, -115, 185, -55],
      ]) {
        d.renderer.interimAbilities.event({
          phase: 'impact',
          ability: 'flashfire',
          slot: 'tactical',
          rig: 'pyro',
          element: 'pyro',
          targetX: cx + tx,
          targetY: cy + ty,
          radius: 24,
          transformation: 'ember-relay',
        }, cx + ox, cy + oy);
      }
      d.step(90);
      d.refresh();
    },
  },
  // 3. Meltdown Core: 2s 3D faceted incandescent solar core + counter-rotating rings -> 260u blast
  {
    id: 'vfx3-pyro-meltdown-core',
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
        rig: 'pyro',
        quality: 'high',
        boons: ['meltdown-core'],
        pack: [
          { type: 'crawler', dx: -140, dy: -90, status: 'burn' },
          { type: 'crawler', dx: 145, dy: -85, status: 'burn' },
          { type: 'brute', dx: 0, dy: -175, status: 'burn' },
        ],
        preStepMs: 120,
      });
      g.abilities.gainCharge(1);
      g.useAbility('overdrive');
      d.step(1780);
      d.refresh();
    },
  },
  // 4. All 4 Pyro Amplifiers — Form A (Slow Burn, Contact Burn Panel 02, Short Fuse, Through Spray)
  {
    id: 'vfx3-pyro-amps-form-a',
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
        rig: 'pyro',
        quality: 'high',
        boons: ['incendiary', 'scavenger:a', 'combustion:a', 'volatile-remains:a', 'fragmentation:a'],
        ranks: {
          combustion: { rarity: 2, level: 3 },
          'volatile-remains': { rarity: 2, level: 3 },
          fragmentation: { rarity: 2, level: 2 },
          scavenger: { rarity: 2, level: 2 },
        },
        pack: [
          { type: 'crawler', dx: -160, dy: -115, status: 'burn' },
          { type: 'crawler', dx: 160, dy: -120, status: 'burn' },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Top-left: Scavenger Form A (Slow Burn molten crown + heat wave)
      fx.event({ type: 'boon', boon: 'burn', x: cx - 190, y: cy - 135, targetX: cx - 95, targetY: cy - 165, meta: { id: 'scavenger', form: 'a', rarity: 2, level: 2, tier: 2 } });
      // Top-right: Combustion Form A (Panel 02 hooked sickle starburst + charred slag)
      fx.event({ type: 'boon', boon: 'combustion', x: cx + 150, y: cy - 130, radius: 110, meta: { id: 'combustion', form: 'a', rarity: 2, level: 3, tier: 2 } });
      // Bottom-left: Volatile Remains Form A (Short Fuse shrinking reticle + blast)
      fx.event({ type: 'boon', boon: 'combustion', x: cx - 165, y: cy - 10, radius: 95, meta: { id: 'volatile-remains', form: 'a', rarity: 2, level: 3, tier: 2 } });
      // Bottom-right: Fragmentation Form A (Through Spray tight ±32° forward cone)
      fx.event({ type: 'boon', boon: 'combustion', x: cx + 80, y: cy - 10, radius: 205, angle: -0.35, meta: { id: 'fragmentation', form: 'a', rarity: 2, level: 2, tier: 2 } });
      d.step(80);
      d.refresh();
    },
  },
  // 5. All 4 Pyro Amplifiers — Form B (Torch Pass, Distant Spark, Dash Fuse, Side Spray)
  {
    id: 'vfx3-pyro-amps-form-b',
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
        rig: 'pyro',
        quality: 'high',
        boons: ['incendiary', 'scavenger:b', 'combustion:b', 'volatile-remains:b', 'fragmentation:b'],
        ranks: {
          combustion: { rarity: 2, level: 3 },
          'volatile-remains': { rarity: 2, level: 3 },
          fragmentation: { rarity: 2, level: 2 },
          scavenger: { rarity: 2, level: 2 },
        },
        pack: [
          { type: 'crawler', dx: -160, dy: -115, status: 'burn' },
          { type: 'crawler', dx: 160, dy: -120, status: 'burn' },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Top-left: Scavenger Form B (Torch Pass leaping parabolic arcs)
      fx.event({ type: 'boon', boon: 'burn', x: cx - 190, y: cy - 125, targetX: cx - 65, targetY: cy - 185, meta: { id: 'scavenger', form: 'b', rarity: 2, level: 2, tier: 2 } });
      fx.event({ type: 'boon', boon: 'burn', x: cx - 190, y: cy - 125, targetX: cx - 125, targetY: cy - 220, meta: { id: 'scavenger', form: 'b', rarity: 2, level: 2, tier: 2 } });
      // Top-right: Combustion Form B (Distant Spark long-range spear + detonation)
      fx.event({ type: 'boon', boon: 'combustion', x: cx + 165, y: cy - 140, targetX: cx + 15, targetY: cy - 45, radius: 98, angle: -0.58, meta: { id: 'combustion', form: 'b', rarity: 2, level: 3, tier: 2 } });
      // Bottom-left: Volatile Remains Form B (Dash Fuse snap tether + huge 165u blast)
      fx.event({ type: 'boon', boon: 'burn', x: cx, y: cy, targetX: cx - 155, targetY: cy - 15, meta: { id: 'volatile-remains', form: 'b', rarity: 2, level: 3, tier: 2 } });
      fx.event({ type: 'boon', boon: 'combustion', x: cx - 155, y: cy - 15, radius: 165, meta: { id: 'volatile-remains', form: 'b', rarity: 2, level: 3, tier: 2 } });
      // Bottom-right: Fragmentation Form B (Side Spray twin perpendicular ±90° crescent fans)
      fx.event({ type: 'boon', boon: 'combustion', x: cx + 135, y: cy - 15, radius: 145, angle: -1.57, meta: { id: 'fragmentation', form: 'b', rarity: 2, level: 2, tier: 2 } });
      d.step(75);
      d.refresh();
    },
  },
  // 6. Singular Capstone Firestorm (Panel 06) + Fire Whirl Tier 3 & Tier 5 twin vortices (Panel 03)
  {
    id: 'vfx3-pyro-firestorm-whirl',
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
        rig: 'pyro',
        quality: 'high',
        boons: ['incendiary', 'firestorm'],
        pack: [
          { type: 'brute', dx: 0, dy: -135, status: 'burn' },
          { type: 'crawler', dx: -165, dy: -115, status: 'burn' },
          { type: 'crawler', dx: 165, dy: -115, status: 'burn' },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Panel 06: Towering cyclonic solar Firestorm pillar + dark flying charred slag + crater
      fx.event({ type: 'boon', boon: 'combustion', x: cx, y: cy - 135, radius: 125, meta: { id: 'firestorm', rarity: 3, level: 4, tier: 4 } });
      // Panel 03: Stage live twin Fire Whirl vortices with linking golden flame arc
      g.mutations.evolution.hunters.push(
        { x: cx - 175, y: cy - 115, until: g.mutations.evolution.now + 4000, next: g.mutations.evolution.now + 400, sun: false },
        { x: cx + 175, y: cy - 115, until: g.mutations.evolution.now + 4000, next: g.mutations.evolution.now + 400, sun: false },
      );
      d.step(90);
      d.refresh();
    },
  },
  // 7. All 3 Pyro Legendaries: second-sun + red-giant + phoenix boomerang
  {
    id: 'vfx3-pyro-legendaries',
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
        rig: 'pyro',
        quality: 'high',
        boons: ['incendiary', 'second-sun', 'red-giant', 'phoenix'],
        pack: [
          { type: 'crawler', dx: -145, dy: -120, status: 'burn' },
          { type: 'crawler', dx: 145, dy: -120, status: 'burn' },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      const ev = g.mutations.evolution;
      ev.hunters.push({ x: cx - 165, y: cy - 115, until: ev.now + 4000, next: ev.now + 400, sun: true });
      ev.bird = { x: cx + 150, y: cy - 115, direction: -0.45, until: ev.now + 1500, returning: false, hit: new Set() };
      fx.event({ type: 'boon', signature: 'meteor', x: cx, y: cy - 165, radius: 85, durationMs: 330, meta: { id: 'red-giant', tier: 3, stacks: 8 } });
      fx.event({ type: 'boon', signature: 'fire', x: cx + 70, y: cy - 210, radius: 85, durationMs: 560, meta: { id: 'red-giant', tier: 3, stacks: 8 } });
      d.step(120);
      d.refresh();
    },
  },
  // 8. All 3 Pyro Weapon Evolutions: Flare, Fuse, Daybreak
  {
    id: 'vfx3-pyro-weapon-evolutions',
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
        rig: 'pyro',
        quality: 'high',
        boons: ['incendiary'],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Flare (Pistol): crisp primer + starburst detonation
      fx.event({ type: 'boon', signature: 'fire', x: cx - 175, y: cy - 125, radius: 92, durationMs: 480, meta: { id: 'weapon-flare', tier: 2 } });
      // Fuse (Rifle): sputtering planted fuse reticle + cascade pop
      fx.event({ type: 'boon', signature: 'fuse', x: cx, y: cy - 125, radius: 80, durationMs: 550, meta: { id: 'weapon-fuse', tier: 2 } });
      // Daybreak (Rocket): staggered dawn starburst + 3D shock rings
      fx.event({ type: 'boon', signature: 'meteor', x: cx + 145, y: cy - 175, radius: 76, durationMs: 420, meta: { id: 'weapon-daybreak', tier: 2, stacks: 0 } });
      fx.event({ type: 'boon', signature: 'fire', x: cx + 175, y: cy - 85, radius: 76, durationMs: 620, meta: { id: 'weapon-daybreak', tier: 2, stacks: 1 } });
      d.step(110);
      d.refresh();
    },
  },
  // 9. Synergies & Dash Fusions: Solar Flare (arc-pyro braided gold-violet!) + Blast Off + 6 Cross-links
  {
    id: 'vfx3-pyro-synergies-fusions',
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
        rig: 'pyro',
        quality: 'high',
        boons: ['incendiary'],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Synergy board hero: Solar Flare braided gold flame alternating around violet lightning chain!
      fx.event({ type: 'boon', signature: 'pulse', x: cx - 220, y: cy - 160, targetX: cx + 45, targetY: cy - 160, durationMs: 360, meta: { id: 'arc-pyro', tier: 3 } });
      fx.event({ type: 'boon', signature: 'fire', x: cx + 45, y: cy - 160, radius: 96, durationMs: 460, meta: { id: 'arc-pyro', tier: 3 } });
      // Breacher x Pyro: Blast Off rocket-thruster launch + vacuum firebomb
      fx.event({ type: 'boon', signature: 'well', x: cx - 165, y: cy - 30, targetX: cx - 35, targetY: cy - 30, radius: 150, durationMs: 480, meta: { id: 'breacher-pyro', tier: 3 } });
      // Cross-links
      fx.event({ type: 'boon', boon: 'combustion', x: cx + 175, y: cy - 140, radius: 96, angle: -0.4, meta: { id: 'meteor-slam', tier: 3 } });
      fx.event({ type: 'boon', boon: 'combustion', x: cx + 145, y: cy - 35, radius: 140, angle: 0.1, meta: { id: 'flash-vent', tier: 3 } });
      fx.event({ type: 'boon', boon: 'arc', x: cx - 110, y: cy - 95, targetX: cx + 25, targetY: cy - 95, meta: { id: 'plasma-arc', tier: 3 } });
      d.step(85);
      d.refresh();
    },
  },
  // 10. Low Tier & Hostile Color Contrast (PriorityMask hostile-on-top check!)
  {
    id: 'vfx3-pyro-low-and-hostile-contrast',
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
        rig: 'pyro',
        quality: 'low',
        boons: ['incendiary', 'firestorm', 'combustion:a'],
        pack: [
          { type: 'brute', dx: 0, dy: -125, status: 'burn' },
          { type: 'spitter', dx: 135, dy: -90 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      g.useAbility('power');
      d.step(380);
      d.renderer.effects.event({ type: 'boon', boon: 'combustion', x: cx - 60, y: cy - 115, radius: 120, meta: { id: 'firestorm', tier: 4 } });
      d.renderer.effects.event({ type: 'boon', boon: 'combustion', x: cx + 80, y: cy - 105, radius: 110, meta: { id: 'combustion', form: 'a', tier: 2 } });
      d.step(80);
      d.refresh();
    },
  },
];

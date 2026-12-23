/**
 * Milestone 4 (PR #4): Arc Division (Power Grid) AAA VFX showcase scenarios.
 * Covers all 26 active Arc items / 30 visual behaviors across High, Low,
 * Reduced Motion, and hostile-contrast PriorityMask verification.
 * Uses awakening-bay for unobstructed open-deck readability.
 */

export const VFX_ARC_SCENARIOS = [
  // 1. Core Abilities: Static Step 3D blink rings + Overload chain + Tesla Pylon (Panel 04 cyan coils + crown)
  {
    id: 'vfx4-arc-abilities',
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
        rig: 'arc',
        quality: 'high',
        boons: ['arc-filament'],
        pack: [
          { type: 'crawler', dx: -115, dy: -90, status: 'shock' },
          { type: 'crawler', dx: -20, dy: -145, status: 'shock' },
          { type: 'stalker', dx: 95, dy: -115, status: 'shock' },
          { type: 'spitter', dx: 175, dy: -55 },
          { type: 'brute', dx: 25, dy: -215 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      g.useAbility('power');
      d.step(180);
      g.useAbility('dash');
      d.step(120);
      g.useAbility('tactical');
      d.renderer.interimAbilities.event({
        phase: 'link', ability: 'overload', slot: 'tactical', rig: 'arc', element: 'arc',
        targetX: cx - 115, targetY: cy - 90, targetIds: [],
      }, cx, cy);
      d.renderer.interimAbilities.event({
        phase: 'link', ability: 'overload', slot: 'tactical', rig: 'arc', element: 'arc',
        targetX: cx - 20, targetY: cy - 145, targetIds: [],
      }, cx - 115, cy - 90);
      d.renderer.interimAbilities.event({
        phase: 'link', ability: 'overload', slot: 'tactical', rig: 'arc', element: 'arc',
        targetX: cx + 95, targetY: cy - 115, targetIds: [],
      }, cx - 20, cy - 145);
      d.step(55);
      d.refresh();
    },
  },
  // 2. Overclock Time Echo (Panel 05: 2 progressive violet skinned marine echoes + cyan speed streaks)
  {
    id: 'vfx4-arc-overclock-echo',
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
        rig: 'arc',
        quality: 'high',
        boons: ['arc-filament', 'ball-lightning'],
        pack: [
          { type: 'crawler', dx: 155, dy: -85, status: 'shock' },
          { type: 'brute', dx: 210, dy: -20 },
          { type: 'spitter', dx: -135, dy: -115 },
        ],
        preStepMs: 120,
      });
      d.fillOverdrive();
      g.useAbility('overdrive');
      d.setInput({ x: 1, y: 0, fire: true, angle: -0.25, autoAim: false });
      d.step(160);
      d.setInput({ x: 1, y: -0.2, fire: false, angle: -0.2, autoAim: false });
      d.step(110);
      d.refresh();
    },
  },
  // 3a. Arc Ability Augments: Twin Pylon (static fence + dual-bus convergence) + Live Wire (braided chest tether!)
  {
    id: 'vfx4-arc-augments',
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
        rig: 'arc',
        quality: 'high',
        boons: ['twin-pylon', 'live-wire'],
        pack: [
          { type: 'brute', dx: 135, dy: -85, status: 'shock' },
          { type: 'crawler', dx: 195, dy: -45, status: 'shock' },
          { type: 'crawler', dx: -115, dy: -115, status: 'shock' },
          { type: 'spitter', dx: 20, dy: -185 },
        ],
        preStepMs: 120,
      });
      g.useAbility('power');
      d.step(150);
      g.useAbility('tactical');
      d.step(140);
      d.refresh();
    },
  },
  // 3b. Arc Ability Augments: Pilgrim Pylon (hovering 3D ring!) + Magnetic Overload (pull vortex + tethers!)
  {
    id: 'vfx4-arc-augments-hover',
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
        rig: 'arc',
        quality: 'high',
        boons: ['pilgrim-pylon', 'forked-overload'],
        pack: [
          { type: 'brute', dx: 95, dy: -110, status: 'shock' },
          { type: 'crawler', dx: 175, dy: -65, status: 'shock' },
          { type: 'crawler', dx: 35, dy: -195, status: 'shock' },
          { type: 'spitter', dx: -110, dy: -120, status: 'shock' },
        ],
        preStepMs: 120,
      });
      g.useAbility('power');
      d.setInput({ x: 1, y: 0, fire: false, angle: -0.3, autoAim: false });
      d.step(180);
      g.useAbility('tactical');
      d.step(65);
      d.refresh();
    },
  },
  // 4. Lightning Rod Escalation (Panel 01 + Synergy T1 / T2 / T3 side-by-side + live Rod Anchor)
  {
    id: 'vfx4-arc-rod-escalation',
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
        rig: 'arc',
        quality: 'high',
        boons: ['arc-filament'],
        pack: [
          { type: 'crawler', dx: -175, dy: -140 },
          { type: 'crawler', dx: 0, dy: -140 },
          { type: 'crawler', dx: 175, dy: -140 },
          { type: 'brute', dx: -175, dy: -10 },
          { type: 'brute', dx: 0, dy: -10 },
          { type: 'brute', dx: 175, dy: -10 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // T1 Common (left lane)
      fx.event({ type: 'boon', boon: 'arc', x: cx - 175, y: cy - 10, targetX: cx - 175, targetY: cy - 140, meta: { id: 'arc-filament', tier: 1, rarity: 0, level: 1 } });
      // T2 Enhanced / Panel 01 (center lane)
      fx.event({ type: 'boon', boon: 'arc', x: cx, y: cy - 10, targetX: cx, targetY: cy - 140, meta: { id: 'arc-filament', tier: 2, rarity: 1, level: 2 } });
      // T3 Experimental + Resonance (right lane)
      fx.event({ type: 'boon', boon: 'arc', x: cx + 175, y: cy - 10, targetX: cx + 175, targetY: cy - 140, meta: { id: 'arc-filament', tier: 3, rarity: 3, level: 4, resonant: true } });
      d.step(35);
      d.refresh();
    },
  },
  // 5. Ball Lightning Form A (Shot Relay) vs Form B (Dash Relay) — Panel 02 hollow plasma sphere + ring + beads
  {
    id: 'vfx4-arc-ball-forms',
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
        rig: 'arc',
        quality: 'high',
        boons: ['arc-filament', 'ball-lightning:b'],
        pack: [
          { type: 'crawler', dx: -145, dy: -95, status: 'shock' },
          { type: 'crawler', dx: 145, dy: -95, status: 'shock' },
          { type: 'brute', dx: 205, dy: -25 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Left: Form A Shot Relay detonation burst (cyan precision starburst)
      fx.event({ type: 'boon', boon: 'arc', x: cx - 145, y: cy - 95, radius: 120, meta: { id: 'ball-lightning', form: 'a', tier: 2 } });
      // Right: Form B Dash Relay massive dome eruption (violet dual-gyro + shards)
      fx.event({ type: 'boon', boon: 'arc', x: cx + 145, y: cy - 95, radius: 165, meta: { id: 'ball-lightning', form: 'b', tier: 2 } });
      // Center: live persistent orb charge pulse
      fx.event({ type: 'boon', boon: 'charge', x: cx, y: cy - 55, radius: 85, durationMs: 1800, meta: { id: 'ball-lightning', form: 'b', tier: 1 } });
      d.step(55);
      d.refresh();
    },
  },
  // 6. Aftershock Form A/B & Crossfire Form A/B (zero gold bleed!)
  {
    id: 'vfx4-arc-mine-crossfire',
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
        rig: 'arc',
        quality: 'high',
        boons: ['aftershock:b', 'crossfire:b'],
        pack: [
          { type: 'crawler', dx: -165, dy: -115 },
          { type: 'crawler', dx: 110, dy: -115 },
          { type: 'stalker', dx: 210, dy: -45 },
          { type: 'brute', dx: -45, dy: -15 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Aftershock Form A Bait Mine burst (left)
      fx.event({ type: 'boon', boon: 'arc', x: cx - 165, y: cy - 115, radius: 103, angle: 0.2, meta: { id: 'aftershock', form: 'a', tier: 2 } });
      // Aftershock Form B Gate Mine burst (center-left)
      fx.event({ type: 'boon', boon: 'arc', x: cx - 45, y: cy - 15, radius: 108, angle: 0.5, meta: { id: 'aftershock', form: 'b', tier: 2 } });
      // Crossfire Form A Double Tap twin vertical ion pillar (center-right)
      fx.event({ type: 'boon', boon: 'arc', x: cx + 70, y: cy - 145, meta: { id: 'crossfire', form: 'a', tier: 2 } });
      // Crossfire Form B Split Pair Y-fork junction + twin cyan/violet bolts (right)
      fx.event({ type: 'boon', boon: 'arc', x: cx + 95, y: cy - 85, targetX: cx + 170, targetY: cy - 25, meta: { id: 'crossfire', form: 'b', tier: 2 } });
      d.step(55);
      d.refresh();
    },
  },
  // 7. Storm Network Singular Capstone (Panel 06 open zigzag HDR chain + floating plasma nodes!)
  {
    id: 'vfx4-arc-storm-network',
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
        rig: 'arc',
        quality: 'high',
        boons: ['arc-filament', 'ball-lightning', 'aftershock', 'crossfire', 'storm-network'],
        pack: [
          { type: 'crawler', dx: -195, dy: -45, status: 'shock' },
          { type: 'crawler', dx: -60, dy: -185, status: 'shock' },
          { type: 'stalker', dx: 75, dy: -35, status: 'shock' },
          { type: 'spitter', dx: 205, dy: -165, status: 'shock' },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      fx.event({ type: 'protocol-trigger', protocol: 'storm-network', x: cx - 60, y: cy - 185, angle: 0.2, meta: { id: 'storm-network', tier: 4 } });
      fx.event({ type: 'boon', boon: 'arc', x: cx - 195, y: cy - 45, targetX: cx - 60, targetY: cy - 185, meta: { id: 'storm-network', tier: 4, stacks: 0 } });
      fx.event({ type: 'boon', boon: 'arc', x: cx - 60, y: cy - 185, targetX: cx + 75, targetY: cy - 35, meta: { id: 'storm-network', tier: 4, stacks: 1 } });
      fx.event({ type: 'boon', boon: 'arc', x: cx + 75, y: cy - 35, targetX: cx + 205, targetY: cy - 165, meta: { id: 'storm-network', tier: 4, stacks: 2 } });
      d.step(85);
      d.refresh();
    },
  },
  // 8. Hive Mind Tier 3 vs Tier 5 (Panel 03 taut closed geometric neural web + cyan recruitment spear!)
  {
    id: 'vfx4-arc-hive-mind',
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
        rig: 'arc',
        quality: 'high',
        boons: ['arc-filament', 'ball-lightning', 'aftershock', 'crossfire', 'storm-network'],
        pack: [
          { type: 'crawler', dx: -135, dy: -155, status: 'shock' },
          { type: 'crawler', dx: 75, dy: -155, status: 'shock' },
          { type: 'crawler', dx: 75, dy: -20, status: 'shock' },
          { type: 'crawler', dx: -135, dy: -20, status: 'shock' },
          { type: 'brute', dx: 225, dy: -85 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      // Trigger synchronized Hive Mind conduct pulse + diagonals + Tier 5 plasma-cyan assimilation lance!
      fx.event({ type: 'boon', signature: 'pulse', x: cx - 135, y: cy - 155, targetX: cx + 75, targetY: cy - 155, durationMs: 420, meta: { id: 'hive-mind', level: 5, tier: 4 } });
      fx.event({ type: 'boon', signature: 'pulse', x: cx + 75, y: cy - 155, targetX: cx + 75, targetY: cy - 20, durationMs: 420, meta: { id: 'hive-mind', level: 5, tier: 4 } });
      fx.event({ type: 'boon', signature: 'pulse', x: cx + 75, y: cy - 20, targetX: cx - 135, targetY: cy - 20, durationMs: 420, meta: { id: 'hive-mind', level: 5, tier: 4 } });
      fx.event({ type: 'boon', signature: 'pulse', x: cx - 135, y: cy - 20, targetX: cx - 135, targetY: cy - 155, durationMs: 420, meta: { id: 'hive-mind', level: 5, tier: 4 } });
      fx.event({ type: 'boon', signature: 'pulse', x: cx - 135, y: cy - 155, targetX: cx + 75, targetY: cy - 20, durationMs: 420, meta: { id: 'hive-mind', level: 5, tier: 4 } });
      fx.event({ type: 'boon', signature: 'pulse', x: cx + 75, y: cy - 155, targetX: cx - 135, targetY: cy - 20, durationMs: 420, meta: { id: 'hive-mind', level: 5, tier: 4 } });
      fx.event({ type: 'boon', signature: 'pulse', x: cx + 75, y: cy - 85, targetX: cx + 225, targetY: cy - 85, durationMs: 460, meta: { id: 'hive-mind-recruit', level: 5, tier: 4 } });
      d.step(55);
      d.refresh();
    },
  },
  // 9. Legendaries: Mirror Self 3D hologram + Thunderhead storm cloud column + Ghost Gun 3D prism turret
  {
    id: 'vfx4-arc-legendaries',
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
        rig: 'arc',
        quality: 'high',
        boons: ['mirror-self', 'thunderhead', 'ghost-gun'],
        pack: [
          { type: 'brute', dx: 155, dy: -135, status: 'shock' },
          { type: 'crawler', dx: -125, dy: -90 },
          { type: 'spitter', dx: 25, dy: -185 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      fx.event({ type: 'boon', signature: 'thunder', x: cx + 155, y: cy - 135, radius: 54, durationMs: 480, meta: { id: 'thunderhead', tier: 3 } });
      fx.event({ type: 'boon', signature: 'echo', x: cx - 85, y: cy - 25, radius: 28, durationMs: 720, meta: { id: 'mirror-self', tier: 3 } });
      fx.event({ type: 'boon', signature: 'pulse', x: cx - 85, y: cy - 25, targetX: cx + 25, targetY: cy - 185, durationMs: 320, meta: { id: 'mirror-self', tier: 3, stacks: 1 } });
      fx.event({ type: 'boon', signature: 'pulse', x: cx + 45, y: cy - 20, targetX: cx + 155, targetY: cy - 135, durationMs: 280, meta: { id: 'ghost-gun', tier: 3 } });
      d.step(55);
      d.refresh();
    },
  },
  // 10. Weapon Evolutions: Circuit (laser bus) + Fork (branching arc) + Halo (3D plasma torus)
  {
    id: 'vfx4-arc-weapons',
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
        rig: 'arc',
        quality: 'high',
        boons: ['arc-filament'],
        pack: [
          { type: 'crawler', dx: -175, dy: -115 },
          { type: 'crawler', dx: -55, dy: -155 },
          { type: 'stalker', dx: 135, dy: -125 },
          { type: 'brute', dx: 205, dy: -45 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      fx.event({ type: 'boon', signature: 'pulse', x: cx - 175, y: cy - 115, targetX: cx - 55, targetY: cy - 155, durationMs: 360, meta: { id: 'weapon-circuit', tier: 2 } });
      fx.event({ type: 'boon', signature: 'pulse', x: cx + 135, y: cy - 125, targetX: cx + 205, targetY: cy - 45, durationMs: 360, meta: { id: 'weapon-fork', tier: 2 } });
      fx.event({ type: 'boon', signature: 'halo', x: cx, y: cy, radius: 145, durationMs: 420, meta: { id: 'weapon-halo', tier: 2, stacks: 2 } });
      d.step(75);
      d.refresh();
    },
  },
  // 11. Arc Cross-Links + Railgun Fusion + Shock Chain (dual-palette clarity + 5 3D accelerator rings!)
  {
    id: 'vfx4-arc-synergies',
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
        rig: 'arc',
        quality: 'high',
        boons: ['arc-filament', 'ball-lightning'],
        pack: [
          { type: 'brute', dx: -165, dy: -105, status: 'shock' },
          { type: 'crawler', dx: 115, dy: -125, status: 'shock' },
          { type: 'spitter', dx: 195, dy: -25 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      fx.event({ type: 'protocol-trigger', protocol: 'ground-fault', x: cx - 175, y: cy - 105, angle: 0.4, meta: { id: 'ground-fault', tier: 3 } });
      fx.event({ type: 'boon', boon: 'arc', x: cx - 175, y: cy - 105, targetX: cx - 75, targetY: cy - 145, meta: { id: 'ground-fault', tier: 3 } });
      fx.event({ type: 'protocol-trigger', protocol: 'short-circuit', x: cx - 35, y: cy - 30, angle: 0, meta: { id: 'short-circuit', tier: 3 } });
      fx.event({ type: 'protocol-trigger', protocol: 'jumper-cable', x: cx + 75, y: cy - 135, angle: 0.2, meta: { id: 'jumper-cable', tier: 3 } });
      fx.event({ type: 'boon', boon: 'arc', x: cx + 75, y: cy - 135, targetX: cx + 175, targetY: cy - 135, meta: { id: 'jumper-cable', tier: 3 } });
      fx.event({ type: 'boon', signature: 'rail', x: cx, y: cy, targetX: cx + 290, targetY: cy - 45, radius: 24, durationMs: 420, meta: { id: 'arc-breacher', tier: 3 } });
      d.step(65);
      d.refresh();
    },
  },
  // 12. Low Tier + PriorityMask Readability (0 lights, 0 distortion, hostile threats clear on top!)
  {
    id: 'vfx4-arc-low-and-calm',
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
        rig: 'arc',
        quality: 'low',
        boons: ['arc-filament', 'ball-lightning', 'storm-network', 'thunderhead'],
        pack: [
          { type: 'brute', dx: -105, dy: -115, status: 'shock' },
          { type: 'crawler', dx: 65, dy: -145, status: 'shock' },
          { type: 'spitter', dx: 175, dy: -75 },
        ],
        preStepMs: 120,
      });
      const cx = g.player.x;
      const cy = g.player.y;
      const fx = d.renderer.effects;
      fx.event({ type: 'boon', boon: 'arc', x: cx - 105, y: cy - 115, targetX: cx + 65, targetY: cy - 145, meta: { id: 'storm-network', tier: 4, stacks: 0 } });
      fx.event({ type: 'boon', signature: 'thunder', x: cx + 175, y: cy - 75, radius: 54, durationMs: 480, meta: { id: 'thunderhead', tier: 3 } });
      fx.event({ type: 'boon', boon: 'arc', x: cx, y: cy - 35, radius: 130, meta: { id: 'ball-lightning', form: 'b', tier: 2 } });
      d.step(65);
      d.refresh();
    },
  },
];

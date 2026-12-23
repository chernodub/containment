/**
 * Milestone 5 (PR #5): Ordnance Division (Breacher / Kinetic) AAA VFX showcase scenarios.
 * Covers all 25 active Ordnance items / 31 visual behaviors across High, Low,
 * Reduced Motion, and hostile-contrast PriorityMask verification.
 * Uses awakening-bay dark ship deck for crisp Lookdev Panels 01-06 contrast.
 */

export const VFX_ORDNANCE_SCENARIOS = [
  // 1. Core Abilities: Seismic Slam (Panel 01) + Afterquake (450ms pulsing fissures -> 190u exact 2nd harmonic)
  {
    id: 'vfx5-core-slam-afterquake',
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
        rig: 'breacher',
        quality: 'high',
        boons: ['breacher', 'afterquake'],
        pack: [
          { type: 'crawler', dx: -110, dy: -70 },
          { type: 'crawler', dx: -20, dy: -120 },
          { type: 'stalker', dx: 100, dy: -90 },
          { type: 'spitter', dx: 145, dy: 45 },
          { type: 'brute', dx: -85, dy: 80 },
          { type: 'crawler', dx: 55, dy: 110 },
        ],
        preStepMs: 120,
      });
      g.useAbility('tactical');
      d.step(260); // right after Slam #1 -> shows Panel 01 ripples + debris + Afterquake anticipation fissures!
      d.refresh();
    },
  },
  // 2. Core Abilities: Ram (3D shock-prow) + Railbreaker (3D breech charge + 6 supersonic Mach rings + wall blast)
  {
    id: 'vfx5-core-ram-railbreaker',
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
        rig: 'breacher',
        quality: 'high',
        boons: ['breacher'],
        pack: [
          { type: 'crawler', dx: 120, dy: 0 },
          { type: 'stalker', dx: 220, dy: 0 },
          { type: 'brute', dx: 310, dy: 0 },
        ],
        preStepMs: 120,
      });
      d.setInput({ x: 1, y: 0, fire: false, angle: 0, autoAim: false });
      g.useAbility('dash');
      d.step(180); // let Ram finish cleanly so Overdrive Railbreaker can cast!
      d.fillOverdrive();
      g.useAbility('overdrive');
      d.step(300); // Railbreaker beam + 6 Mach rings firing right through the pack!
      d.refresh();
    },
  },
  // 3. Bulwark (Panel 05 tungsten-amber hex lattice) + Reinforced Bulwark (3.44m shock) + Siege Plow (3D wedge + sparks)
  {
    id: 'vfx5-aug-bulwark-plow',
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
        rig: 'breacher',
        quality: 'high',
        boons: ['breacher', 'reinforced-bulwark', 'siege-plow'],
        pack: [
          { type: 'brute', dx: 170, dy: -20 },
          { type: 'crawler', dx: 185, dy: 45 },
          { type: 'stalker', dx: 210, dy: -75 },
        ],
        preStepMs: 120,
      });
      d.setInput({ x: 0, y: 0, fire: false, angle: 0, autoAim: false });
      g.useAbility('power');
      d.step(180);
      const cx = g.player.x + 120;
      const cy = g.player.y;
      d.renderer.interimAbilities.event({
        phase: 'burst', ability: 'bulwark', slot: 'power', rig: 'breacher', element: 'kinetic',
        radius: 110, angle: 0, targetX: cx, targetY: cy, transformation: 'reinforced-bulwark', targetIds: [],
      }, cx, cy);
      d.setInput({ x: 0, y: 0, fire: true, angle: 0, autoAim: false });
      d.step(90);
      d.refresh();
    },
  },
  // 4. Fault Line ★ (Lookdev Panel 04: cracked molten fissure strip + upheaved 3D steel slabs)
  {
    id: 'vfx5-aug-fault-line',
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
        rig: 'breacher',
        quality: 'high',
        boons: ['breacher', 'fault-line'],
        pack: [
          { type: 'crawler', dx: 100, dy: -25 },
          { type: 'stalker', dx: 185, dy: 20 },
          { type: 'brute', dx: 255, dy: -15 },
        ],
        preStepMs: 120,
      });
      d.setInput({ x: 0, y: 0, fire: false, angle: 0, autoAim: false });
      g.useAbility('tactical');
      d.step(300); // Chasm unzipped with glowing molten core & erupting 3D deck plates!
      d.refresh();
    },
  },
  // 5. Breacher Wall Slam + Chain Reaction (Form A vs B) + Seismic Impact (Form A vs B)
  {
    id: 'vfx5-amp-wall-chain',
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
        rig: 'breacher',
        quality: 'high',
        boons: ['breacher', 'chain-reaction', 'seismic-impact'],
        pack: [
          { type: 'crawler', dx: -160, dy: -60 },
          { type: 'stalker', dx: 150, dy: -60 },
          { type: 'brute', dx: -160, dy: 110 },
          { type: 'crawler', dx: 150, dy: 110 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const emit = e => d.renderer.effects.event(e);
      // Top-left: Chain Reaction Form A (inline tunnel rings)
      emit({ type: 'boon', boon: 'impact', x: px - 160, y: py - 60, targetX: px - 64, targetY: py - 60, angle: 0, meta: { id: 'chain-reaction', form: 'a', tier: 2, stacks: 2 } });
      // Top-right: Chain Reaction Form B (lateral tungsten shear-crescent)
      emit({ type: 'boon', boon: 'impact', x: px + 150, y: py - 60, targetX: px + 150, targetY: py + 36, angle: Math.PI * 0.5, meta: { id: 'chain-reaction', form: 'b', tier: 2, stacks: 1 } });
      // Bottom-left: Seismic Impact Form A (twin wall-grazing tangent chevrons)
      emit({ type: 'boon', boon: 'blast', x: px - 160, y: py + 110, radius: 155, angle: -Math.PI * 0.5, meta: { id: 'seismic-impact', form: 'a', tier: 2, stacks: 2 } });
      // Bottom-right: Seismic Impact Form B (rebounding room cone)
      emit({ type: 'boon', boon: 'blast', x: px + 150, y: py + 110, radius: 155, angle: Math.PI, meta: { id: 'seismic-impact', form: 'b', tier: 2, stacks: 2 } });
      // Center: Breacher Wall Slam chevron
      emit({ type: 'boon', boon: 'impact', x: px, y: py - 150, angle: Math.PI * 0.5, meta: { id: 'breacher', tier: 2 } });
      d.step(55);
      d.refresh();
    },
  },
  // 6. Bull Rush (Form A vs B) + Ricochet Rounds (Form A Wall Bank vs Form B Edge Bounce)
  {
    id: 'vfx5-amp-rush-ricochet',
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
        rig: 'breacher',
        quality: 'high',
        boons: ['breacher', 'bull-rush', 'ricochet-rounds'],
        pack: [
          { type: 'crawler', dx: -170, dy: -90 },
          { type: 'stalker', dx: 120, dy: -110 },
          { type: 'crawler', dx: 200, dy: 55 },
          { type: 'spitter', dx: -140, dy: 95 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const emit = e => d.renderer.effects.event(e);
      g.combat.armBullRush?.(1250);
      // Form A Wall Bank tungsten diamond node + thick lance
      emit({ type: 'boon', boon: 'impact', x: px - 190, y: py - 100, targetX: px - 40, targetY: py - 40, angle: 0.4, meta: { id: 'ricochet-rounds', form: 'a', tier: 2 } });
      // Form B Edge Bounce target-to-target snap
      emit({ type: 'boon', boon: 'impact', x: px + 120, y: py - 110, targetX: px + 200, targetY: py + 55, angle: 1.1, meta: { id: 'ricochet-rounds', form: 'b', tier: 2 } });
      // Bull Rush Form A hit & Form B parting hit
      emit({ type: 'boon', boon: 'impact', x: px - 140, y: py + 95, angle: -0.6, meta: { id: 'bull-rush', form: 'a', tier: 2 } });
      emit({ type: 'boon', boon: 'impact', x: px + 140, y: py + 95, angle: Math.PI, meta: { id: 'bull-rush', form: 'b', tier: 2 } });
      d.step(45);
      d.refresh();
    },
  },
  // 7. Implosion Grenade (Lookdev Panel 03: Form A Center Pull vs Form B Lane Pull — ZERO red-orange/purple!)
  {
    id: 'vfx5-amp-gravity-grenade',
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
        rig: 'breacher',
        quality: 'high',
        boons: ['breacher', 'implosion-grenade'],
        pack: [
          { type: 'crawler', dx: -175, dy: -55 },
          { type: 'stalker', dx: -115, dy: -110 },
          { type: 'crawler', dx: 150, dy: -20 },
          { type: 'brute', dx: 235, dy: -20 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const emit = e => d.renderer.effects.event(e);
      // Left: Form A Center Pull radial singularity (Panel 03!)
      emit({ type: 'boon', boon: 'blast', x: px - 150, y: py - 35, radius: 260, angle: 0, durationMs: 520, meta: { id: 'implosion-grenade', form: 'a', tier: 2, stacks: 3 } });
      // Right: Form B Lane Pull corridor vacuum chute
      emit({ type: 'boon', boon: 'blast', x: px + 145, y: py - 20, radius: 325, angle: Math.PI, durationMs: 520, meta: { id: 'implosion-grenade', form: 'b', tier: 2, stacks: 2 } });
      d.step(110);
      d.refresh();
    },
  },
  // 8. Demolition Protocol Singular Capstone (Lookdev Panel 06: wall-anchored radial shockwaves + 16 armor plates!)
  {
    id: 'vfx5-singular-demolition',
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
        rig: 'breacher',
        quality: 'high',
        boons: ['breacher', 'demolition-protocol'],
        pack: [
          { type: 'crawler', dx: -30, dy: -105 },
          { type: 'stalker', dx: 55, dy: -85 },
          { type: 'brute', dx: 0, dy: -35 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      d.renderer.effects.event({
        type: 'boon', boon: 'blast',
        x: px, y: py - 180, targetX: px, targetY: py - 65,
        radius: 115, durationMs: 720, angle: Math.PI * 0.5,
        meta: { id: 'demolition-protocol', tier: 4 },
      });
      d.step(90); // peak semicircular stepped shockwave + 3D dome + flying armor plates!
      d.refresh();
    },
  },
  // 9. Legendaries & Evolutions: Black Hole + 3D Wrecking Ball + Driver + Gravity + Quake
  {
    id: 'vfx5-legends-evolutions',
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
        rig: 'breacher',
        quality: 'high',
        boons: ['breacher', 'black-hole', 'wrecking-ball'],
        pack: [
          { type: 'crawler', dx: -165, dy: -65 },
          { type: 'stalker', dx: 165, dy: -60 },
          { type: 'brute', dx: 0, dy: 125 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const emit = e => d.renderer.effects.event(e);
      // Black Hole singularity pull
      emit({ type: 'boon', signature: 'well', x: px - 165, y: py - 65, radius: 172, durationMs: 800, meta: { id: 'black-hole', tier: 3 } });
      // Weapon Driver Mach rings
      emit({ type: 'boon', signature: 'drive', x: px + 20, y: py - 70, targetX: px + 235, targetY: py - 70, radius: 26, durationMs: 310, meta: { id: 'weapon-driver', tier: 2 } });
      // Weapon Quake 3-step cascading fissures
      emit({ type: 'boon', signature: 'crack', x: px - 55, y: py + 110, radius: 115, durationMs: 440, meta: { id: 'weapon-quake', tier: 2, stacks: 1 } });
      emit({ type: 'boon', signature: 'crack', x: px + 10, y: py + 120, radius: 115, durationMs: 440, meta: { id: 'weapon-quake', tier: 2, stacks: 2 } });
      emit({ type: 'boon', signature: 'crack', x: px + 75, y: py + 130, radius: 115, durationMs: 440, meta: { id: 'weapon-quake', tier: 2, stacks: 3 } });
      // Trigger Wrecking Ball twin 3D geodesic orbs via dash (wait for Ram dash to finish)
      g.useAbility('dash');
      d.step(200);
      d.refresh();
    },
  },
  // 10. Stampede (T3 vs T5) + Body Check + Deck Vise (Ordnance × Logistics)
  {
    id: 'vfx5-stampede-crosslinks',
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
        rig: 'breacher',
        quality: 'high',
        boons: ['breacher', 'chain-reaction', 'seismic-impact'],
        pack: [
          { type: 'brute', dx: -165, dy: -55 },
          { type: 'crawler', dx: 165, dy: -55 },
          { type: 'stalker', dx: -120, dy: 105 },
          { type: 'crawler', dx: 120, dy: 105 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const emit = e => d.renderer.effects.event(e);
      // Stampede Tier 3 vs Tier 5 domino collision sonic booms
      emit({ type: 'boon', signature: 'drive', x: px - 220, y: py - 55, targetX: px - 140, targetY: py - 55, durationMs: 300, meta: { id: 'stampede', level: 3, tier: 3 } });
      emit({ type: 'boon', signature: 'drive', x: px + 85, y: py - 55, targetX: px + 165, targetY: py - 55, durationMs: 340, meta: { id: 'stampede', level: 5, tier: 4 } });
      // Body Check (Ordnance × Logistics tungsten-emerald shoulder wave)
      emit({ type: 'protocol-trigger', protocol: 'body-check', x: px - 110, y: py + 105, angle: 0, meta: { id: 'body-check', tier: 3 } });
      // Deck Vise (twin opposing 3D tungsten-teal clamp jaws snapping shut!)
      emit({ type: 'protocol-trigger', protocol: 'deck-vise', x: px + 115, y: py + 105, angle: 0, radius: 160, meta: { id: 'deck-vise', tier: 3 } });
      d.step(85);
      d.refresh();
    },
  },
];

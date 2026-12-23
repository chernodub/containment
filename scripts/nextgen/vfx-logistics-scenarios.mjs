/**
 * Milestone 6 (PR #6): Logistics, Edition 18 Stations, Berth 13 Specializations
 * & Full-Build Escalation AAA VFX showcase scenarios.
 * Covers neutral evade + 4 augments, 5 Logistics supports (Form A & B), 3 Station tools,
 * all 13 live Edition 18 station links, 5 weapon specializations, and Tier-3 escalation.
 */

export const VFX_LOGISTICS_SCENARIOS = [
  // 1. Neutral evade + 4 Logistics slot augments (verifies evade + impact-thruster bug fix!)
  {
    id: 'vfx6-evade-augments',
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
        boons: ['reserve-thruster', 'impact-thruster', 'blitz-reset', 'gravity-anchor'],
        pack: [
          { type: 'crawler', dx: -130, dy: -60 },
          { type: 'stalker', dx: 130, dy: -50 },
          { type: 'spitter', dx: 110, dy: 90 },
          { type: 'brute', dx: -95, dy: 95 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const boons = d.renderer.effects.boons;
      boons.event({ type: 'boon', boon: 'impact', x: px - 150, y: py - 70, angle: 0.4, meta: { id: 'reserve-thruster', tier: 1 } });
      boons.event({ type: 'boon', boon: 'impact', x: px + 145, y: py - 35, radius: 135, angle: 0, meta: { id: 'impact-thruster', tier: 2 } });
      boons.event({ type: 'boon', boon: 'impact', x: px, y: py, durationMs: 1800, meta: { id: 'blitz-reset', tier: 2, stacks: 1 } });
      boons.event({ type: 'boon', boon: 'charge', x: px - 110, y: py + 95, radius: 190, meta: { id: 'gravity-anchor', tier: 2, stacks: 3 } });
      boons.event({ type: 'boon', boon: 'charge', x: px - 210, y: py + 150, targetX: px - 110, targetY: py + 95, meta: { id: 'gravity-anchor', tier: 1 } });
      boons.event({ type: 'boon', boon: 'charge', x: px - 25, y: py + 165, targetX: px - 110, targetY: py + 95, meta: { id: 'gravity-anchor', tier: 1 } });
      d.renderer.interimAbilities.event({
        phase: 'dash-start', ability: 'evade', slot: 'dash', rig: 'breacher', element: 'kinetic',
        angle: 0, reserve: true, targetX: px + 130, targetY: py,
      }, px, py);
      d.step(80);
      d.refresh();
    },
  },
  // 2. All 5 Logistics Supports — Form A
  {
    id: 'vfx6-supports-form-a',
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
        boons: ['breach-harvest', 'phase-drain', 'adrenaline-surge', 'shock-absorber', 'piercing-rounds'],
        pack: [
          { type: 'crawler', dx: -165, dy: -55 },
          { type: 'stalker', dx: -135, dy: 90 },
          { type: 'spitter', dx: 155, dy: -65 },
          { type: 'brute', dx: 170, dy: 80 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const boons = d.renderer.effects.boons;
      boons.event({ type: 'boon', boon: 'leech', x: px - 165, y: py - 55, targetX: px, targetY: py, healthRestore: true, meta: { id: 'breach-harvest', form: 'a', tier: 2 } });
      boons.event({ type: 'boon', boon: 'shield', x: px - 135, y: py + 90, targetX: px, targetY: py, healthRestore: false, victims: [{ x: px - 135, y: py + 90 }, { x: px - 75, y: py + 130 }], meta: { id: 'phase-drain', form: 'a', tier: 2 } });
      boons.event({ type: 'boon', boon: 'overload', x: px, y: py, targetX: px + 155, targetY: py - 65, meta: { id: 'adrenaline-surge', form: 'a', tier: 2 } });
      boons.event({ type: 'boon', boon: 'shield', x: px, y: py, angle: 0.45, radius: 175, meta: { id: 'shock-absorber', form: 'a', tier: 2 } });
      boons.event({ type: 'boon', boon: 'impact', x: px + 80, y: py + 35, targetX: px + 195, targetY: py + 95, angle: 0.48, meta: { id: 'piercing-rounds', form: 'a', tier: 2 } });
      d.step(80);
      d.refresh();
    },
  },
  // 3. All 5 Logistics Supports — Form B (verifies zero floating pauldrons + Cross Bore X-flash!)
  {
    id: 'vfx6-supports-form-b',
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
        boons: ['breach-harvest', 'phase-drain', 'adrenaline-surge', 'shock-absorber', 'piercing-rounds'],
        pack: [
          { type: 'crawler', dx: -155, dy: -65 },
          { type: 'stalker', dx: 145, dy: -65 },
          { type: 'brute', dx: 155, dy: 90 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const boons = d.renderer.effects.boons;
      boons.event({ type: 'boon', boon: 'leech', x: px - 155, y: py - 65, healthRestore: true, meta: { id: 'breach-harvest', form: 'b', tier: 2 } });
      boons.event({ type: 'boon', boon: 'leech', x: px - 125, y: py + 115, targetX: px, targetY: py, healthRestore: true, meta: { id: 'phase-drain', form: 'b', tier: 2 } });
      boons.event({ type: 'boon', boon: 'overload', x: px, y: py, targetX: px + 145, targetY: py - 65, meta: { id: 'adrenaline-surge', form: 'b', tier: 2 } });
      boons.event({ type: 'boon', boon: 'shield', x: px + 155, y: py + 90, radius: 110, meta: { id: 'shock-absorber', form: 'b', tier: 2 } });
      boons.event({ type: 'boon', boon: 'impact', x: px + 145, y: py - 65, angle: 0.3, meta: { id: 'piercing-rounds', form: 'b', tier: 2 } });
      d.step(80);
      d.refresh();
    },
  },
  // 4. All 3 Station Tools (lookdev-synergy-escalation.png comparison!)
  {
    id: 'vfx6-station-tools',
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
        boons: ['breach-harvest'],
        pack: [
          { type: 'crawler', dx: 155, dy: -55 },
          { type: 'stalker', dx: -145, dy: 75 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const boons = d.renderer.effects.boons;
      boons.event({ type: 'boon', boon: 'impact', x: px, y: py, targetX: px + 155, targetY: py - 55, meta: { id: 'spotter-sight', form: 'b', tier: 2 } });
      boons.event({ type: 'boon', boon: 'shield', x: px - 140, y: py - 55, targetX: px - 45, targetY: py + 15, radius: 80, meta: { id: 'return-pad', tier: 2 } });
      boons.event({ type: 'boon', boon: 'shield', x: px + 65, y: py + 115, targetX: px + 145, targetY: py + 145, angle: 0.35, radius: 85, meta: { id: 'survey-post', tier: 2 } });
      d.step(80);
      d.refresh();
    },
  },
  // 5. All 5 Live Gunnery Links
  {
    id: 'vfx6-gunnery-links',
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
        boons: ['cryogenic', 'incendiary', 'arc-filament'],
        pack: [
          { type: 'crawler', dx: -180, dy: -90 },
          { type: 'stalker', dx: 175, dy: -85 },
          { type: 'spitter', dx: -140, dy: 110 },
          { type: 'brute', dx: 165, dy: 105 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const boons = d.renderer.effects.boons;
      boons.event({ type: 'boon', boon: 'frost', x: px - 190, y: py - 95, targetX: px - 25, targetY: py - 70, meta: { id: 'ice-stitch', tier: 2 } });
      boons.event({ type: 'boon', boon: 'impact', x: px + 40, y: py - 90, targetX: px + 195, targetY: py - 65, meta: { id: 'bank-warrant', tier: 2 } });
      boons.event({ type: 'boon', boon: 'burn', x: px - 175, y: py + 85, targetX: px - 30, targetY: py + 115, meta: { id: 'pilot-light', tier: 2 } });
      boons.event({ type: 'boon', boon: 'arc', x: px + 60, y: py + 60, targetX: px + 190, targetY: py + 120, meta: { id: 'switchyard', tier: 2 } });
      boons.event({ type: 'boon', boon: 'impact', x: px + 165, y: py + 15, targetX: px + 15, targetY: py + 15, meta: { id: 'return-round', tier: 2 } });
      d.step(80);
      d.refresh();
    },
  },
  // 6. All 8 Live Flight Deck & Fieldworks Edition 18 Links!
  {
    id: 'vfx6-deck-field-links',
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
        boons: ['incendiary', 'cryogenic', 'arc-filament', 'breacher'],
        pack: [
          { type: 'crawler', dx: -175, dy: -85 },
          { type: 'stalker', dx: 165, dy: -90 },
          { type: 'spitter', dx: -155, dy: 95 },
          { type: 'brute', dx: 175, dy: 95 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const boons = d.renderer.effects.boons;
      boons.event({ type: 'boon', boon: 'frost', x: px - 235, y: py - 125, targetX: px - 85, targetY: py - 95, victims: [{ x: px - 175, y: py - 110 }], meta: { id: 'cold-crossing', tier: 3 } });
      boons.event({ type: 'boon', boon: 'combustion', x: px + 145, y: py - 125, targetX: px + 260, targetY: py - 125, radius: 160, meta: { id: 'firebreak', tier: 3 } });
      boons.event({ type: 'boon', boon: 'impact', x: px - 245, y: py + 5, targetX: px - 105, targetY: py + 5, meta: { id: 'rebound', tier: 3 } });
      boons.event({ type: 'boon', boon: 'arc', x: px + 90, y: py - 5, targetX: px + 255, targetY: py - 5, meta: { id: 'loop-current', tier: 3 } });
      boons.event({ type: 'boon', boon: 'combustion', x: px - 220, y: py + 125, targetX: px - 95, targetY: py + 145, radius: 140, meta: { id: 'kiln-door', tier: 3 } });
      boons.event({ type: 'boon', boon: 'impact', x: px + 15, y: py + 135, radius: 135, meta: { id: 'pile-driver', tier: 3 } });
      boons.event({ type: 'boon', boon: 'frost', x: px + 195, y: py + 125, radius: 110, meta: { id: 'cold-storage', tier: 3 } });
      boons.event({ type: 'boon', boon: 'arc', x: px + 135, y: py + 55, targetX: px + 255, targetY: py + 75, meta: { id: 'ground-wire', tier: 3 } });
      d.step(80);
      d.refresh();
    },
  },
  // 7. All 5 Berth 13 Weapon Specializations
  {
    id: 'vfx6-specializations',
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
        boons: [],
        pack: [
          { type: 'crawler', dx: 165, dy: -80 },
          { type: 'stalker', dx: 175, dy: 0 },
          { type: 'brute', dx: 165, dy: 85 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      d.renderer.effects.event({ type: 'hit', x: px + 165, y: py - 80, angle: 0, weapon: 'pistol', contact: 'damage', damage: 45, spec: 'deadeye', targetId: 1 });
      d.renderer.effects.event({ type: 'hit', x: px + 175, y: py, angle: 0, weapon: 'rifle', contact: 'damage', damage: 60, spec: 'fifth-rail', targetId: 2 });
      d.renderer.effects.event({ type: 'hit', x: px + 120, y: py + 55, angle: 0.25, weapon: 'shotgun', contact: 'damage', damage: 35, spec: 'twin-feed', pellets: 4 });
      d.renderer.effects.event({ type: 'hit', x: px + 165, y: py + 85, angle: 0.4, weapon: 'plasma', contact: 'damage', damage: 55, spec: 'redline', heatFraction: 0.92 });
      d.renderer.effects.event({ type: 'explosion', x: px - 125, y: py, radius: 110, weapon: 'rocket', elements: [], spec: 'fast-fuse' });
      d.step(60);
      d.refresh();
    },
  },
  // 8. Tier-3 Full-Build Escalation next to hostile red-orange telegraph + acid pool!
  {
    id: 'vfx6-build-escalation',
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
        boons: [
          'incendiary', 'scavenger', 'combustion', 'volatile-remains', 'fragmentation', 'firestorm',
          'breach-harvest', 'phase-drain', 'adrenaline-surge',
        ],
        pack: [
          { type: 'brute', dx: 185, dy: -20 },
          { type: 'spitter', dx: -165, dy: 40 },
          { type: 'crawler', dx: 135, dy: 95 },
        ],
        preStepMs: 140,
      });
      const px = g.player.x, py = g.player.y;
      d.renderer.effects.event({ type: 'acid', x: px - 165, y: py + 40, radius: 95 });
      d.renderer.effects.event({ type: 'enemy-warning', id: 99, family: 'brute', x: px + 165, y: py - 20, angle: Math.PI, durationMs: 900, meleeShape: { kind: 'cone', range: 130, halfAngle: 0.7 } });
      d.step(140);
      d.refresh();
    },
  },
  // 9. Low-tier degradation check
  {
    id: 'vfx6-low-calm',
    diagnosticOnly: true,
    vfxReview: true,
    burst: false,
    state: 'playing',
    room: 'awakening-bay',
    setup: async () => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.stagePerkVfx({
        room: 'awakening-bay',
        rig: 'cryo',
        quality: 'low',
        boons: ['breach-harvest', 'shock-absorber', 'impact-thruster', 'cryogenic', 'shattershot'],
        pack: [
          { type: 'crawler', dx: 145, dy: -55 },
          { type: 'stalker', dx: -145, dy: 65 },
        ],
        preStepMs: 120,
      });
      const px = g.player.x, py = g.player.y;
      const boons = d.renderer.effects.boons;
      boons.event({ type: 'boon', boon: 'shield', x: px - 140, y: py - 55, targetX: px - 45, targetY: py + 15, radius: 80, meta: { id: 'return-pad', tier: 2 } });
      boons.event({ type: 'boon', boon: 'impact', x: px + 125, y: py - 30, radius: 135, meta: { id: 'impact-thruster', tier: 2 } });
      boons.event({ type: 'boon', boon: 'frost', x: px - 180, y: py + 95, targetX: px + 40, targetY: py + 95, meta: { id: 'cold-crossing', tier: 3 } });
      d.step(80);
      d.refresh();
    },
  },
];

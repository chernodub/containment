/**
 * Clean-slate GKIP VfxEngine foundation showcase scenarios.
 * All scenarios set `vfxReview: true` so capture.mjs writes crisp 480x270 box-filtered thumbnails.
 */

function makeStampGalleryScenario(id, quality) {
  return {
    id,
    diagnosticOnly: true,
    vfxReview: true,
    burst: true,
    state: 'playing',
    room: 'freight-hold',
    setupArgument: { quality },
    setup: async ({ quality }) => {
      const d = window.__containmentDebug;
      const g = d.game;
      await d.gotoRoom('freight-hold', { rig: 'arc', seed: 1729 });
      await d.renderer.setQuality(quality);
      const vfx = d.renderer.effects.vfx;
      vfx.clear();
      const px = g.player.x / 32;
      const pz = g.player.y / 32;
      const palettes = ['pyro', 'cryo', 'arc', 'breacher', 'logistics', 'vitality', 'hostileAcid', 'hostileStrike'];
      for (let i = 0; i < 14; i++) {
        const col = i % 5;
        const row = Math.floor(i / 5);
        vfx.stamps.spawn({
          kind: i,
          palette: palettes[i % palettes.length],
          x: px + (col - 2) * 2.2,
          y: i === 2 || i === 5 || i === 6 || i === 9 || i === 10 || i === 11 || i === 13 ? 0.032 : 0.85,
          z: pz - 3.6 + row * 2.4,
          scale0: 1.15,
          scale1: 1.35,
          life: 4.0,
          orient: i === 2 || i === 5 || i === 6 || i === 9 || i === 10 || i === 11 || i === 13 ? 1 : 0,
        });
      }
      vfx.update(0.05, d.renderer.camera);
      d.refresh();
    },
  };
}

export const VFX_FOUNDATION_SCENARIOS = [
  makeStampGalleryScenario('vfx-gkip-stamps-high', 'high'),
  makeStampGalleryScenario('vfx-gkip-stamps-low', 'low'),
];

#!/usr/bin/env node
// Shift-left 60fps motion verification harness for Containment's GKIP VfxEngine.
// Diagnostic tool (not a test suite or CI gate).
//
// Usage:
//   node scripts/nextgen/vfx-motion.mjs --label=pr1-core \
//     --clips=core-weapon-fire,core-dash-burst,core-combat-live [--quality=high|low]
//
// Outputs under artifacts/nextgen/vfx-motion/<label>/:
//   <clip>-strip.png       (1600x900 4x3 labeled contact sheet across 4-beat lifecycle)
//   <clip>-peak.png        (1920x1080 native peak frame)
//   <clip>-peak.thumb.png  (480x270 box-filtered readability thumbnail)
//   <clip>.webm            (real-time animated WebM clip)
//   manifest.json          (summary, counts, errors)
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, rename, writeFile, stat } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { existsSync, unlinkSync, readdirSync } from 'node:fs';
import { samplePng } from './png.mjs';

const options = Object.fromEntries(
  process.argv.slice(2).map(arg => {
    const [k, ...v] = arg.replace(/^--/, '').split('=');
    return [k, v.length ? v.join('=') : 'true'];
  }),
);

const distRoot = resolve(options['dist-dir'] ?? 'dist');
const label = options.label ?? 'vfx-motion';
const quality = (options.quality ?? 'high').toLowerCase() === 'low' ? 'low' : 'high';
const room = options.room ?? 'freight-hold';
const seed = Number(options.seed ?? 1729);
const clips = (options.clips ?? 'core-weapon-fire,core-dash-burst,core-combat-live').split(',').filter(Boolean);
const outDir = resolve(options.out ?? `artifacts/nextgen/vfx-motion/${label}`);

const FRAME_TIMES_MS = [0, 33, 66, 100, 133, 166, 200, 250, 300, 366, 433, 500];
const SLICE_RIG_MAP = {
  'slice-pyro-hero': 'pyro',
  'slice-cryo-hero': 'cryo',
  'slice-arc-hero': 'arc',
  'slice-ordnance-hero': 'breacher',
  'slice-logistics-stations': 'breacher',
  'slice-full-combat-reel': 'pyro',
};
const WIDTH = 1920;
const HEIGHT = 1080;
const STRIP_W = 1600;
const STRIP_H = 900;
const THUMB_W = 480;
const THUMB_H = 270;

await stat(resolve(distRoot, 'index.html'));
await mkdir(outDir, { recursive: true });

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ktx2': 'image/ktx2',
  '.webp': 'image/webp',
};

const server = createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = resolve(distRoot, pathname.slice('/containment/'.length) || 'index.html');
  if (!pathname.startsWith('/containment/') || !file.startsWith(distRoot + '/')) return res.writeHead(404).end();
  const asset = await readFile(file).catch(() => null);
  if (!asset) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' }).end(asset);
});

await new Promise((ok, fail) => {
  server.once('error', fail);
  server.listen(0, '127.0.0.1', ok);
});

function findFfmpeg() {
  if (options.ffmpeg) return options.ffmpeg;
  const root = resolve(homedir(), 'Library/Caches/ms-playwright');
  if (!existsSync(root)) return null;
  for (const dir of readdirSync(root).filter(d => d.startsWith('ffmpeg')).sort().reverse()) {
    for (const name of ['ffmpeg-mac', 'ffmpeg-linux', 'ffmpeg']) {
      const file = resolve(root, dir, name);
      if (existsSync(file)) return file;
    }
  }
  return null;
}

const ffmpeg = findFfmpeg();
console.log(`[vfx-motion] label=${label} quality=${quality} room=${room} clips=${clips.join(',')} ffmpeg=${ffmpeg ?? 'none'}`);

const browser = await chromium.launch({
  channel: 'chromium',
  headless: options.headed !== 'true',
  args: ['--no-sandbox', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
});

/** Stitch 12 base64 PNGs into a crisp 4x3 1600x900 labeled strip + 480x270 thumbnail inside Chromium. */
async function buildStripAndThumb(page, frames, peakPngBuffer, clipName) {
  const frameUrls = frames.map(f => ({
    url: `data:image/png;base64,${f.png.toString('base64')}`,
    label: f.label,
  }));
  const peakUrl = `data:image/png;base64,${peakPngBuffer.toString('base64')}`;

  const result = await page.evaluate(async ({ frameUrls, peakUrl, clipName, stripW, stripH, thumbW, thumbH }) => {
    const loadImg = src => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

    // 4x3 contact sheet
    const canvas = document.createElement('canvas');
    canvas.width = stripW;
    canvas.height = stripH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, 0, stripW, stripH);
    const cols = 4, rows = 3;
    const cellW = Math.floor(stripW / cols);
    const cellH = Math.floor(stripH / rows);
    for (let i = 0; i < Math.min(12, frameUrls.length); i++) {
      const img = await loadImg(frameUrls[i].url);
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = col * cellW;
      const y = row * cellH;
      ctx.drawImage(img, x, y, cellW, cellH);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
      // Dark legible timestamp badge
      ctx.fillStyle = 'rgba(8,10,16,0.82)';
      ctx.fillRect(x + 6, y + 6, cellW - 12, 22);
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#f2f7ff';
      ctx.fillText(`${clipName} · ${frameUrls[i].label}`, x + 12, y + 21);
    }

    // 480x270 box-filtered readability thumbnail (two-stage crisp downscale)
    const peakImg = await loadImg(peakUrl);
    const mid = document.createElement('canvas');
    mid.width = thumbW * 2;
    mid.height = thumbH * 2;
    const mctx = mid.getContext('2d');
    mctx.imageSmoothingEnabled = true;
    mctx.imageSmoothingQuality = 'high';
    mctx.drawImage(peakImg, 0, 0, mid.width, mid.height);

    const thumb = document.createElement('canvas');
    thumb.width = thumbW;
    thumb.height = thumbH;
    const tctx = thumb.getContext('2d');
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(mid, 0, 0, thumbW, thumbH);

    return {
      strip: canvas.toDataURL('image/png').split(',')[1],
      thumb: thumb.toDataURL('image/png').split(',')[1],
    };
  }, { frameUrls, peakUrl, clipName, stripW: STRIP_W, stripH: STRIP_H, thumbW: THUMB_W, thumbH: THUMB_H });

  return {
    strip: Buffer.from(result.strip, 'base64'),
    thumb: Buffer.from(result.thumb, 'base64'),
  };
}

/** Triggers a deterministic clip beat in the live page. */
async function triggerClip(page, clip) {
  return page.evaluate(({ clip }) => {
    const d = window.__containmentDebug;
    const g = d.game;
    const r = d.renderer;
    const vfx = r.effects.vfx;
    const ab = r.interimAbilities;
    const px = g.player.x / 32;
    const pz = g.player.y / 32;
    const liveEnemies = (g.enemies?.snapshot?.enemies ?? []).filter(e => e.health > 0);
    const enemyTargets = (count) => {
      if (liveEnemies.length >= count) {
        return liveEnemies.slice(0, count).map(e => ({ x: e.x, y: e.y }));
      }
      const out = liveEnemies.map(e => ({ x: e.x, y: e.y }));
      for (let i = out.length; i < count; i++) {
        const a = (i / count) * Math.PI * 2 - 0.5;
        const dist = 2.6 + (i % 3) * 1.45;
        out.push({ x: (px + Math.cos(a) * dist) * 32, y: (pz + Math.sin(a) * dist) * 32 });
      }
      return out;
    };

    if (clip === 'slice-weapons-explosions') {
      vfx.clear();
      // Shift south into open freight-hold deck so every weapon lane reads cleanly off the parked truck!
      const ox = px - 1.2, oz = pz + 3.2;
      const lanes = [
        { dz: -2.0, id: 'pistol',  pal: 'ballistic', power: 0.85, crit: true,  smoke: false },
        { dz: -1.0, id: 'rifle',   pal: 'ballistic', power: 1.05, crit: false, smoke: false },
        { dz:  0.0, id: 'shotgun', pal: 'pyro',      power: 1.38, crit: false, smoke: true  },
        { dz:  1.0, id: 'plasma',  pal: 'plasma',    power: 1.05, crit: false, smoke: false },
        { dz:  2.0, id: 'rocket',  pal: 'pyro',      power: 1.48, crit: false, smoke: true  },
      ];
      for (const lane of lanes) {
        const mx = ox + 0.6, mz = oz + lane.dz;
        const tx = ox + 6.4, tz = oz + lane.dz;
        vfx.emitMuzzle(mx, 1.0, mz, 0, lane.pal, lane.power, lane.id !== 'plasma' && lane.id !== 'rocket', 12, lane.id);
        if (lane.id === 'shotgun') {
          for (let p = -2; p <= 2; p++) {
            vfx.emitTracer(mx + 0.35, 1.0, mz, tx, 0.92, tz + p * 0.24, lane.pal, 0.068, 0.11);
          }
        } else {
          vfx.emitTracer(mx + 0.35, 1.0, mz, tx, 0.92, tz, lane.pal, lane.id === 'pistol' ? 0.055 : lane.id === 'rocket' ? 0.16 : 0.10, 0.11);
        }
        if (lane.id === 'rocket') {
          vfx.emitExplosion(tx, 0.52, tz, 2.2, 0, 'pyro', { decal: true, chunks: true, distortion: true, flameLicks: 5 });
        } else if (lane.id === 'rifle') {
          vfx.emitArmorDeflect(tx, 0.92, tz, 0);
        } else {
          vfx.emitImpact(tx, 0.92, tz, 0, lane.pal, lane.id === 'shotgun', lane.smoke);
          if (lane.crit) vfx.emitCritAccent(tx, 0.95, tz, 0, 'ballistic');
        }
      }
      // Wall slam + hostile acid contrast on clean open left/right bay floor
      vfx.emitWallSlam(ox - 2.4, 0.82, oz + 0.4, 1, 0, true);
      vfx.emitExplosion(ox + 9.2, 0.45, oz - 0.8, 1.5, 1.8, 'hostileAcid', { decal: true, chunks: false, distortion: false });
      return { counts: vfx.counts };
    }

    if (clip === 'slice-pyro-hero') {
      vfx.clear();
      const targets = enemyTargets(5);
      // Afterburn dash trail
      ab.event({ phase: 'dash-start', ability: 'afterburn', slot: 'dash', rig: 'pyro', element: 'pyro', angle: -0.25, targetX: (px + 2.2) * 32, targetY: (pz - 0.55) * 32 }, (px - 2.4) * 32, (pz + 0.6) * 32);
      // Flashfire sweeping 70° Bezier flame-whip cone along aim angle
      ab.event({ phase: 'impact', ability: 'flashfire', slot: 'tactical', rig: 'pyro', element: 'pyro', angle: 0.12, length: 185, arcRadians: 1.24, targets }, px * 32, pz * 32);
      // Napalm Charge impact + burning pool rim
      ab.event({ phase: 'impact', ability: 'napalm-charge', slot: 'power', rig: 'pyro', element: 'pyro', angle: 0.4, radius: 78 }, (px + 4.2) * 32, (pz + 2.2) * 32);
      // Meltdown 3D flame_spike crown on clean open deck
      ab.event({ phase: 'burst', ability: 'meltdown', slot: 'overdrive', rig: 'pyro', element: 'pyro', radius: 96, transformation: 'meltdown-core' }, (px - 3.2) * 32, (pz + 1.6) * 32);
      return { counts: vfx.counts };
    }

    if (clip === 'slice-cryo-hero') {
      vfx.clear();
      const targets = enemyTargets(5);
      // Frost trail dash + hexagonal strip
      ab.event({ phase: 'dash-start', ability: 'frost-trail', slot: 'dash', rig: 'cryo', element: 'cryo', augment: 'ice-road', angle: -0.15, targetX: (px + 2.4) * 32, targetY: (pz - 0.4) * 32 }, (px - 2.4) * 32, (pz + 0.3) * 32);
      // Cryo Nova ring of 3D faceted crystal_spires with overshoot thrust
      ab.event({ phase: 'impact', ability: 'cryo-nova', slot: 'tactical', rig: 'cryo', element: 'cryo', radius: 105, targets }, px * 32, pz * 32);
      // Glacier standing 3D crystal wall on clean open deck
      ab.event({ phase: 'impact', ability: 'glacier', slot: 'power', rig: 'cryo', element: 'cryo', angle: 0.3, length: 118 }, (px + 4.8) * 32, (pz + 1.6) * 32);
      // Secondary glacier shatter spray of tumbling 3D ice_shards
      ab.event({ phase: 'burst', ability: 'glacier', slot: 'power', rig: 'cryo', element: 'cryo', angle: -0.6, length: 96 }, (px - 2.8) * 32, (pz + 2.4) * 32);
      // Whiteout blizzard swirl
      ab.event({ phase: 'tick', ability: 'whiteout', slot: 'overdrive', rig: 'cryo', element: 'cryo', radius: 120 }, (px + 1.2) * 32, (pz + 2.2) * 32);
      return { counts: vfx.counts };
    }

    if (clip === 'slice-arc-hero') {
      vfx.clear();
      const targets = enemyTargets(6);
      // Static-step dash + arrival chain
      ab.event({ phase: 'dash-start', ability: 'static-step', slot: 'dash', rig: 'arc', element: 'arc', angle: 0, targetX: (px + 0.6) * 32, targetY: (pz + 0.2) * 32, targets: targets.slice(0, 2) }, (px - 3.2) * 32, (pz + 0.8) * 32);
      // Overload 6-target animated stepped 24Hz chain
      ab.event({ phase: 'impact', ability: 'overload', slot: 'tactical', rig: 'arc', element: 'arc', targets }, px * 32, pz * 32);
      // Tesla Pylon 3D coil + live link beam on clean open deck
      const pyX = px + 4.2, pyZ = pz + 1.2;
      ab.event({ phase: 'cast', ability: 'tesla-pylon', slot: 'power', rig: 'arc', element: 'arc', radius: 96 }, pyX * 32, pyZ * 32);
      ab.event({ phase: 'link', ability: 'tesla-pylon', slot: 'power', rig: 'arc', element: 'arc', targetX: px * 32, targetY: pz * 32 }, pyX * 32, pyZ * 32);
      // Overclock time-dilation shockring
      ab.event({ phase: 'cast', ability: 'overclock', slot: 'overdrive', rig: 'arc', element: 'arc', radius: 112 }, px * 32, pz * 32);
      return { counts: vfx.counts };
    }

    if (clip === 'slice-logistics-stations') {
      vfx.clear();
      const boons = r.effects.boons;
      const fx = r.effects;
      // Logistics shield/heal + 3D tactical_beacon
      boons.event({ type: 'boon', boon: 'leech', x: (px - 2.6) * 32, y: (pz - 0.8) * 32, targetX: px * 32, targetY: pz * 32, healthRestore: true, meta: { id: 'breach-harvest', form: 'a', tier: 2 } });
      boons.event({ type: 'boon', boon: 'shield', x: (px - 0.8) * 32, y: (pz + 1.8) * 32, radius: 72, meta: { id: 'shock-absorber', form: 'a', tier: 2 } });
      // Edition 18 Station Tools & Gunnery links
      boons.event({ type: 'boon', boon: 'impact', x: px * 32, y: pz * 32, targetX: (px + 3.6) * 32, targetY: (pz - 1.4) * 32, meta: { id: 'spotter-sight', form: 'b', tier: 2 } });
      boons.event({ type: 'boon', boon: 'frost', x: (px - 3.8) * 32, y: (pz + 1.4) * 32, targetX: (px - 1.2) * 32, targetY: (pz + 2.2) * 32, meta: { id: 'ice-stitch', tier: 2 } });
      boons.event({ type: 'boon', boon: 'shield', x: (px + 2.6) * 32, y: (pz + 2.2) * 32, targetX: (px + 4.4) * 32, targetY: (pz + 1.6) * 32, radius: 78, meta: { id: 'survey-post', tier: 2 } });
      // Berth 13 Specializations
      fx.event({ type: 'hit', x: (px + 4.8) * 32, y: (pz - 0.4) * 32, angle: 0, weapon: 'pistol', contact: 'damage', damage: 45, spec: 'deadeye', targetId: 1 });
      fx.event({ type: 'hit', x: (px + 5.2) * 32, y: (pz + 0.6) * 32, angle: 0, weapon: 'rifle', contact: 'damage', damage: 60, spec: 'fifth-rail', targetId: 2 });
      fx.event({ type: 'hit', x: (px + 3.8) * 32, y: (pz + 0.8) * 32, angle: 0.3, weapon: 'plasma', contact: 'damage', damage: 55, spec: 'redline', heatFraction: 0.92 });
      // Signature Legends showcase: Sun, Well, Thunder, Meteor
      boons.evolution.signature('sun', (px - 4.4) * 32, (pz - 1.2) * 32, 72, 2000);
      boons.evolution.signature('well', (px - 1.8) * 32, (pz + 3.4) * 32, 82, 2000);
      boons.evolution.signature('thunder', (px + 2.2) * 32, (pz - 2.6) * 32, 76, 400);
      boons.evolution.signature('meteor', (px + 4.6) * 32, (pz - 2.4) * 32, 78, 80);
      return { counts: vfx.counts };
    }

    if (clip === 'slice-ordnance-hero') {
      vfx.clear();
      // Ram heavy 3D shock_cone prow dash
      ab.event({ phase: 'dash-start', ability: 'ram', slot: 'dash', rig: 'breacher', element: 'kinetic', angle: 0.08, targetX: (px + 2.8) * 32, targetY: (pz + 0.2) * 32 }, (px - 2.6) * 32, pz * 32);
      // Seismic Slam crater + tumbling 3D rock_chunks + outer comic smoke
      ab.event({ phase: 'burst', ability: 'seismic-slam', slot: 'tactical', rig: 'breacher', element: 'kinetic', radius: 112, angle: 0.2 }, (px - 0.8) * 32, (pz + 2.1) * 32);
      // Bulwark 3D barricade on open east deck (clear of cargo truck!)
      ab.event({ phase: 'impact', ability: 'bulwark', slot: 'power', rig: 'breacher', element: 'kinetic', angle: 0.2, length: 120, transformation: 'reinforced-bulwark' }, (px + 4.4) * 32, (pz + 2.8) * 32);
      // Colossal Railbreaker room-spanning multi-layer lance
      ab.event({ phase: 'burst', ability: 'railbreaker', slot: 'overdrive', rig: 'breacher', element: 'kinetic', angle: 0.05, length: 440, width: 48 }, (px - 1.5) * 32, (pz - 0.2) * 32);
      return { counts: vfx.counts };
    }

    if (clip === 'core-weapon-fire') {
      // Clear lingering effects, stage rifle/shotgun/plasma firing lane with crisp impacts
      vfx.clear();
      const lanes = [
        { dz: -1.4, pal: 'ballistic', power: 1.05, heavy: false, label: 'rifle' },
        { dz: 0.0,  pal: 'pyro',      power: 1.38, heavy: true,  label: 'shotgun' },
        { dz: 1.4,  pal: 'plasma',    power: 1.15, heavy: false, label: 'plasma' },
      ];
      for (const lane of lanes) {
        const mx = px + 0.85, mz = pz + lane.dz;
        const tx = px + 5.6,  tz = pz + lane.dz;
        vfx.emitMuzzle(mx, 1.05, mz, 0, lane.pal, lane.power, lane.label !== 'plasma', 14);
        vfx.emitTracer(mx + 0.4, 1.05, mz, tx, 0.98, tz, lane.pal, lane.heavy ? 0.14 : 0.10, 0.12);
        vfx.emitImpact(tx, 0.92, tz, 0, lane.pal, lane.heavy, lane.heavy);
      }
      // Also push one crisp hostile acid contrast burst off to the far flank
      vfx.emitImpact(px + 3.2, 0.65, pz - 3.0, 2.2, 'hostileAcid', false, false);
      return { counts: vfx.counts };
    }

    if (clip === 'core-dash-burst') {
      vfx.clear();
      const sx = px - 1.6, sz = pz + 0.4;
      const ex = px + 3.6, ez = pz - 0.6;
      vfx.emitDash(sx, sz, ex, ez, 'cryo');
      // Secondary electric slipstream accent on second dash wave
      vfx.emitDash(sx - 0.4, sz - 1.8, ex - 0.6, ez - 2.4, 'arc');
      return { counts: vfx.counts };
    }

    // core-combat-live
    vfx.emitMuzzle(px + 0.8, 1.05, pz, 0.1, 'ballistic', 1.15, true, 12);
    vfx.emitTracer(px + 1.0, 1.05, pz, px + 5.2, 0.95, pz + 0.5, 'ballistic', 0.1, 0.1);
    vfx.emitImpact(px + 5.2, 0.95, pz + 0.5, 0.1, 'pyro', true, true);
    vfx.emitDash(px - 1.2, pz, px + 0.4, pz, 'cryo');
    return { counts: vfx.counts };
  }, { clip });
}

const manifest = { label, quality, room, seed, clips: [] };

try {
  for (const clip of clips) {
    console.log(`[vfx-motion] Capturing ${clip} (${quality})...`);
    const errors = [];
    const context = await browser.newContext({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
      recordVideo: { dir: outDir, size: { width: 1280, height: 720 } },
    });
    const recordStart = Date.now();
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(`pageerror: ${String(e)}`));
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(`http://127.0.0.1:${server.address().port}/containment/?debug=1&seed=${seed}`);
    await page.waitForFunction(() => !!window.__containmentDebug, undefined, { timeout: 60000 });
    const rigId = SLICE_RIG_MAP[clip] ?? 'arc';
    await page.evaluate(async ({ room, quality, seed, rigId }) => {
      const d = window.__containmentDebug;
      await d.gotoRoom(room, { rig: rigId, seed });
      d.invulnerable(true);
      await d.renderer.setQuality(quality);
    }, { room, quality, seed, rigId });

    // Wait until any async graphics-tier switch overlay (#room-loading) hides before capturing t=0ms
    await page.waitForFunction(() => {
      const el = document.getElementById('room-loading');
      return !el || el.hidden;
    }, undefined, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(180);
    // Let first frame settle cleanly
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

    const playStart = Date.now();
    const frames = [];
    let peakIdx = 2;
    let peakScore = -1;
    let peakPng = null;

    if (clip === 'core-combat-live' || clip === 'slice-full-combat-reel') {
      const isFull = clip === 'slice-full-combat-reel';
      await page.evaluate(() => {
        const d = window.__containmentDebug;
        d.realtime(true);
        d.setInput({ x: 0.25, y: -0.1, fire: true, autoAim: true, angle: null });
      });
      const totalMs = isFull ? 8000 : 5000;
      const sampleInterval = isFull ? 640 : 360;
      const t0 = Date.now();
      let nextSample = 0;
      let nextBurst = 0;
      while (frames.length < 12 || Date.now() - t0 < totalMs) {
        const elapsed = Date.now() - t0;
        if (elapsed >= nextBurst) {
          nextBurst += isFull ? 750 : 900;
          await page.evaluate(({ elapsed, isFull }) => {
            const d = window.__containmentDebug;
            const g = d.game;
            const vfx = d.renderer.effects.vfx;
            const boons = d.renderer.effects.boons;
            const ab = d.renderer.interimAbilities;
            const px = g.player.x / 32, pz = g.player.y / 32;
            const phase = Math.floor(elapsed / (isFull ? 750 : 900)) % (isFull ? 6 : 3);
            if (!isFull) {
              if (phase === 0) {
                vfx.emitDash(px - 1.2, pz, px + 1.8, pz - 0.5, 'cryo');
              } else if (phase === 1) {
                vfx.emitImpact(px + 3.8, 0.9, pz + 0.4, 0.2, 'pyro', true, true);
                vfx.emitImpact(px - 2.6, 0.7, pz + 2.2, 2.5, 'hostileAcid', false, false);
              } else {
                vfx.emitMuzzle(px + 0.7, 1.0, pz, -0.15, 'plasma', 1.25, false, 12);
                vfx.emitTracer(px + 0.9, 1.0, pz, px + 5.2, 0.95, pz - 0.7, 'plasma', 0.12, 0.11);
                vfx.emitImpact(px + 5.2, 0.95, pz - 0.7, -0.15, 'arc', true, false);
              }
            } else {
              if (phase === 0) {
                ab.event({ phase: 'impact', ability: 'flashfire', slot: 'tactical', rig: 'pyro', element: 'pyro', angle: 0.1, length: 170, arcRadians: 1.2 }, px * 32, pz * 32);
              } else if (phase === 1) {
                ab.event({ phase: 'impact', ability: 'cryo-nova', slot: 'tactical', rig: 'cryo', element: 'cryo', radius: 96 }, (px + 2.2) * 32, (pz + 0.8) * 32);
              } else if (phase === 2) {
                boons.evolution.signature('thunder', (px + 3.2) * 32, (pz - 1.2) * 32, 76, 400);
                vfx.emitImpact(px - 2.6, 0.7, pz + 2.0, 2.5, 'hostileAcid', false, false);
              } else if (phase === 3) {
                ab.event({ phase: 'burst', ability: 'seismic-slam', slot: 'tactical', rig: 'breacher', element: 'kinetic', radius: 105 }, (px - 1.2) * 32, (pz + 1.8) * 32);
              } else if (phase === 4) {
                boons.event({ type: 'boon', boon: 'leech', x: (px - 2.2) * 32, y: (pz - 0.8) * 32, targetX: px * 32, targetY: pz * 32, healthRestore: true, meta: { id: 'breach-harvest', form: 'a', tier: 2 } });
                boons.evolution.signature('sun', (px + 2.8) * 32, (pz + 1.8) * 32, 68, 1200);
              } else {
                vfx.emitExplosion(px + 3.8, 0.55, pz - 0.4, 2.2, 0, 'pyro', { decal: true, chunks: true, distortion: true });
                vfx.emitDash(px - 1.2, pz, px + 1.8, pz - 0.4, 'arc');
              }
            }
          }, { elapsed, isFull });
        }
        if (frames.length < 12 && elapsed >= nextSample) {
          nextSample = (frames.length + 1) * sampleInterval;
          const counts = await page.evaluate(() => window.__containmentDebug.renderer.effects.vfx.counts);
          const png = await page.screenshot({ animations: 'allow' });
          const score = counts.stamps * 2 + counts.ribbons * 2 + counts.particles;
          if (score > peakScore) {
            peakScore = score;
            peakIdx = frames.length;
            peakPng = png;
          }
          frames.push({
            png,
            label: `t=${Math.round(elapsed)}ms · S${counts.stamps}/R${counts.ribbons}/P${counts.particles}`,
            counts,
          });
        }
        if (Date.now() - t0 > totalMs + 2500) break;
        await page.waitForTimeout(25);
      }
      await page.evaluate(() => {
        const d = window.__containmentDebug;
        d.setInput({ x: 0, y: 0, fire: false, autoAim: false, angle: null });
        d.realtime(false);
      });
    } else {
      // Deterministic 12-frame stepped 4-beat lifecycle capture!
      await page.evaluate(() => window.__containmentDebug.realtime(false));
      await triggerClip(page, clip);

      let prevMs = 0;
      for (let i = 0; i < FRAME_TIMES_MS.length; i++) {
        const tMs = FRAME_TIMES_MS[i];
        const deltaSec = (tMs - prevMs) / 1000;
        prevMs = tMs;
        const counts = await page.evaluate(({ deltaSec, first }) => {
          const d = window.__containmentDebug;
          const r = d.renderer;
          // Always upload initial instance buffers even at t=0ms (tiny 0.008s ignition tick).
          r.effects.vfx.update(first ? 0.008 : deltaSec, r.camera);
          d.refresh();
          return r.effects.vfx.counts;
        }, { deltaSec, first: i === 0 });

        await page.evaluate(() => new Promise(r => requestAnimationFrame(r)));
        const png = await page.screenshot({ animations: 'allow' });
        const score = counts.stamps * 3 + counts.ribbons * 2 + counts.particles + counts.meshes * 4;
        if (i >= 1 && score > peakScore) {
          peakScore = score;
          peakIdx = i;
          peakPng = png;
        }
        frames.push({
          png,
          label: `t=${tMs}ms · S${counts.stamps}/R${counts.ribbons}/P${counts.particles}/M${counts.meshes}`,
          counts,
        });
      }

      // Also run 3 seconds of live pulsing WebM playback so <clip>.webm animates smoothly!
      await page.evaluate(() => window.__containmentDebug.realtime(true));
      for (let loop = 0; loop < 3; loop++) {
        await triggerClip(page, clip);
        await page.waitForTimeout(950);
      }
      await page.evaluate(() => window.__containmentDebug.realtime(false));
    }

    if (!peakPng && frames.length) peakPng = frames[0].png;
    const peakSample = samplePng(peakPng);
    const { strip, thumb } = await buildStripAndThumb(page, frames, peakPng, clip);
    samplePng(strip);
    samplePng(thumb);

    const stripPath = resolve(outDir, `${clip}-strip.png`);
    const peakPath = resolve(outDir, `${clip}-peak.png`);
    const thumbPath = resolve(outDir, `${clip}-peak.thumb.png`);
    await writeFile(stripPath, strip);
    await writeFile(peakPath, peakPng);
    await writeFile(thumbPath, thumb);

    const video = page.video();
    await context.close();

    const webmPath = resolve(outDir, `${clip}.webm`);
    const rawPath = resolve(outDir, `${clip}.raw.webm`);
    await rename(await video.path(), rawPath);
    if (ffmpeg) {
      const offset = Math.max(0, (playStart - recordStart) / 1000 - 0.15);
      execFileSync(ffmpeg, [
        '-hide_banner', '-loglevel', 'error',
        '-ss', offset.toFixed(2),
        '-i', rawPath,
        '-c:v', 'libvpx', '-b:v', '3M', '-crf', '8', '-deadline', 'good', '-cpu-used', '2', '-an', '-y',
        webmPath,
      ]);
      unlinkSync(rawPath);
    } else {
      await rename(rawPath, webmPath);
    }

    const entry = {
      clip,
      stripPath,
      peakPath,
      thumbPath,
      webmPath,
      peakFrameIndex: peakIdx,
      peakTimeMs: FRAME_TIMES_MS[peakIdx] ?? 0,
      peakPngSample: peakSample,
      frameCounts: frames.map(f => f.counts),
      errors,
    };
    manifest.clips.push(entry);
    console.log(`[vfx-motion] Done ${clip}: peak=${entry.peakTimeMs}ms lit=${peakSample.litFraction.toFixed(3)} errors=${errors.length}`);
  }
} finally {
  for (const name of readdirSync(outDir)) {
    if (/^[0-9a-f]{32}\.webm$/.test(name)) unlinkSync(resolve(outDir, name));
  }
  await writeFile(resolve(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  await browser.close();
  server.close();
}

#!/usr/bin/env node
// Forced-Combo Matrix Harness — runs isolated fixed-build presets across seeds & emits matrix.json + matrix.md.
import { build } from 'vite';
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { cpus } from 'node:os';
import { createHash } from 'node:crypto';
import { actorMetrics } from './sim-metrics.mjs';
import { selectMatrixPresets } from './matrix-presets.mjs';
import { computeBehaviorBaseline, computeDivergence, pairL2Distance } from './behavior-metrics.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
process.chdir(root);

const args = Object.fromEntries(process.argv.slice(2).map(arg => {
  const [key, ...value] = arg.replace(/^--/, '').split('=');
  return [key, value.length ? value.join('=') : true];
}));

const allowed = new Set(['label', 'suite', 'presets', 'seeds', 'rooms', 'workers', 'difficulty', 'profile']);
for (const key of Object.keys(args)) if (!allowed.has(key)) throw Error(`Unknown option --${key}`);

const label = String(args.label ?? 'matrix');
if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(label)) throw Error('Unsafe label');
const seeds = String(args.seeds ?? '1729,2718,31415,42,137').split(',').map(Number);
if (!seeds.length || seeds.some(s => !Number.isInteger(s) || s < 0 || s > 0xffffffff)) throw Error('Invalid seeds');
const rooms = Number(args.rooms ?? 10);
if (!Number.isInteger(rooms) || rooms < 1 || rooms > 20) throw Error('rooms must be 1..20');
const difficulty = String(args.difficulty ?? 'standard');
const profile = String(args.profile ?? 'competent');
const defaultWorkers = Math.max(1, Math.min(6, cpus().length - 2));
const workers = Number(args.workers ?? defaultWorkers);
if (!Number.isInteger(workers) || workers < 1 || workers > 8) throw Error('workers must be 1..8');

const suites = args.suite ? String(args.suite).split(',').filter(Boolean) : ['all'];
const presetIds = args.presets ? String(args.presets).split(',').filter(Boolean) : undefined;
const presets = selectMatrixPresets({ suites, presetIds });
if (!presets.length) throw Error('No matrix presets matched selection');

const out = resolve('artifacts/nextgen/playtest', label);
const source = resolve(out, 'source');
await mkdir(source, { recursive: true });

// Compile sim-core.ts once for the whole matrix run.
await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    ssr: resolve('scripts/nextgen/playtest/sim-core.ts'),
    outDir: source,
    emptyOutDir: false,
    rollupOptions: { output: { entryFileNames: 'sim-core.mjs' } },
  },
});
await writeFile(resolve(source, 'sim-worker.mjs'), await readFile(resolve('scripts/nextgen/playtest/sim-worker.mjs')));

const { SIM_ACTOR_RADII } = await import(pathToFileURL(resolve(source, 'sim-core.mjs')).href + '?' + Date.now());
const metrics = await actorMetrics(SIM_ACTOR_RADII);
const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const policyDir = 'scripts/nextgen/playtest';
const hashFiles = (await readdir(resolve(policyDir), { recursive: true }))
  .filter(f => /\.(mjs|ts)$/.test(f))
  .sort();
const harnessHashes = {};
for (const f of hashFiles) {
  harnessHashes[f] = createHash('sha256').update(await readFile(resolve(policyDir, f))).digest('hex');
}

const jobs = presets.flatMap(preset => seeds.map(seed => ({ preset, seed })));
const resultsByPreset = new Map(presets.map(p => [p.id, []]));
const startedAt = performance.now();
let completed = 0;

console.log(`Running matrix "${label}": ${presets.length} presets x ${seeds.length} seeds = ${jobs.length} runs (${rooms} rooms, ${workers} workers)`);

async function runJob({ preset, seed }) {
  const options = {
    rig: preset.rig ?? 'mixed',
    seed,
    difficulty,
    profile,
    policy: 'playstyle',
    rooms,
    metrics,
    fixedBuild: {
      id: preset.id,
      kit: preset.kit,
      mutations: preset.mutations,
      handlingVariants: preset.handlingVariants,
      stationCards: preset.stationCards,
      lockDrafts: true,
      rooms,
    },
  };
  const report = await new Promise((ok, fail) => {
    const child = spawn(process.execPath, [resolve(source, 'sim-worker.mjs'), resolve(source, 'sim-core.mjs'), JSON.stringify(options)], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const outParts = [], errParts = [];
    child.stdout.on('data', d => outParts.push(d));
    child.stderr.on('data', d => errParts.push(d));
    child.on('error', fail);
    child.on('exit', code => {
      if (code !== 0) fail(Error(`Worker failed (${preset.id}/${seed}, code ${code}): ${Buffer.concat(errParts).toString()}`));
      else {
        try { ok(JSON.parse(Buffer.concat(outParts).toString())); }
        catch (err) { fail(err); }
      }
    });
  });
  resultsByPreset.get(preset.id).push(report);
  completed++;
  if (completed % Math.max(1, Math.floor(jobs.length / 10)) === 0 || completed === jobs.length) {
    console.log(`  [${completed}/${jobs.length}] ${preset.id} s=${seed}: ${report.outcome}`);
  }
}

const queue = [...jobs];
async function worker() {
  while (queue.length) {
    const job = queue.shift();
    await runJob(job);
  }
}
await Promise.all(Array.from({ length: Math.min(workers, jobs.length) }, worker));

const mean = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
const fmt = (n, d = 2) => Number.isFinite(n) ? n.toFixed(d) : '—';

const controlReports = resultsByPreset.get('neutral-control') ?? [];
const baseline = controlReports.length ? computeBehaviorBaseline(controlReports) : null;

const rows = presets.map(preset => {
  const runs = resultsByPreset.get(preset.id) ?? [];
  const winCount = runs.filter(r => ['complete', 'room-limit'].includes(r.outcome)).length;
  const stalls = runs.filter(r => r.outcome === 'stalled' || r.outcome === 'decision-limit').length;
  const combatSecs = mean(runs.map(r => r.behavior?.metrics?.combatSeconds ?? 0));
  const totalDmg = mean(runs.map(r => {
    const d = r.stats?.damageDealt ?? {};
    return (d.weapon ?? 0) + (d.ability ?? 0) + (d.status ?? 0) + (d.boon ?? 0);
  }));
  const dps = combatSecs > 0 ? totalDmg / combatSecs : 0;
  const boonDmgPct = mean(runs.map(r => (r.behavior?.metrics?.damageShares?.boon ?? 0) * 100));
  const selfBlastDeaths = runs.filter(r => r.outcome === 'dead' && (r.rooms?.at(-1)?.topDamageSources ?? []).some(s => s.source === 'self-blast')).length;

  let targetDmgPerRm = 0, targetProcsPerMin = 0, totalBoonProcsPerMin = 0;
  for (const r of runs) {
    const pbs = r.behavior?.perBoonStats ?? {};
    totalBoonProcsPerMin += Object.values(pbs).reduce((a, s) => a + (s.procPerMin ?? 0), 0);
    if (preset.targetCard && pbs[preset.targetCard]) {
      targetDmgPerRm += pbs[preset.targetCard].damagePerRoom ?? 0;
      targetProcsPerMin += pbs[preset.targetCard].procPerMin ?? 0;
    }
  }
  targetDmgPerRm = runs.length ? targetDmgPerRm / runs.length : 0;
  targetProcsPerMin = runs.length ? targetProcsPerMin / runs.length : 0;
  totalBoonProcsPerMin = runs.length ? totalBoonProcsPerMin / runs.length : 0;

  const div = baseline ? computeDivergence(runs, baseline) : { divergenceScore: 0, cosineDistance: 0, dominantPlaystyleAxis: 'none' };
  const alerts = [];
  if (stalls > 0) alerts.push(`stalls:${stalls}`);
  if (preset.targetCard && targetProcsPerMin === 0 && targetDmgPerRm === 0) {
    const exemptCheatDeath = preset.targetCard === 'time-debt' && winCount === runs.length;
    const st = runs.reduce((acc, r) => acc + (r.behavior?.perBoonStats?.[preset.targetCard]?.totalSuitRestore ?? 0) + (r.behavior?.perBoonStats?.[preset.targetCard]?.controlMs ?? 0), 0);
    if (!exemptCheatDeath && st === 0) alerts.push('zero-proc');
  }
  if (selfBlastDeaths > 0) alerts.push(`sb-death:${selfBlastDeaths}`);

  return {
    id: preset.id,
    suite: preset.suite,
    targetCard: preset.targetCard,
    pairId: preset.pairId ?? null,
    form: preset.form ?? null,
    runs: runs.length,
    winRate: runs.length ? winCount / runs.length : 0,
    clearSec: combatSecs,
    dps,
    boonProcsPerMin: totalBoonProcsPerMin,
    boonDmgPct,
    targetCardDmgPerRm: targetDmgPerRm,
    targetCardProcsPerMin: targetProcsPerMin,
    divergenceScore: div.divergenceScore,
    cosineDistance: div.cosineDistance,
    dominantPlaystyleAxis: div.dominantPlaystyleAxis,
    alerts,
  };
});

// Handling A vs B L2 divergence table
const handlingPairs = [];
const pairIds = [...new Set(presets.filter(p => p.suite === 'handling' && p.pairId).map(p => p.pairId))];
for (const pairId of pairIds) {
  const runsA = resultsByPreset.get(`handling-${pairId}-a`) ?? [];
  const runsB = resultsByPreset.get(`handling-${pairId}-b`) ?? [];
  if (!runsA.length || !runsB.length) continue;
  const dist = pairL2Distance(runsA, runsB, baseline);
  const rowA = rows.find(r => r.id === `handling-${pairId}-a`);
  const rowB = rows.find(r => r.id === `handling-${pairId}-b`);
  handlingPairs.push({
    card: pairId,
    l2AB: dist.l2,
    topAxis: dist.topAxis,
    dpsA: rowA?.dps ?? 0,
    dpsB: rowB?.dps ?? 0,
    dmgPerRmA: rowA?.targetCardDmgPerRm ?? 0,
    dmgPerRmB: rowB?.targetCardDmgPerRm ?? 0,
  });
}

const wallSeconds = (performance.now() - startedAt) / 1000;
const matrixReport = {
  label,
  head,
  difficulty,
  profile,
  rooms,
  seeds,
  suites,
  wallSeconds,
  harnessHashes,
  baseline,
  rows,
  handlingPairs,
};

await writeFile(resolve(out, 'matrix.json'), JSON.stringify(matrixReport, null, 2));

const lines = [
  `# Forced-Combo Matrix: \`${label}\``,
  '',
  `- **HEAD:** \`${head}\``,
  `- **Config:** difficulty=\`${difficulty}\`, profile=\`${profile}\`, rooms=\`${rooms}\`, seeds=\`${seeds.join(',')}\``,
  `- **Runtime:** ${wallSeconds.toFixed(1)}s (${jobs.length} runs, ${workers} workers)`,
  '',
  '| Preset | Suite | WinRate | ClearSec | DPS | BoonProcs/min | BoonDmg% | TargetCardDmg/Rm | DivergenceScore | DominantPlaystyleAxis | Alerts |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|',
  ...rows.map(r =>
    `| \`${r.id}\` | ${r.suite} | ${(r.winRate * 100).toFixed(0)}% | ${fmt(r.clearSec, 1)} | ${fmt(r.dps, 1)} | ${fmt(r.boonProcsPerMin, 1)} | ${fmt(r.boonDmgPct, 1)}% | ${fmt(r.targetCardDmgPerRm, 1)} | **${fmt(r.divergenceScore, 2)}** | \`${r.dominantPlaystyleAxis}\` | ${r.alerts.join(', ') || '—'} |`
  ),
];

if (handlingPairs.length) {
  lines.push(
    '',
    '## Handling A vs B Behavioral Divergence',
    '',
    '| Card | L2(A, B) | TopDeltaAxis | DPS A | DPS B | Dmg/Rm A | Dmg/Rm B |',
    '|---|---:|---|---:|---:|---:|---:|',
    ...handlingPairs.map(p =>
      `| \`${p.card}\` | **${fmt(p.l2AB, 2)}** | \`${p.topAxis}\` | ${fmt(p.dpsA, 1)} | ${fmt(p.dpsB, 1)} | ${fmt(p.dmgPerRmA, 1)} | ${fmt(p.dmgPerRmB, 1)} |`
    ),
  );
}

await writeFile(resolve(out, 'matrix.md'), lines.join('\n') + '\n');
console.log(`Matrix complete in ${wallSeconds.toFixed(1)}s -> ${resolve(out, 'matrix.md')}`);

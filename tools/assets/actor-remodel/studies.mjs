/** Print a studio shot list for a repeatable, isolated model study. */
import SPECIES_RIG from '../../../src/game/enemies/speciesRigs.json' with { type: 'json' };
import plan from '../../../scripts/nextgen/studio-plan.mjs';

const names = new Set(process.argv.slice(2));
const poses = names.delete('--poses');
const shots = {};
function add(id, subject) {
  if (names.size && !names.has(id)) return;
  const shot = structuredClone(plan['route-threat-brute']);
  Object.assign(shot, { width: 1080, height: 720, transparent: true, webpQuality: .94, subjects: [subject] });
  const rig = shot.cine;
  rig.ss = 2;
  rig.camera = { fov: 29, eye: [.025, 1.86, 5], target: [0, .67, 0] };
  rig.lights.key = { ...rig.lights.key, color: 0xffe6d3, from: [3.1, 4.6, 2.4], angle: 52, intensity: 2.55 };
  rig.lights.rim = [
    { ...rig.lights.rim[0], color: 0x79dfff, intensity: 6, from: [-2.6, 3, -3.3] },
    { kind: 'directional', color: 0xff3f29, intensity: 2, from: [2.2, 1.1, -3.6], to: [0, .8, 0] },
  ];
  rig.lights.fill = { sky: 0x97b1cb, ground: 0x75333d, intensity: .31 };
  rig.fitSubject = { width: .84, height: .85, center: [.5, .51] };
  rig.roomBeauty = { exposure: 1, studioReflection: .4, ink: .25 };
  rig.environment = .22;
  rig.actorEdge = { color: 0x9bdfff, from: [-3, 3, -2], gain: .115 };
  shots[id] = shot;
  const side = structuredClone(shot);
  side.subjects[0].aim = subject.kind === 'marine' ? -1.85 : .21;
  if (subject.kind === 'marine') side.subjects[0].pose = 'idle';
  side.cine.camera.eye[1] = 3.42;
  shots[id + '-side'] = side;
  if (subject.kind === 'enemy' && poses) {
    if (['brute', 'bastion', 'ram', 'mauler'].includes(subject.family)) {
      for (const [phase, armorFraction] of [['chipped', .61], ['breached', .28], ['exposed', 0]]) {
        const pose = structuredClone(shot);
        Object.assign(pose.subjects[0], { aim: .89, injury: { armorFraction, healthFraction: armorFraction ? 1 : .53 } });
        shots[id + '-' + phase] = pose;
      }
    }
    const ranged = ['spitter', 'mortar', 'quillback', 'siren'].includes(subject.family);
    for (const [view, pose, aim, frames] of [
      ['rear', 'idle', -2.13, 16],
      ['overhead', 'walk', .43, 26],
      ['load', ranged ? 'spit' : 'windup', 1.48, 16],
      ['strike', 'attack', .48, 4],
      ...(subject.family === 'ram' || id === 'warden' ? [
        ['coil', 'ram-load', .42, 30], ['charge', 'charge', 1.21, 14], ['stun', 'stun', 1.07, 15],
      ] : []),
      ...(id === 'matron' ? [['cast', 'brood', -.3, 25], ['interrupt', 'interrupted', -.3, 9]] : []),
      ['low', 'idle', 1.04, 18],
      ['ice', 'frozen', .7, 22],
    ]) {
      const copy = structuredClone(shot);
      Object.assign(copy.subjects[0], { pose, aim, poseFrames: frames, lowDetail: view === 'low', frame: view === 'strike' ? .25 : .91 });
      if (view === 'overhead') copy.cine.camera.eye = [.025, 9, 1.5];
      shots[id + '-' + view] = copy;
    }
  }
}

const enemy = (family, aim = 1.04) => ({ kind: 'enemy', family, aim, settleFrames: 90, pose: 'idle', frame: .72, poseFrames: 18 });
for (const family of ['crawler', 'stalker', 'spitter', 'carrier', 'brute', ...Object.keys(SPECIES_RIG)]) {
  for (const elite of [false, true]) {
    add(family + (elite ? '-elite' : '-base'), { ...enemy(family, family === 'stalker' ? 1.31 : 1.04), elite });
  }
}
add('warden', { ...enemy('brute', 1.35), elite: true, champion: 'warden' });
add('matron', { ...enemy('carrier'), champion: 'matron' });
add('pod', { kind: 'pod', hatchRemainingMs: 410, aim: 1.04 });
if (names.has('queen')) add('queen', enemy('queen'));
for (const [rig, weapon] of Object.entries({ breacher: 'shotgun', cryo: 'rifle', pyro: 'rocket', arc: 'plasma', sidearm: 'pistol' })) {
  add(rig, { kind: 'marine', rig: rig === 'sidearm' ? 'breacher' : rig, weapon, pose: 'walk', settle: .95, aim: rig === 'pyro' ? 1.94 : .75, aimPitch: rig === 'pyro' ? -.19 : 0 });
  add(weapon, plan['weapon-' + weapon].subjects[0]);
}
process.stdout.write(JSON.stringify(shots, null, 2) + '\n');

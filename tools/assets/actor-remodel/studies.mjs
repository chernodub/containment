/** Print a studio shot list for a repeatable, isolated model study. */
import plan from '../../../scripts/nextgen/studio-plan.mjs';

const names = new Set(process.argv.slice(2));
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
}

const enemy = (family, aim = 1.04) => ({ kind: 'enemy', family, aim, settleFrames: 90, pose: 'idle', frame: .72, poseFrames: 18 });
for (const family of ['crawler', 'stalker', 'spitter', 'carrier', 'brute']) {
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

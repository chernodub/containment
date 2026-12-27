import SPECIES_RIG from '../../../../src/game/enemies/speciesRigs.json' with { type: 'json' };

// A recovered scan gets a full-body portrait. Show the unusual organ in
// profile when the warning card already looks straight down the attack lane.
// [bearing, lens height, pose, pose fraction, number of animation frames]
const angles = {
  crawler:  [1.01, 2.8, 'idle', .35, 18],
  skate:    [1.85, 3.5, 'windup', .62, 16],
  needle:   [.7, 2.3, 'walk', .33, 18],
  leech:    [2.28, 2.1, 'idle', .33, 30],
  blister:  [1.08, 2.4, 'windup', .64, 22],
  stalker:  [1.07, 2.2, 'idle', .5, 28],
  reaper:   [1.26, 2.95, 'idle', .34, 20],
  viper:    [.84, 1.88, 'idle', .3, 18],
  harrier:  [1.23, 3.82, 'walk', .71, 16],
  spitter:  [.89, 2.85, 'idle', .5, 24],
  mortar:   [.5, 2.14, 'idle', .34, 18],
  quillback:[2.38, 2.62, 'idle', .68, 20],
  siren:    [.92, 2.35, 'idle', .7, 16],
  carrier:  [1.02, 2.9, 'walk', .5, 21],
  weaver:   [1.06, 2.29, 'windup', .85, 18],
  bell:     [2.19, 2.67, 'idle', .36, 20],
  choir:    [2.36, 2.82, 'idle', .35, 20],
  brute:    [2.02, 2.8, 'idle', .5, 26],
  bastion:  [1.98, 2.71, 'idle', .74, 25],
  ram:      [.88, 2.66, 'walk', .43, 16],
  mauler:   [1.89, 2.4, 'idle', .29, 18],
  warden:   [1.35, 2.04, 'idle', .3, 16],
  matron:   [1.08, 4.12, 'brood', .93, 26],
};

export default function applySpecimenBook(plan, cine) {
  // Seat the subjects in the same softbox as the specimen plates. Use
  // the existing framing and the room's authored light for location art.
  for (const [name, shot] of Object.entries(plan)) {
    if (!/^(lesson-|reward-|route-workshop-)/.test(name) || shot.room || shot.transparent ||
        !shot.cine?.set?.deck || !shot.subjects.some(s => s.kind === 'enemy')) continue;
    const rig = shot.cine;
    rig.roomBeauty ??= {exposure:.87, studioReflection:.21, ink:.41};
    rig.set.deck = {...rig.set.deck, register:false, color:0x2d3e4e};
    if (rig.set.backdrop) rig.set.backdrop = {...rig.set.backdrop, color:0x263e50};
    if (rig.set.haze) {
      const {near, far} = rig.set.haze;
      rig.set.haze = {near:near+.6, far:far+2.5, color:0x142e41};
    }
    if (rig.lights?.fill) rig.lights.fill = {...rig.lights.fill, intensity:.42};
    if (rig.lights?.key) rig.lights.key = {...rig.lights.key, intensity:3.56, shadowIntensity:.93};
    rig.grade = {...rig.grade, contrast:1.12, saturation:1.15, brightness:1.025, vignette:.46};
  }
  for (const id of ['crawler','stalker','spitter','carrier','brute', ...Object.keys(SPECIES_RIG), 'warden', 'matron']) {
    const opener = plan['route-threat-'+id];
    const [aim, height, pose, frame, poseFrames] = angles[id];
    const subject = {...opener.subjects[0], aim, pose, frame, poseFrames};
    const large = !!subject.champion;
    const light = opener.cine.actorEdge.color;
    const target = [0,large ? 1.6 : .81,0];
    subject.shadow = large ? 3.14 : ['bastion','mauler','ram','brute'].includes(id) ? 2.05 :
      ['skate','leech','needle','blister','crawler'].includes(id) ? 1.18 : 1.52;
    const shot = {
      width: 800, height: 450, span: 4, card: true, webpQuality: .88,
      format: 'webp', subjects: [subject],
      cine: cine('reward', {
        camera: {eye: [.06,height,large ? 8.6 : 5], target, fov: 31},
        fitSubject: {width:.88,height:.84,center:[.5,.51]},
        actorEdge: {color:light, from:[-3,3,-3], gain:.18},
        roomBeauty: {exposure:.88, studioReflection:.23, ink:.39}, environment:.34, postBloom:false,
        set: {
          // Use the physical studio light on the deck. Registering it with
          // the combat material pass would replace its shadow response.
          deck: {register:false,color:0x304450,tile:2.65,roughness:.66,metalness:.10,wear:.19},
          backdrop: {distance:5.15, color:0x12212a, door:undefined, glow:light, glowIntensity:.29},
          haze: {color:0x102032,near:large ? 10.9 : 6.3,far:large ? 13.5 : 10.1},
          shafts: [{at:[-1.6,5,-3],width:1.1,height:5.8,color:0x82c9de,opacity:.11,tilt:-12}],
        },
        lights: {
          key: {color:0xffe6cd,intensity:4.15,decay:0,from:[4.35,7.65,3.8],to:target,angle:large?36:20,penumbra:.74,shadow:true,shadowIntensity:1},
          rim: [
            {kind:'directional',color:0x85e2ff,intensity:3.3,from:[-4.7,1.74,-3.1],to:target},
            {kind:'directional',color:light,intensity:2.55,from:[2.2,1.06,-3.2],to:target},
          ],
          fill: {sky:0x92acbc,ground:0x824045,intensity:.39},
        },
        grade: {contrast:1.045,saturation:1.06,vignette:.84,bloom:{strength:.27}},
      }),
    };
    plan['specimen-'+id] = shot;
    if (!large) {
      // Small rank-matched cards keep the same pose for direct comparison.
      plan['specimen-elite-'+id] = {
        ...shot, width: 480, height: 270, webpQuality: .91,
        subjects: [{...subject, elite:true, hideHalo:true, shadow:subject.shadow*1.25}],
      };
    }
  }
}

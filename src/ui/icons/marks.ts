/** Solid silhouettes survive the 16 px build strip. Cutouts use even-odd
 * winding so the same die works in light and dark Division colours. */
const cut = (d: string) => `<path fill="currentColor" fill-rule="evenodd" stroke="none" d="${d}"/>`;
const line = (d: string) => `<path stroke-width="2.2" d="${d}"/>`;
const radial = (n: number, blade: string) => Array.from({length:n}, (_,i) =>
  `<g transform="rotate(${i*360/n} 16 16)">${blade}</g>`).join('');
const disc = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const star = cut('M16 3 19 13 29 16 19 19 16 29 13 19 3 16 13 13Z');
const spark = cut('M20 2 6 18H15L12 30 27 13H18Z');
const frost = radial(6, cut('M16 1 19 8 16 14 13 8Z')) + disc(16,16,2);
const fire = cut('M15 1C17 8 6 13 6 20A10 10 0 0 0 26 20Q26 14 22 9L21 15Q21 7 15 1ZM16 15C16 20 9 23 16 28Q24 25 16 15Z');
const rush = cut('M2 5H10L21 16 10 27H2L13 16ZM16 5H21L31 16 21 27H16L26 16Z');
const impact = radial(4, cut('M16 1 19 11 16 9 13 11Z M23 4 21 11 28 9Z')) + disc(16,16,4);
const plate = cut('M16 2 28 6V16Q27 24 16 30Q5 24 4 16V6ZM8 9V16Q9 21 16 26V6Z');
const suction = radial(4, cut('M14 2H18V7H22L16 13 10 7H14Z')) + disc(16,16,2);
const pulse = line('M3 16H9L13 6 18 26 23 16H29');
const orb = cut('M16 4 26.4 10V22L16 28 5.6 22V10ZM16 8 9 12V20L16 24 23 20V12Z');
const wave = line('M6 22Q16 11 26 22M2 18Q16 3 30 18');
const wall = cut('M24 3H29V29H24Z');
const split = cut('M3 14H12L24 3 22 11 17 14H30V18H17L22 21 24 29 12 18H3Z');
const trail = cut('M1 14 17 12 13 5 31 16 13 27 17 20 1 18 9 16Z');
const aim = radial(4,cut('M14.5 2H17.5V10H14.5Z')) + line('M9 8A11 11 0 0 0 6 12M20 6A11 11 0 0 1 25 10M26 20A11 11 0 0 1 20 26M6 20A11 11 0 0 0 12 26') + disc(16,16,3.5);
const pad = cut('M2 21 16 14 30 21 16 28ZM9 21 16 24.5 23 21 16 17.5Z') + line('M9 12 16 8 23 12M9 7 16 3 23 7');
const link = (a: string,b: string) => `<g transform="translate(-1 0) scale(.64)">${a}</g><g transform="translate(12 12) scale(.64)">${b}</g>` + line('M20 5H27V12M5 20V27H12');
const strafe = cut('M2 11 16 9 13 4 30 16 13 28 16 23 2 21 19 16Z');
const storm = radial(3,cut('M15 11Q16 4 27 6Q20 9 20 15Z'))+disc(16,16,3);
const bolt = cut('M3 2 12 6 11 10 20 12 17 17 26 21 25 24 31 31 20 26 21 23 10 19 13 14 5 11 7 7Z');

export const abilityMarks = {
  dash: rush,
  ram: strafe + cut('M1 15H11V17H1Z'),
  'seismic-slam': cut('M12 2H20V10H25L16 19 7 10H12ZM2 17 13 21H19L30 17V21L20 25 23 31 16 26 9 31 12 25 2 21Z'),
  bulwark: cut('M3 7 9 5V24L3 21ZM11 4H21V25L16 29 11 25ZM23 5 29 7V21L23 24ZM14 8H18V13H14Z'),
  railbreaker: cut('M17 3H22V11L17 12ZM17 20 22 21V29H17ZM2 14 21 13V10L31 16 21 22V19L2 18Z') + line('M25 9 28 5M25 23 28 27'),
  'frost-trail': cut('M13 13H19L15 6 31 16 15 26 19 19H13L16 16ZM7 8 11 16 7 24 3 16ZM2 3 4 7 2 11 0 7Z'),
  'cryo-nova': frost + radial(6,line('M20 5 23 7')),
  glacier: cut('M2 27 3 14 9 9 10 27ZM12 27 10 10 16 2 20 9 18 27ZM20 27 22 12 27 7 30 27Z'),
  whiteout: radial(4, cut('M16 11Q21 0 30 9Q22 6 21 15Z')) + cut('M16 10 20 16 16 22 12 16Z'),
  afterburn: cut('M2 8Q10 10 16 14L13 5 30 16 13 27 16 18Q10 22 2 24L9 18 1 16 9 14Z'),
  flashfire: cut('M2 16 25 4 19 12 29 9 24 15 31 16 24 18 29 23 19 20 25 28ZM9 16 20 14 17 16 20 18Z'),
  'napalm-charge': `<g transform="translate(5 -1) scale(.7)">${fire}</g>` + line('M9 18Q-3 21 10 25T28 21Q28 19 23 18M12 29H20'),
  meltdown: radial(3,cut('M5 9Q16 -3 27 9L20 14 16 11 12 14Z')) + disc(16,16,3.5),
  'static-step': cut('M3 9H12L9 13H3ZM1 18H6L3 22H1ZM21 20H29L26 24H18Z') + spark,
  overload: bolt + disc(6,25,4) + disc(25,6,4) + line('M9 23 11 21M21 11 23 9'),
  'tesla-pylon': cut('M16 1 21 8 16 15 11 8ZM14 16H18L21 26 25 29H7L11 26ZM6 3H10L6 10H9L3 18 5 12H1ZM26 3H22L26 10H23L29 18 27 12H31Z'),
  overclock: line('M19 5A12 12 0 1 1 8 8M12 2H20M24 5 27 8') + `<g transform="translate(6 7) scale(.62)">${spark}</g>`,
  'spotter-sight': aim, 'return-pad': pad,
};

// Augments retain the Core silhouette with one distinctive change.
const glacier = cut('M1 27 2 13 6 6 11 13 12 27ZM15 27 16 10 21 2 26 10 28 27Z');
const powerPost = (x:number) => `<g transform="translate(${x} 1)">${cut('M5 2 10 9 5 15 0 9ZM3 17H7L10 28H0Z')}</g>`;
export const augmentMarks = {
  afterquake: wave + cut('M12 25H20L16 31Z M13 16H19V22H13Z'),
  'reinforced-bulwark': plate + line('M24 24 30 18M25 29 31 23'),
  'spreading-nova': suction,
  'twin-glacier': glacier,
  'scorched-fan': cut('M2 14 29 3 26 10 18 17 14 17Z') + line('M3 22Q16 31 29 22M8 19Q16 23 24 19'),
  'napalm-triplet': radial(3,cut('M16 1Q26 13 16 13Q6 13 16 1Z')),
  'forked-overload': cut('M2 3H8L15 10 13 13 18 17 16 19 21 23 15 30 16 25 9 20 12 17 6 13 9 10ZM24 3H30L26 11 22 10 20 16 16 12Z'),
  'twin-pylon': powerPost(2) + powerPost(20) + line('M13 11 15 9 17 12 19 10'),
  'reserve-thruster': rush + cut('M24 19H28V23H32V27H28V31H24V27H20V23H24Z'),
  'tactical-salvage': line('M8 8A11 11 0 1 1 5 19M8 2V9H1') + cut('M14 9H18V14H23V18H18V23H14V18H9V14H14Z'),
  'drive-dynamo': orb + `<g transform="translate(7 6) scale(.6)">${spark}</g>`,
  'slide-loader': cut('M2 14H10V9L17 16 10 23V18H2ZM19 5H30V27H19ZM22 9V12H27V9ZM22 15V18H27V15ZM22 21V24H27V21Z'),
  'impact-thruster': cut('M1 8 16 16 1 24 5 16Z') + `<g transform="translate(11 5) scale(.67)">${impact}</g>`,
  'blitz-reset': cut('M2 4H9L19 16 9 28H2L12 16Z M27 1 16 13H21L19 18 30 8H25Z'),
  'gravity-anchor': cut('M14 2H18V18H23L16 27 9 18H14Z') + line('M5 12V24L16 30 27 24V12'),
  'siege-plow': cut('M2 8H12L21 16 12 24H2L11 16ZM19 3H25L31 16 25 29H19L25 16Z'),
  'fault-line': cut('M17 1 7 15H13L5 29 23 14H17L27 1Z') + line('M2 8 6 10M24 22 30 25'),
  'shard-harvest': cut('M3 11 8 7 16 10 12 17H3ZM3 19H12L16 24 8 27 3 23ZM18 11 27 2 22 12ZM18 15 31 17 18 19ZM18 22 23 22 28 31Z'),
  'ice-road': cut('M11 3H15L12 29H2ZM17 3H21L30 29H20Z'),
  'ember-relay': `<g transform="translate(-2 9) scale(.72)">${fire}</g><g transform="translate(15) scale(.6)">${fire}</g>` + line('M3 12 6 6 13 5M19 26 24 26 28 20'),
  'meltdown-core': radial(4,cut('M16 1 21 10 16 7 11 10Z')) + disc(16,16,6),
  'pilgrim-pylon': powerPost(17) + cut('M1 12H14V15H1ZM6 7H14V10H6ZM5 17H14V20H5Z'),
  'live-wire': disc(5,16,4) + disc(27,16,4) + cut('M5 15H11L17 6 16 14H27V18H21L15 27 16 18H5Z'),
};

/** The same marks follow a pick from the Cache through Loadout and combat. */
export const boonMarks = {
  'time-debt': cut('M4 2H28V6H25V10L19 16 25 22V26H28V30H4V26H7V22L13 16 7 10V6H4ZM11 6V9L16 14 21 9V6ZM10 26H22L16 20Z'),
  'frost-vault': cut('M2 14H6V25H26V14H30V29H2Z M16 1L20 12 16 21 12 12Z M6 4L11 12 9 20 5 13Z M26 4L21 12 23 20 27 13Z'),
  'black-hole': disc(16,16,7)+line('M3 19C0 1 25 0 23 12M29 13C32 31 7 32 9 20'),
  'wrecking-ball': disc(6,9,5)+disc(26,23,5)+line('M4 16Q5 29 19 28M28 16Q27 3 13 4M6 9L26 23'),
  'mirror-self': cut('M3 8L12 3V29L3 24ZM20 3L29 8V24L20 29ZM23 10V22L26 20V12Z M15 1H17V31H15Z'),
  'ghost-gun': cut('M2 6H30V12H15L11 20H4L7 12H2ZM3 23H24V26H3ZM7 28H20V30H7Z'),
  thunderhead: cut('M3 16Q-1 6 9 6Q16-4 23 6Q33 6 29 16H21L24 9H13L8 16Z M15 11H21L18 17H24L11 31 14 21H8Z'),
  phoenix: cut('M1 3L14 12 16 5 19 12 31 3 27 15 21 18 29 19 20 23 16 31 12 23 3 19 11 18 5 15Z'),
  'second-sun': disc(16,16,8)+radial(8,cut('M14 6 16 0 18 6Z')),
  'red-giant': radial(3,cut('M9 2L22 4 17 10 11 8Z'))+disc(16,16,5),
  breacher: wall + cut('M2 13H12V8L22 16 12 24V19H2Z'),
  cryogenic: frost, incendiary: fire, 'arc-filament': spark,
  'chain-reaction': disc(5,16,4)+disc(16,16,4)+disc(27,16,4)+line('M3 8H22L18 4M29 24H10L14 28'),
  'seismic-impact': wave+cut('M4 26H14L11 30H2ZM21 26H28L30 30H17Z'),
  'bull-rush': cut('M2 5 11 10 14 15 11 21 2 27 6 18 2 12ZM12 3 26 9 31 16 26 23 12 29 18 16ZM21 12V20L26 16Z'), 'ricochet-rounds': line('M3 4H29M3 27 15 8 27 25') + cut('M18 25 29 28 28 17Z'),
  'implosion-grenade': disc(16,16,6) + radial(4,cut('M13 1H19V5H22L16 10 10 5H13Z')),
  shattershot: impact, 'ice-lance': cut('M2 16 14 10 31 16 14 22ZM7 5 16 7 3 10ZM7 27 16 25 3 22Z'),
  'glacial-wake': cut('M2 22 18 6 24 6 9 22ZM10 27 25 12 31 12 16 27ZM4 5 7 10 4 15 1 10Z'),
  scavenger: link(fire,fire), combustion: fire + line('M2 8 5 12M27 8 30 5M2 24 4 23M28 22 30 23'),
  'volatile-remains': radial(6,cut('M16 1 19 10 16 7 13 10Z')) + disc(16,16,6),
  fragmentation: split, 'ball-lightning': orb+disc(16,16,5),
  aftershock: wave + disc(16,24,4), crossfire: cut('M2 6 5 3 16 13 27 3 30 6 19 16 30 26 27 29 16 19 5 29 2 26 13 16Z'),
  'breach-harvest': plate, 'phase-drain': link(rush,plate), 'adrenaline-surge': cut('M1 9H12L10 12H1ZM3 15H11V18H3ZM6 21H13L15 24H6Z') + `<g transform="translate(9 1) scale(.8 .95)">${plate}</g>`,
  'shock-absorber': link(plate,wave), 'piercing-rounds': trail,
  flashover: fire + cut('M1 11 7 15 2 5ZM25 15 30 4 31 10ZM4 24 1 19 1 26ZM28 25 31 19 31 26Z'), 'cold-circuit': link(spark,frost), avalanche: link(frost,rush),
  'live-fuse': link(fire,trail) + disc(26,6,3), 'comet-trail': link(fire,trail), icebreaker: link(rush,frost),
  backdraft: link(rush,fire), 'return-stroke': link(spark,strafe), 'deck-vise': suction+line('M3 4V8M29 24V28'),
  'frost-pocket': link(pad,frost), 'flash-vent': link(fire,split), 'jumper-cable': link(rush,spark),
  'body-check': link(rush,impact), 'short-circuit': link(impact,bolt),
  'thermal-shock': link(fire,frost), superconductor: line('M6 16 15 7 26 7M6 16 15 25 26 25') + disc(6,16,4) + disc(26,7,4) + disc(26,25,4), 'brittle-impact': link(frost,impact),
  'plasma-arc': link(fire,spark), 'meteor-slam': link(fire,impact), 'ground-fault': wall + cut('M2 9H9L13 3 17 10 22 14 12 17 18 28 3 15 12 12Z'),
  'demolition-protocol': impact+line('M3 11V4H10M22 28H29V21'),
  'zero-kelvin': radial(6,cut('M16 1 20 4 16 11 12 4Z M22 6 21 12 27 10Z'))+disc(16,16,3),
  firestorm: radial(3,cut('M14 12Q15 5 22 1L21 6 29 5 20 14Z'))+disc(16,16,4),
  'storm-network': storm + radial(3,disc(16,4,2.4)),
  'ice-stitch': link(aim,frost), 'bank-warrant': link(aim,rush), 'pilot-light': link(aim,fire),
  switchyard: link(aim,spark), 'return-round': link(aim,trail), rebound: link(pad,rush),
  'cold-crossing': link(frost,pad), firebreak: link(pad,fire), 'loop-current': link(pad,spark),
  'rescue-line': link(pad,plate), backsight: link(aim,pad), 'pile-driver': link(wall,rush),
  'cold-storage': link(wall,frost), 'kiln-door': link(wall,fire), 'ground-wire': link(wall,spark),
  lockjaw: link(wall,suction), crossbeam: link(aim,star), towline: link(pad,star),
};

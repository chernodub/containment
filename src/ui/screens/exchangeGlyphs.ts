import type {EnemyId} from '../../game/enemies/types';
import type {GuardianKind} from '../../game/enemies/bossDefinitions';

/**
 * Top-down replay silhouettes. Every glyph faces +x in local space so the
 * caller's rotation is the attack heading; the forward chevron marks the threat.
 */
type Silhouette = {
  color: string;
  /** Filled carapace pieces, drawn back to front. */
  body: string[];
  /** Stroked limbs in the family colour (legs, tails). */
  limbs?: string;
  /** Dark armour seams and plate edges. */
  plates: string;
  /** Darkened detail fills (vents, pods, eye clusters). */
  detail?: string;
};

const enemies: Record<EnemyId | GuardianKind, Silhouette> = {
  crawler: {
    color: '#9dbf74',
    body: [
      'M6-5C12-12 19-12 22-6L16-7.2C13.4-6.4 11.2-4.6 9.6-3Z',
      'M6 5C12 12 19 12 22 6L16 7.2C13.4 6.4 11.2 4.6 9.6 3Z',
      'M11 0C11-5 5-8.4-3-8.4C-10.4-8.4-15-4.6-15 0S-10.4 8.4-3 8.4C5 8.4 11 5 11 0Z',
    ],
    limbs: 'M0-8-4-14M-6-8-11-13M-11-6-17-9M0 8-4 14M-6 8-11 13M-11 6-17 9',
    plates: 'M-11-3.4C-6-5 0-5 5-3.4M-11 3.4C-6 5 0 5 5 3.4M5-3.4C8-1.6 8 1.6 5 3.4',
    detail: 'M7.4-1.6a1.2 1.2 0 1 0 0.1 0M7.4 1.6a1.2 1.2 0 1 0 0.1 0',
  },
  stalker: {
    color: '#b7a4da',
    body: [
      'M4-3Q-2-9-10-19C-2-20 8-15 12-6L9-2Z',
      'M4 3Q-2 9-10 19C-2 20 8 15 12 6L9 2Z',
      'M20 0 11-6 2-8-10-5-21 0-10 5 2 8 11 6Z',
    ],
    limbs: 'M-6-4-14-10-21-9M-6 4-14 10-21 9',
    plates: 'M10-6 6 0 10 6M-1-7-5 0-1 7M-10-5-13 0-10 5',
    detail: 'M11-3 16 0 11 3 9 0Z',
  },
  brute: {
    color: '#98bb8d',
    body: [
      'M8-8 20-15 17-9 12-3.6Z',
      'M8 8 20 15 17 9 12 3.6Z',
      'M14 0C14-10 6-16-4-16C-13-16-19-9-19 0S-13 16-4 16C6 16 14 10 14 0Z',
    ],
    plates: 'M-12-14C-7-7-7 7-12 14M-2-15.6C3-9 3 9-2 15.6M6-11C10-6 10 6 6 11M-18-4H-8M-18 4H-8',
    detail: 'M9.6-2.2a1.5 1.5 0 1 0 0.1 0M9.6 2.2a1.5 1.5 0 1 0 0.1 0',
  },
  spitter: {
    color: '#b4c76e',
    body: [
      'M9-3.4H19.6L21-2V2L19.6 3.4H9Z',
      'M12 0C12-7.4 6-11.6-2-11.6C-12-11.6-18-6.4-18 0S-12 11.6-2 11.6C6 11.6 12 7.4 12 0Z',
    ],
    plates: 'M-8-10.6C-4-4-4 4-8 10.6M2-11.4C5-6 5 6 2 11.4M9-3.4V3.4',
    detail: 'M-14-4.4a1.9 1.9 0 1 0 0.1 0M-14 4.4a1.9 1.9 0 1 0 0.1 0M-11.6 0a1.7 1.7 0 1 0 0.1 0M19.6-1.4H22V1.4H19.6Z',
  },
  carrier: {
    color: '#c99c82',
    body: [
      'M17 0 10-10-6-14-17-7-17 7-6 14 10 10Z',
    ],
    limbs: 'M8-10 14-15M8 10 14 15',
    plates: 'M10-10 13 0 10 10M-6-14-3 0-6 14M-17-7H-6M-17 7H-6M-3 0H13',
    detail: 'M-12-1.8a2.6 2.6 0 1 0 0.1 0M-9.6-8.4a2.2 2.2 0 1 0 0.1 0M-9.6 4.8a2.2 2.2 0 1 0 0.1 0M2-6.4a2 2 0 1 0 0.1 0M2 3.6a2 2 0 1 0 0.1 0',
  },
  skate: {
    color: '#78d8ce',
    body: ['M16-5Q10-4 6-10L-12-22Q-7-13-8-7L-14 0-8 7Q-7 13-12 22L6 10Q10 4 16 5L12 0Z'],
    limbs: 'M-10 0Q-16-3-24 0',
    plates: 'M8-7Q-3-4-10-12M8 7Q-3 4-10 12M11 0Q1-8-9 0 1 8 11 0Z',
  },
  needle: {
    color: '#f3c171',
    body: ['M24 0 7-2 1-7-9-5-19-9-13 0-19 9-9 5 1 7 7 2Z'],
    limbs: 'M2-4 8-10 10-9M2 4 8 10 10 9M-6-4-14-12M-6 4-14 12',
    plates: 'M15 0H-12M1-7 6 0 1 7M-8-6-3 0-8 6',
  },
  leech: {
    color: '#e97c7b',
    body: ['M4-7Q11-13 17-8C25-2 21 9 14 10Q8 11 3 6C-4 11-13-4-20 1Q-15-9-6-7Z'],
    plates: 'M6-9Q0 0 6 9M0-6Q-6-3-5 5M-6-7Q-11-6-11 0',
    detail: 'M18 0A5.5 6 0 1 1 7 0 5.5 6 0 1 1 18 0',
  },
  blister: {
    color: '#f79860',
    body: ['M20 0 13 5 17 13 7 12 4 20-2 13-11 17-11 9-20 5-14-1-18-11-9-10-6-20 0-14 9-18 10-10 19-8 14-3Z'],
    plates: 'M-3-11Q9-13 11-2T3 11-11 3-3-11ZM2-6 7 1 1 6-6 1Z',
  },
  reaper: {
    color: '#ed976e',
    body: ['M-15-1Q-14-9-2-10L12-7 15 1 8 11-6 10Z','M-1-8C-5-21 17-23 23-10Q8-16 7-6Z','M6 8 18 11 20 5 11 6Z'],
    limbs: 'M-8-7-15-15-19-11M-8 6-12 15-19 14M0 8-2 16-9 18',
    plates: 'M7-10Q2 1 8 11M-6-10-1 0-6 10M1-17Q10-21 18-14',
  },
  viper: {
    color: '#b2cc67',
    body: ['M21 0 13-6C5-20-4-12-1-3S-9 2-13-4Q-20-11-24 0C-17-7-15 9-6 9Q-1 15 12 6Z'],
    plates: 'M12-7 7 0 12 7M-1-9 3 0-3 9M-14-5-16 0M-8 1-11 6',
  },
  harrier: {
    color: '#aea7ef',
    body: ['M9 0Q6-23-8-20L-2-4Q-15-20-19-13L-5 0-19 13Q-15 20-2 4L-8 20Q6 23 9 0Z','M19 0 11-5-6-3-22 0-6 3 11 5Z'],
    plates: 'M4-4 0-15M4 4 0 15M10-5 7 0 10 5M-8-3-8 3',
  },
  mortar: {
    color: '#d3b479',
    body: ['M-4-15C-24-15-25 16-5 15Q9 15 10 6L20 7 21-7 10-6Q6-15-4-15Z'],
    limbs: 'M7-6 14-12M7 6 14 12',
    plates: 'M-6 0Q-2 5 0 0C3-9-11-9-13-1S-2 14 5 6Q10 1 6-9M15-6V6',
  },
  quillback: {
    color: '#ddbd88',
    body: ['M18 0 10-8-1-19 0-10-14-17-9-9-23-11-13-4-24 0-13 4-23 11-9 9-14 17 0 10-1 19 10 8Z'],
    plates: 'M10-8Q3 0 10 8M4-5-10-10M3-2-14-4M3 2-14 4M4 5-10 10',
  },
  siren: {
    color: '#f286af',
    body: ['M-20 0Q-12-12 2-6L17-16 13-6 22 0 13 6 17 16 2 6Q-12 12-20 0Z'],
    limbs: 'M-3-6-7-13M-3 6-7 13M-11-4-16-9M-11 4-16 9',
    plates: 'M4-8Q-4 0 4 8M9-11 8 0 9 11M-12 0H-3',
    detail: 'M13-4 18 0 13 4 10 0Z',
  },
  bastion: {
    color: '#a3c4d6',
    body: ['M-19 0-15-11-2-14-4-20 12-16 19 0 12 16-4 20-2 14-15 11Z'],
    plates: 'M-3-18Q8 0-3 18M5-17Q16 0 5 17M3 0H19M0-9 12-13M0 9 12 13M-16-9-9 0-16 9',
  },
  ram: {
    color: '#d3b17e',
    body: ['M-17 0-11-11 5-14 14-7 23 0 14 7 5 14-11 11Z','M0-7Q-3-21 22-16L13-12 9-5ZM0 7Q-3 21 22 16L13 12 9 5Z'],
    plates: 'M18 0H-5M-7-12 0 0-7 12M4-13 9 0 4 13',
  },
  mauler: {
    color: '#e68b6f',
    body: ['M-20 0-12-11 4-13 12 0 4 13-12 11Z','M-2-11Q12-26 20-14L17-6 9-5ZM-2 11Q12 26 20 14L17 6 9 5Z'],
    plates: 'M-10-10Q0 0-10 10M-1-11 5 0-1 11M8-17 14-5M8 17 14 5',
  },
  weaver: {
    color: '#cda3d7',
    body: ['M-19 0-11-10-2-9 3-5 10-8 16 0 10 8 3 5-2 9-11 10Z'],
    limbs: 'M9-4 12-15 20-12M3-4 2-17 10-20M-4-6-11-16-20-12M9 4 12 15 20 12M3 4 2 17 10 20M-4 6-11 16-20 12',
    plates: 'M3-6Q0 0 3 6M-14 0-8-6-2 0-8 6Z',
  },
  bell: {
    color: '#7acfe2',
    body: ['M10-13Q-4-21-14-7L-13 7Q-4 21 10 13L16 0Z'],
    limbs: 'M-9-8Q-20-9-19-14M-12-3-23-5M-12 3-23 5M-9 8Q-20 9-19 14',
    plates: 'M0-10C14-10 14 10 0 10S-14-10 0-10ZM0-15V-6M0 15V6M-14 0H-6M16 0H6',
  },
  choir: {
    color: '#b0d27e',
    body: ['M17 0 11-8 2-8-5-17-13-14-12-6-22-5-20 5-12 6-13 14-5 17 2 8 11 8Z'],
    plates: 'M-13-5-2 0-13 5M-5-17 2-3-13-11M-5 17 2 3-13 11M4-7Q0 0 4 7',
    detail: 'M-11-12-6-14-4-9-9-8ZM-11 12-6 14-4 9-9 8ZM-19-3H-14V3H-19Z',
  },
  warden: {
    color: '#edc388',
    body: [
      'M2-8 9-17 19-16 22-11 13-9Z M2 8 9 17 19 16 22 11 13 9Z',
      'M17 0 12-6 4-15-13-19-9-13-21-12-13-6-20 0-13 6-21 12-9 13-13 19 4 15 12 6Z',
    ],
    plates: 'M-13-6Q-2-9 8-7L12 0 8 7Q-2 9-13 6M-9-13 1-9M-9 13 1 9M-16 0H12',
    detail: 'M-18 0-6-3 7 0-6 3ZM9-5 15-3 12-1ZM9 5 15 3 12 1Z',
  },
  matron: {
    color: '#f597ba',
    limbs: 'M-7-10-13-18-20-15M-7 10-13 18-20 15M2-12 5-18 12-17M2 12 5 18 12 17',
    body: [
      'M9-4Q17-17 22-5L18-8 15-2ZM9 4Q17 17 22 5L18 8 15 2Z',
      'M16 0Q15-9 6-11L-6-14Q-21-14-21 0Q-21 14-6 14L6 11Q15 9 16 0Z',
    ],
    plates: 'M-15-12Q-10 0-15 12M-8-14Q-2 0-8 14M-1-12Q6 0-1 12M6-11Q13 0 6 11',
    detail: 'M-19 0Q-11-4 8 0Q-11 4-19 0ZM10-4 14-2 11-1ZM10 4 14 2 11 1Z',
  },
  queen: {
    color: '#d4a2ab',
    body: [
      'M12-7 22-14 19-5Z',
      'M12 7 22 14 19 5Z',
      'M4-10 7-19 11-9Z',
      'M4 10 7 19 11 9Z',
      'M21 0 11-10-6-13-20-7-24 0-20 7-6 13 11 10Z',
    ],
    plates: 'M11-10 15 0 11 10M-6-13-2 0-6 13M-20-7-15 0-20 7M-2 0H15',
    detail: 'M15.8-2.4 18.6 0 15.8 2.4Z',
  },
};

export function exchangeEnemy(family: EnemyId | GuardianKind, x: number, y: number, angle: number, scale = 1, radial = false): string {
  const {color, body, limbs, plates, detail} = enemies[family];
  return `<g class="exchange-glyph exchange-enemy" data-family="${family}" transform="translate(${x} ${y}) rotate(${angle*180/Math.PI}) scale(${scale})">
    ${limbs ? `<path class="exchange-limb" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" d="${limbs}"/>` : ''}
    ${body.map(d => `<path fill="${color}" d="${d}"/>`).join('')}
    <path class="exchange-plate" fill="none" stroke="#0a151a" stroke-width="1.1" stroke-opacity="0.55" stroke-linecap="round" d="${plates}"/>
    ${detail ? `<path class="exchange-detail" fill="#0a151a" fill-opacity="0.72" stroke="none" d="${detail}"/>` : ''}
    ${radial ? '' : `<path class="exchange-enemy-mark" fill="none" stroke="${color}" d="M25-5 30 0 25 5"/>`}
  </g>`;
}

export function exchangeMarine(x: number, y: number, angle: number, ghost = false, scale = 1): string {
  return `<g class="exchange-glyph exchange-marine${ghost?' exchange-ghost':''}" transform="translate(${x} ${y}) rotate(${angle*180/Math.PI}) scale(${scale})">
    <path class="exchange-cannon" d="M1 5.4H17.4L18.6 6.6V9.4L17.4 10.6H1Z"/>
    <path class="exchange-torso" d="M6-6C2-9.6-6-9.6-9.6-6.4L-11 0-9.6 6.4C-6 9.6 2 9.6 6 6L8.4 0Z"/>
    <path class="exchange-pauldron" d="M3-7.4C3-13.4-7.6-14.6-10.6-9.6C-9.4-7.6-5-6.6 3-7.4Z"/>
    <path class="exchange-pauldron" d="M3 7.4C3 13.4-7.6 14.6-10.6 9.6C-9.4 7.6-5 6.6 3 7.4Z"/>
    <circle class="exchange-helmet" cx="0.6" cy="0" r="4.8"/>
    <path class="exchange-ridge" fill="none" stroke-width="1.2" d="M-3.6 0H0.4"/>
    <path class="exchange-visor" d="M2.6-3.4A4.4 4.4 0 0 1 2.6 3.4"/>
  </g>`;
}

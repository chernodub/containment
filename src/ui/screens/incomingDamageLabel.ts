import type {IncomingDamageReceipt} from '../../game/abilities/RunStats';
import {ENEMIES} from '../../game/enemies/catalog';
import type {EnemyId} from '../../game/enemies/types';

const strikes: Record<EnemyId, string> = {
  crawler: 'scissor bite', stalker: 'scythe lunge', brute: 'cleaver sweep',
  spitter: 'mortar-mouth bite', carrier: 'brood-claw slam', queen: 'strike',
  skate: 'wing slash', needle: 'spear thrust', leech: 'draining bite', blister: 'rupture',
  reaper: 'sickle sweep', viper: 'fang strike', harrier: 'dive',
  mortar: 'beak snap', quillback: 'quill jab', siren: 'throat lash',
  bastion: 'shield bash', ram: 'gore', mauler: 'hammer blow',
  weaver: 'claw strike', bell: 'tendril sweep', choir: 'bite',
};

/** Name only the source carried by the actual hurt receipt, never a nearby threat. */
export function incomingDamageLabel(receipt: Pick<IncomingDamageReceipt, 'source' | 'enemyFamily'>): string {
  const family = receipt.enemyFamily ? ENEMIES[receipt.enemyFamily].label : 'Enemy';
  switch (receipt.source) {
    case 'enemy-contact': return `${family} ${receipt.enemyFamily ? strikes[receipt.enemyFamily] : 'melee strike'}`;
    case 'enemy-charge': return `${family} charge`;
    case 'enemy-projectile': return `${family} ${receipt.enemyFamily === 'quillback' ? 'quill' : receipt.enemyFamily === 'spitter' ? 'acid shot' : receipt.enemyFamily === 'siren' ? 'beam' : 'projectile'}`;
    case 'acid-pool': return receipt.enemyFamily ? `${family} acid pool` : 'Acid pool';
    case 'boss-attack': return receipt.enemyFamily ? `${family} area blast` : 'Boss attack';
    case 'self-blast': return 'Your own blast';
    case 'scripted': return 'Scripted damage';
    case 'unknown': return 'Unknown damage source';
  }
}

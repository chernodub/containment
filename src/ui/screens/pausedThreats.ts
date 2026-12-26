import type {DepthGame} from '../../DepthGame';
import type {EnemySnapshot} from '../../game/enemies/EnemySystem';
import type {GuardianKind} from '../../game/enemies/bossDefinitions';
import type {EnemyId} from '../../game/enemies/types';
import {ENEMIES} from '../../game/enemies/catalog';
import type {DepthRenderer} from '../../render/DepthRenderer';
import {getHeadquartersReturn, getVisibleThreats} from '../gameAdapter';
import {specimenImage, studioImage} from '../studioArt';
import {icon} from '../icons';

type Subject = EnemyId | GuardianKind;
type Entry = readonly [attack: string, response: string];
const tactics: Record<Subject, Entry> = {
  crawler: ['Pursuit', 'Cut a path out of the crowd before it reaches your flanks.'],
  skate: ['Banking run', 'Wait for the fins to level out, then fire down its straight final run.'],
  needle: ['Spear thrust', 'Dodge across its line, then fire as it backs away.'],
  leech: ['Feeding bite', 'Break contact before it bites. Any health you lose heals it.'],
  blister: ['Rupture', 'Kill it during the swell, or step fully outside the circle.'],
  stalker: ['Ambush', 'Watch your sides for a shimmer. Sidestep the narrow pounce.'],
  reaper: ['Sickle sweep', 'Back out of its reach. A short sidestep leaves you inside the arc.'],
  viper: ['Double strike', 'Dodge across the first bite and keep moving. It strikes twice.'],
  harrier: ['Interception', 'Change direction once it commits. Find cover before you reload.'],
  spitter: ['Acid shot', 'Duck behind solid cover or move across the shot.'],
  mortar: ['Acid bombardment', 'Leave the marked patch before impact. Wait for the acid to clear.'],
  quillback: ['Four quills', 'At range, stand in the gap between the two inner quills.'],
  siren: ['Focused beam', 'Cross the painted lane while the throat is opening.'],
  carrier: ['Hatchlings', 'Leave room for the second wave when the carrier falls.'],
  weaver: ['Protective link', 'Fire on the Weaver to cut the shield around its ally.'],
  bell: ['Pressure ring', 'Move inside the ring or beyond its outer edge to avoid the shove.'],
  choir: ['Mending song', 'Shoot the singer before its ally recovers health.'],
  brute: ['Armored charge', 'Sidestep the rush, then fire while it recovers.'],
  bastion: ['Frontal shield', 'Circle past the shell. Its turning speed limits what it can protect.'],
  ram: ['Horn charge', 'Lure it toward a bulkhead and sidestep. Fire while it’s stunned.'],
  mauler: ['Rage', 'Break the last plate from a distance. It moves faster without armor.'],
  warden: ['Siege charge', 'Draw the rush into a wall. Stay clear of its long reach when it turns.'],
  matron: ['Brood call', 'Sustain fire as its ribs open to interrupt the brood call.'],
  queen: ['Nests', 'Destroy the nests and fire on the Queen while she’s exposed.'],
};

// A family with a ranged attack can also strike at point-blank range.
// The illustrated counter should answer the warning on the floor.
function counter(id: Subject, current?: EnemySnapshot): Entry {
  const power = current?.elitePower;
  if (power?.phase === 'warning' || power?.phase === 'active') {
    if (power.id === 'lance') return tactics.siren;
    if (power.id === 'link') return ['Guard link', 'Hit the source of the strand to cut its ally’s protection.'];
    if (power.id === 'ring' && id !== 'bell')
      return ['Shock ring', 'Step inside the inner circle or outside the ring.'];
  }
  if (current?.meleePhase === 'windup' || current?.meleePhase === 'strike') {
    switch (id) {
      case 'ram': case 'weaver': case 'quillback':
        return ['Thrust', 'Dodge sideways across the narrow lane.'];
      case 'brute': case 'warden': case 'mortar': case 'bell':
        return ['Sweep', 'Back out of the arc, then shoot while it recovers.'];
      case 'spitter': case 'siren': case 'choir': case 'carrier': case 'matron':
        return ['Close strike', 'Step out of the marked area and fire as it recovers.'];
    }
  }
  if (current?.maxArmor && !current.armor) {
    if (id === 'bastion') return ['Shield broken', 'The shell can’t deflect your shots anymore. Fire from any angle.'];
    if (id === 'mauler') return ['Enraged', 'The last plate is gone. Keep moving to stay out of reach of its clubs.'];
  }
  return tactics[id];
}

function warning(enemy: EnemySnapshot) {
  return !!(enemy.windupMs || enemy.chargeMs || enemy.broodRemainingMs ||
    enemy.meleePhase === 'windup' || enemy.meleePhase === 'strike' ||
    enemy.elitePower?.phase === 'active' || enemy.elitePower?.phase === 'warning');
}

function entry(id: Subject, group?: EnemySnapshot[]) {
  // A committed strike takes priority over rank, including in mixed packs.
  const current = group?.find(warning) ?? group?.find(enemy => enemy.elite) ?? group?.[0];
  const attacking = current && warning(current);
  const elite = group?.filter(enemy => enemy.elite).length ?? 0;
  const name = id === 'matron' ? 'Matron' : id === 'warden' ? 'Warden' : ENEMIES[id].label;
  const [technique, response] = counter(id, current);
  const portrait = id === 'queen' ? studioImage('route-legacy-queen') : specimenImage(id, !!current?.elite);
  const rank = elite ? `<span>${icon('elite')}${elite > 1 ? elite + ' elites' : '1 elite'}</span>` : '';
  return {attacking, html: `<li data-threat="${id}" data-warning="${!!attacking}">
    <div class="threat-photo">${portrait}</div>
    <div class="threat-file">
      <div class="threat-name"><h4>${name}</h4>${group && group.length > 1 ? `<b>×${group.length}</b>` : ''}${rank}</div>
      <strong>${attacking ? icon('warning') : ''}${technique}</strong>
      <p>${response}</p>
    </div>
  </li>`};
}

/** The cards reflect the frozen scene and confirmed kills. Reading them never unlocks a scan. */
export function pausedThreats(game: DepthGame, renderer: DepthRenderer): string {
  const {enemies, queen} = getVisibleThreats(game, renderer);
  const active = new Map<Subject, EnemySnapshot[]>();
  if (queen) active.set('queen', []);
  for (const enemy of enemies) {
    const id = enemy.champion ?? enemy.type;
    const group = active.get(id);
    if (group) group.push(enemy);
    else active.set(id, [enemy]);
  }
  const {kills, guardians} = getHeadquartersReturn(game);
  const seen = new Set<Subject>(guardians);
  for (const id of Object.keys(kills) as EnemyId[]) {
    // The run ledger counts the Warden and Matron in their parent family.
    const trophy = id === 'brute' ? 'warden' : id === 'carrier' ? 'matron' : undefined;
    if (kills[id] > (trophy ? guardians.filter(g => g === trophy).length : 0)) seen.add(id);
  }
  for (const id of active.keys()) seen.delete(id);
  if (!active.size && !seen.size) return `<section class="threat-intro">
    ${studioImage('lesson-crawler')}
    <div><h3>No enemies in view</h3>
      <p>Pause during a fight to identify the creatures on screen and see how to avoid their attacks.</p>
      <p>Defeat a creature to recover its scan in Headquarters.</p>
    </div>
  </section>`;

  const now = [...active.entries()].sort((a, b) => Number(b[1].some(warning)) - Number(a[1].some(warning)));
  const pages: string[] = [];
  const append = (heading: string, entries: ReturnType<typeof entry>[]) => {
    for (let i = 0; i < entries.length; i += 6) {
      const page = entries.slice(i, i + 6);
      pages.push(`<section class="threat-page" ${pages.length ? 'hidden' : ''}>
        <h3>${heading}${page.some(item => item.attacking)
          ? `<span>${icon('warning')} Attack in progress</span>` : ''}</h3>
        <ul>${page.map(item => item.html).join('')}</ul>
      </section>`);
    }
  };
  append('In view', now.map(([id, group]) => entry(id, group)));
  append('Defeated this run', [...seen].map(id => entry(id)));
  return `<div class="threat-list">
    ${pages.length > 1 ? `<nav aria-label="Threat pages">
      <button id="threat-prev" aria-label="Previous threats" title="Previous page">${icon('arrow')}</button>
      <span role="status">1 / ${pages.length}</span>
      <button id="threat-next" aria-label="Next threats" title="Next page">${icon('arrow')}</button>
    </nav>` : ''}
    ${pages.join('')}
  </div>`;
}

/** Keep focus on the same arrow across pages and leave tab travel alone. */
export function bindThreatPages(root: HTMLElement) {
  const panel = root.querySelector<HTMLElement>('#pause-tabpanel');
  const pages = panel?.querySelectorAll<HTMLElement>('.threat-page');
  if (!panel || !pages || pages.length < 2) return;
  const status = panel.querySelector<HTMLElement>('.threat-list [role="status"]')!;
  let index = 0;
  const step = (direction: number) => {
    pages[index].hidden = true;
    index = (index + direction + pages.length) % pages.length;
    pages[index].hidden = false;
    status.textContent = `${index + 1} / ${pages.length}`;
    panel.scrollTop = 0;
  };
  panel.querySelector<HTMLButtonElement>('#threat-prev')!.onclick = () => step(-1);
  panel.querySelector<HTMLButtonElement>('#threat-next')!.onclick = () => step(1);
  panel.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  });
}

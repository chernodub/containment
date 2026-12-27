import type { BroodSpecies } from '../enemies/species';
import type { StoryTemplateId } from '../roguelike/storyRooms';
import { openingRoll } from './authoredEncounters';
import type { EncounterSpawn } from './EncounterDirector';

type Screen = 'skate' | 'leech' | 'needle' | 'blister';
type Flank = 'reaper' | 'harrier' | 'viper';
type Range = 'mortar' | 'quillback' | 'siren';
type Front = 'bastion' | 'mauler' | 'ram' | 'bell' | 'weaver' | 'choir';

type Roster = {
  screen: readonly Screen[];
  flank?: readonly Flank[];
  ranged?: Range;
  front?: readonly Front[];
};

/** A room keeps its fauna when the two sides of a junction swap. Early
 * encounters teach the original commitment first. Later rooms pair a few
 * recognisable silhouettes so the player can anticipate the next breach. */
const rooms: Record<StoryTemplateId, Roster> = {
  'awakening-bay':          {screen: ['skate']},
  'passenger-vault':        {screen: ['skate','needle']},
  'residential-gallery':    {screen: ['needle','skate']},
  'communal-atrium':        {screen: ['leech','skate'], flank: ['reaper']},
  'crew-checkpoint':        {screen: ['needle','leech'], flank: ['reaper'], ranged: 'quillback', front: ['bastion']},
  'armory':                 {screen: ['blister','needle'], ranged: 'quillback'},
  'freight-hold':           {screen: ['skate','blister'], flank: ['harrier'], front: ['weaver']},
  'breached-loading-bay':   {screen: ['leech','skate'], flank: ['viper','harrier'], ranged: 'mortar', front: ['mauler']},
  'relay-racks':            {screen: ['needle','skate'], flank: ['viper'], ranged: 'siren'},
  'transmission-chamber':   {screen: ['needle','blister'], flank: ['harrier'], ranged: 'quillback', front: ['bastion','mauler']},
  'diagnostic-gallery':     {screen: ['leech','skate'], flank: ['viper'], ranged: 'siren', front: ['bell','weaver']},
  'safety-interlock-station':{screen: ['blister','needle'], flank: ['reaper'], ranged: 'mortar', front: ['ram','weaver']},
  'coolant-plant':          {screen: ['skate','needle'], flank: ['harrier','reaper'], ranged: 'mortar'},
  'service-shaft-landing':  {screen: ['needle','leech'], flank: ['viper','harrier'], ranged: 'quillback', front: ['mauler','ram']},
  'infested-workshop':      {screen: ['leech','blister'], flank: ['reaper','viper'], front: ['choir','weaver']},
  'swarm-junction':         {screen: ['skate','leech','blister'], flank: ['harrier','viper'], ranged: 'mortar', front: ['choir','mauler']},
  'shielding-gate':         {screen: ['needle','blister'], flank: ['reaper','harrier'], ranged: 'siren', front: ['bastion','bell']},
  'containment-annulus':    {screen: ['skate','needle','leech'], flank: ['viper','reaper'], ranged: 'quillback', front: ['bell','ram']},
  'manual-control-chamber': {screen: ['leech','needle'], flank: ['viper','harrier'], ranged: 'mortar', front: ['weaver','bastion']},
  'overload-floor':         {screen: ['skate','blister','needle'], flank: ['harrier','reaper'], ranged: 'siren', front: ['ram','choir','mauler']},
};

function featured(a: EncounterSpawn) {
  return a.guardian || a.lesson || a.priority || a.guardianReserveAtMs !== undefined ||
    a.afterHeavyRecovery || a.rehearsalFlank || a.reserve || a.shutterSpitter || a.cargoLoader ||
    a.fixedIngress || a.openingExchange || a.lateExchange || a.grilleLead !== undefined ||
    a.thresholdEscort || a.interceptionEscort || a.grilleEscort || a.grilleDelayedEscort || a.consoleReserve ||
    a.consoleLead || a.consoleHold || a.augmentPosition || a.approachLeadMs || a.afterMarkedClutch;
}

/** Compose bodies only after the director has placed its lessons, reserves,
 * hatches, paired firing lanes and priority targets. Preserve every hatch,
 * the surge clocks, headcount, elite rolls and brood parents. */
export function roomRoster(templateId: string, seed: number, position: number) {
  const roster: Roster | undefined = rooms[templateId as StoryTemplateId];
  let flank = 0, front = 0, lunges = 0, duelists = 0, leaders = 0;
  return (arrivals: EncounterSpawn[], beat: number, pack: boolean) => {
    if (!roster || arrivals.some(a => a.guardian || a.lesson) || (!position && !pack)) return;
    const offset = openingRoll(seed,position,0x5420 + beat);
    let wave = 0, shooters = 0, anchors = 0;
    // Give one body in a substantial screen its full size and health.
    // The rank rotates across waves without consuming the director's RNG.
    // A counterattack always retains the original pay and supply cadence.
    const lead = position>=3 && !pack ? 4 + offset % 5 : -1;
    let led = false;
    const anchorCount = arrivals.filter(a => a.enemyId === 'brute' && !featured(a)).length;
    for (let i=0; i<arrivals.length; i++) {
      const a = arrivals[i];
      if (a.enemyId === 'stalker') lunges++;
      if (a.enemyId === 'spitter') shooters++;
      if (featured(a)) continue;
      let id: BroodSpecies | undefined;
      if (a.enemyId === 'crawler' && a.fodder) {
        const index = wave++;
        // Keep the head of every rush familiar. A single delayed radial
        // burst leaves a readable path through a dense pack.
        if (index===0 || (position<3 ? index%4!==2 : index%3===0)) continue;
        const pick = roster.screen[(Math.floor(index/3) + offset) % roster.screen.length];
        if (pick==='blister' && index%3!==1) continue;
        id = pick;
        if (!led && lead>=0 && index>=lead && !a.reinforcement) {
          const elite = position>=5 && (position+leaders)%2===0;
          const leader = (position+leaders++)%5===0 ? 'crawler' : id;
          arrivals[i] = Object.freeze({...a,enemyId:leader,fodder:undefined,elite});
          led = true;
          continue;
        }
      } else if (a.enemyId === 'spitter' && shooters%3===2 && !a.reinforcement) {
        id = roster.ranged;
      } else if (a.enemyId === 'stalker' && roster.flank) {
        if (templateId==='service-shaft-landing' && lunges<=2) continue;
        // A single flanker can arrive in a different beat from its
        // counterpart. Count across the room, not just this doorway.
        if (position===3 && beat===0) continue;
        if (duelists++%2!==(position<=4 ? 0 : 1)) continue;
        id = roster.flank[flank++%roster.flank.length];
      } else if (a.enemyId === 'brute' && roster.front) {
        // Leave the opening anchor for gallery staging and the return shot.
        if (templateId==='diagnostic-gallery' && beat===0 && anchors===0) { anchors++; continue; }
        if (anchors++%3===0 && anchorCount>1 || pack && position<7) continue;
        id = roster.front[front++%roster.front.length];
        // The marked Carrier cannot be shielded. Give the lone Brute
        // an escort in the second anchor slot used on Veteran. Bring
        // one reserve forward at that hatch, leaving the map's timed
        // groups intact even when another entrance has been sealed.
        if (templateId==='freight-hold' && id==='weaver' && anchorCount===1) {
          const slot = arrivals.findIndex((o,j)=>j>i && o.breachId===a.breachId &&
            o.reinforcement && o.enemyId==='crawler' && o.fodder && !featured(o));
          if (slot>=0) {
            const atMs = Math.min(a.atMs+450,arrivals[i+1].atMs);
            const [escort] = arrivals.splice(slot,1);
            arrivals.splice(i+1,0,Object.freeze({...escort,atMs,enemyId:id,role:'brood',
              fodder:undefined,reinforcement:false}));
          }
          continue;
        }
      }
      if (!id) continue;
      const role = id==='weaver'||id==='choir'||id==='bell' ? 'brood' : a.role;
      arrivals[i] = Object.freeze({...a,enemyId:id,role});
    }
  };
}

import type {TemplateId} from '../roguelike/types';
import {DIFFICULTIES} from '../difficulty';
import type {AuthoredBeat,BreachPack,EncounterGrammar} from './authoredEncounters';
import type {EncounterOptions,EncounterSpawn} from './EncounterDirector';
import {FODDER_SPACING_MS} from './swarmTuning';

// Map order is the two northern hatches followed by the two southern ones.
// Keep the calls in deck coordinates. A rotation around the centroid would
// send the flanking packs down a different corridor on each seed.
const NW=0, NE=1, SW=2, SE=3;
const pack=(atMs:number,hatch:BreachPack['hatch'],crawlers:number,lead?:BreachPack['lead']):BreachPack=>
  Object.freeze({atMs,hatch,crawlers,lead});
const attack=(grammar:AuthoredBeat['grammar'],label:string,...packs:BreachPack[]):AuthoredBeat=>
  Object.freeze({grammar,label,packs:Object.freeze(packs),cleanup:'rush',lullMs:2000,groups:Object.freeze([])});

/** Local counterattacks use the regular director, warning, cap and cleanup.
 * The first push establishes a lane. The next cuts across the player's escape
 * route, with time to turn before the last pack reaches the same crossing. */
export const COUNTERATTACKS:Readonly<Partial<Record<TemplateId,readonly AuthoredBeat[]>>>={
  'awakening-bay':[
    attack('swarm','Sweep the recovery loop',
      pack(450,SW,3),pack(2900,SE,4),pack(5350,NE,5),pack(7850,SE,4)),
    attack('crossfire','Use the pods to cut the firing lane',
      pack(550,NE,3,'spitter'),pack(3000,SE,4),pack(5400,NW,5),pack(7900,SW,4)),
    attack('pincer','Break through one side of the rush',
      pack(450,SE,5),pack(2650,NW,5),pack(5200,NE,4),pack(7350,SW,4),pack(8200,SE,4)),
  ],
  'passenger-vault':[
    attack('interception','Draw the Brute around the pod row',
      pack(500,NE,3,'brute'),pack(2650,SE,5),pack(4850,SW,5),pack(7200,NE,5)),
    attack('crossfire','Cross the rows between volleys',
      pack(500,SE,5,'spitter'),pack(2750,SW,5),pack(5100,NW,4,'spitter'),pack(7500,NE,6),pack(9500,SE,5)),
  ],
  'residential-gallery':[
    attack('interception','Turn back through the doorways',
      pack(450,NE,5),pack(2600,SE,4,'stalker'),pack(4700,NW,6),pack(7100,SW,5)),
    attack('pincer','Cut a path past the Brute',
      pack(550,SW,4,'brute'),pack(2400,NW,5),pack(4600,SE,5),pack(6300,NE,4,'stalker')),
  ],
  'communal-atrium':[
    attack('crossfire','Circle the garden to reach the Spitter',
      pack(500,NE,5,'spitter'),pack(2900,SW,6),pack(5050,SE,6),pack(7400,NW,6)),
    attack('interception','Watch the dining court flank',
      pack(450,NW,6),pack(2200,SE,4,'stalker'),pack(4500,SW,5),pack(6300,NE,6)),
  ],
  'crew-checkpoint':[
    attack('pincer','Clear one side of the checkpoint',
      pack(450,NW,7),pack(2200,NE,6,'brute'),pack(4650,SW,7),pack(7000,SE,8)),
    attack('crossfire','Push through the checkpoint under fire',
      pack(450,NE,6,'spitter'),pack(2450,SW,6),pack(4700,SE,7,'spitter'),pack(6900,NW,8)),
  ],
  armory:[
    attack('interception','Keep the lockers between you and the flank',
      pack(500,SW,7),pack(2300,NE,6,'stalker'),pack(4400,NW,7),pack(6400,SE,7,'stalker'),pack(8700,NE,6)),
  ],
  'freight-hold':[
    attack('crossfire','Cross behind the freight stacks',
      pack(500,SE,7,'spitter'),pack(2500,SW,7),pack(4700,NE,6,'brute'),pack(6900,NW,7),pack(8900,SE,6)),
  ],
  'breached-loading-bay':[
    attack('pincer','Keep an escape lane along the hull',
      pack(450,SW,7,'brute'),pack(2300,NE,7),pack(4600,NW,6,'stalker'),pack(7000,SE,8),pack(9400,NE,7)),
  ],
  'relay-racks':[
    attack('swarm','Sweep the aisles before the rush converges',
      pack(450,NW,8),pack(2200,SW,8),pack(4100,NE,8),pack(6000,SE,8),pack(6900,NW,5)),
  ],
  'diagnostic-gallery':[
    attack('interception','Break the flank around the recorder',
      pack(500,NE,8,'stalker'),pack(2450,NW,7),pack(4400,SE,7,'brute'),pack(6650,SW,8),pack(8600,NE,8)),
  ],
  'infested-workshop':[
    attack('swarm','Sweep the workshop perimeter',
      pack(450,SW,9),pack(2300,NW,9),pack(4200,NE,8),pack(6300,SE,8),pack(7750,SW,8)),
  ],
  'shielding-gate':[
    attack('crossfire','Close on the firing lanes behind the shield wall',
      pack(450,NW,8,'spitter'),pack(2250,SE,9),pack(4300,NE,8,'spitter'),pack(6400,SW,8),pack(8400,SE,9,'stalker')),
  ],
  'containment-annulus':[
    attack('pincer','Break the rush circling the ring',
      pack(450,NW,8,'brute'),pack(2100,NE,9),pack(4050,SE,8),pack(5950,SW,8,'stalker'),pack(8100,NW,10)),
  ],
  'manual-control-chamber':[
    attack('interception','Cut off the rush at the console',
      pack(450,SE,9),pack(2350,NW,8,'stalker'),pack(4550,NE,9),pack(6750,SW,8,'brute'),pack(8450,SE,8)),
  ],
};

const roles = {crawler:'screen',brute:'anchor',spitter:'ranged',stalker:'flanker'} as const;

/** Keep pack sizes independent of the late-game specialist multipliers.
 * A sealed bulkhead can leave fewer than four active hatches, so fold the
 * pattern onto the open entries. The director sorts and admits these as usual. */
export function counterattackSpawns(
  packs:readonly BreachPack[], grammar:EncounterGrammar, beat:number,
  {node,breachIds,difficulty='standard'}:EncounterOptions,
):EncounterSpawn[] {
  const scale=DIFFICULTIES[difficulty].waves/DIFFICULTIES.standard.waves;
  const arrivals:EncounterSpawn[]=[];
  function add(enemyId:keyof typeof roles,breachId:string,atMs:number){
    arrivals.push(Object.freeze({
      type:'spawn-request',spawnId:`${node.id}:counterattack-${beat}-${arrivals.length}`,
      atMs,wave:node.depth+1,enemyId,elite:false,breachId,beat,grammar,role:roles[enemyId],
      ...(enemyId==='crawler'?{fodder:true as const}:{}),
      ...(enemyId==='stalker'?{fixedIngress:true as const}:{}),
    }));
  }
  for(const {hatch,crawlers,lead,atMs} of packs){
    const breachId=breachIds[hatch%breachIds.length];
    if(lead)add(lead,breachId,atMs);
    const start=atMs+(lead?600:0);
    const count=Math.round(crawlers*scale);
    for(let i=0;i<count;i++)add('crawler',breachId,start+i*FODDER_SPACING_MS);
  }
  return arrivals;
}

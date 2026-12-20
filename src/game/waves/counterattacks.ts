import {DIFFICULTIES} from '../difficulty';
import type {BreachPack,EncounterGrammar} from './authoredEncounters';
import type {EncounterOptions,EncounterSpawn} from './EncounterDirector';
import {FODDER_SPACING_MS} from './swarmTuning';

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

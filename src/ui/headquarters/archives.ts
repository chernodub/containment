import {ABILITY_CATALOG,ABILITY_KEYS} from '../../game/abilities/catalog';
import {isDraftableAbility, DIVISIONS} from '../../game/roguelike/divisions';
import {stationLinks,STATION_CATALOG_EDITION} from '../../game/roguelike/stations';
import {ROOM_STORY_ROUTE} from '../../game/roguelike/storyRooms';
import {liaisonProgress,LIAISON_THRESHOLD,type FieldRecord} from '../fieldRecord';
import {repeatCoreOf} from '../repeatCore';
import {icon} from '../icons';
import {studioImage} from '../studioArt';
import {issuingBay,facilities,CREATURES,type Archive,type Bay,type Creature,type Headquarters} from './progress';

const notes = {
  crawler:'A split carapace, worn smooth along the belly. The first tracks on the bay floor ran underneath the occupied pods.',
  spitter:'The specimen cabinet has a new glass floor. The old one lasted eleven seconds under a single drop.',
  brute:'We matched the ridges on its crown to the dents in the crew checkpoint. The dents were on both sides.',
  stalker:'The limb joints fold almost flat. A service camera caught one waiting behind a loose door seal.',
  carrier:'What looked like a second rib cage was a nursery. The smaller tracks all started in the same footprint.',
  warden:'The old security scanners marked this one as a wall. It stayed at its post long after the crew had gone.',
  matron:'Every pressure sensor at the junction pulsed in time with her. For a while the ship had two hearts.',
};
const tapes = [
  [0,'Ivo Sen','Night porter','I left the light on in Thirteen. The switch sticks. Hit it twice, then wait.'],
  [2,'Mara Vale','Pod 042 · Passenger','We put our names on the outside, just in case. Mine’s the one with the little pear drawn next to it.'],
  [4,'Oren Vale','Pod 043 · Passenger','Mara and I practised saying our new address all the way to the lifts. We haven’t seen the street yet.'],
  [6,'S. Okafor','Tool keeper','Somebody took the brass plate off the press. Look under it. Every apprentice who worked here signed the other side.'],
  [8,'Lin Ko','Pod 119 · Passenger','Eight pear seeds. I counted them into the cargo bag myself. If the rest gets lost, that’s enough for an orchard.'],
  [10,'Receiving desk','New Earth · Uplink','We heard you through the carrier noise. The whole room went quiet. Then every phone on the wall started ringing.'],
  [12,'Ivo Sen','Service channel','The door lamps still say rescue. The independent panel says otherwise. I’m copying both readings onto this tape.'],
  [16,'Tala Mori','Pod 508 · Passenger','A house with a little room by the window. Enough for a piano. Everything else we can work out when we get there.'],
  [19,'Manual station','Local buffer','No automatic command received. The authorization key is warm from the last hand that held it.'],
  [20,'Receiving desk','New Earth · Memorial','No further signal. We read out the manifest instead. When we got to the end, we started planting the orchard.'],
] as const;
export type Exhibit={id:string;name:string;caption:string;body:string;image:string;pin?:string;bay?:Bay};
export const archives = {
  specimens:{name:'Specimens',mark:'elite',hint:'Defeat a creature in either mode to recover its scan. Clear guardian rooms for their trophies.'},
  technology:{name:'Technology',mark:'loadout',hint:'Take a Core or a station link in an expedition to file its blueprint here.'},
  voices:{name:'Recordings',mark:'sound',hint:'Finish your first expedition to recover a recording. Clear more sectors to find passenger messages.'},
};
const links=stationLinks(STATION_CATALOG_EDITION);
export const blueprint=(id:string)=>isDraftableAbility(id)||links.some(link=>link.id===id);
export function collections(h:Headquarters,record:FieldRecord):Record<Archive,Exhibit[]> {
  const specimens=(Object.keys(h.kills) as Creature[]).filter(id=>h.kills[id]).map(id=>({
    id,name:id[0].toUpperCase()+id.slice(1),caption:`${h.kills[id]} ${id==='warden'||id==='matron'?(h.kills[id]===1?'guardian clear':'guardian clears'):'eliminated'}`,
    body:notes[id],image:studioImage('lesson-'+id),
  }));
  const progress=liaisonProgress(record);
  const technology:Exhibit[]=[];
  for(const id of record.taken) {
    if(isDraftableAbility(id)){
      const core=ABILITY_CATALOG[id], liaison=progress[core.rig], name=DIVISIONS[core.rig].short;
      const bay=issuingBay(id);
      const hint=bay?`Recall from a fully restored ${facilities[bay].name}.`:
        liaison.unlocked?`${name} Liaison available at launch.`:`${name} Liaison · ${liaison.count} / ${LIAISON_THRESHOLD} cards found.`;
      technology.push({id,bay,name:core.name,caption:`${name} · ${ABILITY_KEYS[core.slot]}`,body:core.summary+' '+hint,
        image:studioImage('reward-'+id),pin:repeatCoreOf('core:'+id)?'core:'+id:undefined});
    }else{
      const link=links.find(item=>item.id===id);
      if(link)technology.push({id,name:link.name,caption:'Station link',body:link.action,image:icon(link.id),pin:id});
    }
  }
  const voices=tapes.filter(([depth])=>record.runs>0&&depth<=h.deepest).map(([depth,name,caption,body])=>({
    id:'log-'+depth,name,caption:`${caption} · ${depth===20?'Final transmission':ROOM_STORY_ROUTE[Math.max(0,depth-1)].name}`,
    body:'“'+body+'”',image:studioImage('route-'+ROOM_STORY_ROUTE[Math.max(0,depth-1)].templateId),
  }));
  return {specimens,technology,voices};
}
export function archiveGoal(key:Archive,count:number) {
  switch(key){
    case 'specimens':return `${count} / ${CREATURES.length} scans · Both modes`;
    case 'technology':return `${count} / ${Object.keys(ABILITY_CATALOG).filter(isDraftableAbility).length+links.length} blueprints · Expedition`;
    case 'voices':return count<tapes.length?`Next recording · Clear sector ${tapes[count][0]}`:'All recordings recovered';
  }
}
export const newTapes=(before:number,after:number)=>tapes.filter(([depth])=>depth>before&&depth<=after).length;

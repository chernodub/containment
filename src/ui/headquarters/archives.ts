import {ENEMIES} from '../../game/enemies/catalog';
import {tapes} from '../../game/campaign/recordings';
import {ABILITY_CATALOG,ABILITY_KEYS} from '../../game/abilities/catalog';
import {isDraftableAbility, DIVISIONS} from '../../game/roguelike/divisions';
import {stationLinks,STATION_CATALOG_EDITION} from '../../game/roguelike/stations';
import {ROOM_STORY_ROUTE} from '../../game/roguelike/storyRooms';
import {liaisonProgress,LIAISON_THRESHOLD,type FieldRecord} from '../fieldRecord';
import {repeatCoreOf} from '../repeatCore';
import {icon} from '../icons';
import {specimenImage,studioImage} from '../studioArt';
import {issuingBay,facilities,CREATURES,type Archive,type Bay,type Creature,type Headquarters} from './progress';

const notes: Record<Creature, string> = {
  skate:'Two long cuts cross the deck at ankle height. Let the wings bank past your sights. It straightens out for the last few steps.',
  needle:'A spear tip turned up inside a sealed helmet. Step across its thrust and fire while it backs up for another run.',
  leech:'We found our own blood in the bladders along its spine. A bite seals its wounds first. A full crop can carry another 40% of its starting health.',
  blister:'The casing came apart in every direction. Kill it while the spines are spreading or get outside the circle.',
  reaper:'One claw left a hairline scratch. The other split the rail. It circles to bring that edge to bear. Back clear of the sweep.',
  viper:'Two punctures on the first suit. Two more on the one behind it. Keep moving after the first strike.',
  harrier:'It beat a running courier to the hatch. Change direction after it turns, and get behind cover before reloading.',
  mortar:'The spiral shell stores acid under pressure. Leave the marked spot before the shell lands. The puddle keeps burning.',
  quillback:'Four punctures in a locker door, two on either side of the handle. Hold the gap down the middle at range.',
  siren:'A straight scar runs the length of the receiver array. Move across the beam as soon as the throat opens.',
  bastion:'The shell caught half a magazine. A single round went through the soft flank. Circle faster than it can turn.',
  ram:'It buried both horns in a bulkhead and took a second to pull free. Put a wall behind you, then step aside.',
  mauler:'The plates hold the shoulders in check. Once the last one breaks, those heavy clubs move much faster.',
  weaver:'A strand of living tissue carries the load of a second hide. Hit the Weaver to cut its ally’s protection.',
  bell:'Every loose tool on the bench flew outwards. The centre of the pressure wave stays quiet. Step in or get well clear.',
  choir:'The pipes sing in unison as a nearby wound closes. A hit on the singer cuts the note short.',
  crawler:'A split carapace, worn smooth along the belly. The first tracks on the bay floor ran underneath the occupied pods.',
  spitter:'The specimen cabinet has a new glass floor. The old one lasted eleven seconds under a single drop.',
  brute:'We matched the ridges on its crown to the dents in the crew checkpoint. The dents were on both sides.',
  stalker:'The limb joints fold almost flat. A service camera caught one waiting behind a loose door seal.',
  carrier:'What looked like a second rib cage was a nursery. The smaller tracks all started in the same footprint.',
  warden:'The old security scanners marked this one as a wall. It stayed at its post long after the crew had gone.',
  matron:'Every pressure sensor at the junction pulsed in time with her. For a while the ship had two hearts.',
};
export type Exhibit={id:string;name:string;caption:string;body:string;image:string;pin?:string;bay?:Bay};
export const archives = {
  specimens:{name:'Specimens',mark:'elite',hint:'Defeat a creature in either mode to inspect it here in 3D. In Expedition, kill a guardian to earn its trophy. You keep it even if you fall in the same room.'},
  technology:{name:'Technology',mark:'loadout',hint:'Take a Core or a station link in an expedition to file its blueprint here.'},
  voices:{name:'Recordings',mark:'sound',hint:'Finish your first expedition to recover a recording. Clear more sectors to find passenger messages.'},
};
const links=stationLinks(STATION_CATALOG_EDITION);
export const blueprint=(id:string)=>isDraftableAbility(id)||links.some(link=>link.id===id);
export function collections(h:Headquarters,record:FieldRecord):Record<Archive,Exhibit[]> {
  const specimens=(Object.keys(h.kills) as Creature[]).filter(id=>h.kills[id]).map(id=>({
    id,name:id==='warden'?'Warden':id==='matron'?'Matron':ENEMIES[id].label,caption:`${h.kills[id]} ${id==='warden'||id==='matron'?(h.kills[id]===1?'guardian kill':'guardian kills'):'eliminated'}`,
    body:notes[id],image:specimenImage(id,false),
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
  const voices=tapes.filter(([depth])=>record.runs>0&&depth<=h.deepest).map(([depth,name,caption,body])=> {
    // Recovery follows manifest order. Lin and Tala play in different sectors.
    const sector=depth===8?7:depth===16?18:Math.max(1,depth);
    const room=ROOM_STORY_ROUTE[sector-1];
    const recovery=depth===16?'Preview · Recovered after sector 16':
      depth?`Recovered after sector ${depth}`:'Recovered on first return';
    return {id:'log-'+depth,name,caption:`${caption} · ${depth===20?'Final transmission':room.name}`,
      body:`“${body}” · ${recovery}`,image:studioImage('route-'+room.templateId)};
  });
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

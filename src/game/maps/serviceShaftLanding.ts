import {defineMap} from './contract';

const motorWall=1276;

/** Cross in front of the car or take the longer route behind its counterweight. */
export const SERVICE_SHAFT_LANDING=defineMap({
 id:'service-shaft-landing',
 width:1288,height:1056,
 boundary:[
  [20,308],[92,236],[92,96],[172,16],[840,16],[886,62],[1164,62],
  [motorWall,174],[motorWall,324],[1288,336],[1288,912],
  [1156,1044],[244,1044],[20,820],
 ],
 // The car hangs in the main well. The drum stands on the projecting east pier.
 // The shaft continues on the other side of a 200-unit clear span.
 pits:[
  [[496,220],[1048,220],[1048,360],[964,360],[964,528],[496,528],[440,472],[440,276]],
  [[400,728],[972,728],[972,814],[924,862],[636,862],[592,818],[400,818]],
 ],
 cover:[[964,360,84,168],[184,394,104,144]],
 solids:[
  [832,382,132,146],
  // A seized brake extends the blind side of the western counterweight.
  [212,312,88,82],
 ],
 spawn:{x:1144,y:448},
 exit:{x:898,y:576,side:'north'},
 arena:{x:234,y:700},
 hatches:[
  {name:'brake duct',x:122,y:196,faces:'east'},
  {name:'motor supply',x:982,y:92,faces:'south'},
  {name:'oil return',x:338,y:1014,faces:'north'},
  {name:'cable transit',x:1258,y:812,faces:'west'},
 ],
 places:[
  {name:'Over the well',x:500,y:544,width:202,height:160},
  {name:'Counterweight gallery',x:582,y:38,width:190,height:150},
 ],
 // Runners use the galleries first. If the rail is blocked, alternate
 // between the brake side, drive side and a diagonal across the well.
 surges:[['brake duct','oil return',3],['cable transit','motor supply',5],['brake duct','cable transit',4]],
 counterattacks:[],
});

const {width,spawn}=SERVICE_SHAFT_LANDING;

/** The first pair cross the entry from opposite shoulders of the drive. */
export const SHAFT_APPROACH=Object.freeze({x:spawn.x-65,y:spawn.y-184});

/** Leave a full west step even if the marine is pressed against the east wall. */
export function shaftLunge(player:{x:number;y:number},radius:number){
 const x=Math.max(spawn.x+25,Math.min(width-78,player.x));
 return {
  // The larger Stalker need only reach contact, not stand in the marine’s footprint.
  contact:{x:Math.min(player.x,motorWall-radius),y:player.y},
  escape:{x:player.x-56,y:player.y},
  approaches:[{x,y:player.y+145},{x,y:player.y-145}],
 };
}

/** Choose the gallery once per beat. Both rails run west into the fight. */
export function shaftGallery(beat:number,player:{x:number;y:number},pincer:boolean){
 const north=player.y<spawn.y;
 return {
  beat,x:Math.min(834,Math.max(264,player.x-255)),
  deckY:north?(pincer?102:125):(pincer?968:945),
 };
}

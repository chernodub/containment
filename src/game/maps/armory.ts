import {defineMap} from './contract';

/** Draw a charge down the issue court. Slip along the wall into either return. */
export const ARMORY=defineMap({
 id:'armory',
 width:1220,height:852,
 boundary:[
  [16,380],[174,380],[174,236],[274,136],[562,136],
  [650,48],[1014,48],[1184,218],[1184,646],
  [1020,810],[896,810],[772,686],[214,686],[174,646],
  [174,596],[16,596],
 ],
 // The rack stands on a clipped plinth. The east bench breaks the second firing lane.
 cover:[
  [380,366,144,82],[404,342,96,24],[404,448,96,24],
  [878,252,76,212],
 ],
 solids:[
  // The extended link feed makes a blind corner on the service side of the press.
  [954,264,76,88],
 ],
 spawn:{x:210,y:502},
 exit:{x:766,y:96,side:'north'},
 arena:{x:702,y:512},
 hatches:[
  {name:'rack feed',x:346,y:164,faces:'south'},
  {name:'service duct',x:1156,y:334,faces:'west'},
  {name:'case return',x:656,y:658,faces:'north'},
  {name:'hoist',x:960,y:782,faces:'north'},
 ],
 places:[
  {name:'Inside the release',x:190,y:254,width:148,height:112},
  {name:'Service return',x:958,y:340,width:166,height:160},
 ],
 surges:[['rack feed','case return',2],['hoist','service duct',5]],
 counterattacks:[
  {grammar:'interception',label:'Keep the gun rack between you and the flank',packs:[
   [500,'case return',7],[2300,'service duct',6,'stalker'],[4400,'rack feed',7],
   [6400,'hoist',7,'stalker'],[8700,'service duct',6],
  ]},
 ],
});

import {defineMap} from './contract';

/**
 * The thaw bay. A gantry lifts sleepers out of the well, sets each pod on a
 * cradle to the south, and nurses walk the passenger east to recovery. One pod
 * was woken. The cradles stand ready for the rest.
 */
export const AWAKENING_BAY=defineMap({
 id:'awakening-bay',
 width:1340,height:1140,
 boundary:[
  // Thaw side: low, cold and narrow.
  [240,90],[860,90],
  // Recovery hall: wider, and longer at both ends.
  [860,40],[930,40],[930,10],[1110,10],[1110,40],[1280,40],
  // Recess for the nurses' station.
  [1280,380],[1330,380],[1330,640],[1280,640],
  [1280,1130],[860,1130],
  [860,1060],[270,1060],[50,840],
  // Recess for the thaw pumps and the winch cabinet.
  [50,610],[10,610],[10,360],[50,360],[50,280],
 ],
 // The guard rail around the well. The opening itself sits one kerb further in.
 pits:[[[280,290],[820,290],[820,520],[280,520]]],
 // Two banks of empty cradles with the porters' way between them.
 cover:[[250,730,230,110],[640,730,160,110]],
 solids:[
  [10,360,55,250],
  [1268,380,62,260],
  // Parallel bars where passengers learn to walk again.
  [1215,890,65,190],
 ],
 spawn:{x:530,y:610},
 exit:{x:1020,y:62,side:'north'},
 arena:{x:1040,y:640},
 hatches:[
  {name:'burst duct',x:185,y:205,faces:'south'},
  {name:'broken rail',x:836,y:380,faces:'east'},
  {name:'thaw drain',x:330,y:1010,faces:'north'},
  {name:'stitched cut',x:1250,y:770,faces:'west'},
 ],
 places:[
  {name:'Thaw lane',x:290,y:525,width:520,height:200},
  {name:'Recovery hall',x:870,y:50,width:400,height:1070},
  {name:'North catwalk',x:260,y:95,width:590,height:190},
  {name:'Winch gallery',x:60,y:280,width:215,height:560},
  {name:'Porters\' walk',x:280,y:845,width:570,height:210},
 ],
 counterattacks:[
  {grammar:'swarm',label:'Sweep the recovery loop',packs:[
   [450,'thaw drain',3],[2900,'stitched cut',4],[5350,'broken rail',5],[7850,'stitched cut',4]]},
  {grammar:'crossfire',label:'Use the cradles to cut the firing lane',packs:[
   [550,'broken rail',3,'spitter'],[3000,'stitched cut',4],[5400,'burst duct',5],[7900,'thaw drain',4]]},
  {grammar:'pincer',label:'Break through one side of the rush',packs:[
   [450,'stitched cut',5],[2650,'burst duct',5],[5200,'broken rail',4],[7350,'thaw drain',4],[8200,'stitched cut',4]]},
 ],
});

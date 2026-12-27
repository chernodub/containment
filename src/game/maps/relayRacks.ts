import {defineMap} from './contract';

/** Cut west along the repair bench. Shoot across the cable well, then take either end. */
export const RELAY_RACKS=defineMap({
 id:'relay-racks',
 width:1344,height:1040,
 boundary:[
  [32,342],[96,278],[96,78],[268,78],[268,18],[482,18],[482,78],
  [780,78],[818,40],[1152,40],[1240,128],[1240,442],[1316,442],
  [1316,682],[1144,682],[1144,860],[984,1020],[602,1020],[602,972],
  [124,972],[32,880],
 ],
 pits:[[[228,526],[326,526],[326,648],[228,648]]],
 cover:[
  [228,392,98,134],[228,648,98,152],
  [604,358,352,112],
  [758,730,104,148],
 ],
 solids:[
  [842,40,298,58],
  // The unreeled patch cable turns the end of the south rack into a hook.
  [636,760,122,66],
 ],
 spawn:{x:588,y:550},
 exit:{x:375,y:66,side:'north'},
 arena:{x:528,y:620},
 hatches:[
  {name:'watch duct',x:124,y:178,faces:'east'},
  {name:'feed plenum',x:1212,y:246,faces:'west'},
  {name:'return well',x:410,y:944,faces:'north'},
  {name:'cooling riser',x:964,y:992,faces:'north'},
 ],
 places:[
  {name:'Open cable well',x:80,y:542,width:112,height:90},
  {name:'Navigation feed',x:1024,y:164,width:146,height:96},
 ],
 surges:[['watch duct','return well',4],['feed plenum','cooling riser',4]],
 counterattacks:[
  {grammar:'swarm',label:'Sweep the aisles before the rush converges',packs:[
   [450,'watch duct',8],[2200,'return well',8],[4100,'feed plenum',8],
   [6000,'cooling riser',8],[6900,'watch duct',5],
  ]},
 ],
});

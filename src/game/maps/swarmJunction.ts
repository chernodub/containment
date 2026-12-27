import {defineMap} from './contract';

/** Clear the apron, then cut inside the load-bearing rib or fire back across its open root. */
export const SWARM_JUNCTION=defineMap({
 id:'swarm-junction',
 width:1296,height:944,
 // The diagonal is the boarding edge. The trench and the whole tram lie outside it.
 boundary:[
  [16,332],[84,300],[158,316],[196,369],[196,468],[229,458],
  [512,363],[550,267],[625,148],[720,76],[830,42],
  [970,42],[1086,82],[1186,162],[1256,287],[1280,424],[1259,567],
  [1195,682],[1086,757],[960,786],[815,747],[695,756],[600,855],
  [484,910],[354,924],[210,884],[112,818],[48,728],[16,624],
 ],
 // The rent continues from the foot of the eastern rib. Only rounds can cross it.
 pits:[[
  [964,344],[1024,344],[1070,390],[1070,460],[1016,519],
  [942,542],[886,510],[886,456],[964,456],
 ]],
 cover:[[332,656,156,76],[852,344,112,112]],
 solids:[
  // Packed tram doors and a tendon brace turn both flanks of the boarding ramp.
  [778,344,74,46],[332,590,86,66],
 ],
 spawn:{x:126,y:447},
 exit:{x:900,y:102,side:'north'},
 // Halfway between the shutter and the torn rib, on the same approach.
 defend:{x:900,y:193},
 arena:{x:690,y:526},
 hatches:[
  {name:'upper tendon',x:568,y:337,faces:'south'},
  {name:'shield intake',x:1224,y:316,faces:'west'},
  {name:'bogie return',x:122,y:765,faces:'east'},
  {name:'split root',x:1090,y:710,faces:'north'},
 ],
 places:[
  {name:'Below the tram',x:320,y:478,width:148,height:92},
  {name:'Across the torn root',x:1086,y:396,width:142,height:152},
 ],
 surges:[['split root','shield intake',5],['bogie return','split root',3]],
 counterattacks:[],
});

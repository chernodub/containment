import {defineMap} from './contract';

/** Cross in front of the pump before the pack arrives, or turn north to lose the shooter. */
export const COOLANT_PLANT=defineMap({
 id:'coolant-plant',
 width:1352,height:1104,
 boundary:[
  [24,466],[80,466],[80,246],[218,108],[486,108],
  [570,24],[1008,24],[1108,124],[1212,124],[1328,240],
  [1328,810],[1214,924],[1154,924],[1010,1068],[664,1068],
  [556,960],[330,960],[330,914],[182,914],[80,812],[80,714],[24,714],
 ],
 // The suction well wraps the skid. Its western lip and the two lower basins
 // leave a dogleg of dry floor with a short crossing below the valve bank.
 pits:[
  [[704,240],[938,240],[984,286],[984,390],[776,390],[776,518],[660,518],[660,284]],
  [[296,420],[454,420],[454,678],[416,716],[320,716],[280,676],[280,436]],
  [[752,724],[962,724],[1006,768],[1006,830],[966,870],[752,870],[708,826],[708,768]],
 ],
 // Pump and motor, then the strainer on the head of the western outfall.
 cover:[[776,390,208,128],[296,354,158,66]],
 solids:[],
 spawn:{x:1252,y:536},
 exit:{x:82,y:590,side:'west'},
 arena:{x:1156,y:394},
 hatches:[
  {name:'strainer flush',x:358,y:138,faces:'south'},
  {name:'motor duct',x:1150,y:210,faces:'south'},
  {name:'drain cleanout',x:546,y:888,faces:'north'},
  {name:'return riser',x:1108,y:826,faces:'north'},
 ],
 places:[
  {name:'Head of the outfall',x:130,y:246,width:136,height:130},
  {name:'Under the valve bank',x:542,y:560,width:232,height:114},
  {name:'Lower lip',x:738,y:896,width:208,height:122},
 ],
 counterattacks:[],
});

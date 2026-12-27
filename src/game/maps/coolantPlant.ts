import {defineMap} from './contract';

/** Cross in front of the pump before the pack arrives, or turn north to lose the shooter. */
export const COOLANT_PLANT=defineMap({
 id:'coolant-plant',
 width:1352,height:1128,
 boundary:[
  [24,466],[80,466],[80,246],[218,108],[486,108],
  [570,24],[1008,24],[1108,124],[1212,124],[1328,240],
  [1328,810],[1214,924],[1154,924],[1010,1104],[664,1104],
  [556,960],[330,960],[330,914],[182,914],[80,812],[80,714],[24,714],
 ],
 // The suction well wraps the skid. Its western lip and the two lower basins
 // leave a dogleg of dry floor with a short crossing below the valve bank.
 pits:[
  [[822,256],[1098,256],[1144,302],[1144,408],[936,408],[936,536],[778,536],[778,300]],
  [[394,452],[558,452],[558,704],[514,748],[386,748],[342,704],[342,504]],
  [[752,742],[944,742],[988,786],[988,860],[948,900],[752,900],[708,856],[708,786]],
 ],
 // Pump and motor, then the strainer on the head of the western outfall.
 cover:[[936,408,208,128],[394,386,164,66]],
 solids:[
  // Rounds cross the outfall. Its return valve screens the final approach to the airlock.
  [278,536,64,136],
 ],
 spawn:{x:1252,y:572},
 exit:{x:82,y:590,side:'west'},
 arena:{x:1156,y:694},
 hatches:[
  {name:'strainer flush',x:438,y:138,faces:'south'},
  {name:'motor duct',x:1212,y:250,faces:'south'},
  {name:'drain cleanout',x:582,y:888,faces:'north'},
  {name:'return riser',x:1132,y:848,faces:'north'},
 ],
 places:[
  {name:'Under the valve bank',x:828,y:556,width:220,height:60},
  {name:'Lower lip',x:738,y:920,width:208,height:122},
 ],
 surges:[['motor duct','drain cleanout',3],['return riser','strainer flush',2]],
 counterattacks:[],
});

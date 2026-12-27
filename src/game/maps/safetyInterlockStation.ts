import {defineMap} from './contract';

/** Take shelter between the two doors or sweep the long return before holding west. */
export const SAFETY_INTERLOCK_STATION=defineMap({
 id:'safety-interlock-station',
 width:1280,height:1056,
 boundary:[
  [24,270],[122,172],[122,72],[370,72],[418,24],[866,24],
  [948,106],[1096,106],[1256,266],[1256,578],[1168,666],
  [1168,798],[1066,900],[784,900],[784,938],[524,938],
  [524,902],[386,902],[386,1028],[194,1028],[92,926],
  [92,680],[24,612],
 ],
 // The deep corner and the recorder frame the south inspection threshold.
 cover:[
  [444,510,112,192],
  [756,570,212,118],
 ],
 solids:[
  [444,234,524,68],
  [902,302,66,268],
  [444,302,60,8],
  // The west latch forces the outer approach around its exposed counterweights.
  [372,234,72,68],
 ],
 spawn:{x:654,y:778},
 exit:{x:244,y:410,side:'west'},
 arena:{x:278,y:592},
 hatches:[
  {name:'relay conduit',x:232,y:100,faces:'south'},
  {name:'stock lift',x:734,y:52,faces:'south'},
  {name:'die return',x:1228,y:400,faces:'west'},
  {name:'purge sump',x:326,y:1000,faces:'north'},
 ],
 places:[
  {name:'Inside the strongroom',x:568,y:342,width:180,height:152},
  {name:'Outside the stock lift',x:1000,y:268,width:196,height:178},
 ],
 surges:[['purge sump','relay conduit',3],['die return','relay conduit',3]],
 counterattacks:[],
});

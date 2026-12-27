import {defineMap} from './contract';

/** Let the pack commit to the crane street, then cut west through the open load. */
export const FREIGHT_HOLD=defineMap({
 id:'freight-hold',
 width:1344,height:1016,
 boundary:[
  [32,364],[128,364],[128,160],[176,112],[176,40],
  [1152,40],[1296,184],
  [1296,812],[1160,948],[982,948],[982,988],[746,988],
  [746,948],[718,920],[344,920],[128,704],[128,588],[32,588],
 ],
 // The transport cradle, two ends of the same cut load and a transverse sealed load.
 cover:[
  [816,536,256,212],
  [448,284,152,112],[448,556,152,158],
  [804,240,220,82],
 ],
 solids:[
  [176,40,198,72], // The high stack backs onto the hull.
  // A locked tow head pulls the transverse load into the crane street.
  [1024,240,72,82],
 ],
 spawn:{x:839,y:809},
 exit:{x:80,y:476,side:'west'},
 arena:{x:288,y:476},
 hatches:[
  {name:'port chute',x:156,y:236,faces:'east'},
  {name:'tow head',x:716,y:68,faces:'south'},
  {name:'sling return',x:496,y:892,faces:'north'},
  {name:'lift motor',x:1268,y:620,faces:'west'},
 ],
 places:[
  {name:'Crane street',x:622,y:415,width:170,height:130},
  {name:'Open town kits',x:206,y:132,width:156,height:88},
 ],
 surges:[['sling return','tow head',4],['port chute','lift motor',3]],
 counterattacks:[
  {grammar:'crossfire',label:'Cross behind the freight stacks',packs:[
   [500,'lift motor',7,'spitter'],[2500,'sling return',7],
   [4700,'tow head',6,'brute'],[6900,'port chute',7],[8900,'lift motor',6],
  ]},
 ],
});

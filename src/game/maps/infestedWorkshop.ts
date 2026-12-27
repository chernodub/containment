import {defineMap} from './contract';

/** Cross below the copying mill, then double back on the other side of the stock table. */
export const INFESTED_WORKSHOP=defineMap({
 id:'infested-workshop',
 width:1280,height:1016,
 boundary:[
  [32,292],[106,218],[284,218],[284,70],
  [918,70],[992,144],[1148,144],[1256,252],[1256,452],[1280,452],
  [1280,690],[1188,690],[1188,806],[1084,910],[824,910],[824,860],
  [668,860],[668,990],[180,990],[78,888],[78,536],[234,536],
  [234,442],[32,442],
 ],
 // The open swarf chute takes the short leg of the stock table. Shots clear it.
 pits:[[[404,668],[494,668],[494,750],[466,778],[404,778]]],
 cover:[
  [492,220,210,162], // follower and cutting head on a common bed
  [404,586,266,82], // stock table
  [912,346,186,86],[912,432,86,120], // sorting bench and its return
 ],
 solids:[
  // A nest of cooling castings hides the near lip of the swarf chute.
  [494,668,90,78],
 ],
 spawn:{x:420,y:224},
 exit:{x:1228,y:572,side:'east'},
 arena:{x:830,y:708},
 hatches:[
  {name:'extractor',x:62,y:342,faces:'east'},
  {name:'tool chute',x:1060,y:174,faces:'south'},
  {name:'tram intake',x:1158,y:764,faces:'west'},
  {name:'swarf return',x:260,y:960,faces:'north'},
 ],
 places:[
  {name:'Under the follower',x:478,y:408,width:216,height:104},
  {name:'Across the chute',x:140,y:690,width:192,height:148},
 ],
 surges:[['swarf return','extractor',3],['tram intake','tool chute',3]],
 counterattacks:[
  {grammar:'swarm',label:'Sweep the workshop perimeter',packs:[
   [450,'swarf return',9],[2300,'extractor',9],[4200,'tool chute',8],
   [6300,'tram intake',8],[7750,'swarf return',8],
  ]},
 ],
});

import {defineMap} from './contract';

/** Take the exposed throat or work around its shoulders and fire back through it. */
export const SHIELDING_GATE=defineMap({
 id:'shielding-gate',
 width:1240,height:1040,
 boundary:[
  [162,194],[270,86],[636,86],[690,32],[1076,32],[1208,164],[1208,356],
  [1112,452],[928,452],[840,496],[840,602],[998,602],[1100,664],
  [1210,664],[1210,900],[1100,1010],[704,1010],[614,948],
  [488,948],[396,1016],[170,1016],[62,872],[62,730],[178,614],
  // The freight lock faces the counterweight squarely. The parked loader and
  // its backed-up carriage form a single continuous edge with the west bank.
  [252,614],[374,711],[414,764],[566,650],[600,612],[600,480],
  [450,480],[380,438],[162,438],
 ],
 cover:[
  [360,234,120,64], // return manifold, on the clean side
  [794,766,166,66], // the watch's south-facing shield
 ],
 solids:[
  // Work around the field regulator to get behind the intake shooters.
  [926,242,112,62],
 ],
 spawn:{x:578,y:706},
 exit:{x:850,y:96,side:'north'},
 arena:{x:746,y:298},
 hatches:[
  {name:'cooling return',x:534,y:116,faces:'south'},
  {name:'field intake',x:1016,y:64,faces:'south'},
  {name:'freight duct',x:92,y:794,faces:'east'},
  {name:'rear drain',x:1052,y:980,faces:'north'},
 ],
 places:[
  {name:'Fork heels',x:528,y:536,width:204,height:134},
  {name:'Behind the watch',x:936,y:684,width:172,height:136},
 ],
 surges:[['freight duct','cooling return',3],['field intake','rear drain',4]],
 counterattacks:[
  {grammar:'crossfire',label:'Close on the firing lanes behind the shield wall',packs:[
   [450,'cooling return',8,'spitter'],[2250,'rear drain',9],
   [4300,'field intake',8,'spitter'],[6400,'freight duct',8],
   [8400,'rear drain',9,'stalker'],
  ]},
 ],
});

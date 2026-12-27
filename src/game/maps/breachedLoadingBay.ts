import {defineMap} from './contract';

/** Turn around the low clamp, then cut back behind the western tender. */
export const BREACHED_LOADING_BAY=defineMap({
 id:'breached-loading-bay',
 width:1520,height:1000,
 boundary:[
  [28,200],[116,200],[116,106],[188,34],[348,34],[478,164],
  [626,260],[736,306],[824,306],[824,380],[1032,380],[1032,306],
  [1120,306],[1264,136],[1420,136],[1420,194],[1484,194],
  [1484,430],[1416,430],[1416,564],[1324,698],[1160,860],
  [948,954],[650,978],[444,920],[248,802],[116,616],[116,422],[28,422],
 ],
 cover:[
  [930,590,128,80],
  [322,404,190,96],
 ],
 solids:[
  // Circle the torn mooring on the way back from the upper feed.
  [1212,422,60,92],
 ],
 spawn:{x:922,y:477},
 exit:{x:76,y:311,side:'west'},
 arena:{x:710,y:606},
 hatches:[
  {name:'cable drum',x:144,y:488,faces:'east'},
  {name:'upper feed',x:1340,y:164,faces:'south'},
  {name:'keel duct',x:590,y:930,faces:'north'},
  {name:'capstan',x:1280,y:696,faces:'west'},
 ],
 places:[
  {name:'Inspection apron',x:684,y:314,width:144,height:96},
  {name:'Tender return',x:212,y:526,width:144,height:96},
 ],
 surges:[['upper feed','keel duct',3],['capstan','cable drum',2]],
 counterattacks:[
  {grammar:'pincer',label:'Keep an escape lane along the hull',packs:[
   [450,'keel duct',7,'brute'],[2300,'upper feed',7],
   [4600,'cable drum',6,'stalker'],[7000,'capstan',8],[9400,'upper feed',7],
  ]},
 ],
});

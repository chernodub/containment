import {defineMap} from './contract';

/** Watch the flank through the pressure cell, then meet it at either end. */
export const DIAGNOSTIC_GALLERY=defineMap({
 id:'diagnostic-gallery',
 width:1260,height:1016,
 boundary:[
  [24,414],[160,414],[160,326],[414,326],[414,186],[494,106],
  [680,106],[680,42],[940,42],[940,106],[1048,106],[1176,234],
  [1176,494],[1236,554],[1236,758],[1044,950],[780,950],
  [700,870],[624,870],[624,986],[306,986],[164,844],[164,620],[24,620],
 ],
 // The first Spitter teaches the glass. Later lessons can use the pump.
 cover:[
  [570,390,354,80],
  [396,674,166,80],
 ],
 // The scale model stands against a solid northern return.
 solids:[
  [160,326,254,88],
  // A folded radiograph head breaks the northwest sightline through the cell.
  [570,292,64,98],
 ],
 spawn:{x:144,y:514},
 exit:{x:810,y:98,side:'north'},
 arena:{x:934,y:642},
 hatches:[
  {name:'probe duct',x:572,y:134,faces:'south'},
  {name:'extraction port',x:1148,y:332,faces:'west'},
  {name:'pump return',x:376,y:958,faces:'north'},
  {name:'intake well',x:982,y:922,faces:'north'},
 ],
 places:[
  {name:'Pump aisle',x:226,y:702,width:124,height:150},
  {name:'Far side of the cell',x:670,y:290,width:160,height:80},
 ],
 surges:[['pump return','extraction port',2],['probe duct','intake well',4]],
 counterattacks:[
  {grammar:'interception',label:'Break the flank around the glass cell',packs:[
   [500,'extraction port',8,'stalker'],[2450,'probe duct',7],
   [4400,'intake well',7,'brute'],[6650,'pump return',8],[8600,'extraction port',8],
  ]},
 ],
});

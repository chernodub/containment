import {defineMap} from './contract';

/**
 * The residential gallery. Arrivals wait in a south-west concourse before a
 * sealed arrival bulkhead, then turn east along a crooked boarding street
 * beneath three watch-crew cabins whose dividing partitions have been torn
 * through into a parallel flank lane.
 */
export const RESIDENTIAL_GALLERY=defineMap({
 id:'residential-gallery',
 width:1480,height:1096,
 boundary:[
  // Arrival concourse north-west chamfer and sealed arrival bulkhead wall.
  [80,676],[140,616],[620,616],
  // Step north along Cabin 1's west wall into the three watch-crew cabins.
  [620,120],[680,60],[1360,60],[1420,120],
  // East gallery wall and working east exit airlock recess.
  [1420,430],[1464,430],[1464,670],[1420,670],
  // South-east chamfer and south residential street wall.
  [1420,760],[1340,820],[900,820],
  // Diagonal crooked-street bend returning to the south arrival concourse.
  [760,1040],[550,1040],
  // South entrance vestibule from the passenger vault.
  [550,1072],[290,1072],[290,1040],
  // South-west corner and west baggage-hoist service alcove.
  [140,1040],[80,980],[80,890],[28,890],[28,730],[80,730],
 ],
 pits:[],
 // Waist-high wheeled luggage carts in stageCoverLesson order.
 cover:[
  // Lead wheeled baggage cart and strapped colony trunks queued before the sealed arrival bulkhead.
  [228,720,104,54],
  // Baggage trolley parked at the crooked residential street bend.
  [756,588,108,58],
  // Steward luggage cart beside the east gallery crossing.
  [1200,620,96,56],
 ],
 solids:[
  // Arrival luggage manifest podium and open family trunk at the head of the boarding queue.
  [504,616,104,50],
  // West cabin corridor front wall with latched cabin doors (160-unit west entry x: 620..780 and 160-unit mid-street doorway x: 960..1120).
  [780,332,180,28],
  // East cabin corridor front wall with latched cabin door (160-unit east cabin doorway x: 1260..1420).
  [1120,332,140,28],
  // North pier of the breached partition wall between Cabin 1 and Cabin 2.
  [872,60,28,56],
  // South pier of the breached partition wall between Cabin 1 and Cabin 2 (168-unit resin-stitched cut y: 116..284).
  [872,284,28,48],
  // North pier of the breached partition wall between Cabin 2 and Cabin 3.
  [1152,60,28,56],
  // South pier of the breached partition wall between Cabin 2 and Cabin 3 (168-unit resin-stitched cut y: 116..284).
  [1152,284,28,48],
  // Built-in watch berth and kit locker on Cabin 1's rear bulkhead.
  [620,60,116,52],
  // Built-in watch desk and unmade crew bunk on Cabin 2's rear bulkhead.
  [920,60,208,52],
  // Steward berth and bedside table on Cabin 3's rear bulkhead.
  [1292,60,68,52],
  // Porter staging rack and folded luggage straps along the south-west arrival wall.
  [80,900,48,76],
 ],
 spawn:{x:420,y:860},
 exit:{x:1404,y:550,side:'east'},
 arena:{x:1036,y:560},
 hatches:[
  {name:'cabin 1 breach',x:796,y:88,faces:'south'},
  {name:'cabin 3 suture',x:1236,y:88,faces:'south'},
  {name:'baggage hoist',x:56,y:810,faces:'east'},
  {name:'steward duct',x:996,y:792,faces:'north'},
 ],
 places:[
  {name:'Arrival concourse',x:100,y:632,width:510,height:390},
  {name:'West watch cabin',x:632,y:120,width:232,height:204},
  {name:'Breached crew cabins',x:904,y:120,width:244,height:204},
  {name:'Crooked street',x:632,y:372,width:560,height:430},
  {name:'East threshold',x:1180,y:372,width:232,height:236},
 ],
 counterattacks:[
  {grammar:'interception',label:'Slip through the breached cabin walls to turn the flank',packs:[
   [450,'cabin 3 suture',5],[2550,'steward duct',4,'stalker'],[4650,'cabin 1 breach',6],[7000,'baggage hoist',5]]},
  {grammar:'pincer',label:'Break one arm before the street closes',packs:[
   [500,'baggage hoist',4,'brute'],[2400,'cabin 1 breach',5],[4550,'steward duct',5],[6350,'cabin 3 suture',4,'stalker']]},
 ],
});

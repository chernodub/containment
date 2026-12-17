import {defineMap} from './contract';

/**
 * The residential gallery. Arrivals wait in a south-west concourse before a
 * sealed arrival bulkhead, then turn east along a crooked boarding street
 * beneath three watch-crew cabins whose dividing partitions have been torn
 * through into a parallel flank lane.
 */
export const RESIDENTIAL_GALLERY=defineMap({
 id:'residential-gallery',
 width:1440,height:1136,
 boundary:[
  // Arrival concourse north-west chamfer and sealed arrival bulkhead wall.
  [80,520],[140,460],[520,460],
  // Step north along Cabin 1's west wall into the three watch-crew cabins.
  [520,120],[580,60],[1300,60],[1360,120],
  // East gallery wall and working east exit airlock recess.
  [1360,410],[1416,410],[1416,650],[1360,650],
  // South-east chamfer and south residential street wall.
  [1360,740],[1280,800],[760,800],
  // Diagonal crooked-street bend returning to the south arrival concourse.
  [640,1080],[510,1080],
  // South entrance vestibule from the passenger vault.
  [510,1112],[250,1112],[250,1080],
  // South-west corner and west baggage-hoist service alcove.
  [140,1080],[80,1020],[80,790],[28,790],[28,610],[80,610],
 ],
 pits:[],
 // Waist-high wheeled luggage carts in stageCoverLesson order.
 cover:[
  // Lead wheeled baggage cart and strapped colony trunks queued before the sealed arrival bulkhead.
  [236,628,108,58],
  // Baggage trolley parked at the crooked residential street bend.
  [676,564,108,58],
  // Steward luggage cart beside the east gallery crossing.
  [1120,600,96,56],
 ],
 solids:[
  // Arrival luggage manifest podium and open family trunk at the head of the boarding queue.
  [352,460,104,52],
  // West cabin corridor front wall with latched cabin doors (168-unit west entry and 160-unit mid-street doorway).
  [688,332,192,28],
  // East cabin corridor front wall with latched cabin door (168-unit east cabin doorway).
  [1040,332,152,28],
  // North pier of the breached partition wall between Cabin 1 and Cabin 2.
  [792,60,28,56],
  // South pier of the breached partition wall between Cabin 1 and Cabin 2 (168-unit resin-stitched cut between piers).
  [792,284,28,48],
  // North pier of the breached partition wall between Cabin 2 and Cabin 3.
  [1084,60,28,56],
  // South pier of the breached partition wall between Cabin 2 and Cabin 3 (168-unit resin-stitched cut between piers).
  [1084,284,28,48],
  // Built-in watch berth and kit locker on Cabin 1's rear bulkhead.
  [520,60,120,52],
  // Built-in watch desk and unmade crew bunk on Cabin 2's rear bulkhead.
  [844,60,216,52],
  // Steward berth and bedside table on Cabin 3's rear bulkhead.
  [1228,60,72,52],
  // Porter staging rack and folded luggage straps along the west arrival wall.
  [80,836,48,128],
 ],
 spawn:{x:380,y:900},
 exit:{x:1356,y:530,side:'east'},
 arena:{x:960,y:540},
 hatches:[
  {name:'cabin 1 breach',x:716,y:88,faces:'south'},
  {name:'cabin 3 suture',x:1168,y:88,faces:'south'},
  {name:'baggage hoist',x:56,y:700,faces:'east'},
  {name:'steward duct',x:920,y:772,faces:'north'},
 ],
 places:[
  {name:'Arrival concourse',x:100,y:520,width:410,height:340},
  {name:'West watch cabin',x:532,y:120,width:252,height:204},
  {name:'Breached crew cabins',x:824,y:120,width:256,height:204},
  {name:'Crooked street',x:540,y:372,width:560,height:410},
  {name:'East threshold',x:1120,y:372,width:236,height:220},
 ],
 counterattacks:[
  {grammar:'interception',label:'Slip through the breached cabin walls to turn the flank',packs:[
   [450,'cabin 3 suture',5],[2550,'steward duct',4,'stalker'],[4650,'cabin 1 breach',6],[7000,'baggage hoist',5]]},
  {grammar:'pincer',label:'Break one arm before the street closes',packs:[
   [500,'baggage hoist',4,'brute'],[2400,'cabin 1 breach',5],[4550,'steward duct',5],[6350,'cabin 3 suture',4,'stalker']]},
 ],
});

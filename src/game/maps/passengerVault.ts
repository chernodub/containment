import {defineMap} from './contract';

/**
 * The passenger vault. Two tiers of stasis sleepers hang in a deep chasm split
 * by a central bridge and a north crossing. A stripped dark rack sits beside
 * the south bridge wall, and a life-support console overlooks the east nave.
 */
export const PASSENGER_VAULT=defineMap({
 id:'passenger-vault',
 width:1120,height:1350,
 boundary:[
  // North-west structural chamfer and north crossing gallery.
  [80,164],[164,80],
  // North airlock recess.
  [430,80],[430,24],[690,24],[690,80],
  [956,80],[1040,164],
  // East life-support overlook bay.
  [1040,340],[1100,340],[1100,890],[1040,890],
  [1040,1226],[946,1320],
  // South entrance vestibule from the thaw bay.
  [690,1320],[690,1344],[430,1344],[430,1320],
  [174,1320],[80,1226],
  // West cryo-manifold service bay.
  [80,910],[20,910],[20,590],[80,590],
 ],
 // Two deep chasm openings split by the 210-unit central bridge, with chamfered
 // structural bridge haunches so packs never snag turning onto a crossing.
 pits:[
  [[346,290],[774,290],[810,326],[810,580],[770,620],[350,620],[310,580],[310,326]],
  [[346,830],[774,830],[810,866],[810,948],[774,984],[346,984],[310,948],[310,866]],
 ],
 // Waist-high cover in stageCoverLesson order.
 cover:[
  // Doctor's cryo service cart on the south-west arrival landing.
  [222,1124,108,56],
  // Life-support console overlooking the main chasm (clear floor in front to the east).
  [810,364,62,116],
  // Unbolted spare clamp frame resting on the north chasm kerb.
  [496,230,128,60],
 ],
 solids:[
  // Sub-cooling pump skid in the north end of the west manifold bay.
  [20,600,52,124],
  // Telemetry and power rack recessed in the upper east overlook wall.
  [1048,364,52,136],
  // Airlock pressure stanchion beside the north door recess.
  [316,80,68,30],
  // Disconnected spare pod cradle on the south-east landing wall.
  [816,1264,128,56],
  // The strip-out winch masks the south landing from the eastern nave.
  [642,984,126,58],
 ],
 spawn:{x:560,y:1124},
 exit:{x:560,y:70,side:'north'},
 arena:{x:944,y:725},
 hatches:[
  {name:'west plenum',x:56,y:820,faces:'east'},
  {name:'stripped rack',x:560,y:644,faces:'south'},
  {name:'suture cut',x:1012,y:956,faces:'west'},
  {name:'return grille',x:220,y:108,faces:'south'},
 ],
 places:[
  {name:'South landing',x:95,y:990,width:930,height:320},
  {name:'Central bridge',x:315,y:625,width:490,height:200},
  {name:'East overlook',x:815,y:300,width:275,height:580},
  {name:'West nave',x:85,y:300,width:220,height:680},
  {name:'North crossing',x:170,y:85,width:780,height:140},
 ],
 surges:[['stripped rack','suture cut',2],['return grille','west plenum',4]],
 counterattacks:[
  {grammar:'interception',label:'Cross a bridge before the Brute seals your lane',packs:[
   [450,'stripped rack',5,'brute'],[2350,'suture cut',6],[4450,'west plenum',6],[6650,'return grille',6]]},
  {grammar:'crossfire',label:'Cross the chasm between volleys',packs:[
   [450,'suture cut',6,'spitter'],[2450,'west plenum',6],[4700,'return grille',5,'spitter'],[6950,'stripped rack',7],[8850,'suture cut',6]]},
 ],
});

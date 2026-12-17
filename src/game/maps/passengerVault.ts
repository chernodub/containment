import {defineMap} from './contract';

/**
 * The passenger vault. Two tiers of stasis sleepers hang in a deep chasm split
 * by a central bridge and a north crossing. A stripped dark rack sits beside
 * the south bridge wall, and a life-support console overlooks the east nave.
 */
export const PASSENGER_VAULT=defineMap({
 id:'passenger-vault',
 width:1200,height:1500,
 boundary:[
  // North-west structural chamfer and north crossing gallery.
  [80,170],[170,80],
  // North airlock recess.
  [460,80],[460,24],[740,24],[740,80],
  [1030,80],[1120,170],
  // East life-support overlook bay.
  [1120,520],[1180,520],[1180,980],[1120,980],
  [1120,1360],[1026,1454],
  // South entrance vestibule from the thaw bay.
  [740,1454],[740,1480],[460,1480],[460,1454],
  [174,1454],[80,1360],
  // West cryo-manifold service bay.
  [80,760],[20,760],[20,440],[80,440],
 ],
 // Two deep chasm openings split by the 220-unit central bridge. They stop feet
 // and bodies fall in, while shots cross them.
 pits:[
  [[340,320],[860,320],[860,720],[340,720]],
  [[340,940],[860,940],[860,1104],[340,1104]],
 ],
 // Waist-high cover in stageCoverLesson order.
 cover:[
  // Doctor's cryo service cart on the south-west arrival landing.
  [224,1246,112,66],
  // Life-support console overlooking the main chasm (clear floor in front to the east).
  [860,536,70,124],
  // West coolant header feeding the sleeper tiers below.
  [270,460,70,120],
  // Unbolted spare clamp frame resting on the north chasm kerb.
  [536,256,128,64],
 ],
 solids:[
  // Sub-cooling pump skid in the north half of the west manifold bay.
  [20,456,52,136],
  // Telemetry and power rack recessed in the east overlook wall.
  [1126,536,54,150],
  // Airlock pressure stanchion beside the north door.
  [376,80,72,32],
  // Disconnected spare pod cradle on the south-east landing wall.
  [864,1396,144,58],
 ],
 spawn:{x:600,y:1236},
 exit:{x:600,y:70,side:'north'},
 arena:{x:990,y:830},
 hatches:[
  {name:'west plenum',x:56,y:684,faces:'east'},
  {name:'stripped rack',x:560,y:744,faces:'south'},
  {name:'suture cut',x:1092,y:1120,faces:'west'},
  {name:'return grille',x:960,y:108,faces:'south'},
 ],
 places:[
  {name:'South landing',x:100,y:1110,width:1000,height:330},
  {name:'Central bridge',x:340,y:725,width:520,height:210},
  {name:'East overlook',x:865,y:330,width:250,height:640},
  {name:'West nave',x:85,y:330,width:250,height:760},
  {name:'North crossing',x:180,y:85,width:840,height:165},
 ],
 counterattacks:[
  {grammar:'interception',label:'Cross a bridge before the Brute seals your lane',packs:[
   [500,'stripped rack',3,'brute'],[2650,'suture cut',5],[4850,'west plenum',5],[7200,'return grille',5]]},
  {grammar:'crossfire',label:'Cross the chasm between volleys',packs:[
   [500,'suture cut',5,'spitter'],[2750,'west plenum',5],[5100,'return grille',4,'spitter'],[7500,'stripped rack',6],[9500,'suture cut',5]]},
 ],
});

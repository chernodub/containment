import {defineMap} from './contract';

/** Cross the open tongue under fire or take the longer return behind the shield drive. */
export const OVERLOAD_FLOOR=defineMap({
 id:'overload-floor',
 width:1256,height:1024,
 boundary:[
  [36,372],[58,246],[126,134],[248,66],[376,40],[502,41],[572,46],
  [730,48],[902,42],[1034,76],[1144,160],[1200,256],[1216,358],
  [1190,454],[1156,548],[1156,694],[1090,798],[1004,875],
  [778,965],[675,990],[394,990],[273,948],[179,860],[136,733],
  [134,600],[68,494],
 ],
 pits:[
  // The cut for the east leaf separates the two firing positions on the short crossing.
  [
   [475,654],[475,576],[524,512],[582,480],[658,478],[783,511],[846,511],
   [846,586],[785,622],[762,701],[715,751],[646,780],[578,775],[512,729],[482,674],
  ],
  [
   [270,374],[305,297],[378,237],[471,207],[542,201],[604,208],
   [604,312],[510,319],[452,350],[406,400],[378,470],[311,452],
  ],
 ],
 cover:[
  [604,208,112,104], // northern drive, on the return to the far bank
  [390,576,85,78],   // west carriage, backed onto the open bore
 ],
 solids:[],
 spawn:{x:472,y:747},
 // The last objective is a working relay in the deck, never an escape door.
 exit:{x:932,y:346,side:'north'},
 arena:{x:938,y:220},
 hatches:[
  {name:'outer return',x:115,y:245,faces:'east'},
  {name:'feed trunk',x:890,y:79,faces:'south'},
  {name:'lower sleeve',x:304,y:908,faces:'north'},
  {name:'tongue drain',x:1103,y:708,faces:'west'},
 ],
 places:[
  {name:'Near bank',x:1028,y:549,width:100,height:100},
  {name:'Far bank',x:202,y:114,width:100,height:100},
 ],
 counterattacks:[],
});

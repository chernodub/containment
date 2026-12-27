import {defineMap} from './contract';

/** Cross the open tongue under fire or take the longer return behind the shield drive. */
export const OVERLOAD_FLOOR=defineMap({
 id:'overload-floor',
 width:1312,height:1024,
 boundary:[
  [36,372],[58,246],[126,134],[248,66],[376,40],[502,41],[572,46],
  [730,48],[902,42],[1050,76],[1174,160],[1250,251],[1274,353],
  [1258,476],[1216,586],[1216,694],[1136,801],[1004,875],
  [778,965],[675,990],[394,990],[273,948],[179,860],[136,733],
  [134,600],[68,494],
 ],
 pits:[
  // The cut for the east leaf separates the two firing positions on the short crossing.
  [
   [475,654],[475,576],[524,512],[582,480],[658,478],[754,479],[837,452],
   [853,506],[815,566],[785,622],[762,701],[715,751],[646,780],[578,775],[512,729],[482,674],
  ],
  [
   [270,374],[305,318],[388,258],[475,219],[542,201],[604,208],
   [604,312],[510,319],[452,350],[406,400],[378,430],[311,419],
  ],
 ],
 cover:[
  [604,208,112,104], // northern drive, on the return to the far bank
  [390,576,85,78],   // west carriage, backed onto the open bore
  [1036,586,180,108], // east receiver turns the exposed run across the two mouths
 ],
 solids:[
  // The exposed feed arm shelters the turn beside the northern drive.
  [716,236,108,76],
 ],
 spawn:{x:501,y:813},
 // The last objective is a working relay in the deck, never an escape door.
 exit:{x:1040,y:360,side:'north'},
 arena:{x:994,y:220},
 hatches:[
  {name:'outer return',x:115,y:245,faces:'east'},
  {name:'feed trunk',x:890,y:79,faces:'south'},
  {name:'lower sleeve',x:304,y:908,faces:'north'},
  {name:'tongue drain',x:1093,y:753,faces:'west'},
 ],
 places:[
  {name:'Near bank',x:914,y:592,width:100,height:100},
  {name:'Far bank',x:310,y:128,width:100,height:100},
 ],
 surges:[['outer return','feed trunk',3],['lower sleeve','tongue drain',4]],
 counterattacks:[],
});

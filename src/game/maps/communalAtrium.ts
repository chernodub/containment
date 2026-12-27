import {defineMap} from './contract';

/**
 * The communal atrium. A 16-sided circular rotunda centered on the great tree's
 * irrigation basin, ringed by four curved opened canal quadrants and four radial
 * spoke avenues linking the west arrival vestibule, east banquet loggia and
 * recessed north security airlock.
 */
export const COMMUNAL_ATRIUM=defineMap({
 id:'communal-atrium',
 width:1360,height:1280,
 boundary:[
  // West-northwest rotunda chord and greywater service alcove.
  [135,548],[218,347],[218,256],[332,256],[371,194],
  // North promenade arc and recessed security airlock portal.
  [572,111],[572,48],[788,48],[788,111],
  // North-east rotunda arc and east banquet loggia bay.
  [989,194],[1142,347],[1225,488],[1268,488],[1268,824],[1225,824],
  // South-east root-drain culvert alcove and southern promenade arc.
  [1142,965],[1142,1056],[1028,1056],[989,1118],
  [788,1201],[572,1201],
  // South-west rotunda arc and west arrival vestibule from residential gallery.
  [371,1118],[218,965],[135,764],
  [52,764],[52,548],
 ],
 // Four curved quadrant opened irrigation canal arcs around the central tree court,
 // separated by four 212-unit-wide radial spoke avenues.
 pits:[
  // North-west opened irrigation canal between the west and north spokes.
  [[386,550],[386,446],[464,384],[574,384],[574,444],[534,458],[468,524],[452,550]],
  // North-east opened irrigation canal between the north and east spokes.
  [[786,384],[904,384],[940,464],[974,550],[908,550],[892,524],[826,458],[786,444]],
  // South-east opened irrigation canal between the east and south spokes.
  [[974,762],[940,848],[906,928],[786,928],[786,868],[826,854],[892,788],[908,762]],
  // South-west opened irrigation canal between the south and west spokes.
  [[574,928],[464,928],[386,866],[386,762],[452,762],[468,788],[534,854],[574,868]],
 ],
 // Waist-high cover in stageCoverLesson order, flush against canal stone kerbs.
 cover:[
  // Set arrival reception banquet table overlooking the south-west canal.
  [332,762,54,104],
  // Wheeled catering service cart with abandoned arrival checklist on the north-east terrace.
  [786,330,118,54],
  // Curved stone botanical planter bench along the south-east canal rim.
  [786,928,120,54],
 ],
 solids:[
  // Cracked central stone irrigation basin and root collar of the great tree.
  [604,584,152,144],
  // Arrival reception welcome podium facing the west entrance (clear floor in front).
  [334,446,52,104],
  // Refreshment sideboard counter recessed in the north corner of the east loggia.
  [1216,488,52,84],
  // Built-in viewing settee centered on the south promenade wall.
  [584,1152,192,49],
  // A pump straddles the open canal, with its suction line still on the wet side.
  [464,332,102,52],
 ],
 spawn:{x:408,y:656},
 exit:{x:680,y:88,side:'north'},
 arena:{x:1104,y:676},
 // Strictly clockwise NW -> NE -> SE -> SW so opposite pairs sit across the central tree.
 hatches:[
  {name:'greywater main',x:276,y:284,faces:'south'},
  {name:'misting return',x:1044,y:296,faces:'south'},
  {name:'root-drain sump',x:1084,y:1028,faces:'north'},
  {name:'pantry shutter',x:316,y:1016,faces:'north'},
 ],
 places:[
  {name:'West arrival',x:140,y:552,width:308,height:208},
  {name:'North tree walk',x:576,y:120,width:208,height:452},
  {name:'East banquet loggia',x:980,y:492,width:280,height:328},
  {name:'South promenade',x:460,y:988,width:440,height:160},
  {name:'Inner root court',x:456,y:456,width:448,height:400},
 ],
 surges:[['misting return','root-drain sump',3],['greywater main','pantry shutter',2]],
 counterattacks:[
  {grammar:'crossfire',label:'Cut across the garden spokes or circle the ring to silence the Spitter',packs:[
   [500,'misting return',5,'spitter'],[2900,'pantry shutter',6],[5050,'root-drain sump',6],[7400,'greywater main',6]]},
  {grammar:'interception',label:'Break the flank before it closes the promenade loop',packs:[
   [450,'greywater main',6],[2200,'root-drain sump',4,'stalker'],[4500,'pantry shutter',5],[6300,'misting return',6]]},
 ],
});

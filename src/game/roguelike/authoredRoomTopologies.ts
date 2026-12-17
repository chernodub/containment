import {defineShipRoom,point as p,polygon as poly,rectangles} from './shipArchitecturePlan';
import type {Point} from './types';

const polygon=(vertices:readonly (readonly [number,number])[]):readonly Point[]=>Object.freeze(vertices.map(([x,y])=>Object.freeze({x,y})));
/** Reviewed neutral Passenger Vault reservations. Sealed floor-mounted solids,
 * not wells. Dimensions and heights are game units; chambers stay single-tier. */
export const PASSENGER_BLOCKOUT=Object.freeze([
 {id:'A',x:320,y:240,w:200,h:120,height:40,row:true},
 {id:'B',x:680,y:240,w:200,h:120,height:40,row:true},
 {id:'C',x:320,y:520,w:200,h:120,height:40,row:true},
 {id:'D4',x:680,y:520,w:200,h:120,height:40,row:true},
 {id:'SN',x:300,y:40,w:600,h:80,height:48,row:false},
 {id:'SS',x:300,y:760,w:600,h:80,height:32,row:false},
 {id:'MN',x:1040,y:240,w:120,h:80,height:40,row:false},
 {id:'MS',x:1002.55,y:479.35,w:87.45,h:38.63,height:58.34,row:false},
].map(({x,y,w,h,...role})=>Object.freeze({...role,footprint:polygon([[x,y],[x+w,y],[x+w,y+h],[x,y+h]])})));
/** Room 4 social-frontage rough hypothesis, not visual acceptance.
 * A low shared back connects seating, small shared surfaces and planting.
 * Circulation goes around both ends, never through the solid frontage.
 * These footprints drive both rendering and collision. */
export const COMMUNAL_ATRIUM_BLOCKOUT=Object.freeze([{"id":"shared-table","kind":"table","x":940,"y":384,"w":48,"h":60,"top":24},{"id":"north-seat-0","kind":"seat-west","x":924,"y":388,"w":16,"h":20,"seatTop":14.4,"table":"shared-table"},{"id":"north-seat-1","kind":"seat-west","x":924,"y":420,"w":16,"h":20,"seatTop":14.4,"table":"shared-table"},{"id":"south-seat-0","kind":"seat-east","x":996,"y":388,"w":16,"h":20,"seatTop":14.4,"table":"shared-table"},{"id":"south-seat-1","kind":"seat-east","x":996,"y":420,"w":16,"h":20,"seatTop":14.4,"table":"shared-table"},{"id":"shared-garden","kind":"garden","x":480,"y":310,"w":218,"h":90},{"id":"shared-water","kind":"water","x":777,"y":448,"w":60,"h":40},{"id":"entry-welcome","kind":"welcome","x":320,"y":300,"w":64,"h":16},{"id":"garden-seat-0","kind":"seat-south","x":516,"y":400,"w":28,"h":16,"seatTop":14.4,"table":"shared-garden"},{"id":"garden-seat-1","kind":"seat-south","x":572,"y":400,"w":28,"h":16,"seatTop":14.4,"table":"shared-garden"},{"id":"corridor-garden","kind":"garden","x":678,"y":294,"w":20,"h":16}].map(({x,y,w,h,...role})=>Object.freeze({...role,x,y,w,h,footprint:polygon([[x,y],[x+w,y],[x+w,y+h],[x,y+h]])})));
// These reservations also locate the room kit's matching solid meshes.
export const [TRANSFER_BERTH,MEDICAL_LOG]=rectangles([
 [520,120,160,100],[565,220,70,32],
]);

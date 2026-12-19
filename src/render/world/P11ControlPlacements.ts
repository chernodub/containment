import {inc13ManualPlacement} from './Inc13Manual';
import type {OriginalKitInstance} from './OriginalShipKitAssets';
import {dress13GatePlacements} from './Dress13GatePlacements';
/** Native machinery solids retain collision ownership; these are presentation replacements. */
export function p11ControlPlacements(id:string):OriginalKitInstance[]{
 const growth=dress13GatePlacements(id);
 if(id==='manual-control-chamber')return [...growth,inc13ManualPlacement()];
 return growth;
}

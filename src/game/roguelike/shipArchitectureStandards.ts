import {defineShipRoom,point as p,polygon as poly,rectangles} from './shipArchitecturePlan';
import {spaceBox as space,opening as gate,breachFeature as feature,type ShipPlan} from './shipArchitecturePlan';
export type {ShipPlan,ShipSpace,ShipOpening} from './shipArchitecturePlan';
const relay=defineShipRoom({width:1280,height:1000,
 boundary:poly([[40,0],[1240,0],[1240,340],[1280,340],[1280,660],[1240,660],[1240,1000],[40,1000],[40,660],[0,660],[0,340],[40,340]]),
 obstacles:rectangles([[40,0,160,340],[40,660,160,340],[1080,0,160,340],[1080,660,160,340],[606,300,100,180],[400,960,480,40],[606,632,100,148]]),voids:[],
 spawn:p(300,500),exit:p(1180,500),breaches:poly([[300,220],[980,220],[300,780],[980,780]]),
});
export const SHIP_STANDARD_PLANS:Readonly<Record<'relay-racks',ShipPlan>>=Object.freeze({
 'relay-racks':{topology:relay,arena:p(395,500),bays:[{space:'Entry lock',from:p(0,340),to:p(0,660)},{space:'Exit lock',from:p(1280,340),to:p(1280,660)}],
  spaces:[space('North cross aisle',200,0,880,300,640,160),space('Port rack aisle',200,300,406,480,395,500),space('Starboard rack aisle',706,300,374,480,885,500),space('Optical crosspatch',606,480,100,152,656,556),space('Console bay',200,780,880,180,640,852),space('Entry lock',0,340,200,320,100,500),space('Exit lock',1080,340,200,320,1180,500)],
  openings:[gate('North cross aisle','Port rack aisle',200,300,606,300),gate('North cross aisle','Starboard rack aisle',706,300,1080,300),gate('Port rack aisle','Console bay',200,780,606,780),gate('Starboard rack aisle','Console bay',706,780,1080,780),
   gate('Port rack aisle','Optical crosspatch',606,480,606,632),gate('Optical crosspatch','Starboard rack aisle',706,480,706,632),
   gate('Entry lock','Port rack aisle',200,340,200,480),gate('Entry lock','Port rack aisle',200,520,200,660),gate('Starboard rack aisle','Exit lock',1080,340,1080,480),gate('Starboard rack aisle','Exit lock',1080,520,1080,660)],
  breachFeatures:[feature('Port north cooling vent',200,180),feature('Starboard north cooling vent',1080,180),feature('Port south cooling vent',200,820),feature('Starboard south cooling vent',1080,820)]},
});

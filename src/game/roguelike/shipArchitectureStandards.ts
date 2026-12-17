import {defineShipRoom,point as p,polygon as poly,rectangles,partition as wall} from './shipArchitecturePlan';
import {spaceBox as space,opening as gate,breachFeature as feature,type ShipPlan} from './shipArchitecturePlan';
export type {ShipPlan,ShipSpace,ShipOpening} from './shipArchitecturePlan';
const checkpoint=defineShipRoom({width:1408,height:880,
 boundary:poly([[0,240],[200,240],[200,80],[520,80],[520,0],[760,0],[760,80],[1080,80],[1080,240],[1408,240],[1408,640],[1080,640],[1080,800],[760,800],[760,880],[520,880],[520,800],[200,800],[200,640],[0,640]]),
 obstacles:rectangles([[232,80,264,40],[232,760,264,40],[776,260,144,24]]),
 voids:[wall(520,0,240,80),wall(520,800,240,80),wall(200,80,32,200),wall(496,80,24,40),wall(200,600,32,200),wall(496,760,24,40),
  wall(720,260,200,24),wall(720,284,24,76),wall(720,596,200,24),wall(720,520,24,76)],
 spawn:p(300,440),exit:p(1308,440),breaches:poly([[380,160],[980,120],[380,720],[980,760]]),
});
const relay=defineShipRoom({width:1280,height:1000,
 boundary:poly([[40,0],[1240,0],[1240,340],[1280,340],[1280,660],[1240,660],[1240,1000],[40,1000],[40,660],[0,660],[0,340],[40,340]]),
 obstacles:rectangles([[40,0,160,340],[40,660,160,340],[1080,0,160,340],[1080,660,160,340],[606,300,100,180],[400,960,480,40],[606,632,100,148]]),voids:[],
 spawn:p(300,500),exit:p(1180,500),breaches:poly([[300,220],[980,220],[300,780],[980,780]]),
});
export const SHIP_STANDARD_PLANS:Readonly<Record<'crew-checkpoint'|'relay-racks',ShipPlan>>=Object.freeze({
 'crew-checkpoint':{topology:checkpoint,arena:p(450,440),bays:[{space:'Entry vestibule',from:p(0,240),to:p(0,640)},{space:'Exit lock',from:p(1408,240),to:p(1408,640)}],
  spaces:[space('Entry vestibule',0,280,232,320,100,440),space('Scanner hall',232,280,488,320,450,440),space('Inspection N',232,120,264,160),space('Inspection S',232,600,264,160),
   space('North bypass',520,80,560,180,800,160),space('South bypass',520,620,560,180,800,720),space('Guard cage',744,284,176,312,830,440),space('Guard gallery',920,260,160,360,1000,440),space('Exit lock',1080,280,328,320,1308,440)],
  openings:[gate('Entry vestibule','Scanner hall',232,280,232,420),gate('Entry vestibule','Scanner hall',232,460,232,600),
   gate('Inspection N','Scanner hall',232,280,496,280),gate('Inspection S','Scanner hall',232,600,496,600),gate('Inspection N','North bypass',508,120,508,280),gate('Inspection S','South bypass',508,600,508,760),
   gate('Scanner hall','North bypass',520,280,720,280),gate('Scanner hall','South bypass',520,600,720,600),gate('Scanner hall','Guard cage',732,360,732,520),gate('Guard cage','Guard gallery',920,284,920,596),
   gate('North bypass','Guard gallery',920,260,1080,260),gate('South bypass','Guard gallery',920,620,1080,620),gate('Guard gallery','Exit lock',1080,280,1080,420),gate('Guard gallery','Exit lock',1080,460,1080,600)],
  breachFeatures:[feature('Inspection north rear vent',380,120),feature('North bypass rear door',1080,120),feature('Inspection south rear vent',380,760),feature('South bypass rear door',1080,760)]},
 'relay-racks':{topology:relay,arena:p(395,500),bays:[{space:'Entry lock',from:p(0,340),to:p(0,660)},{space:'Exit lock',from:p(1280,340),to:p(1280,660)}],
  spaces:[space('North cross aisle',200,0,880,300,640,160),space('Port rack aisle',200,300,406,480,395,500),space('Starboard rack aisle',706,300,374,480,885,500),space('Optical crosspatch',606,480,100,152,656,556),space('Console bay',200,780,880,180,640,852),space('Entry lock',0,340,200,320,100,500),space('Exit lock',1080,340,200,320,1180,500)],
  openings:[gate('North cross aisle','Port rack aisle',200,300,606,300),gate('North cross aisle','Starboard rack aisle',706,300,1080,300),gate('Port rack aisle','Console bay',200,780,606,780),gate('Starboard rack aisle','Console bay',706,780,1080,780),
   gate('Port rack aisle','Optical crosspatch',606,480,606,632),gate('Optical crosspatch','Starboard rack aisle',706,480,706,632),
   gate('Entry lock','Port rack aisle',200,340,200,480),gate('Entry lock','Port rack aisle',200,520,200,660),gate('Starboard rack aisle','Exit lock',1080,340,1080,480),gate('Starboard rack aisle','Exit lock',1080,520,1080,660)],
  breachFeatures:[feature('Port north cooling vent',200,180),feature('Starboard north cooling vent',1080,180),feature('Port south cooling vent',200,820),feature('Starboard south cooling vent',1080,820)]},
});

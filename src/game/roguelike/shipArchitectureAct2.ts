import {defineShipRoom,point as p,polygon as poly,rectangles,partition as wall,spaceBox as space,opening as gate,breachFeature as feature,type ShipPlan} from './shipArchitecturePlan';

const transmission=defineShipRoom({width:1200,height:880,
 boundary:poly([[0,240],[200,240],[200,40],[480,40],[480,0],[720,0],[720,40],[1200,40],[1200,800],[1040,800],[1040,880],[200,880],[200,640],[0,640]]),
 obstacles:rectangles([[480,0,240,180],[200,720,180,160],[1040,640,160,160]]),
 // Unequal chancel screens leave a broad native holding approach at the east end.
 voids:[wall(420,320,160,24),wall(760,336,112,24)],
 spawn:p(600,440),exit:p(1100,440),breaches:poly([[280,160],[1080,160],[100,560],[940,780]]),
});
export const SHIP_ACT2_PLANS:Readonly<Record<'transmission-chamber',ShipPlan>>=Object.freeze({
 'transmission-chamber':{topology:transmission,holdout:true,arena:p(700,560),
  spaces:[space('Uplink chancel',200,40,1000,304,840,220),space('Transmission nave',200,344,840,376,700,560),space('Service airlock',0,240,200,400,100,440),space('South service chapel',380,720,660,160,700,800)],
  openings:[gate('Service airlock','Transmission nave',200,344,200,484),gate('Uplink chancel','Transmission nave',580,344,740,344),gate('Uplink chancel','Transmission nave',220,344,360,344),gate('Transmission nave','South service chapel',580,720,820,720)],
  bays:[{space:'Service airlock',from:p(0,240),to:p(0,640)},{space:'South service chapel',from:p(200,880),to:p(1040,880)}],
  breachFeatures:[feature('Uplink port vent',200,160),feature('Uplink starboard door',1200,160),feature('Service airlock door',0,560),feature('South service vent',1040,800)]},
});

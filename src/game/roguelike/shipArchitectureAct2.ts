import {defineShipRoom,point as p,polygon as poly,rectangles,partition as wall,spaceBox as space,opening as gate,breachFeature as feature,type ShipPlan} from './shipArchitecturePlan';

// Equipment is fixed to the repaired docking trunk and uplink apse.
const loading=defineShipRoom({width:1200,height:960,
 boundary:poly([[40,240],[180,240],[180,80],[760,80],[760,40],[980,40],[980,160],[1160,160],[1160,700],[1040,700],[1040,920],[280,920],[280,800],[40,800]]),
 // The established diagonal scar stays exact. A real repair trunk joins its
 // north shoulder to the hull, so the tear is a ship wound, not a floating prop.
 voids:[poly([[440,300],[610,220],[940,460],[820,570],[560,470]]),wall(560,80,100,220)],
 obstacles:rectangles([[280,840,140,80],[700,840,200,80]]),
 spawn:p(140,440),exit:p(1080,520),breaches:poly([[220,260],[1040,240],[160,680],[980,800]]),
});
const transmission=defineShipRoom({width:1200,height:880,
 boundary:poly([[0,240],[200,240],[200,40],[480,40],[480,0],[720,0],[720,40],[1200,40],[1200,800],[1040,800],[1040,880],[200,880],[200,640],[0,640]]),
 obstacles:rectangles([[480,0,240,180],[200,720,180,160],[1040,640,160,160]]),
 // Unequal chancel screens leave a broad native holding approach at the east end.
 voids:[wall(420,320,160,24),wall(760,336,112,24)],
 spawn:p(600,440),exit:p(1100,440),breaches:poly([[280,160],[1080,160],[100,560],[940,780]]),
});
export const SHIP_ACT2_PLANS:Readonly<Record<'breached-loading-bay'|'transmission-chamber',ShipPlan>>=Object.freeze({
 'breached-loading-bay':{topology:loading,arena:p(600,680),
  spaces:[space('Port docking apron',40,240,400,600,220,440),space('Freight turning floor',440,570,480,270,600,680),space('Starboard pressure lock',940,160,220,760,1080,520)],
  openings:[gate('Port docking apron','Freight turning floor',440,560,440,700),gate('Port docking apron','Freight turning floor',440,700,440,840),gate('Freight turning floor','Starboard pressure lock',940,560,940,700),gate('Freight turning floor','Starboard pressure lock',940,700,940,840)],
  bays:[{space:'Port docking apron',from:p(40,240),to:p(40,800)},{space:'Starboard pressure lock',from:p(1160,160),to:p(1160,700)}],
  breachFeatures:[feature('Port dock tear',180,240),feature('Pressure lock door',1160,240),feature('Port stern vent',40,680),feature('Starboard stern door',1040,800)]},
 'transmission-chamber':{topology:transmission,holdout:true,arena:p(700,560),
  spaces:[space('Uplink chancel',200,40,1000,304,840,220),space('Transmission nave',200,344,840,376,700,560),space('Service airlock',0,240,200,400,100,440),space('South service chapel',380,720,660,160,700,800)],
  openings:[gate('Service airlock','Transmission nave',200,344,200,484),gate('Uplink chancel','Transmission nave',580,344,740,344),gate('Uplink chancel','Transmission nave',220,344,360,344),gate('Transmission nave','South service chapel',580,720,820,720)],
  bays:[{space:'Service airlock',from:p(0,240),to:p(0,640)},{space:'South service chapel',from:p(200,880),to:p(1040,880)}],
  breachFeatures:[feature('Uplink port vent',200,160),feature('Uplink starboard door',1200,160),feature('Service airlock door',0,560),feature('South service vent',1040,800)]},
});

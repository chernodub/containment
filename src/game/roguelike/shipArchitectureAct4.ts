import {defineShipRoom,point as p,polygon as poly,rectangles,spaceBox as space,opening as gate,breachFeature as feature,type ShipPlan} from './shipArchitecturePlan';

const overload=defineShipRoom({width:1280,height:1040,
 boundary:poly([[40,320],[180,200],[360,200],[360,0],[920,0],[920,200],[1100,200],[1240,320],[1240,760],[1080,900],[880,900],[880,1040],[400,1040],[400,900],[200,900],[40,760]]),
 // Original six-sided core translated(+100,+80). Shielded reaction feed and
 // exhaust chambers attach to the outer hull; the broad western floor holds.
 voids:[poly([[570,380],[830,380],[890,480],[830,640],[570,640],[510,480]])],
 obstacles:rectangles([[360,0,560,200],[400,900,480,140]]),
 spawn:p(200,520),exit:p(1140,520),breaches:poly([[240,300],[1040,300],[240,800],[1040,800]]),
});
export const SHIP_ACT4_PLANS:Readonly<Record<'overload-floor',ShipPlan>> & Readonly<Record<string,ShipPlan>>=Object.freeze({
 'overload-floor':{topology:overload,arena:p(335,520),holdout:true,bays:[{space:'Port holdout floor',from:p(40,320),to:p(40,760)},{space:'Starboard gantry',from:p(1240,320),to:p(1240,760)}],
  spaces:[space('Port holdout floor',40,320,470,440,310,520),space('Reaction feed threshold',360,200,560,180,700,290),space('Starboard gantry',890,200,350,560,1130,520),space('Exhaust gallery',200,640,880,260,640,800)],
  openings:[gate('Port holdout floor','Reaction feed threshold',360,320,510,320),gate('Reaction feed threshold','Starboard gantry',920,200,920,380),gate('Port holdout floor','Exhaust gallery',200,760,510,760),gate('Starboard gantry','Exhaust gallery',890,760,1080,760)],
  breachFeatures:[feature('Port reaction feed door',240,200),feature('Starboard reaction feed door',1040,200),feature('Port exhaust door',240,900),feature('Starboard exhaust door',1040,900)]},
});

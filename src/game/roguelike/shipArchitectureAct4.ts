import {defineShipRoom,point as p,polygon as poly,rectangles,spaceBox as space,opening as gate,breachFeature as feature,type ShipPlan} from './shipArchitecturePlan';

/** Act4: a live-passenger
 * annulus, the authorization booth, and the final core floor. Hull machinery
 * encloses service spaces; both directions around sealed mechanisms stay open. */
const annulus=defineShipRoom({width:1440,height:1040,
 boundary:poly([[0,320],[160,320],[160,0],[1280,0],[1280,320],[1440,320],[1440,720],[1280,720],[1280,1040],[160,1040],[160,720],[0,720]]),
 // Original octagonal sealed core translated(+200,+80), never rescaled. The
 // north/south hull housings are real shielding/service bays, not extra cores.
 voids:[poly([[620,320],[980,320],[1040,380],[1040,660],[980,720],[620,720],[560,660],[560,380]])],
 obstacles:rectangles([[160,0,1120,140],[160,900,1120,140]]),
 spawn:p(80,520),exit:p(1360,520),breaches:poly([[260,240],[1180,240],[260,800],[1180,800]]),
});
const manual=defineShipRoom({width:1280,height:1040,
 boundary:poly([[0,360],[160,360],[160,0],[1120,0],[1120,360],[1280,360],[1280,680],[1120,680],[1120,1040],[160,1040],[160,680],[0,680]]),
 // Paired hardwired cabinets define the booth; the cost/status desk terminates
 // the southern gallery. Its broad booth threshold has two independent lanes.
 obstacles:rectangles([[160,0,260,280],[860,0,260,280],[510,920,260,120],[568,358,144,44]]),voids:[],
 spawn:p(100,520),exit:p(1180,520),breaches:poly([[340,360],[940,360],[260,840],[1020,840]]),
});
const overload=defineShipRoom({width:1280,height:1040,
 boundary:poly([[40,320],[180,200],[360,200],[360,0],[920,0],[920,200],[1100,200],[1240,320],[1240,760],[1080,900],[880,900],[880,1040],[400,1040],[400,900],[200,900],[40,760]]),
 // Original six-sided core translated(+100,+80). Shielded reaction feed and
 // exhaust chambers attach to the outer hull; the broad western floor holds.
 voids:[poly([[570,380],[830,380],[890,480],[830,640],[570,640],[510,480]])],
 obstacles:rectangles([[360,0,560,200],[400,900,480,140]]),
 spawn:p(200,520),exit:p(1140,520),breaches:poly([[240,300],[1040,300],[240,800],[1040,800]]),
});
export const SHIP_ACT4_PLANS:Readonly<Record<'containment-annulus'|'manual-control-chamber'|'overload-floor',ShipPlan>> & Readonly<Record<string,ShipPlan>>=Object.freeze({
 'containment-annulus':{topology:annulus,arena:p(350,520),bays:[{space:'Entry airlock',from:p(0,320),to:p(0,720)},{space:'Exit airlock',from:p(1440,320),to:p(1440,720)}],
  spaces:[space('Entry airlock',0,320,160,400,80,520),space('West encounter floor',160,320,400,400,350,520),space('North inspection ring',160,140,1120,180,800,230),space('East status ring',1040,320,240,400,1160,520),space('South service ring',160,720,1120,180,800,810),space('Exit airlock',1280,320,160,400,1360,520)],
  openings:[gate('Entry airlock','West encounter floor',160,320,160,480),gate('Entry airlock','West encounter floor',160,560,160,720),gate('West encounter floor','North inspection ring',160,320,560,320),gate('West encounter floor','South service ring',160,720,560,720),gate('North inspection ring','East status ring',1040,320,1280,320),gate('South service ring','East status ring',1040,720,1280,720),gate('East status ring','Exit airlock',1280,320,1280,480),gate('East status ring','Exit airlock',1280,560,1280,720)],
  breachFeatures:[feature('North port shielding vent',260,140),feature('North starboard shielding vent',1180,140),feature('South port shielding vent',260,900),feature('South starboard shielding vent',1180,900)]},
 'manual-control-chamber':{topology:manual,arena:p(640,550),bays:[{space:'Entry vestibule',from:p(0,360),to:p(0,680)},{space:'Core threshold',from:p(1280,360),to:p(1280,680)}],
  spaces:[space('Entry vestibule',0,360,240,320,100,520),space('Authorization booth',420,0,440,340,640,180),space('Core floor',240,340,800,400,640,550),space('Core threshold',1040,360,240,320,1180,520),space('Fatal cost gallery',160,740,960,180,640,830)],
  openings:[gate('Entry vestibule','Core floor',240,360,240,500),gate('Entry vestibule','Core floor',240,540,240,680),gate('Core floor','Core threshold',1040,360,1040,500),gate('Core floor','Core threshold',1040,540,1040,680),gate('Authorization booth','Core floor',420,340,580,340),gate('Authorization booth','Core floor',700,340,860,340),gate('Core floor','Fatal cost gallery',240,740,560,740),gate('Core floor','Fatal cost gallery',720,740,1040,740)],
  breachFeatures:[feature('Port booth service vent',340,280),feature('Starboard booth service vent',940,280),feature('Port gallery hull tear',160,840),feature('Starboard gallery hull tear',1120,840)]},
 'overload-floor':{topology:overload,arena:p(335,520),holdout:true,bays:[{space:'Port holdout floor',from:p(40,320),to:p(40,760)},{space:'Starboard gantry',from:p(1240,320),to:p(1240,760)}],
  spaces:[space('Port holdout floor',40,320,470,440,310,520),space('Reaction feed threshold',360,200,560,180,700,290),space('Starboard gantry',890,200,350,560,1130,520),space('Exhaust gallery',200,640,880,260,640,800)],
  openings:[gate('Port holdout floor','Reaction feed threshold',360,320,510,320),gate('Reaction feed threshold','Starboard gantry',920,200,920,380),gate('Port holdout floor','Exhaust gallery',200,760,510,760),gate('Starboard gantry','Exhaust gallery',890,760,1080,760)],
  breachFeatures:[feature('Port reaction feed door',240,200),feature('Starboard reaction feed door',1040,200),feature('Port exhaust door',240,900),feature('Starboard exhaust door',1040,900)]},
});

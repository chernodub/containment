import {AWAKENING_TOPOLOGY,PASSENGER_BLOCKOUT,COMMUNAL_ATRIUM_BLOCKOUT,TRANSFER_BERTH,MEDICAL_LOG} from './authoredRoomTopologies';
import {defineShipRoom,point as p,polygon as poly,rectangles,spaceBox as space,opening as gate,breachFeature as feature,type ShipPlan} from './shipArchitecturePlan';
import type {StoryTemplateId} from './storyRooms';
/** Canonical cryogenic and communal spaces. */
export const SHIP_ACT1_PLANS:Readonly<Pick<Record<StoryTemplateId,ShipPlan>,'awakening-bay'|'passenger-vault'|'communal-atrium'>>=Object.freeze({
 'awakening-bay':{
  topology:AWAKENING_TOPOLOGY,
  arena:p(1000,440),bays:[{space:'Recovery bay',from:p(0,600),to:p(0,880)},{space:'Observation floor',from:p(1160,80),to:p(1160,548)}],
  spaces:[
   space('Release gallery',0,140,440,520,300,440),space('Pod aisle',440,350,400,180,640,440),
   space('Observation floor',872,140,228,510,1000,440),space('Transfer slip',536,530,144,120),
   space('South service gallery',290,650,750,202,640,740),space('Recovery bay',0,660,290,396,80,720),
   space('Trolley bypass',1100,510,260,506,1220,736),space('Treatment bay',290,882,810,222,620,976),
  ],
  openings:[
   gate('Release gallery','Pod aisle',440,386,440,530),gate('Pod aisle','Observation floor',840,350,840,530),
   gate('Observation floor','South service gallery',884,650,1040,650),
   gate('Pod aisle','Transfer slip',536,530,680,530),gate('Transfer slip','South service gallery',536,650,680,650),
   gate('South service gallery','Recovery bay',290,760,290,920),gate('Recovery bay','Release gallery',0,660,160,660),
   gate('Observation floor','Trolley bypass',1090,510,1090,650),gate('Trolley bypass','South service gallery',1100,758,1100,918),
   gate('South service gallery','Treatment bay',310,870,490,870),gate('South service gallery','Treatment bay',730,870,1010,870),
  ],
  breachFeatures:[feature('Release gallery pod vent',440,240),feature('Observation supply vent',900,140),feature('Recovery service vent',290,700),feature('Trolley bypass vent',1360,852)],
 },
 'passenger-vault':{
  topology:defineShipRoom({width:1200,height:1080,
   // A service passage behind the south manifold reconnects the outer turns.
   boundary:poly([[40,40],[1160,40],[1160,360],[1200,360],[1200,520],[1160,520],
    [1160,952],[1048,1064],[152,1064],[40,952],[40,520],[0,520],[0,360],[40,360]]),
   voids:PASSENGER_BLOCKOUT.map((f,i)=>i<4?poly([[f.footprint[0].x,i<2?260:520],[f.footprint[1].x,i<2?260:520],[f.footprint[2].x,i<2?360:620],[f.footprint[3].x,i<2?360:620]]):i===7?f.footprint.map(v=>p(v.x+17.45,v.y)):f.footprint),
   // Dock the transfer berth and log in the blind north recess. Its former
   // slot between the occupied south rows becomes a 160-unit cross-aisle.
   obstacles:[...rectangles([[320,120,200,140],[680,120,200,140]]),TRANSFER_BERTH,
    ...rectangles([[1107.45,479.35,92.55,38.63]]),MEDICAL_LOG],
   spawn:p(100,440),exit:p(1100,440),breaches:poly([[220,200],[980,200],[220,700],[980,944]]),
  }),
  arena:p(176,440),bays:[{space:'Entry gallery',from:p(0,360),to:p(0,520)},{space:'Medical bay',from:p(1200,360),to:p(1200,520)}],
  spaces:[
   space('Entry gallery',0,360,320,160,176,440),space('Cryo aisle',320,360,560,160,600,440),
   space('Medical bay',880,320,320,520,1000,440),space('South service gallery',300,620,600,140,740,700),
   space('West service turn',40,520,260,320,180,700),space('Manifold return',40,840,1120,224,600,944),
   space('Transfer aisle',520,520,160,100),
  ],
  openings:[
   gate('Entry gallery','Cryo aisle',320,360,320,512),gate('Cryo aisle','Medical bay',880,360,880,520),
   gate('Medical bay','South service gallery',900,620,900,760),gate('South service gallery','West service turn',320,620,320,760),
   gate('West service turn','Entry gallery',80,520,288,520),gate('Cryo aisle','Transfer aisle',520,520,680,520),
   gate('Transfer aisle','South service gallery',520,620,680,620),
   gate('West service turn','Manifold return',80,840,280,840),gate('Manifold return','Medical bay',920,840,1120,840),
  ],
  breachFeatures:[feature('Port pod vent',320,200),feature('Medical service vent',1080,260),feature('South supply vent',300,800),feature('South return vent',980,1064)],
 },
 'communal-atrium':{
  topology:defineShipRoom({width:1296,height:880,
   boundary:poly([[192,80],[782,80],[782,216],[1120,272],[1200,272],[1200,280],[1296,280],[1296,560],[1200,560],
    [1200,648],[1120,648],[1120,756],[1060,816],[388,816],[280,756],[280,604],[192,604]]),
   voids:COMMUNAL_ATRIUM_BLOCKOUT.map(f=>{
    // The working water counter splits the promenade. Keep both the
    // short garden crossing and the long route behind it open to groups.
    if(f.id==='shared-water')return poly([[644,604],[778,604],[778,652],[644,652]]);
    if(f.id==='entry-welcome')return poly([[240,154],[304,154],[304,170],[240,170]]);
    if(f.id==='corridor-garden')return poly([[464,310],[480,310],[480,330],[464,330]]);
    if(f.id==='shared-table'||f.id.startsWith('north-seat')||f.id.startsWith('south-seat'))return f.footprint.map(v=>p(v.x+80,v.y));
    return f.footprint;
   }),
   obstacles:rectangles([[192,80,590,90],[192,170,48,32],[1068,388,8,20],[1068,420,8,20]]),
   spawn:p(436,440),exit:p(1248,420),breaches:poly([[320,256],[850,280],[386,732],[1200,520]]),
  }),
  arena:p(336,440),bays:[{space:'North service gallery',from:p(192,80),to:p(782,80)},{space:'Exit lock',from:p(1296,280),to:p(1296,560)}],
  spaces:[space('West common',192,330,288,258,336,440),space('North service gallery',192,170,690,150,600,240),
   space('East garden turn',698,170,184,246,790,368),space('South garden gallery',480,416,402,172,620,500),
   space('Dining court',882,272,282,316,1090,480),space('Exit lock',1164,280,132,280,1248,420),
   space('South promenade',280,588,840,228,704,732)],
  openings:[gate('West common','North service gallery',192,310,464,310),gate('North service gallery','East garden turn',698,320,882,320),
   gate('East garden turn','Dining court',882,276,882,416),gate('Dining court','South garden gallery',882,416,882,556),
   gate('South garden gallery','East garden turn',698,416,882,416),gate('South garden gallery','West common',480,444,480,588),
   gate('Dining court','Exit lock',1164,280,1164,420),gate('Dining court','Exit lock',1164,420,1164,560),
   gate('West common','South promenade',300,588,464,588),gate('South garden gallery','South promenade',484,588,644,588),
   gate('South garden gallery','South promenade',778,588,918,588),gate('Dining court','South promenade',920,588,1104,588)],
  breachFeatures:[feature('Galley service vent',320,170),feature('Conservatory service vent',782,216),feature('Promenade return vent',388,816),feature('Exit lock door',1296,520)],
 },

});

import {COMMUNAL_ATRIUM_BLOCKOUT} from './authoredRoomTopologies';
import {defineShipRoom,point as p,polygon as poly,rectangles,spaceBox as space,opening as gate,breachFeature as feature,type ShipPlan} from './shipArchitecturePlan';
import type {StoryTemplateId} from './storyRooms';
/** Canonical communal spaces. */
export const SHIP_ACT1_PLANS:Readonly<Pick<Record<StoryTemplateId,ShipPlan>,'communal-atrium'>>=Object.freeze({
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

import type {RoomTemplate,TemplateId} from '../roguelike/types';
import type {ShipPlan} from '../roguelike/shipArchitecturePlan';
import type {StoryTemplateId} from '../roguelike/storyRooms';
import type {MapPlan} from './contract';
import {ARMORY} from './armory';
import {AWAKENING_BAY} from './awakeningBay';
import {BREACHED_LOADING_BAY} from './breachedLoadingBay';
import {COMMUNAL_ATRIUM} from './communalAtrium';
import {CONTAINMENT_ANNULUS} from './containmentAnnulus';
import {COOLANT_PLANT} from './coolantPlant';
import {CREW_CHECKPOINT} from './crewCheckpoint';
import {DIAGNOSTIC_GALLERY} from './diagnosticGallery';
import {FREIGHT_HOLD} from './freightHold';
import {INFESTED_WORKSHOP} from './infestedWorkshop';
import {MANUAL_CONTROL_CHAMBER} from './manualControlChamber';
import {OVERLOAD_FLOOR} from './overloadFloor';
import {PASSENGER_VAULT} from './passengerVault';
import {RELAY_RACKS} from './relayRacks';
import {RESIDENTIAL_GALLERY} from './residentialGallery';
import {SAFETY_INTERLOCK_STATION} from './safetyInterlockStation';
import {SERVICE_SHAFT_LANDING} from './serviceShaftLanding';
import {SHIELDING_GATE} from './shieldingGate';
import {SWARM_JUNCTION} from './swarmJunction';
import {TRANSMISSION_CHAMBER} from './transmissionChamber';

/** Maps rebuilt on the map contract. Rooms missing here still use the older ship plans. */
const MAPS=Object.freeze({
 'awakening-bay':AWAKENING_BAY,
 'passenger-vault':PASSENGER_VAULT,
 'residential-gallery':RESIDENTIAL_GALLERY,
 'communal-atrium':COMMUNAL_ATRIUM,
 'crew-checkpoint':CREW_CHECKPOINT,
 armory:ARMORY,
 'freight-hold':FREIGHT_HOLD,
 'breached-loading-bay':BREACHED_LOADING_BAY,
 'relay-racks':RELAY_RACKS,
 'transmission-chamber':TRANSMISSION_CHAMBER,
 'diagnostic-gallery':DIAGNOSTIC_GALLERY,
 'safety-interlock-station':SAFETY_INTERLOCK_STATION,
 'containment-annulus':CONTAINMENT_ANNULUS,
 'coolant-plant':COOLANT_PLANT,
 'service-shaft-landing':SERVICE_SHAFT_LANDING,
 'infested-workshop':INFESTED_WORKSHOP,
 'shielding-gate':SHIELDING_GATE,
 'swarm-junction':SWARM_JUNCTION,
 'manual-control-chamber':MANUAL_CONTROL_CHAMBER,
 'overload-floor':OVERLOAD_FLOOR,
} satisfies Partial<Record<StoryTemplateId,MapPlan>>);

export const mapPlan=(id:TemplateId):MapPlan|undefined=>(MAPS as Partial<Record<TemplateId,MapPlan>>)[id];

type Topology=Omit<RoomTemplate,'id'|'name'|'incidentObstacles'>;

/** The layout half of a room template. `name` stays with the story route. */
function topology(map:MapPlan):Topology{
 return Object.freeze({
  width:map.width,height:map.height,boundary:map.boundary,pits:map.pits,
  spawn:map.spawn,exit:map.exit,obstacles:map.solids,
  breaches:Object.freeze(map.hatches.map(({x,y,faces})=>Object.freeze({x,y,facing:faces}))),
 });
}

/** Rebuilt maps in the shape that shared tools for the older rooms still read. */
export const MAP_SHIP_PLANS=Object.freeze(Object.fromEntries(Object.values(MAPS).map(map=>[map.id,Object.freeze({
 topology:topology(map),
 arena:map.arena,
 ...(map.holdout?{holdout:true}:{}),
 spaces:map.places.map(({name,x,y,width,height})=>({
  name,anchor:{x:x+width/2,y:y+height/2},
  outline:[{x,y},{x:x+width,y},{x:x+width,y:y+height},{x,y:y+height}],
 })),
 openings:[],bays:[],
 breachFeatures:map.hatches.map(({name,x,y})=>({name,at:{x,y}})),
} satisfies ShipPlan)]))) as unknown as Readonly<Record<keyof typeof MAPS,ShipPlan>>;

import {lightDeck} from './deckLight';
import type {TemplateId} from '../../game/roguelike/types';
import {mapPlan} from '../../game/maps';
import type {MapBuilder,MapScene} from './contract';
import {armory} from './armory';
import {awakeningBay} from './awakeningBay';
import {breachedLoadingBay} from './breachedLoadingBay';
import {communalAtrium} from './communalAtrium';
import {containmentAnnulus} from './containmentAnnulus';
import {coolantPlant} from './coolantPlant';
import {crewCheckpoint} from './crewCheckpoint';
import {diagnosticGallery} from './diagnosticGallery';
import {freightHold} from './freightHold';
import {infestedWorkshop} from './infestedWorkshop';
import {manualControlChamber} from './manualControlChamber';
import {overloadFloor} from './overloadFloor';
import {passengerVault} from './passengerVault';
import {relayRacks} from './relayRacks';
import {residentialGallery} from './residentialGallery';
import {safetyInterlockStation} from './safetyInterlockStation';
import {serviceShaftLanding} from './serviceShaftLanding';
import {shieldingGate} from './shieldingGate';
import {swarmJunction} from './swarmJunction';
import {transmissionChamber} from './transmissionChamber';

const SCENES:Readonly<Partial<Record<TemplateId,MapBuilder>>>={
 'awakening-bay':awakeningBay,
 'passenger-vault':passengerVault,
 'residential-gallery':residentialGallery,
 'communal-atrium':communalAtrium,
 'crew-checkpoint':crewCheckpoint,
 armory,
 'freight-hold':freightHold,
 'breached-loading-bay':breachedLoadingBay,
 'relay-racks':relayRacks,
 'transmission-chamber':transmissionChamber,
 'diagnostic-gallery':diagnosticGallery,
 'safety-interlock-station':safetyInterlockStation,
 'containment-annulus':containmentAnnulus,
 'coolant-plant':coolantPlant,
 'service-shaft-landing':serviceShaftLanding,
 'infested-workshop':infestedWorkshop,
 'shielding-gate':shieldingGate,
 'manual-control-chamber':manualControlChamber,
 'overload-floor':overloadFloor,
 'swarm-junction':swarmJunction,
};

export function buildMapScene(id:TemplateId):MapScene|undefined{
 const plan=mapPlan(id),build=SCENES[id];
 return plan&&build?lightDeck(plan,build(plan)):undefined;
}

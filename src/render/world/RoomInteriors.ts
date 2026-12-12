import * as T from 'three';
import type { Point, RoomTemplate } from '../../game/roguelike/types';
import { partition } from '../../game/roguelike/shipArchitecturePlan';
import { SHIP_ARCHITECTURE_PLANS } from '../../game/roguelike/shipArchitectureLayouts';
import { FURNISHED_STORY_ROOMS, shipInteriorFurnishings } from '../../game/roguelike/shipInteriorFurnishings';
import { InteriorDeckChart } from './InteriorDeckGeometry';
import { INTERIOR_PROFILES } from './RoomInteriorProfiles';
import { deckSolidRectangles } from './DeckMarkings';
import { shapeDeckLight } from './E10DeckSurfaces';
import { infiniteDeck } from './InfiniteDeck';
export const INTERIOR_ROOMS = FURNISHED_STORY_ROOMS;
/** Broad named material fields, distinct from wall/casing paint. Original
 * Blender equipment, wall modules and floor maps arrive together
 * through the room's lazy preparation owner. */
export function buildRoomInteriors(id: string, t: RoomTemplate, _world?: T.Group): T.Group | null {
    if (t.arenaSeed !== undefined) return buildInfiniteDeck(t);
    if (!INTERIOR_ROOMS.has(id))
        return null;
    const plan = SHIP_ARCHITECTURE_PLANS[id as keyof typeof SHIP_ARCHITECTURE_PLANS], profile = INTERIOR_PROFILES[id];
    if (!plan || !profile)
        return null;
    const root = new T.Group();
    root.name = 'e9-room-interiors';
    root.userData.visualOnly = true;
    const deckTemplate = { ...t, obstacles:deckSolidRectangles(t) };
    const chart = new InteriorDeckChart(deckTemplate), serviceChart = new InteriorDeckChart(deckTemplate), base = new T.Color(profile.deck), zone = new T.Color(profile.zone);
    const hull = t.boundary ?? partition(0, 0, t.width, t.height);
    const claimed: (readonly Point[])[]=[];
    chart.polygon(hull, base, undefined,plan.spaces.map(s=>s.outline));
    for (const [i, space] of plan.spaces.entries()) {
        const service = /service|bypass|cross aisle|console bay|pump return|entry lock|exit lock/i.test(space.name);
        const tone = service ? new T.Color(id==='shielding-gate'?0x655f46:id==='relay-racks'?0x69624e:id==='coolant-plant'?0x414b45:profile.deck).lerp(zone,.15)
          : base.clone().lerp(zone, i % 2 ? .72 : .10).multiplyScalar(1 + (i % 3 - 1) * .045);
        const field = service ? serviceChart : chart;
        field.polygon(space.outline, tone, space.name,claimed);
        claimed.push(space.outline);
    }
    root.add(namedFloor(t, chart));
    if(serviceChart.positions.length){
      const serviceMaterial = new T.MeshStandardMaterial({ name:'e10-service-floor',color:0xffffff,vertexColors:true,roughness:.98,metalness:.02 });
      serviceMaterial.userData.actorMaterial=true;serviceMaterial.userData.floorDressing=true;shapeDeckLight(serviceMaterial,t);
      const service = new T.Mesh(serviceChart.geometry(),serviceMaterial);service.name='e10-service-lane-decks';service.receiveShadow=true;root.add(service);
    }
    root.userData.interior = { room: id, landmark: profile.landmark, floor: [...chart.zones,...serviceChart.zones], clusters: shipInteriorFurnishings(t) };
    return root;
}

function namedFloor(t: RoomTemplate, chart: InteriorDeckChart) {
  const material = new T.MeshStandardMaterial({ name: 'e9-interior-floor', vertexColors: true, roughness: .91, metalness: .03 });
  material.userData.actorMaterial = material.userData.floorDressing = true;
  shapeDeckLight(material, t);
  const floor = new T.Mesh(chart.geometry(), material);
  floor.name = 'e9-named-space-decks';
  floor.receiveShadow = true;
  return floor;
}

/** Use the ship's tiled PBR floor, cut exactly to the generated deck and
 * solid footprints. Its textures and shader preparation stay with the kit. */
function buildInfiniteDeck(t: RoomTemplate): T.Group {
  const chart = new InteriorDeckChart(t);
  chart.polygon(t.boundary!, new T.Color(infiniteDeck(t).deck).multiplyScalar(.52));
  const root = new T.Group();
  root.name = 'e9-room-interiors';
  root.userData.visualOnly = true;
  root.add(namedFloor(t, chart));
  return root;
}

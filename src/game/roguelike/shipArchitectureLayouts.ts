import {MAP_SHIP_PLANS} from '../maps';
import type {StoryTemplateId} from './storyRooms';
import type {ShipPlan,ShipRoomTopology} from './shipArchitecturePlan';

export const SHIP_ARCHITECTURE_PLANS=Object.freeze({
 ...MAP_SHIP_PLANS,
} satisfies Record<StoryTemplateId,ShipPlan>);

export const SHIP_ARCHITECTURE_LAYOUTS=Object.freeze(
 Object.fromEntries(Object.entries(SHIP_ARCHITECTURE_PLANS).map(([id,plan])=>[id,plan.topology])) as Record<StoryTemplateId,ShipRoomTopology>
);

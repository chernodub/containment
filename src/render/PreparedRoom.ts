import {Group} from 'three';
import {RoomDepth} from './world/RoomDepth';
import {DeathRagdolls} from './DeathRagdolls';
import {WallSurfaceProbe} from './wallSurface';
import {createInfiniteArena, startingInfiniteSector} from '../game/infinite/arena';
import {generateRun} from '../game/roguelike/run';
import {ROOM_TEMPLATES} from '../game/roguelike/roomTemplates';
import type {RunNode} from '../game/roguelike/types';
import {disposeModel} from './meshParts';
import type {InfiniteWorld} from './world/InfiniteWorld';
import type {MapScene} from './maps/contract';
import {infiniteDeckIds} from './world/InfiniteDeck';

type Owner = {state:string; ready:Promise<void>; dispose():void};

/** Keep the completed graph together with its original owners. Only the
 * selected room belongs to the scene. Gameplay state never lives in the cache. */
export class PreparedRoom {
  readonly world = new Group();
  readonly depth = new RoomDepth();
  readonly physics = new DeathRagdolls();
  readonly walls = new WallSurfaceProbe();
  readonly fixtures: Owner[] = [];
  kit?: Owner;
  stream?: InfiniteWorld;
  exit: Group|null = null;
  /** Set when the room is built on the map contract instead of the shared kits. */
  map?: MapScene;

  ready() { return Promise.all([...this.fixtures.map(owner => owner.ready), this.kit?.ready, this.map?.ready]); }

  dispose() {
    this.depth.clear();
    this.physics.dispose();
    this.walls.clear();
    this.kit?.dispose();
    this.map?.dispose();
    this.stream?.dispose();
    for (const owner of this.fixtures) owner.dispose();
    disposeModel(this.world);
  }
}

export function roomKey(node: RunNode) {
  return node.arena ? 'infinite/' + node.templateId : node.templateId;
}

/** One graph per authored template, including old checkpoints. Infinite's
 * moving slots share a kit by deck type and are repainted with the live seed. */
export function expeditionRooms(): RunNode[] {
  const story = generateRun(1729).nodes;
  const rooms = new Map(story.map(node => [node.templateId, node]));
  for (const {id} of Object.values(ROOM_TEMPLATES)) {
    if (!rooms.has(id)) rooms.set(id, {...story[0], id, templateId:id});
  }
  const decks = new Set(infiniteDeckIds);
  const result = [...rooms.values()];
  for (let seed = 0; decks.size && seed < 256; seed++) {
    if (decks.delete(startingInfiniteSector(seed).id)) result.push(createInfiniteArena(seed));
  }
  if (decks.size) throw new Error('Missing Infinite deck previews');
  return result;
}

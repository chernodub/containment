import * as T from 'three';
import { initialInfiniteTiles, INFINITE_TILE_COVER, INFINITE_TILE_HEIGHT, INFINITE_TILE_WIDTH, type InfiniteTile } from '../../game/infinite/arena';
import type { RoomTemplate } from '../../game/roguelike/types';
import { disposeModel } from '../meshParts';
import { paintInfiniteTile, type InfiniteWear } from './DeckIdentity';
import { shapeDeckLight } from './E10DeckSurfaces';
import { tileDeckGeometry } from './E10DeckTiles';
import { infiniteDeck, infiniteEquipment, UNITS_PER_BAY } from './InfiniteDeck';
import { applyInteriorCutaway, registerOriginalInteriorCutaways, type InteriorCutaway } from './OriginalInteriorCutaways';
import { buildOriginalShipKit, type OriginalKitInstance, type OriginalKitPack } from './OriginalShipKitAssets';
import { interiorDeckHeight, markKitFallback } from './surfaceDepthLayers';

const width = INFINITE_TILE_WIDTH / 32, depth = INFINITE_TILE_HEIGHT / 32;
type Floor = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
type Fixture = {x:number; y:number; z:number; color:number; poolAngle:number};
type Batch = { parts: T.InstancedMesh[]; lamps: Fixture[]; bounds: T.Box3 };
type Slot = {
  tile: InfiniteTile;
  floor: Floor;
  paint: T.CanvasTexture<HTMLCanvasElement>;
  machines: Map<string, Batch>;
  lamps: Fixture[];
  cover: InteriorCutaway[];
};

/** One continuous walking surface. Twelve by nine complete atlas plates
 * keep the same panel spacing on both sides of every tile boundary. */
function deckGeometry(t: RoomTemplate) {
  const shape = new T.PlaneGeometry(width, depth).rotateX(-Math.PI / 2)
    .translate(width / 2, interiorDeckHeight(t.id), depth / 2).toNonIndexed();
  const color = new T.Color(infiniteDeck(t).deck).multiplyScalar(.49);
  shape.setAttribute('color', new T.Float32BufferAttribute(Array(6).fill(color.toArray()).flat(), 3));
  const result = tileDeckGeometry(shape, width / 12, 9);
  shape.dispose();
  return result;
}

/** All meshes, shader variants and texture slots exist before room warmup.
 * Crossing a boundary only rotates the outgoing slots to the far side. */
export class InfiniteWorld {
  readonly root = new T.Group();
  readonly prototypes: OriginalKitInstance[];
  readonly floors: Floor[];
  readonly lamps: Fixture[] = [];
  readonly cover: InteriorCutaway[] = [];
  private readonly slots: Slot[];
  private readonly fallback: T.InstancedMesh;
  private equipment?: T.Group;
  private wear?: InfiniteWear;
  tiles: readonly InfiniteTile[];

  constructor(template: RoomTemplate) {
    this.tiles = initialInfiniteTiles(template.arenaSeed!);
    this.root.name = 'e9-room-interiors';
    this.root.userData.visualOnly = true;
    this.root.userData.streamingDeck = true;
    const scheme = infiniteDeck(template);
    this.prototypes = [scheme.long, scheme.square, scheme.bank].map(([pack, asset]) =>
      ({pack, asset, matrix: new T.Matrix4(), purpose: 'Infinite / ' + asset}));
    const geometry = deckGeometry(template);
    this.slots = this.tiles.map(tile => {
      const canvas = document.createElement('canvas');
      canvas.width = INFINITE_TILE_WIDTH; canvas.height = INFINITE_TILE_HEIGHT;
      const paint = new T.CanvasTexture(canvas);
      paint.flipY = false; paint.colorSpace = T.SRGBColorSpace; paint.anisotropy = 4;
      const material = new T.MeshStandardMaterial({name:'e9-interior-floor', vertexColors:true, roughness:.91, metalness:.03, emissiveMap:paint});
      material.userData.actorMaterial = material.userData.floorDressing = true;
      shapeDeckLight(material, tile.template);
      const floor = new T.Mesh(geometry, material);
      floor.receiveShadow = true;
      this.root.add(floor);
      const slot: Slot = {tile, floor, paint, machines: new Map(), lamps: [], cover: []};
      this.paintSlot(slot, tile);
      return slot;
    });
    this.floors = this.slots.map(slot => slot.floor);
    const steel = new T.MeshStandardMaterial({color:0x566570, metalness:.36, roughness:.78});
    steel.userData.actorMaterial = true;
    this.fallback = markKitFallback(new T.InstancedMesh(new T.BoxGeometry(), steel, this.tiles.length * INFINITE_TILE_COVER));
    this.fallback.geometry.computeBoundingBox();
    this.root.add(this.fallback);
    this.placeEquipment();
  }

  setWear(wear: InfiniteWear) {
    this.wear = wear;
    for (const slot of this.slots) this.paintSlot(slot, slot.tile);
  }

  private paintSlot(slot: Slot, tile: InfiniteTile) {
    slot.tile = tile;
    slot.floor.name = 'infinite-deck-' + tile.col + '-' + tile.row;
    slot.floor.position.set(tile.x / 32, 0, tile.y / 32);
    // The static world is frozen after warmup. Publish only the moved slab.
    slot.floor.updateMatrix();
    slot.floor.updateMatrixWorld(true);
    paintInfiniteTile(slot.paint.image.getContext('2d')!, tile, this.wear);
    slot.paint.needsUpdate = true;
  }

  /** Borrow and merge each shipping module once. The original owner keeps
   * its geometry quality ranges, while nine small batches cull independently. */
  buildEquipment(sources: ReadonlyMap<OriginalKitPack, T.Group>) {
    const root = new T.Group();
    root.name = 'e9-original-ship-kit';
    root.userData.lightFixtures = this.lamps;
    this.equipment = root;
    try {
      for (const prototype of this.prototypes) {
        const module = buildOriginalShipKit(sources, [prototype]);
        root.add(module);
        module.name = prototype.asset;
        const lamps = module.userData.lightFixtures as Fixture[];
        module.userData.lightFixtures = [];
        const bounds = new T.Box3().setFromObject(module);
        const meshes = module.children.filter((o): o is T.Mesh<T.BufferGeometry,T.MeshStandardMaterial> => o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial);
        for (const slot of this.slots) {
          const parts = meshes.map(mesh => {
            const batch = new T.InstancedMesh(mesh.geometry, mesh.material, INFINITE_TILE_COVER * UNITS_PER_BAY);
            batch.name = mesh.name;
            batch.receiveShadow = mesh.receiveShadow; batch.castShadow = mesh.castShadow;
            batch.userData.bakedEnvironment = true;
            batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
            applyInteriorCutaway(mesh.material, {defaultPlinth:.28});
            module.add(batch);
            return batch;
          });
          slot.machines.set(prototype.asset, {parts, lamps, bounds});
        }
        // Every source geometry/material is now owned by the instanced batches.
        module.remove(...meshes);
      }
      this.placeEquipment();
      return root;
    } catch (error) {
      this.releaseEquipment(root);
      throw error;
    }
  }

  releaseEquipment(root: T.Group) {
    root.traverse(o => {if (o instanceof T.InstancedMesh) o.dispose();});
    disposeModel(root);
    for (const slot of this.slots) slot.machines.clear();
    this.equipment = undefined;
    this.placeEquipment();
  }

  private placeEquipment(changed: readonly Slot[] = this.slots) {
    this.lamps.length = this.cover.length = this.fallback.count = 0;
    const position = new T.Vector3(), matrix = new T.Matrix4();
    // Keep the six overlapping sectors' instance buffers and bounds intact.
    // The fallback is one shared batch, so it still needs a complete pass.
    for (const {tile, machines, cover, lamps} of this.equipment ? changed : this.slots) {
      cover.length = lamps.length = 0;
      const x = tile.x / 32, z = tile.y / 32;
      if (!this.equipment) {
        for (const r of tile.template.obstacles) {
          matrix.makeScale(r.width / 32, 1, r.height / 32).setPosition(x + (r.x + r.width / 2) / 32, .5, z + (r.y + r.height / 2) / 32);
          this.fallback.setMatrixAt(this.fallback.count++, matrix);
          cover.push({bounds: new T.Box3().copy(this.fallback.geometry.boundingBox!).applyMatrix4(matrix)});
        }
        continue;
      }
      for (const batch of machines.values()) for (const part of batch.parts) part.count = 0;
      for (const item of infiniteEquipment(tile.template)) {
        const batch = machines.get(item.asset)!;
        matrix.makeTranslation(x, 0, z).multiply(item.matrix);
        for (const part of batch.parts) part.setMatrixAt(part.count++, matrix);
        cover.push({bounds: batch.bounds.clone().applyMatrix4(matrix)});
        for (const lamp of batch.lamps) {
          position.set(lamp.x, lamp.y, lamp.z).applyMatrix4(matrix);
          lamps.push({...lamp, x:position.x, y:position.y, z:position.z,
            poolAngle:lamp.poolAngle + Math.atan2(-matrix.elements[2],matrix.elements[0])});
        }
      }
      for (const batch of machines.values()) for (const part of batch.parts) {
        part.visible = part.count > 0;
        part.instanceMatrix.needsUpdate = true;
        part.computeBoundingSphere();
      }
    }
    for (const slot of this.slots) {
      this.lamps.push(...slot.lamps);
      this.cover.push(...slot.cover);
    }
    if (this.equipment) registerOriginalInteriorCutaways(this.equipment, this.cover, true);
    else {
      this.fallback.instanceMatrix.needsUpdate = true;
      this.fallback.computeBoundingSphere();
    }
  }

  reset(template:RoomTemplate) {
    this.sync(initialInfiniteTiles(template.arenaSeed!));
  }

  sync(tiles: readonly InfiniteTile[]) {
    if (tiles === this.tiles) return false;
    this.tiles = tiles;
    const same = (a: InfiniteTile, b: InfiniteTile) => a.col === b.col && a.row === b.row && a.template.arenaSeed === b.template.arenaSeed;
    const recycled = this.slots.filter(slot => !tiles.some(tile => same(tile,slot.tile)));
    if (!recycled.length) return false;
    let remaining = recycled.length;
    for (const tile of tiles) {
      if (this.slots.some(slot => same(tile,slot.tile))) continue;
      this.paintSlot(recycled[--remaining], tile);
    }
    this.placeEquipment(recycled);
    return true;
  }

  dispose() {
    this.fallback.dispose();
    for (const slot of this.slots) slot.paint.dispose();
  }
}

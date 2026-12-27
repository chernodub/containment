import * as T from 'three';
import {MAX_ACTIVE_PICKUPS, PICKUP_KINDS, type PickupKind, type PickupSnapshot} from '../game/pickups/PickupSystem';
import {loadPickupModels,pickupModel} from './PickupModels';

type Draw = {
  mesh: T.InstancedMesh;
  onDeck:boolean;
  high:T.BufferGeometry;
  low:T.BufferGeometry;
  local: T.Matrix4;
  range: {start: number; count: number};
};

/** Retained native pickup silhouettes, with one draw per occupied kind/material. */
export class PickupInstances {
  readonly root = new T.Group();
  private readonly kinds: Record<PickupKind, Draw[]> = {xp: [], credits: [], health: [], armor: [], ammo: [], grenade: []};
  private readonly draws: Draw[] = [];
  private readonly pose = new T.Matrix4();
  private readonly footprint = new T.Matrix4();
  private readonly pickupScale = new T.Vector3();
  private readonly matrix = new T.Matrix4();
  private disposed = false;

  private ready?:Promise<void>;
  private low=false;

  constructor(private templates?:T.Group) {
    this.root.name = 'pickup-instances';
    this.root.matrixAutoUpdate = false;
  }

  prepare(renderer:T.WebGLRenderer, register:(root:T.Group)=>void) {
    return this.ready??=this.prepareDraws(renderer,register).catch(error=>{this.ready=undefined;throw error;});
  }

  private async prepareDraws(renderer:T.WebGLRenderer,register:(root:T.Group)=>void) {
    this.templates??=await loadPickupModels(renderer);
    if(this.disposed){this.releaseTemplates();return;}
    this.populate(this.templates);
    this.setLow(this.low);
    register(this.root);
  }

  private populate(templates:T.Group) {
    for (const kind of PICKUP_KINDS) {
      const source = pickupModel(templates,kind);
      source.updateMatrixWorld(true);
      source.traverse(object => {
        if (!(object instanceof T.Mesh)) return;
        const mesh = new T.InstancedMesh(object.geometry, object.material, MAX_ACTIVE_PICKUPS);
        if (kind === 'xp') {
          // Use the same program as BuildSignature, but keep corpse outlines off the facets.
          mesh.setColorAt(0, new T.Color());
          mesh.userData.containmentInkBlock = true;
        }
        mesh.name = `${source.name}-${this.kinds[kind].length}`;
        mesh.castShadow = object.castShadow;
        mesh.receiveShadow = object.receiveShadow;
        mesh.renderOrder = object.renderOrder;
        mesh.frustumCulled = false;
        mesh.matrixAutoUpdate = false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.count = 0;
        mesh.visible = false;
        const draw = {mesh, high:object.geometry, low:object.userData.lowGeometry??object.geometry, onDeck:object.name==='deck-contact', local: object.matrixWorld.clone(), range: {start: 0, count: 0}};
        this.kinds[kind].push(draw);
        this.draws.push(draw);
        this.root.add(mesh);
      });
      source.clear();
    }
  }

  /** Match ordinary pickup placement exactly; snapshot alpha remains presentation-neutral. */
  update(snapshot: readonly PickupSnapshot[], time: number, reveal?:{id:number;age:number}, reducedMotion = false): void {
    if (this.disposed) return;
    for (const draw of this.draws) draw.mesh.count = 0;
    const limit = Math.min(snapshot.length, MAX_ACTIVE_PICKUPS);
    for (let i = 0; i < limit; i++) {
      const item = snapshot[i];
      const lift = reducedMotion || reveal?.id !== item.id ? 0 : Math.sin(Math.PI * T.MathUtils.clamp(reveal.age / 1.15, 0, 1));
      const bob = reducedMotion ? 0 : Math.sin(time * 2 + item.id);
      const xp = item.kind === 'xp';
      // Newly dropped facets settle quickly. Only the item turns, never its deck locator.
      const settle = reducedMotion || item.anchored ? 0 : 1 - T.MathUtils.smoothstep(item.ageMs, 0, 320);
      const rise = .6 * lift + settle * (xp ? .14 : .23);
      this.pose.makeRotationY(xp ? bob * .14 + settle * .58 : reducedMotion ? 0 : time * .6);
      const size = xp ? 1 + Math.min(.32, Math.log2(Math.max(1, item.value)) * .09) : item.anchored ? 1.7 : 1;
      const height = xp ? .6 + bob * .035 + rise : (.18 + bob * .07 + rise) * size;
      if(size!==1)this.pose.scale(this.pickupScale.setScalar(size));
      this.pose.setPosition(item.x / 32, height, item.y / 32);
      if (!xp) {
        const extent = size * (1 + lift * .25 + settle * .19 - bob * .035);
        this.footprint.makeScale(extent, 1, extent).setPosition(item.x / 32, 0, item.y / 32);
      }
      for (const draw of this.kinds[item.kind]) {
        this.matrix.multiplyMatrices(draw.onDeck ? this.footprint : this.pose, draw.local);
        draw.mesh.setMatrixAt(draw.mesh.count++, this.matrix);
      }
    }
    for (const {mesh, range} of this.draws) {
      mesh.visible = mesh.count > 0;
      if (!mesh.count) continue;
      range.count = mesh.count * 16;
      // Three clears ranges on upload. Keep our record instead of allocating one per frame.
      mesh.instanceMatrix.updateRanges[0] = range;
      mesh.instanceMatrix.updateRanges.length = 1;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  setLow(low:boolean){
    this.low=low;
    if(!this.templates)return;
    for(const draw of this.draws){
      draw.mesh.geometry=low?draw.low:draw.high;
    }
  }

  private releaseTemplates(){
    const materials=new Set<T.MeshStandardMaterial>();
    this.templates?.traverse(node=>{
      if(node instanceof T.Mesh){node.geometry.dispose();materials.add(node.material);}
    });
    for(const material of materials){
      material.map?.dispose();material.emissiveMap?.dispose();material.dispose();
    }
    this.templates=undefined;
  }

  /** Hide every pickup while retaining the prepared GPU inventory. */
  clear(): void {
    for (const {mesh} of this.draws) { mesh.count = 0; mesh.visible = false; }
  }

  /** Release owned geometry and instance buffers, preserving shared finishes and primitives. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (const {mesh,high,low} of this.draws) {
      (mesh.material as T.Material).dispose();
      high.dispose();
      if(low!==high)low.dispose();
      mesh.dispose();
    }
    this.releaseTemplates();
    this.root.removeFromParent();
    this.root.clear();
  }
}

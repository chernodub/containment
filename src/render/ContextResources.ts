import {actorLODGeometry} from './ActorLOD';
import {intactGeometry} from './damage/BroodAnatomy';
import * as T from 'three';

/** Retire old-generation GL listeners while the context is lost, retaining CPU assets. */
export class ContextResources {
  private readonly geometries=new Set<T.BufferGeometry>();
  private readonly materials=new Set<T.Material>();
  private readonly roomFinishes=new WeakSet<T.Material>();
  private readonly textures=new Set<T.Texture>();
  private readonly instances=new Set<T.InstancedMesh>();
  private readonly observed=new WeakSet<object>();

  /** Call when an owned hierarchy is created or an asynchronous model arrives. */
  track(root:T.Object3D, {room=false}={}):void {
    root.traverse(object=>{
      if(!(object instanceof T.Mesh))return;
      // The parent skin owns its cut index buffers. Include inactive ranks,
      // frost and their LODs, even if a different skin was drawn at loss.
      this.trackSkin(intactGeometry(object.geometry));
      for(const variant of object.userData.geometryVariants??[])this.trackSkin(variant);
      for(const material of Array.isArray(object.material)?object.material:[object.material])this.material(material,room);
      if(object instanceof T.InstancedMesh){
        this.instances.add(object);
        if(!this.observed.has(object)){
          this.observed.add(object);
          object.addEventListener('dispose',()=>this.instances.delete(object));
          object.geometry.addEventListener('dispose',()=>{if(this.instances.has(object))object.dispose();});
        }
      }
      if(object instanceof T.SkinnedMesh&&!this.observed.has(object)){
        this.observed.add(object);
        const previous=object.onAfterRender;
        object.onAfterRender=(renderer,scene,camera,geometry,material,group)=>{
          previous.call(object,renderer,scene,camera,geometry,material,group);
          // Three creates this texture at the first actual skinned draw.
          if(object.skeleton.boneTexture)this.trackTexture(object.skeleton.boneTexture);
        };
      }
    });
  }

  /** A tier change replaces the shader library but keeps scene data and images.
   * A few authored finishes also own a map through their disposal listener.
   * Leave those bindings to the room owner until shutdown or context loss. */
  releaseTierPrograms():void {
    for(const material of this.materials)if(!this.roomFinishes.has(material))material.dispose();
  }

  /** Dispose GPU bindings only. Geometry arrays, images, materials and rigs remain reusable. */
  invalidate():void {
    for(const geometry of this.geometries)geometry.dispose();
    for(const instance of this.instances)instance.dispose();
    for(const material of this.materials)material.dispose();
    for(const texture of this.textures)texture.dispose();
  }

  private trackSkin(geometry:T.BufferGeometry){
    this.geometry(geometry);
    const lod=actorLODGeometry(geometry);if(lod)this.geometry(lod);
  }
  private geometry(resource:T.BufferGeometry){
    this.geometries.add(resource);
    if(this.observed.has(resource))return;
    this.observed.add(resource);resource.addEventListener('dispose',()=>this.geometries.delete(resource));
  }
  private material(resource:T.Material,room:boolean){
    this.materials.add(resource);
    if(!this.observed.has(resource)){this.observed.add(resource);resource.addEventListener('dispose',()=>this.materials.delete(resource));}
    for(const value of Object.values(resource))if(value instanceof T.Texture){
      // Original kit finishes borrow their maps from the shared model cache.
      if(room&&!resource.userData.originalShipKitFinish)this.roomFinishes.add(resource);
      this.trackTexture(value);
    }
    if(resource instanceof T.ShaderMaterial)for(const uniform of Object.values(resource.uniforms))if(uniform.value instanceof T.Texture)this.trackTexture(uniform.value);
  }
  /** Includes custom shader samplers outside Three’s material slots. */
  trackTexture(resource:T.Texture){
    this.textures.add(resource);
    if(this.observed.has(resource))return;
    this.observed.add(resource);resource.addEventListener('dispose',()=>this.textures.delete(resource));
  }
}

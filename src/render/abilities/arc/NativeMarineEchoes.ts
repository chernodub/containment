import {actorSkinBase} from '../../ActorSkinning';
import * as T from 'three';
import { instantiateAsset } from '../../assets';

type EchoMesh = {
  mesh: T.SkinnedMesh;
  source?: T.SkinnedMesh;
  base: T.Matrix4;
};
type EchoSlot = {
  meshes: EchoMesh[];
  skeletons: T.Skeleton[];
  valid: boolean;
  x: number;
  z: number;
  opacity: number;
  style: number;
  direction: T.Vector2;
};

/** Exact native skin poses with borrowed geometry and private skeletons per slot.
 * Slots 0 & 1: Overclock Time Echo trail (Panel 05, electric violet Fresnel).
 * Slot 2: Mirror Self hologram (cyan-violet scanline hologram). */
export class NativeMarineEchoes {
  readonly material?: T.ShaderMaterial;
  readonly slots: readonly EchoSlot[];
  private sourceRoot?: T.Object3D;
  private readonly liveMeshes: T.SkinnedMesh[] = [];
  private readonly translation = new T.Matrix4();
  private readonly correction = new T.Matrix4();
  private disposed = false;

  constructor(root: T.Object3D) {
    // Actor assets already exist before ability construction. Standalone
    // unit fixtures intentionally lack them; their existing contour fallback stays.
    let first: ReturnType<typeof instantiateAsset>;
    try { first = instantiateAsset('marine'); } catch { this.slots = []; return; }
    const material = this.material = new T.ShaderMaterial({
      name: 'overclock-native-time-image',
      uniforms: {
        echoAlpha: { value: 0 }, echoTime: { value: 0 }, echoStyle: { value: 0 },
        echoExcess: { value: 0 }, echoDirection: { value: new T.Vector2() },
      },
      transparent: true, premultipliedAlpha: true, depthWrite: false,
      blending: T.NormalBlending, side: T.FrontSide,
      vertexShader: `
#include <common>
#include <skinning_pars_vertex>
uniform vec2 echoDirection;
varying vec3 echoNormal;varying float echoHeight;varying float echoFacing;
void main(){
 ${actorSkinBase}
 vec3 objectNormal=normal;
 #include <skinnormal_vertex>
 echoNormal=normalize(normalMatrix*objectNormal);
 echoFacing=dot(echoNormal,mat3(viewMatrix)*vec3(echoDirection.x,0.,echoDirection.y));
 vec3 transformed=position;
 #include <skinning_vertex>
 echoHeight=(modelMatrix*vec4(transformed,1.)).y;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
}`,
      fragmentShader: `
uniform float echoAlpha;uniform float echoTime;uniform float echoStyle;uniform float echoExcess;
varying vec3 echoNormal;varying float echoHeight;varying float echoFacing;
void main(){
 float face=abs(normalize(echoNormal).z);
 float rim=pow(1.-clamp(face,0.,1.),2.2);
 vec3 color;
 float a;
 if(echoStyle<.5){
  // A crest of charge climbs through the planes of the borrowed armor.
  // Keep the face translucent so the real pose stays foremost at rest.
  float crest=pow(.5+.5*cos(echoHeight*4.8-echoTime*5.7+face*.48),5.);
  float plane=1.-smoothstep(.38,.48,face);
  vec3 body=mix(vec3(.074,.022,.31),vec3(.34,.18,.87),plane*.65+.26*crest);
  vec3 edge=mix(vec3(.62,.42,1.),vec3(.32,.94,1.),crest);
  color=mix(body,edge,smoothstep(.03,.72,rim));
  // A cool reflection on the pauldron facing the live marine separates
  // the afterimage from its wake, even when the two silhouettes overlap.
  float armor=smoothstep(.70,1.09,echoHeight)*(1.-smoothstep(1.54,1.93,echoHeight));
  float shoulder=armor*(.22+.78*smoothstep(-.23,.66,echoFacing));
  color=mix(color,vec3(.31,.91,1.46),shoulder*(.41+.34*rim+.17*crest));
  a=echoAlpha*(.48+.23*crest+.58*rim+.36*shoulder);
 }else{
  // Mirror Self Hologram: cyan-violet Fresnel + deterministic spatial scanlines (zero time noise!)
  float scan=.78+.22*sin(echoHeight*42.);
  vec3 body=vec3(.22,.62,.88)*(.45+.35*face);
  vec3 edge=mix(vec3(.68,.48,1.),vec3(.88,.96,1.),rim);
  color=(body+edge*rim*1.6)*scan;
  a=echoAlpha*(.55+rim*.55)*scan;
 }
 color=min(color,vec3(1.))+max(color-1.,vec3(0.))*echoExcess;
 gl_FragColor=vec4(color,clamp(a,0.,1.));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb*=gl_FragColor.a;
}`,
    });
    material.customProgramCacheKey = () => 'v8-overclock-native-skin-v4';
    const slots: EchoSlot[] = [];
    for (let i = 0; i < 3; i++) {
      const asset = i === 0 ? first : instantiateAsset('marine');
      const meshes: T.SkinnedMesh[] = [];
      asset.root.traverse(node => { if (node instanceof T.SkinnedMesh) meshes.push(node); });
      const skeletons = [...new Set(meshes.map(mesh => mesh.skeleton))];
      for (let skeletonIndex = 0; skeletonIndex < skeletons.length; skeletonIndex++) {
        const skeleton = skeletons[skeletonIndex];
        // SkeletonUtils shares inverse bind matrices with its source; privatize
        // these before copying any live bind data and allocate textures now.
        skeleton.boneInverses = skeleton.boneInverses.map(matrix => matrix.clone());
        for (const bone of skeleton.bones) {
          bone.matrixAutoUpdate = false; bone.matrixWorldAutoUpdate = false;
        }
        skeleton.computeBoneTexture();
        // Existing renderer preparation/context tracking enumerates direct
        // material texture owners, including hidden meshes. Expose the already
        // allocated pose textures there so GPU upload/recovery precedes combat.
        (material as unknown as Record<string, unknown>)[`overclockPose${i}_${skeletonIndex}`] = skeleton.boneTexture;
      }
      const slot: EchoSlot = { meshes: [], skeletons, valid: false, x: 0, z: 0, opacity: 0, style: i === 2 ? 1 : 0, direction: new T.Vector2() };
      for (const mesh of meshes) {
        mesh.material = material;
        mesh.name = `ability-overclock-native-${i}-${slot.meshes.length}`;
        mesh.bindMode = T.DetachedBindMode;
        mesh.castShadow = mesh.receiveShadow = false;
        mesh.matrixAutoUpdate = false;
        mesh.frustumCulled = false;
        mesh.visible = false;
        mesh.onBeforeRender = () => {
          material.uniforms.echoAlpha.value = slot.opacity;
          material.uniforms.echoStyle.value = slot.style;
          material.uniforms.echoDirection.value = slot.direction;
          material.uniformsNeedUpdate = true;
        };
        slot.meshes.push({ mesh, base: new T.Matrix4() });
        root.add(mesh);
      }
      for (const owned of asset.materials) owned.dispose();
      slots.push(slot);
    }
    this.slots = slots;
  }

  begin(flash = 0): void {
    if (this.material) this.material.uniforms.echoExcess.value = flash;
    for (const slot of this.slots) for (const record of slot.meshes) record.mesh.visible = false;
  }

  capture(index: number, root: T.Object3D | undefined, x: number, z: number): boolean {
    const slot = this.slots[index];
    if (!slot || !root || this.disposed) return false;
    if (this.sourceRoot !== root) {
      this.sourceRoot = root; this.liveMeshes.length = 0;
      root.traverse(node => { if (node instanceof T.SkinnedMesh) this.liveMeshes.push(node); });
      for (const target of this.slots) for (const record of target.meshes)
        record.source = this.liveMeshes.find(source => source.geometry === record.mesh.geometry);
    }
    slot.valid = slot.meshes.length > 0 && slot.meshes.every(record => !!record.source);
    if (!slot.valid) return false;
    root.updateWorldMatrix(true, true);
    slot.x = x; slot.z = z;
    for (const record of slot.meshes) {
      const source = record.source!, mesh = record.mesh;
      source.updateMatrixWorld(true);
      // Preserve the actual live skin's complete world transform, including
      // skeleton animation, upper-body aim/recoil and presentation brace poses.
      for (let i = 0; i < mesh.skeleton.bones.length; i++) {
        mesh.skeleton.bones[i].matrixWorld.copy(source.skeleton.bones[i].matrixWorld);
        mesh.skeleton.boneInverses[i].copy(source.skeleton.boneInverses[i]);
      }
      mesh.bindMatrix.copy(source.bindMatrix);
      mesh.bindMatrixInverse.copy(source.bindMatrix).invert();
      this.correction.multiplyMatrices(source.matrixWorld, source.bindMatrixInverse);
      record.base.multiplyMatrices(this.correction, mesh.bindMatrix);
    }
    for (const skeleton of slot.skeletons) skeleton.update();
    return true;
  }

  draw(index: number, x: number, z: number, opacity: number, time: number, low: boolean, yaw = 0, towardX = x, towardZ = z): boolean {
    const slot = this.slots[index];
    if (!slot?.valid || this.disposed) return false;
    // Low retains one full Time Echo silhouette (slot 0) and skips slot 1 & hologram slot 2.
    if (low && index !== 0) return true;
    slot.opacity = opacity;
    slot.direction.set(towardX - x, towardZ - z).normalize();
    this.material!.uniforms.echoTime.value = time;
    if (yaw === 0) this.translation.makeTranslation(x - slot.x, 0, z - slot.z);
    else {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      // The captured pose is in world space. Pivot around its own root
      // before placing the duplicate on the other side of the shot.
      this.translation.makeRotationY(yaw).setPosition(x - slot.x * c - slot.z * s, 0, z + slot.x * s - slot.z * c);
    }
    for (const record of slot.meshes) {
      record.mesh.matrix.multiplyMatrices(this.translation, record.base);
      record.mesh.matrixWorldNeedsUpdate = true;
      record.mesh.visible = opacity > .004;
    }
    return true;
  }

  clear(): void {
    this.begin(); this.sourceRoot = undefined; this.liveMeshes.length = 0;
    for (const slot of this.slots) { slot.valid = false; slot.opacity = 0; }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.clear();
    for (const slot of this.slots) {
      for (const skeleton of slot.skeletons) skeleton.dispose();
      for (const record of slot.meshes) record.mesh.removeFromParent();
    }
    // All geometries are borrowed from prepared actor templates, never disposed.
    this.material?.dispose();
  }
}

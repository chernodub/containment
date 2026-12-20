import * as T from 'three';
import type { ContactShadows } from '../SceneLighting';
import { registerGeometry } from '../post/GeometryBuffer';
import { optimizeLocalLights } from '../lighting/LocalLightShading';
import { ARMOR, BACK, LEFT, LIMB_L, intactGeometry, liftPart, prepareCuts } from './BroodAnatomy';
import { skinCloud } from '../physics/bodyShapes';
import type { ReleasePart } from './BroodDamage';
import type { DeathRagdolls } from '../DeathRagdolls';
import type { ContextResources } from '../ContextResources';

type PreparedCut = {part: number; body: T.BufferGeometry; pieces: T.Mesh[]};

export class BroodRemains {
  private materials = new Map<T.Texture | null, T.MeshStandardMaterial>();
  private reserves = new Map<T.BufferGeometry, PreparedCut[]>();
  private group = new T.Group();
  motion = 1;

  readonly release: ReleasePart;

  constructor(scene: T.Scene, physics: () => DeathRagdolls, private resources: ContextResources) {
    this.release = this.releaseInto(physics);
    this.group.name = 'brood-remains';
    scene.add(this.group);
  }

  private finish(skin: T.SkinnedMesh) {
    const {map} = skin.material as T.MeshStandardMaterial;
    let material = this.materials.get(map);
    if (!material) {
      material = new T.MeshStandardMaterial({map, roughness: .46});
      material.userData.authoredActorFinish = true;
      material.customProgramCacheKey = () => 'loose-chitin-v1';
      material.onBeforeCompile = shader => {
        shader.vertexShader = 'attribute vec3 torn; varying vec3 vTorn;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTorn = torn;');
        shader.fragmentShader = 'varying vec3 vTorn;\n' +
          shader.fragmentShader.replace('#include <opaque_fragment>', `
          float edge = 1. - saturate(dot(normal,normalize(vViewPosition)));
          outgoingLight += vec3(.12,.16,.18)*edge*edge + .12*diffuseColor.rgb;
          if (dot(vTorn,vTorn) < 1.6) {
            vec3 fibres = sin(vTorn * vec3(14.,9.,17.) + 2.*sin(vTorn.zxy*6.));
            float tendon = .55*fibres.x + .26*fibres.y + .19*fibres.z;
            float tissue = 1.06 - length(vTorn) + .12*tendon;
            vec3 joint = mix(vec3(.073,.004,.014),vec3(.59,.051,.056),smoothstep(-.4,.7,tendon));
            joint *= .62 + .28*normal.y + .33*edge;
            joint += vec3(.58,.27,.15)*smoothstep(.62,.95,tendon)*(.46+edge);
            outgoingLight = mix(outgoingLight,joint,smoothstep(-.07,.15,tissue));
          }
          #include <opaque_fragment>`);
      };
      optimizeLocalLights(material);
      this.materials.set(map, material);
    }
    return material;
  }

  prepare(warm: T.Group, skin: T.SkinnedMesh) {
    // All families share this shader. Only the borrowed atlas changes.
    const geometry = new T.PlaneGeometry(.01,.01);
    geometry.setAttribute('torn', new T.Float32BufferAttribute(new Float32Array(12).fill(2),3));
    // The sample sits at the world origin, often outside the warmup camera.
    // Submit a real draw so the driver builds the pipeline before the first kill.
    const sample = new T.Mesh(geometry, this.finish(skin));
    sample.frustumCulled = false;
    warm.add(sample);
  }

  /** Draw the actual buffers in the existing preparation pass. Only the
   * temporary bodies borrow skeletons. Detached parts never retain a rig. */
  prepareWave(warm: T.Group, skin: T.SkinnedMesh, copies: number) {
    const source = intactGeometry(skin.geometry);
    let cuts = this.reserves.get(source);
    if (!cuts) {
      const material = this.finish(skin);
      cuts = prepareCuts(source, copies).map(({part, body, pieces}) => ({
        part, body, pieces: pieces.map(geometry => new T.Mesh(geometry, material)),
      }));
      this.reserves.set(source, cuts);
    }
    for (const cut of cuts) {
      const body = new T.SkinnedMesh(cut.body, skin.material);
      body.bind(skin.skeleton, skin.bindMatrix);
      body.frustumCulled = false;
      skinCloud(body);
      warm.add(body);
      for (const piece of cut.pieces) {
        // A quality switch or context recovery may find it still in flight.
        if (piece.parent) continue;
        piece.frustumCulled = false;
        warm.add(piece);
      }
    }
  }

  /** Preparation borrows the same buffers and pose calculation. Its solver
   * owns every piece until reset, without touching the live room's physics. */
  releaseInto(physics: () => DeathRagdolls): ReleasePart {
    return (skin, origin, part, angle, force, socket) =>
      this.detach(physics(), skin, origin, part, angle, force, socket);
  }

  private detach(physics: DeathRagdolls, skin: T.SkinnedMesh, origin: T.Vector3, part: number,
    angle: number, force: number, socket?: T.Vector4) {
    // A wave can exceed the reserve. Never overwrite another live pose.
    const cut = this.reserves.get(intactGeometry(skin.geometry))?.find(c => c.part === part);
    const spare = cut?.pieces.find(mesh => !mesh.parent);
    const piece = liftPart(skin, part, socket, spare?.geometry);
    if (!piece) return false;
    const mesh = spare ?? new T.Mesh(piece.geometry, this.finish(skin));
    if (spare) {
      mesh.material = this.finish(skin);
      mesh.frustumCulled = true;
      mesh.scale.setScalar(1);
      mesh.quaternion.identity();
    }
    mesh.name = part & ARMOR ? 'shed-carapace' : 'severed-limb';
    mesh.position.copy(piece.center);
    // Keep forward momentum, but throw outward from the posed socket so
    // the piece clears the torso even if the victim is turning.
    const x = Math.cos(angle), z = Math.sin(angle);
    const across = (piece.center.z-origin.z)*x - (piece.center.x-origin.x)*z;
    const side = part === BACK ? .2 : Math.sign(across) || (part === LEFT || part === LIMB_L ? 1 : -1);
    const power = force * this.motion;
    const forward = (part & ARMOR ? 2.9 : 5.3) * power;
    const lateral = side * (1.1 + 2.35 * power);
    const velocity = new T.Vector3(x*forward - z*lateral, .32 + 3.2*power, z*forward + x*lateral);
    const spin = new T.Vector3(8*z + 4*side, 5*side, -8*x).multiplyScalar(power);
    if (!physics.scatter(mesh, velocity, spin)) {
      if (!spare) piece.geometry.dispose();
      return false;
    }
    registerGeometry(mesh);
    this.resources.track(mesh);
    this.group.add(mesh);
    return true;
  }

  contacts(shadows: ContactShadows) {
    for (const piece of this.group.children) {
      const {x,y,z} = piece.position;
      const radius = (piece as T.Mesh).geometry.boundingSphere?.radius;
      if (radius && y >= 0 && y < radius + .1) shadows.add(x,z,radius * .82 * piece.scale.x);
    }
  }

  dispose() {
    this.group.removeFromParent();
    // The scene's ContextResources tracks every prepared geometry, even
    // while it is off-scene. It invalidates those bindings on shutdown.
    this.reserves.clear();
    this.materials.forEach(material => material.dispose());
    this.materials.clear();
  }
}

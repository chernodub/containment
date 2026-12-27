import * as T from 'three';
import type { SpecimenView } from './BroodStudy';

// Periodic fields in four channels. The same scale lip that catches the
// light leaves a slightly darker groove behind it. The fibres in the green
// channel follow longer paths than the pores in the blue channel.
const size = 192;
let pixels: Uint8Array | undefined;

function reliefTile() {
  const tile = new Uint8ClampedArray(size * size * 4);
  const jitter = new Float32Array(2 * 64);
  for (let i = 0; i < jitter.length; i++) jitter[i] = .138 * Math.sin(137.39 * i + .72 * i * i);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x * Math.PI * 2 / size, v = y * Math.PI * 2 / size;
    const px = x * 8 / size + .073 * Math.sin(3 * v + Math.cos(2 * u));
    const py = y * 8 / size + .084 * Math.cos(2 * u + Math.sin(3 * v));
    let first = 8, second = 8, localX = 0, localY = 0;
    for (let b = Math.floor(py) - 1; b <= Math.floor(py) + 1; b++) {
      for (let a = Math.floor(px) - 1; a <= Math.floor(px) + 1; a++) {
        const j = 2 * ((a & 7) + 8 * (b & 7));
        const dx = px - a - .25 - .5 * (b & 1) - jitter[j], dy = py - b - .5 - jitter[j+1];
        const d = dx * dx + dy * dy;
        if (d < first) {
          second = first;
          first = d;
          localX = dx;
          localY = dy;
        } else if (d < second) second = d;
      }
    }
    const edge = second - first;
    const gap = Math.exp(-62 * edge * edge);
    const lip = Math.exp(-108 * (edge - .193) ** 2);
    const pit = Math.exp(-162 * ((localX + .16) ** 2 + (localY - .1) ** 2));
    const curl = 1.8 * Math.cos(2 * u + v) + .42 * Math.sin(6 * u - 3 * v);
    const comb = 15 * v + 3 * u + curl;
    const vein = .55 * Math.cos(comb) + .32 * Math.cos(2 * comb - 3 * u) + .13 * Math.sin(3 * comb + u + v);
    const pores = Math.sin(29 * u + 16 * v + 3 * Math.sin(5 * v - u))
      * Math.cos(27 * v - 23 * u + 2.1 * Math.cos(7 * u + 2 * v));
    const i = 4 * (y * size + x);
    tile[i] = 155 - 104 * first + 71 * localX + 40 * lip - 107 * gap - 62 * pit;
    tile[i+1] = 128 + 108 * vein;
    tile[i+2] = 128 + 88 * pores - 96 * pit;
    tile[i+3] = 128 + 85 * lip - 125 * gap - 75 * pit;
  }
  return new Uint8Array(tile.buffer);
}

const reliefSamples = `
  varying vec3 studyAxis;
  uniform sampler2D studyTile;
  uniform vec4 detailScale;

  // Sample the height slopes in texture space. This avoids shared 2x2
  // pixel blocks in moving glints and filters detail at grazing angles.
  vec4 growth(vec2 uv, vec3 mixHeight, out vec2 slope) {
    const vec2 stepUV = vec2(.71, -.71) / ${size}.;
    vec4 a = texture2D(studyTile, uv + stepUV.xx);
    vec4 b = texture2D(studyTile, uv + stepUV.xy);
    vec4 c = texture2D(studyTile, uv + stepUV.yx);
    vec4 d = texture2D(studyTile, uv + stepUV.yy);
    vec4 h = vec4(dot(a.rgb, mixHeight), dot(b.rgb, mixHeight),
                  dot(c.rgb, mixHeight), dot(d.rgb, mixHeight));
    slope = (h.x - h.w + vec2(h.y - h.z, h.z - h.y)) / (4. * stepUV.x);
    return .25 * (a + b + c + d);
  }
`;

const surface = `
  // Triplanar projection in the original bind pose keeps the relief stuck
  // to the skin across moving joints, plate hinges and atlas seams.
  vec3 p = finishPosition * detailScale.x;
  p.z *= 1. + .34 * smoothstep(.9, 1.2, detailScale.z);
  vec3 w = studyAxis * studyAxis;
  w *= w;
  w /= max(1e-5, w.x + w.y + w.z);
  // Pale keratin takes a finer comb. Eyes, exposed glands and the wet
  // membranes retain their broad highlights.
  float pale = smoothstep(.105, .31, min(diffuseColor.b * 1.24, min(diffuseColor.r, diffuseColor.g)));
  float wet = 1. - smoothstep(.14, .32, roughnessFactor);
  float tissue = smoothstep(.015, .09, diffuseColor.r - 2. * diffuseColor.g) * (1. - smoothstep(.23, .42, diffuseColor.r));
  float strength = detailScale.y * (1. - .76 * wet) * (1. - .42 * tissue);
  float scute = detailScale.z * (1. - .875 * pale) * (1. - .68 * tissue);
  float fibre = detailScale.w + .35 * pale;
  vec3 mixHeight = vec3(scute, fibre, .19);
  vec2 gx, gy, gz;
  vec4 field = w.x * growth(p.yz, mixHeight, gx)
             + w.y * growth(p.xz, mixHeight, gy)
             + w.z * growth(p.xy, mixHeight, gz);
  field -= vec4(.49, .50, .50, .50);
  vec3 gradient = vec3(0., gx) * w.x + vec3(gy.x, 0., gy.y) * w.y + vec3(gz, 0.) * w.z;

  // Surface gradient of the height field in view space. Derivatives
  // include the deformation of the posed mesh and the camera foreshortening.
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 a = cross(sy, normal), b = cross(normal, sx);
  float det = dot(sx, a);
  vec3 slope = sign(det) * strength * (a * dot(gradient, dFdx(p)) + b * dot(gradient, dFdy(p))) / max(abs(det), 1e-10);
  normal = normalize(normal - slope * inversesqrt(1. + 13. * dot(slope, slope)));
  float finish = (1. - .68 * wet) * (scute * (.43 * field.a + .255 * field.r)
               + .23 * fibre * field.g + .08 * field.b);
  diffuseColor.rgb *= 1. + finish;
  roughnessFactor = clamp(roughnessFactor - .16 * finish - .057 * field.b, .19, 1.);
`;

type Skin = {mesh: T.SkinnedMesh; original: T.MeshStandardMaterial; detailed: T.MeshStandardMaterial};

/** Owned by the Headquarters turntable. No new combat materials or atlas
 * channels. The actor keeps its pooled material outside the inspection draw. */
export class StudyRelief {
  private readonly tile = new T.DataTexture(pixels ??= reliefTile(), size, size);
  private readonly materials = new Map<T.MeshStandardMaterial, T.MeshStandardMaterial>();
  private readonly active: Skin[] = [];
  private readonly scale = new T.Vector4();

  constructor() {
    this.tile.magFilter = T.LinearFilter;
    this.tile.minFilter = T.LinearMipmapLinearFilter;
    this.tile.wrapS = this.tile.wrapT = T.RepeatWrapping;
    this.tile.generateMipmaps = true;
    this.tile.needsUpdate = true;
  }

  measure(root: T.Object3D, id: SpecimenView['id'], diameter: number) {
    this.active.length = 0;
    const size = new T.Vector3(), bounds = new T.Box3();
    root.traverseVisible(mesh => {
      if (!(mesh instanceof T.SkinnedMesh)) return;
      const original = mesh.material;
      if (!(original instanceof T.MeshStandardMaterial) || !original.userData.authoredActorFinish) return;
      const geometry = mesh.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      bounds.union(geometry.boundingBox!);
      let detailed = this.materials.get(original);
      if (!detailed) {
        detailed = original.clone();
        detailed.defines = {...original.defines};
        detailed.onBeforeCompile = (shader, renderer) => {
          original.onBeforeCompile(shader, renderer);
          shader.uniforms.studyTile = {value: this.tile};
          shader.uniforms.detailScale = {value: this.scale};
          shader.vertexShader = 'varying vec3 studyAxis;\n' + shader.vertexShader
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nstudyAxis = normal;');
          shader.fragmentShader = reliefSamples
            + shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{' + surface + '}');
        };
        detailed.customProgramCacheKey = () => original.customProgramCacheKey() + ':inspection-relief-1';
        this.materials.set(original, detailed);
      }
      this.active.push({mesh, original, detailed});
    });
    bounds.getSize(size);
    const span = Math.max(.001, size.x, size.y, size.z);
    // Tile density, height in thousandths of the footprint, overlap
    // and fibre relief. Supple skin sits between the hard rings and lips.
    switch (id) {
      case 'viper':
        this.scale.set(4 / span, diameter * .00141, 1.28, .18);
        break;
      case 'mortar': case 'bastion': case 'warden': case 'quillback':
        this.scale.set(5.36 / span, diameter * .00125, .35, .50);
        break;
      case 'bell': case 'blister': case 'leech': case 'choir': case 'matron':
        this.scale.set(6.7 / span, diameter * .00092, .48, .33);
        break;
      default:
        this.scale.set(5.22 / span, diameter * .00121, .78, .23);
    }
  }

  apply() {
    for (const {mesh, original, detailed} of this.active) {
      detailed.emissiveIntensity = original.emissiveIntensity;
      detailed.emissive.copy(original.emissive);
      mesh.material = detailed;
    }
  }

  restore() {
    for (const {mesh, original} of this.active) mesh.material = original;
  }

  dispose() {
    this.tile.dispose();
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear();
    this.active.length = 0;
  }
}

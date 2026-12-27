import { lowAntialiasFragment } from './LowAntialias';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { AdaptiveResolution } from './AdaptiveResolution';
import { GpuFrameTimer } from './GpuProfiler';
import { INK_STRENGTHS } from './Ink';
import { finishGeometryDraws, installGeometryClearPolicy } from './GeometryBuffer';
import { prepareActorDepth } from './ActorDepth';
import { setGraphicStrength, type GraphicStrength, setGraphicShadingEnabled } from '../lighting/GraphicSurface';
import { setSurfacePaintDetail } from '../lighting/LocalLightShading';
import {
  ACESFilmicToneMapping, AgXToneMapping, BufferGeometry, Camera, Color, DataTexture, DepthTexture,
  Float32BufferAttribute, HalfFloatType, LinearFilter, NearestFilter, Matrix4, Mesh, NoBlending, RGFormat,
  NoToneMapping, OrthographicCamera, Scene, ShaderMaterial, SRGBColorSpace, RGBFormat, RedFormat, UnsignedInt101111Type, UnsignedInt248Type, DepthStencilFormat, UnsignedByteType, UniformsUtils,
  Vector2, Vector3, Vector4, WebGL3DRenderTarget, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { setRenderDiagnostics, type GraphicsTier } from '../FrameBudget';
import { GRAPHICS_PRESETS, type GraphicsOptions } from '../graphicsOptions';
import { DistortionField, distortionFragment } from './DistortionField';
import { DepthGTAO } from './DepthGTAO';
import { SoftParticleDepth } from './SoftParticleDepth';
import {
  bloomDownsampleFragment, bloomExtractFragment, bloomUpsampleFragment, compositeFragment, GRADE_SIZE, gradeSliceFragment, occlusionFragment, screenVertex,
} from './shaders';
import { DEFAULT_POST_MOOD, type PostMood } from './types';

export type { PostMood } from './types';
export type AmbientOcclusionAlgorithm = 'contact' | 'gtao';

// Specialize one common combination. The same list selects the program and
// folds its branches, so any other setting keeps the general composite.
// The bold outline uses the same taps and derivatives as the general pass.
// Constant widths let the compiler discard the other styles' crease paths.
const combatSwitches = Object.entries({
  menuPresentation: 0, useAgX: 0, aoEnabled: 1, bloomEnabled: 1, lensEnabled: 1,
  atmosphereEnabled: 1, inkMode: 2, inkStrength: 1,
});
const combatFragment = combatSwitches.reduce((source, [name, value]) =>
  source.replace(`uniform float ${name};`, `const float ${name} = ${value}.0;`), compositeFragment)
  .replace('uniform vec4 inkStyle;', `const vec4 inkStyle = vec4(${INK_STRENGTHS.bold.join(',')});`);

function matchesCombat(uniforms: ShaderMaterial['uniforms']): boolean {
  for (const [name, value] of combatSwitches) {
    if (uniforms[name].value !== value) return false;
  }
  return true;
}

// Three's rejection threshold uses only the center and four axial taps.
// Keep diagonal taps and the full edge search on the accepted path.
const fxaaDiagonals = /(l\.ne = SampleLuminance[^\n]*\n\s*l\.nw = SampleLuminance[^\n]*\n\s*l\.se = SampleLuminance[^\n]*\n\s*l\.sw = SampleLuminance[^\n]*\n)/;
// FXAA and the final sharpening filter sample the same five texels. Keep
// their colors for sharpening and reuse the center on FXAA's early exit.
const fxaaCross = /l\.m = SampleLuminance[\s\S]*?l\.w = SampleLuminance[^;]+;/;
// Work in texels so all four samples in a pair of steps can issue together.
// Keep the first crossing on each side and Three's last-sample sign when
// extrapolating. Fall back to the original search if the step table changes
// to an odd or nonliteral length that Three's unroller cannot pair.
const fxaaSearch = /vec2 puv = uvEdge[\s\S]*?(?=float shortestDistance;)/;
const fxaaSteps = Number(FXAAShader.fragmentShader.match(/#define EDGE_STEP_COUNT\s+(\d+)\s*$/m)?.[1]);
const pairedSearch = fxaaSteps && fxaaSteps % 2 === 0
  ? FXAAShader.fragmentShader.replace(fxaaSearch, `
    float pDistance = 0., nDistance = 0., distanceAlong = 0.;
    float pLuminanceDelta = 0., nLuminanceDelta = 0.;
    #pragma unroll_loop_start
    for (int i = 0; i < ${fxaaSteps / 2}; i++) {
      if (pDistance == 0. || nDistance == 0.) {
        float a = distanceAlong + edgeSteps[2 * UNROLLED_LOOP_INDEX];
        float b = a + edgeSteps[2 * UNROLLED_LOOP_INDEX + 1];
        vec2 nearDelta = vec2(SampleLuminance(tex2D, uvEdge + edgeStep * a),
                              SampleLuminance(tex2D, uvEdge - edgeStep * a)) - edgeLuminance;
        vec2 farDelta = vec2(SampleLuminance(tex2D, uvEdge + edgeStep * b),
                             SampleLuminance(tex2D, uvEdge - edgeStep * b)) - edgeLuminance;
        if (pDistance == 0. && abs(nearDelta.x) >= gradientThreshold) {
          pDistance = a;
          pLuminanceDelta = nearDelta.x;
        }
        if (nDistance == 0. && abs(nearDelta.y) >= gradientThreshold) {
          nDistance = a;
          nLuminanceDelta = nearDelta.y;
        }
        if (pDistance == 0. && abs(farDelta.x) >= gradientThreshold) {
          pDistance = b;
          pLuminanceDelta = farDelta.x;
        }
        if (nDistance == 0. && abs(farDelta.y) >= gradientThreshold) {
          nDistance = b;
          nLuminanceDelta = farDelta.y;
        }
        if (UNROLLED_LOOP_INDEX == ${fxaaSteps / 2 - 1}) {
          if (pDistance == 0.) { pDistance = b + EDGE_GUESS; pLuminanceDelta = farDelta.x; }
          if (nDistance == 0.) { nDistance = b + EDGE_GUESS; nLuminanceDelta = farDelta.y; }
        }
        distanceAlong = b;
      }
    }
    #pragma unroll_loop_end
  `)
  : FXAAShader.fragmentShader;

const finalDither = /* glsl */ `
    float finalDither = fract( 52.9829189 * fract( dot( gl_FragCoord.yx + 19.0, vec2( 0.06711056, 0.00583715 ) ) ) );
    gl_FragColor.rgb += ( finalDither - 0.5 ) / 255.0;`;
const highAntialiasFragment = pairedSearch
  // The graded target has one mip. Keep bilinear filtering without relying
  // on implicit derivatives where neighboring pixels stop at different taps.
  .replace('return texture( tex2D, uv );', 'return textureLod( tex2D, uv, 0.0 );')
  .replace('float _ContrastThreshold = 0.0312;', 'float _ContrastThreshold = 0.045;')
  .replace('float _RelativeThreshold = 0.063;', 'float _RelativeThreshold = 0.125;')
  .replace('float _SubpixelBlending = 1.0;', 'float _SubpixelBlending = 0.35;')
  .replace('float SampleLuminance( sampler2D tex2D, vec2 uv ) {', `
    vec4 centerColor;
    vec3 casN, casS, casE, casW;
    float fxaaLuma( vec3 color ) {
      return sqrt( max( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.0 ) );
    }
    float SampleLuminance( sampler2D tex2D, vec2 uv ) {`)
  .replace('return dot( Sample( tex2D, uv ).rgb, vec3( 0.3, 0.59, 0.11 ) );', 'return fxaaLuma( Sample( tex2D, uv ).rgb );')
  .replace(fxaaCross, `
    centerColor = Sample( tex2D, uv );
    casN = textureLodOffset(tex2D, uv, 0.0, ivec2( 0, 1)).rgb;
    casS = textureLodOffset(tex2D, uv, 0.0, ivec2( 0,-1)).rgb;
    casE = textureLodOffset(tex2D, uv, 0.0, ivec2( 1, 0)).rgb;
    casW = textureLodOffset(tex2D, uv, 0.0, ivec2(-1, 0)).rgb;
    l.m = fxaaLuma( centerColor.rgb );
    l.n = fxaaLuma( casN );
    l.e = fxaaLuma( casE );
    l.s = fxaaLuma( casS );
    l.w = fxaaLuma( casW );`)
  .replace('return Sample( tex2D, uv );', 'return centerColor;')
  .replace(fxaaDiagonals, '')
  .replace('float pixelBlend = DeterminePixelBlendFactor( luminance );', `
    luminance.ne = fxaaLuma(textureLodOffset(tex2D, uv, 0.0, ivec2( 1, 1)).rgb);
    luminance.nw = fxaaLuma(textureLodOffset(tex2D, uv, 0.0, ivec2(-1, 1)).rgb);
    luminance.se = fxaaLuma(textureLodOffset(tex2D, uv, 0.0, ivec2( 1,-1)).rgb);
    luminance.sw = fxaaLuma(textureLodOffset(tex2D, uv, 0.0, ivec2(-1,-1)).rgb);
    float pixelBlend = DeterminePixelBlendFactor( luminance );`)
  .replace('gl_FragColor = ApplyFXAA( tDiffuse, resolution.xy, vUv );', `
    vec4 aa = ApplyFXAA( tDiffuse, resolution.xy, vUv );
    vec3 casMn = min( aa.rgb, min( min( casN, casS ), min( casE, casW ) ) );
    vec3 casMx = max( aa.rgb, max( max( casN, casS ), max( casE, casW ) ) );
    vec3 casAmp = sqrt( clamp( min( casMn, 1.0 - casMx ) / max( casMx, vec3( 0.0001 ) ), 0.0, 1.0 ) );
    vec3 casWgt = casAmp * ( -0.20 * 0.25 );
    vec3 casRgb = clamp( ( aa.rgb + ( casN + casS + casE + casW ) * casWgt ) / ( 1.0 + 4.0 * casWgt ), casMn, casMx );
    gl_FragColor = vec4( max( casRgb, vec3( 0.0 ) ), aa.a );
#include <colorspace_fragment>
    ${finalDither}`);

type PostResources = {
  scene: WebGLRenderTarget;
  releaseActorDepth?: () => void;
  present: WebGLRenderTarget;
  antialias: ShaderMaterial;
  ao: WebGLRenderTarget;
  aoDenoised: WebGLRenderTarget;
  gtao: DepthGTAO;
  bloomDown: WebGLRenderTarget[];
  bloomUp: WebGLRenderTarget[];
  distortion: WebGLRenderTarget;
  occlusion: ShaderMaterial;
  extract: ShaderMaterial;
  downsample: ShaderMaterial;
  upsample: ShaderMaterial;
  distort: ShaderMaterial;
  composite: ShaderMaterial;
  combatComposite?: ShaderMaterial;
  grade?: {
    target: WebGL3DRenderTarget;
    slice: ShaderMaterial;
    composite: ShaderMaterial;
    key: string;
    baked?: string;
  };
  geometry: BufferGeometry;
  screenScene: Scene;
  triangle: Mesh<BufferGeometry, ShaderMaterial | ShaderMaterial[]>;
  screenCamera: OrthographicCamera;
};

/** HDR post on High; Low owns no post textures and uses one forward render. */
export class PostPipeline {
  private readonly releaseGeometryClear:()=>void;
  private readonly discardTargetColor:number[]=[];
  private readonly discardScreenColor:number[]=[];
  readonly distortion = new DistortionField();
  readonly adaptive = new AdaptiveResolution();
  gpuTimer?: GpuFrameTimer;
  private diagnosticFrames = 0;
  // Adaptive resolution consumes presentation intervals. Only sample GPU
  // queries while someone is reading the public performance diagnostics.
  private observePerformance() {
    if (!this.diagnosticFrames) this.gpuTimer?.setEnabled(this.adaptive.enabled);
    this.diagnosticFrames = 120;
    return this.diagnostics;
  }
  get diagnostics() { return { adaptiveScale:this.adaptive.scale, adaptive:this.adaptive.snapshot, gpu:this.gpuTimer?.snapshot, softParticles:this.softDepth.diagnostics }; }
  /** Borrowed current scene depth for the native-resolution occlusion silhouette. */
  get sceneDepthTexture(): DepthTexture | null { return this.resources?.scene.depthTexture ?? null; }
  /** VFX12: borrowed opaque classification excludes actor self-occlusion. */
  get sceneGeometryTexture() { return this.resources?.scene.textures[1] ?? null; }
  private readonly outlineIds=new Uint8Array(256);
  private readonly nextOutlineIds=new Uint8Array(256);
  private readonly outlineTexture=Object.assign(new DataTexture(this.outlineIds,256,1,RedFormat),{needsUpdate:true});
  beginCombatOutlines():void {this.nextOutlineIds.fill(0);}
  markCombatOutline(actor:{userData:Record<string,unknown>}):void {
    const id=actor.userData.containmentGeometryId;
    if(typeof id==='number'&&id>0&&id<256)this.nextOutlineIds[id]=255;
  }
  private readonly outlineLevels=new Float32Array(256);
  /** Committed-strike outlines ease in and out so owner hand-offs never blink a whole silhouette. */
  finishCombatOutlines(dt=1):void {
    let changed=this.outlineTexture.version===0;
    for(let id=1;id<256;id++){
      const target=this.nextOutlineIds[id]/255,level=this.outlineLevels[id];
      if(level===target)continue;
      let next=level+(target-level)*Math.min(1,dt*(target>level?20:9));
      if(Math.abs(next-target)<.01)next=target;
      this.outlineLevels[id]=next;
      const value=Math.round(next*255);
      if(value!==this.outlineIds[id]){this.outlineIds[id]=value;changed=true;}
    }
    if(changed)this.outlineTexture.needsUpdate=true;
  }
  private styleStrength:GraphicStrength='bold';
  /** Debug art review strengths share the shipping shader programs. */
  setStyleStrength(value:GraphicStrength):void {
    this.styleStrength=value;setGraphicStrength(value);
    if(this.resources){this.resources.composite.uniforms.inkStyle.value.fromArray(INK_STRENGTHS[value]);this.resources.composite.uniforms.inkStrength.value=value==='bold'?1:value==='medium'?.5:0;}
  }
  diagnosticInkWear = true;
  diagnosticFinalAA = true;
  diagnosticSoftDepth = true;
  private options: GraphicsOptions = GRAPHICS_PRESETS.low;
  private tier: GraphicsTier = 'low';
  private mood: PostMood = DEFAULT_POST_MOOD;
  private subdeckColor?: number;
  private resources?: PostResources;
  private width = 1;
  private height = 1;
  private time = 0;
  private disposed = false;
  private agx = false;
  private occlusionAlgorithm: AmbientOcclusionAlgorithm = 'gtao';
  private readonly savedClearColor = new Color();
  private readonly keyLightWorldDir = new Vector3(-0.5, 0.7, 0.5).normalize();
  private readonly keyLightViewDir = new Vector3();
  private focusDistance = 26;
  private menuPresentation = false;
  private readonly flameGrade = new Vector3();
  setFlameGrade(x: number, z: number, radius: number): void {
    this.flameGrade.set(x, z, radius);
  }
  /** Union a Pyro world-space circle into the active post-tonemap chroma-restore region. */
  expandFlameGrade(x: number, z: number, radius: number): void {
    if (radius <= 0) return;
    if (this.flameGrade.z <= 0) {
      this.flameGrade.set(x, z, radius);
      return;
    }
    const dx = x - this.flameGrade.x;
    const dz = z - this.flameGrade.y;
    const dist = Math.hypot(dx, dz);
    if (dist + radius <= this.flameGrade.z) return;
    if (dist + this.flameGrade.z <= radius) {
      this.flameGrade.set(x, z, radius);
      return;
    }
    const nr = (dist + this.flameGrade.z + radius) * 0.5;
    const shift = (nr - this.flameGrade.z) / Math.max(dist, 1e-4);
    this.flameGrade.set(this.flameGrade.x + dx * shift, this.flameGrade.y + dz * shift, nr);
  }
  private readonly abilityPresentation = new Vector3();
  private readonly impactPulse = new Vector4();
  private readonly impactTarget = new Vector4();
  private readonly impactKickDir = new Vector2();
  private reducedMotion = false;
  private readonly softDepth: SoftParticleDepth;
  private softParticleBinding?: {enabled:()=>boolean;receive:(depth:DepthTexture|null)=>void;release:()=>void};

  /** V3's bounded presentation inputs reuse the prepared composite; Low keeps its forward path. */
  setAbilityPresentation(exposure: number, warm: number, cool: number): void {
    const flash = Math.max(0, Math.min(1, this.options.flashIntensity));
    const safeExp = this.reducedMotion ? 0 : Math.max(0, Math.min(0.18, Number.isFinite(exposure) ? exposure : 0)) * flash;
    const safeWarm = Math.max(0, Math.min(1, Number.isFinite(warm) ? warm : 0));
    const safeCool = Math.max(0, Math.min(1, Number.isFinite(cool) ? cool : 0)) * flash;
    this.abilityPresentation.set(
      Math.max(this.abilityPresentation.x, safeExp),
      Math.max(this.abilityPresentation.y, safeWarm),
      Math.max(this.abilityPresentation.z, safeCool),
    );
  }

  /** Disable post-pass impact kick/vignette/chroma/bloom pulses when reduced motion is active. */
  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.abilityPresentation.x = 0;
      this.impactPulse.set(0, 0, 0, 0);
      this.impactTarget.set(0, 0, 0, 0);
      this.impactKickDir.set(0, 0);
    }
  }

  /** Smooth post-LUT impact pulse with ~35ms attack and gentle release (no 1-frame snap!). */
  pulseImpact(pulse: { kickX?: number; kickY?: number; vignette?: number; chroma?: number; bloom?: number }): void {
    if (this.tier === 'low' || this.reducedMotion || this.disposed) return;
    const shake = Math.max(0, Math.min(1, this.options.screenShake));
    const flash = Math.max(0, Math.min(1, this.options.flashIntensity));
    const kx = Number.isFinite(pulse.kickX) ? pulse.kickX! * shake : 0;
    const ky = Number.isFinite(pulse.kickY) ? pulse.kickY! * shake : 0;
    const kLen = Math.hypot(kx, ky);
    if (kLen > 1e-6) {
      const clamped = Math.min(0.0012, kLen);
      if (clamped >= this.impactTarget.x * 0.85) {
        this.impactTarget.x = clamped;
        this.impactKickDir.set(kx / kLen, ky / kLen);
      }
    }
    if (Number.isFinite(pulse.vignette) && pulse.vignette! > 0) {
      this.impactTarget.y = Math.max(this.impactTarget.y, Math.min(0.55, pulse.vignette! * flash));
    }
    if (Number.isFinite(pulse.chroma) && pulse.chroma! > 0) {
      // B1 fix: normalized 0..1 chroma input mapped to <= 0.0008 UV shift.
      this.impactTarget.z = Math.max(this.impactTarget.z, Math.min(0.0008, pulse.chroma! * 0.0008 * flash));
    }
    if (Number.isFinite(pulse.bloom) && pulse.bloom! > 0) {
      this.impactTarget.w = Math.max(this.impactTarget.w, Math.min(0.45, pulse.bloom! * flash));
    }
  }

  /** Feed camera UV micro-kick fallback directly without disturbing vignette/chroma/bloom pulses. */
  setImpactKickFallback(uvX: number, uvY: number): void {
    if (this.tier === 'low' || this.reducedMotion || this.disposed) return;
    const len = Math.hypot(Number.isFinite(uvX) ? uvX : 0, Number.isFinite(uvY) ? uvY : 0);
    if (len <= 1e-6) return;
    const clamped = Math.min(0.0012, len);
    if (clamped > this.impactTarget.x) {
      this.impactTarget.x = clamped;
      this.impactKickDir.set(uvX / len, uvY / len);
    }
  }

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly scene: Scene,
    private camera: Camera,
  ) { this.softDepth=new SoftParticleDepth(renderer);this.releaseGeometryClear=installGeometryClearPolicy(renderer);setRenderDiagnostics(()=>this.observePerformance());this.distortion.setEnabled(false); if(renderer.getContext){const gl=renderer.getContext() as WebGL2RenderingContext;this.gpuTimer=new GpuFrameTimer(gl);this.discardTargetColor.push(gl.COLOR_ATTACHMENT0);this.discardScreenColor.push(gl.COLOR);} }

  /** Borrowed flame/smoke meshes keep their existing preparation/atlas hooks. */
  bindSoftParticles(meshes:readonly Mesh[], receive:(depth:DepthTexture|null)=>void, enabled:()=>boolean, needsDepth:(mesh:Mesh)=>boolean=()=>true):void {
    this.softParticleBinding?.release();
    const hooks=meshes.map(mesh=>{
      const previous=mesh.onBeforeRender;
      const hook:Mesh['onBeforeRender']=function(this:Mesh,renderer,scene,camera,geometry,material,group){previous.call(this,renderer,scene,camera,geometry,material,group);receive(enabled()&&needsDepth(this)?owner.softDepth.capture():null);};
      const owner=this;mesh.onBeforeRender=hook;
      return ()=>{if(mesh.onBeforeRender===hook)mesh.onBeforeRender=previous;};
    });
    this.softParticleBinding={receive,enabled,release:()=>{receive(null);for(const release of hooks)release();}};
  }

  /** Target allocation stays lazy until render/prepare after selecting High. */
  setOptions(options: GraphicsOptions, tier: GraphicsTier): void {
    if (this.disposed) return;
    const previousScale=this.adaptive.scale;
    if(this.tier!==tier){this.releaseResources();this.impactPulse.set(0,0,0,0);this.impactTarget.set(0,0,0,0);this.impactKickDir.set(0,0);}
    this.options = { ...options };
    this.tier = tier;
    this.adaptive.setEnabled(tier==='high'&&options.adaptiveResolution&&options.resolutionScale===1);
    this.gpuTimer?.setEnabled(this.diagnosticFrames > 0 && this.adaptive.enabled);
    setGraphicShadingEnabled(options.stylizedShading);
    setSurfacePaintDetail(tier==='high');
    this.distortion.setEnabled(tier === 'high' && options.distortion);
    if (tier === 'low' && options.inkOutlines === 'off') this.releaseResources();
    else if (previousScale !== this.adaptive.scale && this.resources) this.resizeResources();
  }

  /** Swaps projection without rebuilding targets, including depth reconstruction. */
  setCamera(camera: Camera): void {
    this.camera = camera;
    this.resources?.gtao.setCamera(camera);
  }

  /** Sets the normalized world-space direction pointing toward the active key light for contact shadows. */
  setKeyLightDirection(x: number, y: number, z: number): void {
    const lenSq = x * x + y * y + z * z;
    if (Number.isFinite(lenSq) && lenSq > 1e-8) {
      const invLen = 1 / Math.sqrt(lenSq);
      this.keyLightWorldDir.set(x * invLen, y * invLen, z * invLen);
    }
  }

  /** GTAO is the default; contact is retained for matching-scene cost comparisons. */
  setAmbientOcclusionAlgorithm(algorithm: AmbientOcclusionAlgorithm): void {
    this.occlusionAlgorithm = algorithm;
  }

  /** EnvironmentMoods can pass its complete mood here without conversion. */
  setMood(mood: PostMood, subdeckColor?: number): void {
    this.mood = mood;
    this.subdeckColor = subdeckColor;
    if (this.resources) this.applyMood(this.resources.composite);
  }

  /** AgX is the default; this switch supports matching-scene AgX evaluation. */
  setToneMapping(operator: 'aces' | 'agx'): void { this.agx = operator === 'agx'; }

  /** Stable focal plane; gameplay blur is confined beyond the combat neighborhood. */
  setFocus(distance:number, menu=false):void {
    this.focusDistance=Number.isFinite(distance)?Math.max(1,distance):26;
    this.menuPresentation=menu;
  }

  /** Match the actual output pixels, including manual scale and fractional DPR rounding. */
  setSize(width: number, height: number, pixelRatio = 1): void {
    const ratio = Number.isFinite(pixelRatio) ? Math.max(.25, pixelRatio) : 1;
    const w = Number.isFinite(width) ? Math.max(1, Math.floor(width * ratio)) : 1;
    const h = Number.isFinite(height) ? Math.max(1, Math.floor(height * ratio)) : 1;
    if (w !== this.width || h !== this.height) this.adaptive.reset();
    this.width = w;
    this.height = h;
    if (this.resources) this.resizeResources();
  }

  updateResolution(frameMs: number, fastDisplay: boolean, canGrow: boolean): void {
    if (this.adaptive.update(frameMs, fastDisplay, canGrow)) this.resizeResources();
  }

  /** Run dependent offscreen work once scene depth is ready, before the final screen pass. */
  render(dt: number, beforePresent?: () => void): void {
    if (this.disposed) return;
    const target = this.renderer.getRenderTarget();
    if (!this.diagnosticFrames) return this.renderTo(dt, target, false, beforePresent);
    this.ensureGpuTimer();
    this.gpuTimer?.poll();
    this.gpuTimer?.beginFrame();
    try { this.renderTo(dt, target, false, beforePresent); }
    finally {
      this.gpuTimer?.endFrame();
      if (--this.diagnosticFrames === 0) this.gpuTimer?.setEnabled(false);
    }
  }

  /** Compiles every post shader and draws a complete offscreen warm frame. */
  async prepare(compile:(scene:Scene,camera:Camera)=>Promise<unknown>=(scene,camera)=>this.renderer.compileAsync(scene,camera)): Promise<void> {
    if (this.disposed) return;
    if (this.disposed || (this.tier === 'low' && this.options.inkOutlines === 'off')) { await compile(this.scene,this.camera);return; }
    const resources = this.ensureResources();
    const originalTarget = this.renderer.getRenderTarget();
    const originalMapping = this.renderer.toneMapping;
    const warmTarget = this.target(1, 1);
    try {
      this.renderer.setRenderTarget(resources.scene);this.renderer.toneMapping=NoToneMapping;
      if(this.tier==='high'&&this.diagnosticSoftDepth&&this.softParticleBinding?.enabled()){this.softDepth.prepare(resources.scene);this.renderer.setRenderTarget(resources.scene);}
      await compile(this.scene,this.camera);
      if(this.disposed||this.resources!==resources)return;
      // Three compiles every material in an array. Group by output color
      // space so the screen programs and offscreen programs each wait once.
      this.renderer.toneMapping = NoToneMapping;
      const offscreen = resources.combatComposite
        ? [resources.occlusion, resources.gtao.depthMaterial, resources.gtao.material, resources.gtao.denoiseMaterial, resources.extract,
          resources.downsample, resources.upsample, resources.distort]
        : [];
      const { grade } = resources;
      if (grade && grade.baked !== grade.key) offscreen.push(grade.slice);
      const screen = [resources.antialias];
      const grading = this.diagnosticFinalAA ? offscreen : screen;
      grading.push(resources.composite);
      if (resources.combatComposite) grading.push(resources.combatComposite);
      if (grade) grading.push(grade.composite);
      if (offscreen.length) {
        this.renderer.setRenderTarget(resources.present);
        resources.triangle.material = offscreen;
        await compile(resources.screenScene, resources.screenCamera);
        if (this.disposed || this.resources !== resources) return;
      }
      if (grade && grade.baked !== grade.key) {
        for (let layer = 0; layer < grade.target.depth; layer++) {
          grade.slice.uniforms.layer.value = layer;
          grade.slice.uniformsNeedUpdate = true;
          this.draw(grade.slice, grade.target, layer);
        }
        grade.baked = grade.key;
      }
      this.renderer.setRenderTarget(null);
      resources.triangle.material = screen;
      await compile(resources.screenScene, resources.screenCamera);
      if (!this.disposed && this.resources === resources) this.renderTo(0, warmTarget, true);
    } finally {
      resources.triangle.material = resources.antialias;
      warmTarget.dispose();
      this.renderer.toneMapping = originalMapping;
      this.renderer.setRenderTarget(originalTarget);
    }
  }

  /** Recreate offscreen attachments after a WebGL context replacement. */
  invalidate(): void { this.releaseResources(); this.distortion.clear(); this.impactPulse.set(0,0,0,0); this.impactTarget.set(0,0,0,0); this.abilityPresentation.set(0,0,0); this.impactKickDir.set(0,0); this.gpuTimer?.dispose();this.gpuTimer=undefined;this.adaptive.reset(); }

  /** Releases all GPU resources; safe to repeat during context recovery. */
  dispose(): void {
    if (this.disposed) return;
    this.outlineTexture.dispose();
    this.disposed = true;
    this.softParticleBinding?.release();this.softParticleBinding=undefined;
    this.releaseGeometryClear();
    setRenderDiagnostics(undefined);
    this.releaseResources();
    this.distortion.dispose();
    this.gpuTimer?.dispose();
  }

  private ensureGpuTimer():void {
    if(this.gpuTimer||!this.renderer.getContext)return;
    const gl=this.renderer.getContext() as WebGL2RenderingContext;
    if(gl.isContextLost())return;
    this.gpuTimer=new GpuFrameTimer(gl);this.gpuTimer.setEnabled(this.adaptive.enabled);
  }

  private renderTo(dt: number, output: WebGLRenderTarget | null, warm: boolean, beforePresent?: () => void): void {
    const renderer = this.renderer;
    const originalTarget = renderer.getRenderTarget();
    const originalMapping = renderer.toneMapping;
    const originalExposure = renderer.toneMappingExposure;
    const originalAutoClear = renderer.autoClear;
    renderer.getClearColor(this.savedClearColor);
    const originalClearAlpha = renderer.getClearAlpha();
    try {
      renderer.autoClear = true;
      if (this.tier === 'low' && this.options.inkOutlines === 'off') {
        renderer.toneMapping = this.agx ? AgXToneMapping : ACESFilmicToneMapping;
        renderer.toneMappingExposure = this.mood.grade.exposure;
        renderer.setRenderTarget(output);
        renderer.render(this.scene, this.camera);
        // Direct Low draws into the output itself. Its depth must be ready first.
        beforePresent?.();
        return;
      }
      const r = this.ensureResources();
      renderer.toneMapping = NoToneMapping;
      const stepDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
      this.time += stepDt;
      if (this.tier === 'low' || this.reducedMotion) {
        this.abilityPresentation.x = 0;
        this.impactPulse.set(0, 0, 0, 0);
        this.impactTarget.set(0, 0, 0, 0);
        this.impactKickDir.set(0, 0);
      } else if (stepDt > 0) {
        // B4 fix: smoothly decay abilityPresentation every frame so Overclock never sticks.
        const presDecay = Math.exp(-stepDt * 3.5);
        this.abilityPresentation.multiplyScalar(presDecay);
        if (this.abilityPresentation.x < 1e-4) this.abilityPresentation.x = 0;
        if (this.abilityPresentation.y < 1e-4) this.abilityPresentation.y = 0;
        if (this.abilityPresentation.z < 1e-4) this.abilityPresentation.z = 0;

        // Smooth ~35ms attack toward target + gentle release (exp(-dt * 6.5)).
        const releaseDecay = Math.exp(-stepDt * 6.5);
        this.impactTarget.multiplyScalar(releaseDecay);
        const attackAlpha = 1 - Math.exp(-stepDt * 28);
        this.impactPulse.lerp(this.impactTarget, attackAlpha);
        if (this.impactTarget.x < 1e-5 && this.impactPulse.x < 1e-5) { this.impactTarget.x = 0; this.impactPulse.x = 0; this.impactKickDir.set(0, 0); }
        if (this.impactTarget.y < 1e-4 && this.impactPulse.y < 1e-4) { this.impactTarget.y = 0; this.impactPulse.y = 0; }
        if (this.impactTarget.z < 1e-5 && this.impactPulse.z < 1e-5) { this.impactTarget.z = 0; this.impactPulse.z = 0; }
        if (this.impactTarget.w < 1e-4 && this.impactPulse.w < 1e-4) { this.impactTarget.w = 0; this.impactPulse.w = 0; }
      }
      this.camera.updateMatrixWorld();
      renderer.setRenderTarget(r.scene);
      this.softParticleBinding?.receive(null);
      this.softDepth.begin(this.tier==='high'&&this.diagnosticSoftDepth&&this.softParticleBinding?.enabled()?r.scene:null);
      try {
        renderer.render(this.scene, this.camera);
      } finally {
        finishGeometryDraws(renderer);
        this.softDepth.end();
      }
      if (this.tier==='high'&&(this.options.ambientOcclusion || warm)) {
        if(warm||this.occlusionAlgorithm==='contact'){
          r.occlusion.uniforms.projectionInverse.value.copy(this.camera.projectionMatrixInverse);
          r.occlusion.uniforms.projection.value.copy(this.camera.projectionMatrix);
        }
        // GTAO discards background pixels; white clear preserves unoccluded sky.
        renderer.setClearColor(0xffffff, 1);
        if (warm) this.draw(r.occlusion, r.ao);
        if (this.occlusionAlgorithm === 'gtao' || warm) {
          r.gtao.update(this.camera);
          this.draw(r.gtao.depthMaterial, r.distortion);
          this.draw(r.gtao.material, r.ao);
          r.gtao.denoiseMaterial.uniforms.tDiffuse.value = r.ao.texture;
          this.draw(r.gtao.denoiseMaterial, r.aoDenoised);
        } else this.draw(r.occlusion, r.ao);
        renderer.setClearColor(this.savedClearColor, originalClearAlpha);
      }
      beforePresent?.();
      if (this.tier==='high'&&(this.options.bloom || warm)) {
        this.draw(r.extract, r.bloomDown[0]);
        for (let i = 1; i < r.bloomDown.length; i++) {
          const src = r.bloomDown[i - 1];
          r.downsample.uniforms.tInput.value = src.texture;
          r.downsample.uniforms.texelSize.value.set(1 / src.width, 1 / src.height);
          this.draw(r.downsample, r.bloomDown[i]);
        }
        let low = r.bloomDown[r.bloomDown.length - 1];
        for (let i = r.bloomUp.length - 1; i >= 0; i--) {
          const high = r.bloomDown[i];
          r.upsample.uniforms.tLow.value = low.texture;
          r.upsample.uniforms.tHigh.value = high.texture;
          r.upsample.uniforms.texelSize.value.set(1 / low.width, 1 / low.height);
          this.draw(r.upsample, r.bloomUp[i]);
          low = r.bloomUp[i];
        }
      }
      const distortionEnabled=this.tier==='high'&&this.options.distortion;
      if(distortionEnabled)this.distortion.update(dt,this.camera);
      const hasDistortion=distortionEnabled&&this.distortion.activeCount>0;
      if(this.tier==='high'&&(hasDistortion||warm)){
        r.distort.uniforms.time.value=this.time;
        this.draw(r.distort,r.distortion);
      }
      const u = r.composite.uniforms;
      u.tAO.value = this.occlusionAlgorithm === 'gtao' ? r.aoDenoised.texture : r.ao.texture;
      u.projectionInverse.value.copy(this.camera.projectionMatrixInverse);
      u.projection.value.copy(this.camera.projectionMatrix);
      u.cameraWorld.value.copy(this.camera.matrixWorld);
      this.keyLightViewDir.copy(this.keyLightWorldDir).transformDirection(this.camera.matrixWorldInverse);
      u.keyLightViewDir.value.copy(this.keyLightViewDir);
      u.time.value = this.time;
      u.inkWear.value=this.tier==='high'&&this.diagnosticInkWear?1:0;
      u.inkMode.value=this.options.inkOutlines==='off'?0:this.options.inkOutlines==='silhouette'?1:2;
      u.aoEnabled.value = this.tier==='high'&&this.options.ambientOcclusion ? 1 : 0;
      u.bloomEnabled.value = this.tier==='high'&&this.options.bloom ? 1 : 0;
      u.distortionEnabled.value = hasDistortion ? 1 : 0;
      u.lensEnabled.value = this.tier==='high'&&this.options.lensEffects ? 1 : 0;
      u.focusDistance.value = this.focusDistance;
      u.menuPresentation.value = this.menuPresentation ? 1 : 0;
      u.atmosphereEnabled.value = this.tier==='high'&&this.options.atmosphere ? 1 : 0;
      u.useAgX.value = this.agx ? 1 : 0;
      const gradedTarget = this.diagnosticFinalAA ? r.present : output;
      const { composite, combatComposite, grade } = r;
      let selected = composite;
      if (combatComposite && matchesCombat(u)) {
        // Multi-element HDR chroma preservation is baked directly into the
        // COMBAT_GRADE 3D LUT, so all 5 Divisions run on the fast LUT path.
        selected = grade && grade.baked === grade.key &&
          this.abilityPresentation.y === 0 && this.abilityPresentation.z === 0
          ? grade.composite : combatComposite;
      }
      if (warm) {
        for (const program of [composite, combatComposite, grade?.composite]) {
          if (program && program !== selected) this.draw(program, gradedTarget);
        }
      }
      this.draw(selected, gradedTarget);
      if (this.diagnosticFinalAA) this.draw(r.antialias, output);
    } finally {
      renderer.toneMapping = originalMapping;
      renderer.toneMappingExposure = originalExposure;
      renderer.autoClear = originalAutoClear;
      renderer.setClearColor(this.savedClearColor, originalClearAlpha);
      renderer.setRenderTarget(originalTarget);
    }
  }

  private draw(material: ShaderMaterial, target: WebGLRenderTarget | null, layer = 0): void {
    const r = this.resources!;
    r.triangle.material = material;
    this.renderer.setRenderTarget(target, layer);
    // F11: fullscreen replacement passes overwrite every pixel. GTAO/denoise
    // discard background, so they retain their white clear.
    const autoClear=this.renderer.autoClear;
    this.renderer.autoClear=material===r.gtao.material||material===r.gtao.denoiseMaterial;
    // A grade draw replaces one slice. Discarding the attachment can invalidate
    // the whole 3D texture on ANGLE, losing every previously baked slice.
    const gl=this.renderer.getContext() as WebGL2RenderingContext;
    if (!this.renderer.autoClear && !(target instanceof WebGL3DRenderTarget) && gl.invalidateFramebuffer) {
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, target ? this.discardTargetColor : this.discardScreenColor);
    }
    try{this.renderer.render(r.screenScene, r.screenCamera);}finally{this.renderer.autoClear=autoClear;}
  }

  private ensureResources(): PostResources {
    if (this.resources) return this.resources;
    const scene = this.target(1, 1, true);
    const present=this.target(1,1);present.texture.type=UnsignedByteType;present.texture.colorSpace=SRGBColorSpace;present.texture.name='Containment graded ink';
    const antialias=this.material(this.tier==='low'?lowAntialiasFragment:highAntialiasFragment,UniformsUtils.clone(FXAAShader.uniforms));
    antialias.name=this.tier==='low'?'Containment final compact AA':'Containment final FXAA';antialias.uniforms.tDiffuse.value=present.texture;
    const ao = this.target(1, 1);
    // F11: only red is consumed after denoise; retain identical half-float precision.
    const aoDenoised = this.target(1, 1);aoDenoised.texture.format=RedFormat;
    const bloomDown = Array.from({ length: 4 }, (_, i) => {
      const target = this.target(1, 1);
      target.texture.name = `Containment bloom down ${i}`;
      return target;
    });
    const bloomUp = Array.from({ length: 3 }, (_, i) => {
      const target = this.target(1, 1);
      target.texture.name = `Containment bloom up ${i}`;
      return target;
    });
    const distortion = this.target(1, 1);
    distortion.texture.format = RGFormat; // Only the two signed half-float offsets are sampled.
    const gtao = new DepthGTAO(scene.depthTexture!, this.camera, ao.texture, distortion.texture, scene.textures[1]);
    const occlusion = this.material(occlusionFragment, {
      tDepth: { value: scene.depthTexture }, projectionInverse: { value: new Matrix4() },
      projection: { value: new Matrix4() }, invSize: { value: new Vector2() },
    });
    const extract = this.material(bloomExtractFragment, { tInput: { value: scene.texture } });
    const downsample = this.material(bloomDownsampleFragment, {
      tInput: { value: bloomDown[0].texture }, texelSize: { value: new Vector2(1, 1) },
    });
    const upsample = this.material(bloomUpsampleFragment, {
      tLow: { value: bloomDown[3].texture }, tHigh: { value: bloomDown[2].texture },
      texelSize: { value: new Vector2(1, 1) }, weight: { value: 0.62 },
    });
    const distort = this.material(distortionFragment, {
      waves: { value: this.distortion.waves }, shapes: { value: this.distortion.shapes }, time: { value: 0 },
    });
    const composite = this.material(compositeFragment, {
      tGeometry:{value:scene.textures[1]},combatOutlineIds:{value:this.outlineTexture},inkPixel:{value:new Vector2()},inkMode:{value:0},inkStrength:{value:this.styleStrength==='bold'?1:this.styleStrength==='medium'?.5:0},inkStyle:{value:new Vector4().fromArray(INK_STRENGTHS[this.styleStrength])},inkWear:{value:0},
      tScene: { value: scene.texture }, tDepth: { value: scene.depthTexture },
      tAO: { value: ao.texture }, tBloom: { value: bloomUp[0].texture }, tDistortion: { value: distortion.texture },
      projectionInverse: { value: new Matrix4() }, projection: { value: new Matrix4() },
      cameraWorld: { value: new Matrix4() }, keyLightViewDir: { value: new Vector3(0, 1, 0) },
      invSize: { value: new Vector2() }, time: { value: 0 },
      aoEnabled: { value: 0 }, bloomEnabled: { value: 0 }, distortionEnabled: { value: 0 },
      lensEnabled: { value: 0 }, atmosphereEnabled: { value: 0 }, useAgX: { value: 0 },
      focusDistance: { value: 26 }, menuPresentation: { value: 0 },
      toneMappingExposure: { value: 1 }, saturation: { value: 1 }, contrast: { value: 1 },
      abilityPresentation: { value: this.abilityPresentation }, flameGrade: { value: this.flameGrade },
      uImpactPulse: { value: this.impactPulse }, uImpactKickDir: { value: this.impactKickDir },
      lift: { value: new Vector3() }, gain: { value: new Vector3(1, 1, 1) },
      shadowTint: { value: new Color() }, highlightTint: { value: new Color() },
      fogColor: { value: new Color() }, pitFogColor: { value: new Color() }, fogDensity: { value: 0 }, fogHeight: { value: 1 },
    });
    // All variants read the very same uniform objects, including resized
    // targets and mood changes. Low needs only the general program.
    let combatComposite: ShaderMaterial | undefined, grade: PostResources['grade'];
    if (this.tier === 'high') {
      const target = new WebGL3DRenderTarget(GRADE_SIZE, GRADE_SIZE, 2 * GRADE_SIZE, {
        type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false,
      });
      target.texture.name = 'Containment combat grade';
      const slice = this.material(gradeSliceFragment, { ...composite.uniforms, layer: { value: 0 } });
      combatComposite = this.material(combatFragment, composite.uniforms);
      const lookup = this.material('#define COMBAT_GRADE\n' + combatFragment, {
        ...composite.uniforms, tGrade: { value: target.texture },
      });
      grade = { target, slice, composite: lookup, key: '' };
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
    geometry.setAttribute('uv', new Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
    const triangle = new Mesh(geometry, composite);
    triangle.frustumCulled = false;
    const screenScene = new Scene();
    screenScene.add(triangle);
    this.resources = {
      releaseActorDepth: this.tier === 'high' ? prepareActorDepth(scene, this.renderer) : undefined,
      scene, present, antialias, ao, aoDenoised, gtao, bloomDown, bloomUp, distortion, occlusion, extract, downsample, upsample, distort, composite, combatComposite, grade,
      geometry, triangle, screenScene, screenCamera: new OrthographicCamera(-1, 1, 1, -1, 0, 1),
    };
    this.applyMood(composite);
    this.resizeResources();
    return this.resources;
  }

  private target(width: number, height: number, depth = false): WebGLRenderTarget {
    const target = new WebGLRenderTarget(width, height, {
      type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter,
      depthBuffer: depth, stencilBuffer: depth, count: depth ? 2 : 1,
    });
    target.texture.name = depth ? 'Containment HDR scene' : 'Containment post';
    // Scene alpha is never sampled; RGB11/11/10 preserves positive HDR while
    // halving main color storage/bandwidth. AO remains full RGBA16F.
    if (depth) { target.texture.type=UnsignedInt101111Type;target.texture.format=RGBFormat;target.textures[1].name = 'Containment geometry normal + identity'; target.textures[1].type=UnsignedByteType; target.textures[1].minFilter = target.textures[1].magFilter = NearestFilter; }
    if (depth) {
      target.depthTexture = new DepthTexture(width, height, UnsignedInt248Type);
      target.depthTexture.format = DepthStencilFormat;
      target.samples = 0; // Post AA avoids HDR multisample color/depth resolves.
    }
    return target;
  }

  private material(fragmentShader: string, uniforms: ShaderMaterial['uniforms']): ShaderMaterial {
    return new ShaderMaterial({
      vertexShader: screenVertex, fragmentShader, uniforms,
      depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false,
    });
  }

  private resizeResources(): void {
    const r = this.resources;
    if (!r) return;
    const scale = this.adaptive.scale;
    const width = Math.max(1, Math.round(this.width * scale));
    const height = Math.max(1, Math.round(this.height * scale));
    r.scene.setSize(width, height);
    r.present.setSize(width,height);r.antialias.uniforms.resolution.value.set(1/width,1/height);
    const quarterWidth = this.tier==='low'?1:Math.max(1, Math.ceil(width / 4));
    const quarterHeight = this.tier==='low'?1:Math.max(1, Math.ceil(height / 4));
    r.ao.setSize(quarterWidth, quarterHeight);
    r.aoDenoised.setSize(quarterWidth, quarterHeight);
    r.gtao.setSize(quarterWidth, quarterHeight);
    let bw = quarterWidth;
    let bh = quarterHeight;
    for (let i = 0; i < r.bloomDown.length; i++) {
      r.bloomDown[i].setSize(bw, bh);
      if (i < r.bloomUp.length) r.bloomUp[i].setSize(bw, bh);
      bw = this.tier==='low'?1:Math.max(1, Math.ceil(bw / 2));
      bh = this.tier==='low'?1:Math.max(1, Math.ceil(bh / 2));
    }
    r.distortion.setSize(quarterWidth, quarterHeight);
    r.occlusion.uniforms.invSize.value.set(1 / width, 1 / height);
    r.composite.uniforms.invSize.value.set(1 / width, 1 / height);
    r.composite.uniforms.inkPixel.value.set(1 / width, 1 / height);
  }

  private applyMood(material: ShaderMaterial): void {
    const u = material.uniforms;
    const grade = this.mood.grade;
    // Calibrate ACES Filmic exposure, saturation, contrast, and shadow toe so warm highlights
    // roll smoothly without crushing dark teal/steel details.
    const aces = !this.agx;
    const exposure = aces ? grade.exposure * 1.005 : grade.exposure;
    const saturation = aces ? grade.saturation * 0.96 : grade.saturation;
    const contrast = aces ? grade.contrast * 0.955 : grade.contrast;
    // Lift, gain and flashes are applied before the lookup. Rooms that
    // differ only in those inputs can share the prepared volume.
    const volume = this.resources?.grade;
    if (volume) volume.key = [aces ? 'aces' : 'agx', exposure, saturation, contrast, grade.shadowTint, grade.highlightTint].join(',');
    u.toneMappingExposure.value = exposure;
    u.saturation.value = saturation;
    u.contrast.value = contrast;
    if (aces) {
      u.lift.value.set(grade.lift[0] + 0.0018, grade.lift[1] + 0.0024, grade.lift[2] + 0.0030);
    } else {
      u.lift.value.fromArray(grade.lift);
    }
    u.gain.value.fromArray(grade.gain);
    u.shadowTint.value.setHex(grade.shadowTint);
    u.highlightTint.value.setHex(grade.highlightTint);
    u.fogColor.value.setHex(this.mood.fog.color);
    // Air in a deep cut takes its colour from the unlit hull. Using the
    // overhead haze all the way down flattened the lower tiers into grey.
    const bottom = u.pitFogColor.value.copy(u.fogColor.value).multiplyScalar(.66);
    if (this.subdeckColor !== undefined) bottom.lerp(new Color(this.subdeckColor), .85);
    u.fogDensity.value = this.mood.fog.density;
    u.fogHeight.value = this.mood.fog.height;
  }

  private releaseResources(): void {
    this.softParticleBinding?.receive(null);this.softDepth.invalidate();
    const r = this.resources;
    if (!r) return;
    r.releaseActorDepth?.();
    for (const target of [r.scene, r.present, r.ao, r.aoDenoised, ...r.bloomDown, ...r.bloomUp, r.distortion]) target.dispose();
    r.gtao.dispose();
    r.combatComposite?.dispose();
    r.grade?.target.dispose();
    r.grade?.slice.dispose();
    r.grade?.composite.dispose();
    for (const material of [r.occlusion, r.extract, r.downsample, r.upsample, r.distort, r.composite, r.antialias]) material.dispose();
    r.geometry.dispose();
    r.screenScene.clear();
    this.resources = undefined;
  }
}

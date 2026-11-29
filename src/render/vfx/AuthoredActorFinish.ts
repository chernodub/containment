import { ShaderChunk, Vector2, Vector4, type IUniform, type MeshStandardMaterial } from 'three';

/**
 * ART50 "lit ink": the authored actors (marine, every Lacuna creature, Matron, pod) share the
 * world's drawing language. Each light breaks across an actor in three broad values (shadow,
 * half, lit) with short soft terminators, the same structure GraphicSurface gives the deck and
 * architecture. Room lights set an actor's value, not its identity: only a small share of a
 * light's hue reaches the authored albedo, so the ceramic marine and the petrol/wine/ivory
 * brood read the same in every room.
 *
 * x: strength of the shared response (0 reproduces the plain authored PBR finish exactly).
 * y: share of light hue kept on actor albedo.
 * z: specular chroma kept (specular takes the light's value, little of its colour).
 * w: value of the shadow plateau.
 * Uniform only: changing it never compiles a program.
 */
export const ACTOR_LIT_INK = { value: new Vector4(1, .22, .3, .16) };
/** Creature response relative to the marine: x lit-plateau gain of the dark shell and tissue,
 * y direct specular, z reflected specular, w albedo chroma gain. Bright hard points (ivory,
 * bone) keep the marine's full response, so they read above the shell. */
export const ACTOR_LIT_INK_HOSTILE = { value: new Vector4(.40, .3, .15, 1.25) };
/** x: least albedo value the overhead fill sees, in the surface's own hue: near-black chitin
 * still turns a dim plane toward the camera.
 * y: creature shadow plateau relative to the marine's, so a crowd keeps dark side planes. */
export const ACTOR_LIT_INK_SURFACE = { value: new Vector2(.05, .4) };
/** Neutral overhead fill seen from the game camera: x marine, y creature, z top band edge, w side value.
 * Outside a light pool, backs, heads and limbs keep a top plane instead of a black silhouette. */
export const ACTOR_LIT_INK_FILL = { value: new Vector4(.5, .45, .55, .12) };
/** Thin cool edge on the silhouette side that faces the room key (upper left of the screen):
 * rgb colour, w strength for creatures (the marine takes half). In deep shadow a head and
 * leading forelimb keep a facing direction. */
export const ACTOR_LIT_INK_EDGE = { value: new Vector4(.55, .68, .78, .16) };

const litInkDeclarations = /* glsl */ `
uniform vec4 actorLitInk;
uniform vec4 actorLitInkHostile;
uniform vec4 actorLitInkFill;
uniform vec2 actorLitInkSurface;
uniform vec4 actorLitInkEdge;
uniform float actorInkFriendly;
// Three plateaus with narrow, stable transitions: a hard posterise would crawl on moving limbs.
float actorInkRamp(float nl,vec3 albedo){
  // The marine's ceramic keeps a readable shadow plane; creatures carry darker masses
  // with their ivory and bone hard points lit at full value.
  float shadow=actorLitInk.w*mix(actorLitInkSurface.y,1.25,actorInkFriendly);
  float hardPoint=smoothstep(.16,.42,dot(albedo,vec3(.2126,.7152,.0722)));
  float lit=mix(mix(actorLitInkHostile.x,1.,hardPoint),1.,actorInkFriendly);
  return shadow+(.56*lit-shadow)*smoothstep(.06,.20,nl)+.44*lit*smoothstep(.50,.64,nl);
}
`;

const litInkDirect = ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution );',
  `vec3 actorInkIrradiance = mix(irradiance, directLight.color * actorInkRamp(dotNL, material.diffuseContribution), actorLitInk.x);
  reflectedLight.directDiffuse += actorInkIrradiance * BRDF_Lambert( material.diffuseContribution );`,
);

const litInkIdentity = /* glsl */ `
if(actorLitInk.x>0.){
  const vec3 inkLuma=vec3(.2126,.7152,.0722);
  vec3 inkAlbedo=max(material.diffuseContribution,vec3(1e-4));
  float inkAlbedoLuma=max(1e-4,dot(inkAlbedo,inkLuma));
  // Creature identity colours (petrol, wine, amber) survive the filmic shoulder.
  inkAlbedo=max(mix(vec3(inkAlbedoLuma),inkAlbedo,mix(actorLitInkHostile.w,1.,actorInkFriendly)),vec3(1e-4));
  vec3 inkDirect=reflectedLight.directDiffuse,inkIndirect=reflectedLight.indirectDiffuse,inkSpecular=reflectedLight.directSpecular;
  reflectedLight.directDiffuse=mix(inkDirect,mix(inkAlbedo*dot(inkDirect,inkLuma)/inkAlbedoLuma,inkDirect,actorLitInk.y),actorLitInk.x);
  reflectedLight.indirectDiffuse=mix(inkIndirect,mix(inkAlbedo*dot(inkIndirect,inkLuma)/inkAlbedoLuma,inkIndirect,actorLitInk.y),actorLitInk.x);
  float inkDirectSpecular=mix(actorLitInkHostile.y,1.,actorInkFriendly);
  float inkReflectedSpecular=mix(actorLitInkHostile.z,1.,actorInkFriendly);
  reflectedLight.directSpecular=mix(inkSpecular,mix(vec3(dot(inkSpecular,inkLuma)),inkSpecular,actorLitInk.z)*inkDirectSpecular,actorLitInk.x);
  reflectedLight.indirectSpecular*=mix(1.,inkReflectedSpecular,actorLitInk.x);
  float inkUp=dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));
  float inkTop=mix(actorLitInkFill.w,1.,smoothstep(actorLitInkFill.z-.08,actorLitInkFill.z+.08,inkUp))*smoothstep(-.35,-.05,inkUp);
  // Near-black chitin and joints still turn a dim plane toward the camera, so the head, back
  // and limb segments separate from the deck without lifting the identity colours.
  vec3 inkFillAlbedo=max(inkAlbedo,inkAlbedo/inkAlbedoLuma*actorLitInkSurface.x);
  reflectedLight.indirectDiffuse+=inkFillAlbedo*inkTop*mix(actorLitInkFill.y,actorLitInkFill.x,actorInkFriendly)*actorLitInk.x;
  float inkRim=pow(1.-saturate(dot(normal,geometryViewDir)),3.);
  float inkKeySide=smoothstep(.15,.65,dot(normalize(normal.xy+vec2(1e-4)),vec2(-.5,.866)));
  reflectedLight.indirectSpecular+=actorLitInkEdge.rgb*inkRim*inkKeySide*actorLitInkEdge.w*mix(1.,.5,actorInkFriendly)*actorLitInk.x;
}
#include <aomap_fragment>`;

/** Keep glTF base colour, roughness, metallic response and normal maps.
 * Gameplay feedback is layered over the lit skin in the same opaque draw. */
export function patchAuthoredActorFinish(material: MeshStandardMaterial, uniforms: Record<string, IUniform>) {
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.defines = {...material.defines, AUTHORED_ACTOR_FINISH: 1};
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, {actorInkFriendly: {value: 0}}, uniforms, {actorLitInk: ACTOR_LIT_INK, actorLitInkHostile: ACTOR_LIT_INK_HOSTILE, actorLitInkFill: ACTOR_LIT_INK_FILL, actorLitInkSurface: ACTOR_LIT_INK_SURFACE, actorLitInkEdge: ACTOR_LIT_INK_EDGE});
    shader.vertexShader = 'varying vec3 finishPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nfinishPosition = position;');
    shader.fragmentShader = litInkDeclarations + `
      uniform float actorStageLight;
      uniform float actorFlash;
      uniform float actorFlashIntensity;
      uniform float broodRelease;
      uniform float actorReveal;
      uniform float actorDissolve;
      uniform float actorCamouflage;
      uniform float actorColdState;
      uniform vec4 actorStrikeLight;
      uniform vec4 actorContact;
      varying vec3 finishPosition;
    ` + shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', litInkDirect)
      .replace('#include <aomap_fragment>', litInkIdentity)
      .replace('#include <opaque_fragment>', `
      if (actorDissolve > 0.) {
        vec3 cell = floor(finishPosition * 35.);
        float ash = fract(sin(dot(cell, vec3(12.9898, 78.233, 31.47))) * 43758.5453);
        if (ash < actorDissolve) discard;
      }
      float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
      if (actorColdState > .5) {
        float frost = actorColdState > 1.5 ? .55 : .22;
        float light = dot(outgoingLight, vec3(.2126,.7152,.0722));
        outgoingLight = mix(outgoingLight, vec3(.42,.72,.83) * (light + .06 + .20 * rim), frost);
      }
      outgoingLight *= actorStageLight * actorCamouflage;
      outgoingLight += vec3(.64, .79, 1.) * actorReveal * rim * .32;
      outgoingLight += vec3(.95, .57, .24) * actorFlash * actorFlashIntensity * (.12 + .40 * rim);
      if (actorContact.y + actorContact.z > 0.) {
        vec3 tint = actorContact.x < 1.5 ? vec3(.27,.66,.90) : actorContact.x < 2.5 ?
          vec3(.92,.27,.05) : actorContact.x < 3.5 ? vec3(.49,.23,.81) : vec3(.79,.50,.19);
        outgoingLight += tint * (.07 + rim) * max(actorContact.y, actorContact.z) * actorFlashIntensity;
      }
      if (broodRelease > 0.) {
        // The brood membrane is amethyst in both vertex and atlas finishes.
        float sac = smoothstep(.012, .07, min(diffuseColor.r, diffuseColor.b) - diffuseColor.g);
        outgoingLight += sac * broodRelease * vec3(.40,.085,.20) * (.5 + rim) * actorFlashIntensity;
      }
      if (actorStrikeLight.w > 0.) {
        vec3 socket = (viewMatrix * vec4(actorStrikeLight.xyz, 1.)).xyz;
        outgoingLight += vec3(.85,.36,.10) * actorStrikeLight.w *
          (1. - smoothstep(.06, .26, distance(-vViewPosition, socket)));
      }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key + ':authored-actor-finish:lit-ink-1';
}

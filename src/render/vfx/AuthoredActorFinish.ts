import { woundFinish } from '../damage/WoundFinish';
import type { IUniform, MeshStandardMaterial } from 'three';
import { skinActorVertices } from '../ActorSkinning';
import { registerActorDepth } from '../post/ActorDepth';

/** Briefly catch the incoming light on the struck side of the posed shell.
 * The glancing edge reads even when the shot travels away from the camera. */
export const WEAPON_HIT_LIGHT = /* glsl */ `
if (weaponHit.z > 0.) {
  vec3 incoming = mat3(viewMatrix) * vec3(weaponHit.x, .58, weaponHit.y);
  float facing = smoothstep(-.16, .86, dot(normal, incoming));
  float edge = 1. - saturate(dot(normal, normalize(vViewPosition)));
  vec3 paint = mix(vec3(1., .50, .20), vec3(.32, .78, 1.), weaponHit.w);
  outgoingLight += paint * (.07 + facing * (.48 + .62 * edge)) * weaponHit.z * actorFlashIntensity;
}`;

/** Keep glTF base colour, roughness, metallic response and normal maps.
 * Gameplay feedback is layered over the lit skin in the same opaque draw. */
export function patchAuthoredActorFinish(material: MeshStandardMaterial, uniforms: Record<string, IUniform>) {
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  registerActorDepth(material, uniforms.actorDissolve);
  // Keep the legacy single-region palette for the pod. Suits and articulated
  // brood use their per-face IDs for ink on both mesh levels.
  material.defines = {...material.defines, [material.userData.anatomicalRegions
    ? 'AUTHORED_ACTOR_REGIONS' : 'AUTHORED_ACTOR_FINISH']: 1};

  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'invariant gl_Position;\nvarying vec3 finishPosition;\n' + skinActorVertices(shader.vertexShader)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfinishPosition = position;');
    shader.fragmentShader = `
      ${uniforms.broodWounds ? 'uniform vec4 woundSite, broodWounds;' : ''}
      uniform float actorStageLight;
      uniform float actorFlash;
      uniform float actorFlashIntensity;
      uniform vec4 weaponHit;
      uniform float broodRelease;
      uniform float actorReveal;
      uniform float actorDissolve;
      uniform float actorCamouflage;
      uniform float actorColdState;
      uniform vec4 actorStrikeLight;
      uniform vec4 actorContact;
      varying vec3 finishPosition;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      if (actorDissolve > 0.) {
        vec3 cell = floor(finishPosition * 35.);
        float ash = fract(sin(dot(cell, vec3(12.9898, 78.233, 31.47))) * 43758.5453);
        if (ash < actorDissolve) discard;
      }
      float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
      ${uniforms.broodWounds ? woundFinish : ''}
      if (actorColdState > .5) {
        float frost = actorColdState > 1.5 ? .55 : .22;
        float light = dot(outgoingLight, vec3(.2126,.7152,.0722));
        outgoingLight = mix(outgoingLight, vec3(.42,.72,.83) * (light + .06 + .20 * rim), frost);
      }
      outgoingLight *= actorStageLight * actorCamouflage;
      outgoingLight += vec3(.64, .79, 1.) * actorReveal * rim * .32;
      outgoingLight += vec3(.95, .57, .24) * actorFlash * actorFlashIntensity * (.12 + .40 * rim);
      ${WEAPON_HIT_LIGHT}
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
  material.customProgramCacheKey = () => key + (uniforms.broodWounds ? ':brood-wounds-v1' : ':authored-actor-finish-v3');
}

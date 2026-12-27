import { woundFinish } from '../damage/WoundFinish';
import type { IUniform, MeshStandardMaterial } from 'three';
import { actorPose, actorPoseShader, skinActorVertices, supportsActorPose } from '../ActorSkinning';
import { registerActorDepth } from '../post/ActorDepth';

/** Stage 1: warm sculpted highlight calibrated strictly below the 1.35 bloom threshold
 * (capped at 0.65 linear) so rapid automatic fire reads crisp without strobing. */
export const ACTOR_FLASH_LIGHT = /* glsl */ `
if (actorFlash > 0.) {
  vec3 flashN = normalize(normal);
  vec3 flashV = normalize(vViewPosition);
  float rimFlash = pow(max(0.0, 1.0 - abs(dot(flashN, flashV))), 2.1);
  float luma = clamp(dot(outgoingLight, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
  if (weaponHit.z > 0.) {
    vec3 ivoryCore = vec3(1., .92, .78);
    float coreMask = smoothstep(.08, .85, actorFlash);
    vec3 hitDir = normalize(mat3(viewMatrix) * vec3(weaponHit.x, .54, weaponHit.y));
    float entryHemi = smoothstep(-.22, .85, dot(flashN, hitDir));
    // Dark crevices stay sculpted; lit plates and entry face warm gently.
    float baseFill = (0.10 + 0.28 * luma) * (0.55 + 0.45 * entryHemi);
    float innerGain = mix(.45, .72, clamp(actorFlash, 0., 1.));
    float rimGain = mix(.55, .85, clamp(actorFlash, 0., 1.)) * (.68 + .32 * entryHemi);
    float flashEnergy = min((baseFill * innerGain + rimFlash * 0.55 * rimGain) * coreMask, 0.65);
    outgoingLight *= 1.0 + coreMask * 0.18 * actorFlashIntensity * entryHemi;
    outgoingLight += ivoryCore * flashEnergy * actorFlashIntensity;
  } else {
    outgoingLight += vec3(.92, .56, .26) * clamp(actorFlash, 0., 1.) * actorFlashIntensity * (.08 + .26 * rimFlash);
  }
}`;

/** Stage 2: subtle directional color-tinted rim/flank decay across the posed shell
 * (capped at 0.55 linear, strictly below bloom). Mode: 0 flesh (warm amber),
 * 1 armor/plate-break (cyan), 2 crit/precision/exposed (gold). */
export function weaponHitLight(hasWoundSite: boolean): string {
  return /* glsl */ `
if (weaponHit.z > 0.) {
  vec3 hitN = normalize(normal);
  vec3 hitV = normalize(vViewPosition);
  vec3 incoming = normalize(mat3(viewMatrix) * vec3(weaponHit.x, .58, weaponHit.y));
  float facing = smoothstep(-.18, .86, dot(hitN, incoming));
  float edge = pow(max(0.0, 1.0 - abs(dot(hitN, hitV))), 2.1);
  float luma = clamp(dot(outgoingLight, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
  vec3 paint = weaponHit.w > 1.5 ? vec3(1., .80, .30)
    : weaponHit.w > .5 ? vec3(.42, .86, 1.)
    : vec3(1., .54, .24);
  float stage1Mask = smoothstep(.35, .95, actorFlash);
  float stage2Gain = mix(1., .42, stage1Mask);
  float siteBias = ${hasWoundSite
    ? 'woundSite.w > 0. ? mix(1., 1.25, 1. - smoothstep(0., max(.35, woundSite.w * 2.2), distance(finishPosition, woundSite.xyz))) : mix(1., 1.25, smoothstep(.35, .92, facing))'
    : 'mix(1., 1.25, smoothstep(.35, .92, facing))'};
  float sculpted = (0.08 + 0.24 * luma) * (0.48 + 0.52 * facing) + facing * (.20 + 0.42 * edge) + edge * 0.22;
  outgoingLight += paint * min(sculpted * weaponHit.z * siteBias * stage2Gain, 0.55) * actorFlashIntensity;
}`;
}

export const WEAPON_HIT_LIGHT = weaponHitLight(false);

/** A grazing key travels across the posed plates. The fine break-up is locked
 * to bind space so the bright seams bend with the limbs. Contact.w carries
 * pose progress here and the incoming bearing during a power accent. */
export function elementalContactLight(position: 'finishPosition' | 'actorPosition') {
  return /* glsl */ `
    float phase = actorContact.w;
    vec3 n = normalize(normal);
    float edge = 1. - abs(dot(n, normalize(vViewPosition)));
    vec3 key = normalize(vec3(1.25 - 2.8 * phase, .46 + .7 * phase, .30));
    float grazing = smoothstep(.02, .87, dot(key, n));
    float vein = dot(${position},vec3(3.17, 2.26, -1.84));
    float fold = dot(${position},vec3(-.84, 5.38, 4.17));
    float crest = sin(vein + .69 * sin(fold + 1.7 * phase) - phase * 7.6);
    float ridge = smoothstep(.41, .96, crest);
    float filament = smoothstep(.922, .998, crest);
    float rimKey = smoothstep(.19, .84, edge) * (.32 + .68 * grazing);
    vec3 ink = actorContact.x < 1.5 ? vec3(.16,.71,1.) : actorContact.x < 2.5
      ? vec3(1.,.247,.044) : actorContact.x < 3.5 ? vec3(.42,.17,.98) : vec3(.94,.57,.17);
    float seam = filament * (.12 + .20 * grazing + .68 * rimKey);
    float paint = smoothstep(.002,.021,dot(outgoingLight,vec3(.30,.59,.11)));
    vec3 reflection = ink * (rimKey * (.43 + .29 * ridge) + .17 * grazing * ridge)
                    + mix(ink,vec3(1.),.61) * seam * paint;
    outgoingLight += reflection * actorContact.y * actorFlashIntensity * actorCamouflage * (1.-actorDissolve);
  `;
}

/** Spotter Sight reflects off the live shell. One soft key rolls along the
 * shoulder, with a much narrower reflection on the opposing cutting edges.
 * The light direction arrives precomputed, shared across every skin mesh. */
export const SPOTTER_LIGHT = /* glsl */ `
if (spotterLight.z > 0.) {
  vec3 shell = normalize(normal);
  float facing = abs(dot(shell, normalize(vViewPosition)));
  float edge = 1. - smoothstep(.13, .57, facing);
  float key = dot(shell.xy, spotterLight.xy);
  float wash = smoothstep(.23, .95, key);
  float glint = smoothstep(.67, .93, abs(key)) * edge;
  vec3 pearl = mix(vec3(.016,.86,.54), vec3(.56,1.15,.99), glint);
  outgoingLight += pearl * spotterLight.z * actorCamouflage * (1.-actorDissolve)
    * (.065 * wash + edge * (.29 + .5 * wash) + .47 * glint);
}`;

/** Keep glTF base colour, roughness, metallic response and normal maps.
 * Gameplay feedback is layered over the lit skin in the same opaque draw. */
export function patchAuthoredActorFinish(material: MeshStandardMaterial, uniforms: Record<string, IUniform>) {
  const marine = !!uniforms.suitRanks;
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const pose = actorPose(material);
  registerActorDepth(material, uniforms.actorDissolve);
  // Keep the legacy single-region palette for the pod. Suits and articulated
  // brood use their per-face IDs for ink on both mesh levels.
  material.defines = {...material.defines, [material.userData.anatomicalRegions
    ? 'AUTHORED_ACTOR_REGIONS' : 'AUTHORED_ACTOR_FINISH']: 1};

  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    if (pose && supportsActorPose(renderer)) {
      shader.uniforms.actorPose = {value: pose};
      shader.vertexShader = shader.vertexShader.replace('#include <skinning_pars_vertex>', actorPoseShader);
    }
    shader.vertexShader = 'invariant gl_Position;\nvarying vec3 finishPosition;\n' + skinActorVertices(shader.vertexShader)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfinishPosition = position;');
    if (marine) {
      // Share the baked, triangle-constant region with GeometryBuffer. Both
      // detail levels carry the same shoulder mask and Z-up bind coordinates.
      shader.vertexShader = 'attribute float actorRegion, marinePaint; varying float vActorRegion; varying float suitPaint;\n'
        + shader.vertexShader.replace('finishPosition = position;', 'finishPosition = position; vActorRegion = actorRegion; suitPaint = marinePaint;');
      shader.fragmentShader = suitUniforms + shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n' + suitEnamel);
    }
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
      ${marine ? '' : 'uniform vec3 spotterLight;'}
      varying vec3 finishPosition;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      if (actorDissolve > 0.) {
        vec3 cell = floor(finishPosition * 35.);
        float ash = fract(sin(dot(cell, vec3(12.9898, 78.233, 31.47))) * 43758.5453);
        if (ash < actorDissolve) discard;
      }
      ${marine ? 'outgoingLight += suitLights;' : ''}
      float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
      // Subtle directional Fresnel catchlight separates hero & brood silhouettes under ACES Filmic.
      float rimKeyBias = smoothstep(-0.25, 0.85, dot(normalize(normal), normalize(vec3(-0.45, 0.62, 0.64))));
      outgoingLight += ${marine ? 'vec3(0.72, 0.86, 1.0) * rim * (0.028 + 0.055 * rimKeyBias)' : 'vec3(0.48, 0.68, 0.82) * rim * (0.022 + 0.050 * rimKeyBias)'} * actorStageLight * actorCamouflage;
      ${uniforms.broodWounds ? woundFinish : ''}
      if (actorColdState > .5) {
        float frost = actorColdState > 1.5 ? .55 : .22;
        float light = dot(outgoingLight, vec3(.2126,.7152,.0722));
        outgoingLight = mix(outgoingLight, vec3(.42,.72,.83) * (light + .06 + .20 * rim), frost);
      }
      outgoingLight *= actorStageLight * actorCamouflage;
      ${marine ? 'outgoingLight += vec3(.64, .79, 1.) * actorReveal * rim * .32;' : `if (actorReveal > 0.) {
        float grazing = 1. - saturate(dot(normal, normalize(vViewPosition)));
        outgoingLight += (vec3(.57,.74,.92) * grazing * (.045 + .16 * grazing) + diffuseColor.rgb * .14) * actorReveal;
      }`}
      ${marine ? '' : SPOTTER_LIGHT}
      ${ACTOR_FLASH_LIGHT}
      ${weaponHitLight(!!uniforms.broodWounds)}
      ${marine ? '' : `if (actorContact.z == 0. && actorContact.w > 0. && actorContact.y > 0.) {
        ${elementalContactLight('finishPosition')}
      } else`} if (actorContact.y + actorContact.z > 0.) {
        vec3 tint = actorContact.x < 1.5 ? vec3(.27,.66,.90) : actorContact.x < 2.5 ?
          vec3(1.,.68,.18) : actorContact.x < 3.5 ? vec3(.49,.23,.81) : vec3(.79,.50,.19);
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
  const finish = marine ? ':marine-enamel-v1' : uniforms.broodWounds ? ':brood-wounds-v4' : ':authored-actor-finish-v6';
  material.customProgramCacheKey = () => key + (pose ? ':uniform-pose' : '') + finish;
}

const suitUniforms = /* glsl */ `
uniform vec3 suitLeft, suitRight;
uniform vec4 suitRanks; // left and right Division counts, Logistics, Overdrive charge
varying float vActorRegion;
varying float suitPaint;
`;

const suitEnamel = /* glsl */ `
vec3 suitLights = vec3(0.);
if (suitRanks.x + suitRanks.z > 0.) {
  vec3 p = finishPosition;
  float side = step(0., p.y);
  vec3 enamel = mix(suitLeft, suitRight, side);
  float count = mix(suitRanks.x, suitRanks.y, side);
  float resonance = step(3., count), deep = step(5., count);
  float region = floor(vActorRegion + .5);
  float mask = suitPaint;
  float width = abs(p.y);
  if (region == 2.) {
    // Split the crown along its centre seam. Leave the smoked visor clear.
    float crown = smoothstep(13.13,13.30,p.z);
    float stripe = width - .22 * p.x;
    float outer = .55 + .22 * resonance + .20 * deep;
    mask = crown * smoothstep(.02,.11,width) * (1.-smoothstep(outer,outer+.09,stripe));
    float trim = 1.-smoothstep(.045,.11,abs(stripe-outer-.14));
    suitLights += crown * trim * enamel * (.12 + .8 * suitRanks.w);
  } else if (region == 8.) {
    // Dorsal cells. A brighter cap follows the meter without a time pulse.
    mask = smoothstep(.39,.60,width) * .78;
    suitLights += enamel * mask * smoothstep(10.65,11.06,p.z) * (.10 + .62 * suitRanks.w);
  } else if (region == 3. || region == 4.) {
    // Wrap the gauntlet at Resonance. Mint-ivory cuffs mark Logistics support; 3+ lifts cuff trim cleanly.
    mask = resonance * smoothstep(7.85,8.0,p.z) * (1.-smoothstep(9.14,9.25,p.z));
    if (suitRanks.z > 0. && abs(p.z-8.06) < .20) {
      float logRes = step(3., suitRanks.z);
      enamel = mix(vec3(.64,.95,.9), vec3(.29,1.,.81), logRes);
      mask = 1.;
      suitLights += logRes * vec3(.29,1.,.81) * .26;
    }
  } else if (region == 5.) {
    mask = deep * smoothstep(2.83,2.95,p.z) * (1.-smoothstep(4.18,4.32,p.z));
  }
  // Retain seams, atlas wear and directional light on the ceramic.
  float value = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
  diffuseColor.rgb = mix(diffuseColor.rgb, enamel * (.22 + .85 * value), mask);
  suitLights += enamel * mask * (.085 + .07 * resonance + .14 * deep);
}
`;

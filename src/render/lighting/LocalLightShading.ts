import {roomPracticalBounds,roomPracticalMap} from './BakedRoomPracticals';
import {arenaReceiver,arenaReceiverColor,arenaDeckResponse} from './ArenaKey';
import { castColors, castFields } from './CastPulse';
import { Color, type IUniform, MeshStandardMaterial, ShaderChunk, Vector4 } from 'three';
import { MARINE_FLOOR_GLOW, MARINE_FLOOR_GLOW_COLOR, ROOM_VALUE_EXIT, ROOM_VALUE_FIELD, ROOM_LANDMARK, ROOM_LANDMARK_COLOR, ROOM_LANDMARK_GAINS, ROOM_LANDMARK_TRIM } from './RoomValueStandard';

const blackout={value:0};
export function setRoomBlackout(enabled:boolean){blackout.value=enabled?1:0;}
/** How much of the key light still reaches characters and loose items where a map keeps its deck in shadow. */
const keyFloor={value:0};
export function setRoomKeyFloor(value:number){keyFloor.value=value;}

export const LOCAL_LIGHT_CACHE_SUFFIX = ':local-light-rejection-v28-ibl-unlock';
/** SURFACE22: x = painted detail (panels, landmark trim) on High; Low keeps top planes and dark base. */
const surfacePaint={value:new Vector4(1,0,0,0)};
export function setSurfacePaintDiagnostic(enabled:boolean):void{surfacePaint.value.y=enabled?0:1;}
export function setSurfacePaintDetail(high:boolean):void{surfacePaint.value.x=high?1:0;}
const installed = new WeakSet<MeshStandardMaterial>();
const environmentGains = new WeakMap<MeshStandardMaterial, {value:number}>();
const practicalShadowFills = new WeakMap<MeshStandardMaterial, {value:number}>();
const shadowReadability = new WeakMap<MeshStandardMaterial, {value:number}>();
const roomValues = new WeakMap<MeshStandardMaterial, {value:Vector4}>();
const roomTints = new WeakMap<MeshStandardMaterial, {value:Color}>();
function valueUniforms(material: MeshStandardMaterial){
  let value=roomValues.get(material),tint=roomTints.get(material);
  if(!value){value={value:new Vector4(1,1,0,1)};roomValues.set(material,value);}
  if(!tint){tint={value:new Color(1,1,1)};roomTints.set(material,tint);}
  return {value,tint};
}
/** LIGHT13: final value, saturation, colour-identity tint and marine-glow gain of a lit
 * room surface. Uniform-only; (1,1,white,0) is exactly the previous response. */
export function setRoomValue(material: MeshStandardMaterial, value=1, saturation=1, tint=0xffffff, marineGlow=0, perimeter=1): void {
  const u=valueUniforms(material);u.value.value.set(value,saturation,marineGlow,perimeter);u.tint.value.setHex(tint);
}
const reflectionLighting = ShaderChunk.lights_fragment_maps
  // The deck samples this atlas in room coordinates. Its stock UV lookup
  // has zero gain, while ordinary light maps still use Three's full path.
  .replace('#ifdef USE_LIGHTMAP', '#if defined(USE_LIGHTMAP) && !defined(E10_TILED_DECK)')
  .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'iblIrradiance += roomDiffuseEnvironmentGain * getIBLIrradiance( geometryNormal );')
  .replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix(1.0,mix(1.0,mix(0.32,0.78,material.metalness),smoothstep(0.22,0.85,material.roughness)),1.0-roomDiffuseEnvironmentGain);');
const sharedKeyOcclusion = /* glsl */ `
// Artistic shared-key occlusion for the four fixed practical slots. This is
// deliberately not a per-fixture visibility test or another shadow atlas.
float roomKeyOcclusion = 1.0;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( RE_Direct )
  if ( receiveShadow ) {
    DirectionalLightShadow roomKeyShadow = directionalLightShadows[ 0 ];
    roomKeyOcclusion = getShadow( directionalShadowMap[ 0 ], roomKeyShadow.shadowMapSize,
      roomKeyShadow.shadowIntensity, roomKeyShadow.shadowBias, roomKeyShadow.shadowRadius,
      vDirectionalShadowCoord[ 0 ] );
    if ( !( roomKeyOcclusion >= 0.0 && roomKeyOcclusion <= 1.0 ) ) roomKeyOcclusion = 1.0;
    // Surfaces a map lights itself have a full fill and take its shadows as they are.
    if ( roomPracticalShadowFill < .5 ) roomKeyOcclusion = max( roomKeyOcclusion, roomKeyFloor );
  }
#endif
`;
const practicalOcclusion = /* glsl */ `
  // Practical fixtures represent broad diffusers, not mathematical pin lights.
  // Bound near-field irradiance so nearby machine roofs retain their finish.
  directLight.color *= min( 1.0, dot( pointLight.position - geometryPosition, pointLight.position - geometryPosition ) / roomPracticalNearField );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    directLight.color *= mix( roomPracticalShadowFill, 1.0, roomKeyOcclusion );
  #endif
`;
const directionalShadowExpression = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
// Three computes the full specular BRDF even when range attenuation is exactly
// zero. Coherent local-light rejection preserves its result outside each pool.
const localLights = ShaderChunk.lights_fragment_begin
  .replace('IncidentLight directLight;', `IncidentLight directLight;\n${sharedKeyOcclusion}`)
  .replace('getPointLightInfo( pointLight, geometryPosition, directLight );',
    `// Three's attenuation is zero beyond the cutoff. Keep a rounding margin
    // at its boundary and preserve unbounded lights (distance == 0).
    if ( pointLight.color == vec3( 0.0 ) || ( pointLight.distance > 0.0 &&
      dot( pointLight.position - geometryPosition, pointLight.position - geometryPosition )
        > pointLight.distance * pointLight.distance * 1.0001 ) ) {
      directLight.color = vec3( 0.0 );
      directLight.visible = false;
    } else {
      getPointLightInfo( pointLight, geometryPosition, directLight );
      #if UNROLLED_LOOP_INDEX < 4
        // Outside the point's cutoff, the practical and floor aperture contribute exactly zero.
        if ( directLight.visible ) {\n${practicalOcclusion}
        }
      #endif
    }`)
  .replace(directionalShadowExpression, `
    #if UNROLLED_LOOP_INDEX == 0
      directLight.color *= ( directLight.visible && receiveShadow ) ? roomKeyOcclusion : 1.0;
    #else
      ${directionalShadowExpression}
    #endif`)
  .replaceAll(
    'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
    'if ( directLight.visible ) { RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }',
  );

/**
 * Reject zero local BRDFs and share key shadow visibility with four fixed practicals.
 * Three's stable light sort preserves their unshadowed traversal order. Dynamic
 * slots follow those practicals; reactor spot keys and Low have no directional
 * shadow and retain their original response. This approximation is artistic:
 * all four practicals share the key's visibility rather than their own rays.
 * Optional probe gain keeps rough room surfaces from becoming a second ambient
 * light, while sharp reflections remain available on polished and wet surfaces.
 */
export function optimizeLocalLights(material: MeshStandardMaterial, diffuseEnvironmentGain?:number, practicalShadowFill?:number, readableBounce?:number): void {
  let environmentGain=environmentGains.get(material);
  if(!environmentGain){environmentGain={value:diffuseEnvironmentGain??1};environmentGains.set(material,environmentGain);}
  if(diffuseEnvironmentGain!==undefined)environmentGain.value=Math.max(0,Math.min(1,diffuseEnvironmentGain));
  let shadowFill=practicalShadowFills.get(material);if(!shadowFill){shadowFill={value:practicalShadowFill??.025};practicalShadowFills.set(material,shadowFill);}if(practicalShadowFill!==undefined)shadowFill.value=Math.max(.025,Math.min(1,practicalShadowFill));
  let bounce=shadowReadability.get(material);if(!bounce){bounce={value:readableBounce??0};shadowReadability.set(material,bounce);}if(readableBounce!==undefined)bounce.value=Math.max(0,Math.min(.02,readableBounce));
  if (installed.has(material)||material.customProgramCacheKey().includes(LOCAL_LIGHT_CACHE_SUFFIX)) return;
  installed.add(material);
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const floor=['environment-floor','painted-steel-deck'].includes(material.name)||material.userData.floorDressing===true;
  // Only shapeDeckLight's tiled planes (including Infinite) use interiorDeckHeight.
  // At 4–14 mm every height mask below is on its floor plateau. The first
  // transition starts at 25 mm. Keep roomWorld intact for actual light vectors.
  const deckPlane = floor && material.userData.light13Deck === true;
  const floorShape=`
 vec3 floorDeltaView=pointLight.position-geometryPosition;
 vec2 floorDelta=vec2(dot(floorDeltaView,viewMatrix[0].xyz),dot(floorDeltaView,viewMatrix[2].xyz));
 vec4 aperture=roomFloorPracticalShapes[UNROLLED_LOOP_INDEX];
 if(aperture.z>0.0){
 vec2 chart=vec2(dot(floorDelta,vec2(aperture.y,-aperture.x)),dot(floorDelta,aperture.xy));
 float across=abs(chart.x+chart.y*.10);
 float slit=(1.0-smoothstep(aperture.z*.20,aperture.z*1.65,across))*(1.0-smoothstep(aperture.w*.15,aperture.w*1.2,abs(chart.y)));
 // Cryo strip fixtures have no circular point-light pedestal outside the aperture.
 float stripOnly=max(roomFloorApertureOnly,1.0-step(.5,roomFloorPattern.z));
 directLight.color*=mix(.12+slit*.40,slit*.40,stripOnly);
 directLight.visible=directLight.color!=vec3(0.0);
 }
`;
  const nearField={value:floor?3.24:9};
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms??={};
    // Three refreshes the lights on program and camera changes, but by
    // default flattens their matrix arrays again for every material. Keep
    // value writable so the renderer can still bind each view's light state.
    const lights = shader.uniforms.directionalLights as IUniform & {needsUpdate?: boolean};
    for (const name of ['directionalShadowMatrix', 'spotLightMatrix', 'pointShadowMatrix']) {
      const uniform = shader.uniforms[name];
      if (!lights || !uniform) continue;
      const matrices = {
        value: uniform.value,
        get needsUpdate() { return lights.needsUpdate; },
      };
      shader.uniforms[name] = matrices;
    }
    Object.assign(shader.uniforms,{roomPracticalBounds,roomPracticalMap,arenaDeckResponse});
    shader.uniforms.arenaReceiver=arenaReceiver;shader.uniforms.arenaReceiverColor=arenaReceiverColor;const rv=valueUniforms(material);shader.uniforms.roomCastFields=castFields;shader.uniforms.roomCastColors=castColors;shader.uniforms.roomBlackout=blackout;shader.uniforms.roomValue=rv.value;shader.uniforms.roomValueTint=rv.tint;shader.uniforms.roomMarineGlow=MARINE_FLOOR_GLOW;shader.uniforms.roomMarineGlowColor=MARINE_FLOOR_GLOW_COLOR;ROOM_VALUE_FIELD.forEach((pool,index)=>{shader.uniforms[`roomValuePool${index}`]=pool;});shader.uniforms.roomLandmark=ROOM_LANDMARK;shader.uniforms.roomLandmarkColor=ROOM_LANDMARK_COLOR;shader.uniforms.roomLandmarkGains=ROOM_LANDMARK_GAINS;shader.uniforms.roomValueExit=ROOM_VALUE_EXIT;shader.uniforms.roomDiffuseEnvironmentGain=environmentGain!;shader.uniforms.roomPracticalShadowFill=shadowFill!;shader.uniforms.roomKeyFloor=keyFloor;shader.uniforms.roomPracticalNearField=nearField;shader.uniforms.roomShadowReadability=bounce!;shader.uniforms.surfacePaint=surfacePaint;shader.uniforms.roomLandmarkTrim=ROOM_LANDMARK_TRIM;
    const actorSurface = shader.fragmentShader.includes('uniform float actorStageLight;');
    if(!actorSurface&&!floor&&!shader.fragmentShader.includes('#define MAP_OWN_LIGHT')){
      shader.vertexShader='uniform vec4 arenaReceiver;varying vec2 roomLensPaint;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',`#include <project_vertex>
        roomLensPaint=vec2(0.0);
        if(arenaReceiver.w!=0.){
          vec3 lens=(viewMatrix*vec4(arenaReceiver.xyz,1.0)).xyz-mvPosition.xyz;
          float distanceSquared=max(.01,dot(lens,lens));
          float incidence=max(0.0,dot(normalize(transformedNormal),lens*inversesqrt(distanceSquared)));
          float reach=max(0.0,1.0-distanceSquared/22.0);
          roomLensPaint.y=(1.0-smoothstep(3.0,24.0,distanceSquared))*(1.0-incidence);
          if(arenaReceiver.w>0.)roomLensPaint.x=1.65*incidence*reach*reach/(1.0+distanceSquared*.32);
          else if(distanceSquared<100.){
            float edge=1.0-distanceSquared*distanceSquared*.0001;
            roomLensPaint.x=-arenaReceiver.w*edge*edge*incidence/(PI*max(9.0,distanceSquared));
          }
        }`);
      shader.fragmentShader='varying vec2 roomLensPaint;\n'+shader.fragmentShader;
    }
    const actorKey = actorSurface ? `
      if(arenaReceiver.w<0.){
        vec3 delta=(viewMatrix*vec4(arenaReceiver.xyz,1.)).xyz-geometryPosition;
        float radius2=dot(delta,delta);
        if(radius2<100.){
          float edge=1.-radius2*radius2*.0001;
          IncidentLight key;
          key.direction=delta*inversesqrt(max(radius2,.01));
          key.color=arenaReceiverColor*(-arenaReceiver.w*edge*edge/max(9.,radius2));
          key.visible=true;
          RE_Direct(key,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
        }
      }` : '';
    shader.fragmentShader = (actorSurface ? '#define CAST_ACTOR_RIM\n' : '') + 'uniform sampler2D roomPracticalMap;uniform vec4 roomPracticalBounds;uniform vec4 arenaDeckResponse;uniform vec4 arenaReceiver;uniform vec3 arenaReceiverColor;uniform vec4 roomCastFields[4];uniform vec3 roomCastColors[4];uniform float roomBlackout;uniform vec4 roomLandmark;uniform vec3 roomLandmarkColor;uniform vec2 roomLandmarkGains;uniform vec4 roomValue;uniform vec3 roomValueTint;uniform vec4 roomMarineGlow;uniform vec3 roomMarineGlowColor;uniform vec4 roomValuePool0;uniform vec4 roomValuePool1;uniform vec4 roomValuePool2;uniform vec4 roomValuePool3;uniform vec4 roomValueExit;uniform vec4 surfacePaint;uniform float roomLandmarkTrim;\n'+(floor?'#define ROOM_FLOOR_SURFACE\n':'')+'float roomPoolWeight(vec2 worldXZ, vec4 pool){return pool.w>0.0?1.0-smoothstep(pool.z,pool.w,distance(worldXZ,pool.xy)):0.0;}\nvec3 roomValueGrade(vec3 c,vec3 gain){return mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,roomValue.y)*gain;}\nuniform float roomDiffuseEnvironmentGain;uniform float roomPracticalShadowFill;uniform float roomKeyFloor;uniform float roomPracticalNearField;uniform float roomShadowReadability;\n'+shader.fragmentShader.replace('#include <lights_fragment_begin>', floor?localLights.replace(practicalOcclusion,practicalOcclusion+floorShape):localLights).replace('#include <lights_fragment_maps>',reflectionLighting).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      ${actorKey}
      #ifdef SHARED_DIRECT_IRRADIANCE
        // Include the arena key before applying albedo and grading the room.
        reflectedLight.directDiffuse *= BRDF_Lambert(material.diffuseContribution);
      #endif
      float roomShadowLuma=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+reflectedLight.directSpecular,vec3(.2126,.7152,.0722));
      reflectedLight.indirectDiffuse+=vec3(.68,.82,1.0)*roomShadowReadability*(1.0-smoothstep(.008,.04,roomShadowLuma));
      // Infinite tiles use local paint coordinates and still need world lighting.
      #ifdef E10_WORLD_DECK
        vec3 roomWorld=e10Position;
      #else
        vec3 roomWorld=transpose(mat3(viewMatrix))*geometryPosition+cameraPosition;
      #endif
      float roomHeight=${deckPlane ? '0.0' : 'roomWorld.y'};
      if(roomHeight<2.6){
        float lowEdge=1.-smoothstep(.2,2.6,roomHeight);
        float facing=1.-abs(dot(normal,normalize(vViewPosition)));
        #ifdef CAST_ACTOR_RIM
        float castResponse=actorStageLight*(.03+.30*smoothstep(.38,.78,facing));
        #else
        float castResponse=.22+.24*facing+.20*clamp(dot(diffuseColor.rgb,vec3(.21,.72,.07)),0.,1.);
        #endif
        vec3 castAccum=vec3(0.);
        for(int ci=0;ci<4;ci++){
          vec4 cf=roomCastFields[ci];
          if(cf.w>0.){
            float reach=1.-smoothstep(0.,cf.z,distance(roomWorld.xz,cf.xy));
            castAccum+=roomCastColors[ci]*(cf.w*reach*reach);
          }
        }
        totalEmissiveRadiance+=min(castAccum,vec3(1.15))*lowEdge*castResponse;
      }
      // applyRoomMood never grades actors. Their roomValue is the identity
      // (1,1,0,1) with white tint, including during blackout.
      #if !defined(CAST_ACTOR_RIM) && !defined(MAP_OWN_LIGHT)
      // LIGHT13 field: fight circle and exit in light, perimeter falling to roomValue.w.
      float roomField=1.0;
      if(roomValue.w!=1.0){
        float roomPool=.24;
        if(arenaReceiver.w==0. || (surfacePaint.y<=.5&&roomHeight>=.06)){
          roomPool=max(max(roomPoolWeight(roomWorld.xz,roomValuePool0),roomPoolWeight(roomWorld.xz,roomValuePool1)),
            max(roomPoolWeight(roomWorld.xz,roomValuePool2),roomPoolWeight(roomWorld.xz,roomValuePool3)));
        }
        roomField=mix(roomValue.w,1.0,roomPool);
        roomField=max(roomField,mix(roomValue.w,1.0,roomValueExit.w*(1.0-smoothstep(0.0,roomValueExit.z,distance(roomWorld.xz,roomValueExit.xy)))));
      }
      // Light components share the field gain. The lens and practical
      // washes use the same graded albedo without the perimeter falloff.
      vec3 fieldGain=roomValueTint*(roomValue.x*roomField);
      reflectedLight.directDiffuse=roomValueGrade(reflectedLight.directDiffuse,fieldGain);
      reflectedLight.indirectDiffuse=roomValueGrade(reflectedLight.indirectDiffuse,fieldGain);
      reflectedLight.directSpecular=roomValueGrade(reflectedLight.directSpecular,fieldGain);
      reflectedLight.indirectSpecular=roomValueGrade(reflectedLight.indirectSpecular,fieldGain);
      vec3 gradedDiffuse=roomValueGrade(diffuseColor.rgb,roomValueTint*roomValue.x);
      if(arenaReceiver.w!=0. && roomValue.z>0.){
        vec3 lensDelta=arenaReceiver.xyz-roomWorld;
        #ifdef ROOM_FLOOR_SURFACE
        if(arenaReceiver.w<0.){
          float radius2=dot(lensDelta,lensDelta);
          if(radius2<100.){
            float edge=1.-radius2*radius2*.0001;
            float incidence=max(0.,dot(geometryNormal,mat3(viewMatrix)*lensDelta))*inversesqrt(max(.01,radius2));
            reflectedLight.directDiffuse+=gradedDiffuse*arenaReceiverColor*
              (-arenaReceiver.w*edge*edge*incidence*roomField*arenaDeckResponse.x/(PI*max(roomPracticalNearField,radius2)));
          }
        }
        reflectedLight.indirectDiffuse*=arenaDeckResponse.y;
        float separation=1.-smoothstep(1.6,4.3,length(lensDelta.xz));
        reflectedLight.indirectDiffuse+=gradedDiffuse*vec3(.30,.36,.38)*
          (arenaDeckResponse.z*separation);
        if(arenaReceiver.w>0.){
          float lensRadius=length(lensDelta.xz)/max(arenaReceiver.y,.6);
          float lensFacing=max(0.,dot(normal,normalize(mat3(viewMatrix)*(lensDelta+vec3(0.,.001,0.)))));
          reflectedLight.directDiffuse+=gradedDiffuse*arenaReceiverColor*
            (.65*arenaDeckResponse.x*lensFacing*exp(-.73*lensRadius*lensRadius));
        }
        #else
        // Static finish incidence and distance are interpolated from the
        // mesh. This keeps the fixture-facing contrast out of the pixel loop.
        reflectedLight.indirectDiffuse*=1.0-.48*roomLensPaint.y;
        reflectedLight.directDiffuse+=gradedDiffuse*arenaReceiverColor*
          (roomLensPaint.x*(arenaReceiver.w<0.?1.55*roomField:1.));
        #endif
      }
      if(arenaReceiver.w!=0. && roomValue.z>0. && roomPracticalBounds.x>0.){
        vec2 uv=roomWorld.xz*roomPracticalBounds.xy;
        if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThanEqual(uv,vec2(1.)))){
          uv=clamp(uv,roomPracticalBounds.z,roomPracticalBounds.w);
          uv.y*=.5;
          vec4 practical=texture2D(roomPracticalMap,uv);
          vec3 floorWash=practical.rgb;
          #ifndef ROOM_FLOOR_SURFACE
          if(roomHeight>.05)
            floorWash=mix(floorWash,texture2D(roomPracticalMap,uv+vec2(0.,.5)).rgb,
              smoothstep(.05,1.05,roomHeight))*(1.0-smoothstep(1.8,3.2,roomHeight));
          #endif
          reflectedLight.directDiffuse+=gradedDiffuse*floorWash;
          // Include the flush paint and relief meshes on top of the deck.
          // They carry the seams, cable runs and lane trim players read.
          if(roomHeight<.05){
            float floorValue=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.2126,.7152,.0722));
            float darkPlate=1.-smoothstep(.014,.13,floorValue);
            #ifdef ROOM_FLOOR_SURFACE
            const float guideLift=.095;
            #else
            // Thin paint can cover several overlapping sheets on a deck.
            // Keep its receiver weaker so the stack preserves dark seams.
            const float guideLift=.041;
            #endif
            reflectedLight.directDiffuse+=(practical.rgb+vec3(.025,.055,.12)*practical.a)*(guideLift*darkPlate);
          }
        }
      }
      if(roomValue.z>0.0){
      float paintValue=1.0;
      #ifndef ROOM_FLOOR_SURFACE
      if(surfacePaint.y<.5){
        // Grounding AO near the deck and gentle top-plane separation without
        // crushing highlights, flattening speculars or stamping noise panels.
        float paintH=roomHeight;
        // The camera rotates the unit shading normal. Only its world Y is used.
        float paintUp=dot(viewMatrix[1].xyz,geometryNormal);
        float paintRaised=smoothstep(.04,.22,paintH);
        float paintTop=smoothstep(.62,.9,paintUp)*paintRaised;
        float paintSide=1.0-smoothstep(.45,.75,abs(paintUp));
        float paintLandmark=roomLandmark.w*(1.0-smoothstep(roomLandmark.z*.22,roomLandmark.z*.55,distance(roomWorld.xz,roomLandmark.xy)))*paintRaised;
        paintValue=(1.0-.10*paintSide)*(1.0+.10*paintTop);
        paintValue*=1.0-.26*paintSide*(1.0-smoothstep(.0,.55,paintH));
        if(surfacePaint.x>.5&&paintRaised>0.0){
          float paintTrimW=fwidth(paintH)*1.25+.012;
          float paintTrim=(1.0-smoothstep(paintTrimW*.5,paintTrimW,abs(paintH-roomLandmarkTrim)))*paintSide*paintLandmark;
          totalEmissiveRadiance+=roomLandmarkColor*paintTrim*.45;
        }
        reflectedLight.directDiffuse*=paintValue;reflectedLight.indirectDiffuse*=paintValue;
        vec3 paintHue=mix(roomValueTint,roomLandmarkColor,.35*paintLandmark);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*paintHue*roomValue.x*paintTop*.016;
      }
      #endif
        // A landmark owns a bounded luminous body and a softer coloured floor spill.
        float landmarkDistance=distance(roomWorld.xz,roomLandmark.xy);
        float landmarkBody=roomLandmark.w*(1.0-smoothstep(roomLandmark.z*.25,roomLandmark.z,landmarkDistance))*smoothstep(.08,.35,roomHeight);
        float landmarkSpill=roomLandmark.w*(1.0-smoothstep(0.0,roomLandmark.z*2.0,landmarkDistance))*(1.0-smoothstep(.05,.25,roomHeight));
        if(landmarkBody>0.0){
        float landmarkAlbedo=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        float landmarkEmitter=clamp(dot(totalEmissiveRadiance,vec3(.2126,.7152,.0722))*2.0,0.0,1.0);
        float signalHue=step(totalEmissiveRadiance.b*1.2,max(totalEmissiveRadiance.r,totalEmissiveRadiance.g));
        vec3 signalLife=max(totalEmissiveRadiance,totalEmissiveRadiance/max(.0001,max(totalEmissiveRadiance.r,max(totalEmissiveRadiance.g,totalEmissiveRadiance.b)))*.8);
        totalEmissiveRadiance=mix(totalEmissiveRadiance,mix(mix(roomLandmarkColor,vec3(1.0),.18)*.8,signalLife,signalHue),landmarkBody*landmarkEmitter);
        // Route restrained landmark fill through indirect bounce rather than flat self-emission.
        reflectedLight.indirectDiffuse+=(roomLandmarkColor*landmarkBody*roomLandmarkGains.x*(.03+.14*sqrt(max(0.0,landmarkAlbedo)))+diffuseColor.rgb*landmarkBody*roomLandmarkGains.x*.10)*paintValue;
        }
        reflectedLight.indirectDiffuse+=roomLandmarkColor*landmarkSpill*roomLandmarkGains.y;
        // Low wall-foot wash outlines navigable boundaries without lifting the floor or far corners.
        float wallFoot=smoothstep(.025,.10,roomHeight)*(1.0-smoothstep(.22,.65,roomHeight));
        totalEmissiveRadiance+=roomValueTint*wallFoot*.012;
        // LIGHT13 rig lamp: analytic soft pool around the marine, no light or pass.
        float roomLamp=1.0-smoothstep(0.0,1.0,distance(roomWorld.xz,roomMarineGlow.xy)/roomMarineGlow.z);
        roomLamp=roomLamp*roomLamp*(3.0-2.0*roomLamp)*(1.0-smoothstep(.6,2.2,roomHeight));
        float bootContact=smoothstep(.19,.55,distance(roomWorld.xz,roomMarineGlow.xy));
        roomLamp*=mix(bootContact,1.0,smoothstep(.04,.18,roomHeight));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*roomMarineGlowColor*roomMarineGlow.w*roomValue.z*roomLamp;
      }
      if(roomBlackout>0.0&&roomValue.z>0.0){
        float suitCircle=1.0-smoothstep(4.0,7.0,distance(roomWorld.xz,roomMarineGlow.xy));
        float raised=smoothstep(.12,.8,roomHeight);
        float reserve=raised*roomLandmark.w*(1.-smoothstep(.0,max(.1,roomLandmark.z),distance(roomWorld.xz,roomLandmark.xy)));
        float deckLight=mix(.13+.22*reserve,.95,suitCircle);
        reflectedLight.directDiffuse*=deckLight;
        reflectedLight.indirectDiffuse*=deckLight;
        reflectedLight.directSpecular*=deckLight;
        reflectedLight.indirectSpecular*=deckLight;
        totalEmissiveRadiance*=.09+.18*reserve;
        float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        reflectedLight.indirectDiffuse+=vec3(.012,.020,.026)*(.25+.75*grazing)*raised;
      }
      #endif`);
  };
  material.customProgramCacheKey = () => key + LOCAL_LIGHT_CACHE_SUFFIX;
  material.needsUpdate = true;
}

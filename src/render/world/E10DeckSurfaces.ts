import * as T from 'three';
import type { RoomTemplate } from '../../game/roguelike/types';
import { SHIP_ARCHITECTURE_PLANS } from '../../game/roguelike/shipArchitectureLayouts';
import { shipEnvironment } from '../ShipEnvironments';
import { bakeDeckLighting } from '../lighting/DeckLightBake';
import { roomValueProfile } from '../lighting/RoomValueStandard';
import { tileDeckGeometry } from './E10DeckTiles';
import type { InfiniteWorld } from './InfiniteWorld';
import { buildDeckStory } from './E10DeckStory';

const deckSets = new WeakMap<T.MeshStandardMaterial, { high: T.Texture[]; low: T.Texture[]; selected?: boolean }>();
type Floor = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
const streamedFloors = new WeakMap<T.Object3D, readonly Floor[]>();
const floorNames = ['e9-named-space-decks', 'e10-service-lane-decks'];

/** Fixed ceiling-source footprints also drive the static deck illumination. */
export function deckLightSources(t: RoomTemplate): T.Vector4[] {
  if (t.arenaSeed !== undefined) {
    const w = t.width / 32, h = t.height / 32;
    return [
      new T.Vector4(w / 2, h / 2, 8, 6),
      ...[.22, .78].flatMap(x => [.26, .74].map(z => new T.Vector4(x * w, z * h, 7, 5))),
    ];
  }
  const plan = SHIP_ARCHITECTURE_PLANS[t.id as keyof typeof SHIP_ARCHITECTURE_PLANS];
  if (!plan) return [];
  const domestic = shipEnvironment(t.id) === 'habitation';
  const result = [new T.Vector4(plan.arena.x / 32, plan.arena.y / 32, 5.8, 4.8)];
  const authored=roomValueProfile(t.id)?.fixturesAt;
  if(authored) return [...result,...authored.map(([x,y])=>new T.Vector4(x/32,y/32,4.1,3.2))];
  for (const space of plan.spaces) {
    if (result.some(p => Math.hypot(p.x - space.anchor.x / 32, p.y - space.anchor.y / 32) < 3)) continue;
    result.push(new T.Vector4(space.anchor.x / 32, space.anchor.y / 32, domestic ? 3.5 : 4.1, 3.2));
    if (result.length === 6) break;
  }
  while (result.length < 6) result.push(new T.Vector4(0, 0, .001, .001));
  return result;
}

/** Decoded maps, placed wear and static light belong to the lazy room owner.
 * Native sampler slots let retained warmup proxies use synthetic images. */
export async function loadDeckSurfaces(world: T.Group, t: RoomTemplate, active: () => boolean, own: (dispose: () => void) => void, record?: (phase:string, ms:number)=>void, stream?:InfiniteWorld): Promise<void> {
  const floor = stream?.floors[0] ?? world.getObjectByName(floorNames[0]);
  if (!(floor instanceof T.Mesh) || !(floor.material instanceof T.MeshStandardMaterial)) return;
  const service = world.getObjectByName(floorNames[1]);
  if (stream) streamedFloors.set(world, stream.floors);
  const surfaces = stream?.floors ?? [floor, ...(service instanceof T.Mesh && service.material instanceof T.MeshStandardMaterial ? [service] : [])];
  const environment = shipEnvironment(t.id) ?? 'cryogenics';
  const secondary = environment === 'containment' || environment === 'maintenance' ? 'security' : environment === 'communications' ? 'cargo' : environment;
  const base = import.meta.env.BASE_URL + 'assets/e10-floors/', loader = new T.TextureLoader();
  const textures = new Set<T.Texture>(), loaded = new Map<string, T.Texture>();
  let disposed = false;
  own(() => {
    if (disposed) return;
    disposed = true;
    streamedFloors.delete(world);
    for (const texture of textures) texture.dispose();
    for (const mesh of surfaces) {
      const m = mesh.material as T.MeshStandardMaterial; deckSets.delete(m);
      m.map = m.normalMap = m.aoMap = m.roughnessMap = m.emissiveMap = m.lightMap = null;
    }
  });
  const families = [...new Set([environment, ...(!stream && surfaces.length > 1 ? [secondary] : [])])];
  // Both tiers sample the same stamp sheet during preparation.
  const requests = [
    {family:'shared',name:'decals',low:false},
    ...(stream ? [{family:'environment', name:'metal_plate_02_diff',low:false}] : []),
    ...[false, true].flatMap(low =>
      families.flatMap(family => ['basecolor','normal','orm'].map(name => ({family,name,low})))),
  ];
  const textureStarted=performance.now();
  const results = await Promise.allSettled(requests.map(async ({family,name,low}) => {
    const url = family === 'environment'
      ? import.meta.env.BASE_URL + 'assets/environment/' + name + '.jpg'
      : base + family + '/' + name + (low ? '-low' : '') + '.webp';
    const texture = await loader.loadAsync(url);
    if (disposed || !active()) { texture.dispose(); return; }
    textures.add(texture); await (texture.image as HTMLImageElement).decode();
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.colorSpace = name === 'basecolor' || name === 'decals' ? T.SRGBColorSpace : T.NoColorSpace;
    texture.anisotropy = 16; loaded.set(`${low}/${family}/${name}`,texture);
  }));
  record?.('deckTextures',performance.now()-textureStarted);
  const failure = results.find(r => r.status === 'rejected');
  if (failure?.status === 'rejected') throw failure.reason;
  if (!active() || disposed) return;
  const get = (low:boolean,family:string,name:string) => loaded.get(`${low}/${family}/${name}`)!;
  const decals = get(false,'shared','decals');
  if (stream) stream.setWear({decals:decals.image as HTMLImageElement,steel:get(false,'environment','metal_plate_02_diff').image as HTMLImageElement});
  const story = stream ? undefined : buildDeckStory(t,decals);
  if (story) { textures.add(story.high); textures.add(story.low); }
  const bakeStarted=performance.now();
  const light = bakeDeckLighting(t,deckLightSources(t),roomValueProfile(t.id)?.exit); textures.add(light.texture);
  record?.('deckIrradiance',performance.now()-bakeStarted);
  for (const [index,mesh] of surfaces.entries()) {
    const m = mesh.material as T.MeshStandardMaterial, serviceLane = !stream && index > 0, family = serviceLane ? secondary : environment;
    const maps = (low:boolean) => [get(low,family,'basecolor'),get(low,family,'normal'),get(low,family,'orm'),story ? (low?story.low:story.high) : m.emissiveMap!];
    deckSets.set(m,{high:maps(false),low:maps(true)});
    m.normalScale.set(serviceLane?1.85:2.15,serviceLane?1.85:2.15); m.aoMapIntensity=.58; m.roughness=serviceLane?.88:.82; m.metalness=serviceLane?.16:.24;
    m.lightMap=light.texture;m.lightMapIntensity=0;
    if (!stream) {const old=mesh.geometry;mesh.geometry=tileDeckGeometry(old);old.dispose();}
  }
  setDeckQuality(world,!world.userData.e10LowTier);
  floor.userData.e10Deck={environment,secondary:!stream&&surfaces.length>1?secondary:undefined,atlas:stream?'staggered steel plates':'four 2.8m tiles',ownedMaps:textures.size,story:stream?'sector traces, worn plates and service hatches':'exit wear, breach scorch/acid, chipped thresholds, dragged case'};
}

/** Static light and story in the existing opaque deck material. */
export function shapeDeckLight(material: T.MeshStandardMaterial, t: RoomTemplate): void {
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  const plan=SHIP_ARCHITECTURE_PLANS[t.id as keyof typeof SHIP_ARCHITECTURE_PLANS];
  if(!plan && t.arenaSeed===undefined)return;
  const local=t.arenaSeed!==undefined;
  const center=plan?.arena??t.spawn;
  const arena=new T.Vector2(center.x/32,center.y/32);
  const hull=t.boundary??[{x:0,y:0},{x:t.width,y:t.height}],xs=hull.map(p=>p.x/32),zs=hull.map(p=>p.y/32),minX=Math.min(...xs),minZ=Math.min(...zs);
  const bounds=new T.Vector4(minX,minZ,Math.max(...xs)-minX,Math.max(...zs)-minZ),environment=shipEnvironment(t.id);
  const keyTint=new T.Color(environment==='habitation'||environment==='cargo'||environment==='engineering'?0xffddad:environment==='maintenance'||environment==='communications'?0xb8e1d8:0xdbe7f4).lerp(new T.Color(0xffffff),.75);
  const fillTint=new T.Color(environment==='infested'?0xb1a8bf:0xa0b9cb).lerp(new T.Color(0xffffff),.75);
  // LIGHT13 value profile: pools lit, perimeter and hull edges falling to near-black.
  const valueProfile=roomValueProfile(t.id);material.userData.light13Deck=true;
  const valueFloor=new T.Vector4(valueProfile?.floor.lit??1,valueProfile?.floor.unlit??1,valueProfile?.floor.edge??1,valueProfile?1:0);
  const valuePerimeter=new T.Vector4(valueProfile?.perimeter.inner??0,valueProfile?.perimeter.outer??1,1,0);// the shared analytic field owns the perimeter
  const accent=new T.Color(valueProfile?.landmark?.color??0xbfc6c3).lerp(new T.Color(0xc4c7bc),.58);
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer);
    shader.uniforms.e10LightBounds={value:bounds};shader.uniforms.e10KeyTint={value:keyTint};shader.uniforms.e10FillTint={value:fillTint};shader.uniforms.e10Arena={value:arena};shader.uniforms.e10AccentTint={value:accent};shader.uniforms.light13Floor={value:valueFloor};shader.uniforms.light13Perimeter={value:valuePerimeter};
    const position=local?'transformed':'(modelMatrix*vec4(transformed,1.0)).xyz';
    const deckVaryings='flat varying float e10SwapUV;varying vec3 e10Position;\n';
    shader.vertexShader='attribute float deckSwapUV;\n'+deckVaryings+shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      e10SwapUV=deckSwapUV;
      e10Position=${position};`);
    shader.fragmentShader='#define E10_TILED_DECK\n'+(local?'':'#define E10_WORLD_DECK\n')+deckVaryings+
      'uniform vec2 e10Arena;uniform vec4 e10LightBounds;uniform vec3 e10KeyTint;uniform vec3 e10FillTint;uniform vec3 e10AccentTint;uniform vec4 light13Floor;uniform vec4 light13Perimeter;\n'+shader.fragmentShader;
    // Both texture sets use the same untransformed plate UVs. Alias after
    // declarations so the linker can drop the extra interpolators.
    shader.fragmentShader=shader.fragmentShader.replace('#include <uv_pars_fragment>',`#include <uv_pars_fragment>
      #ifdef USE_MAP
        #define vNormalMapUv vMapUv
        #define vRoughnessMapUv vMapUv
      #endif`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      float e10Calm=1.0-smoothstep(3.5,5.2,distance(e10Position.xz,e10Arena));
      ${T.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;','sampledDiffuseColor.rgb=mix(vec3(.52),sampledDiffuseColor.rgb,mix(1.0,.86,e10Calm));diffuseColor*=sampledDiffuseColor;')}
      vec2 e10RoomUV=(e10Position.xz-e10LightBounds.xy)/e10LightBounds.zw;
      vec4 e10Irradiance=vec4(.8,1.0,0.0,0.0);
      #ifdef USE_LIGHTMAP
        e10Irradiance=texture2D(lightMap,e10RoomUV);
      #endif
      float e10Pool=e10Irradiance.r;
      float e10Value=mix(.64,1.32,e10Pool)*mix(.76,1.0,e10Irradiance.g)*1.18;
      if(light13Floor.w>.5){
        float light13Outer=smoothstep(light13Perimeter.x,light13Perimeter.y,distance(e10Position.xz,e10Arena));
        e10Value=mix(light13Floor.z,mix(light13Floor.y,light13Floor.x,e10Pool),e10Irradiance.g)*mix(1.0,light13Perimeter.z,light13Outer*(1.0-e10Pool*.85));
      }
      diffuseColor.rgb*=e10Value*mix(e10FillTint,e10KeyTint,e10Pool);
      float e10Wet=0.0;
      vec3 e10Bounce=vec3(0.0);
      #ifdef USE_EMISSIVEMAP
        vec4 e10Paint=texture2D(emissiveMap,e10RoomUV);
        e10Wet=1.0-e10Paint.a;
        // sRGB #999 is the unpainted deck. Keep the plate normal and
        // lighting under both the painted routes and the window reflections.
        vec3 pigment=e10Paint.rgb-vec3(.31855);
        diffuseColor.rgb*=1.0+1.94*min(pigment,vec3(0.0));
        e10Bounce=max(pigment,vec3(0.0))*mix(.52,.38,e10Calm);
      #endif
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.22,e10Wet);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','// Placed deck wear uses the native sampler in the base-colour path.');
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      // Reflected paint is calibrated after the ambient grade. Blackout
      // kills the window source as well as the ceiling fixtures.
      #ifdef ROOM_FLOOR_SURFACE
        e10Bounce*=mix(1.0,.13,roomBlackout);
      #endif
      reflectedLight.indirectDiffuse+=e10Bounce;
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.025+.035*e10Pool);
      reflectedLight.indirectDiffuse+=e10AccentTint*e10Irradiance.b*.12;
    `);
  };
  material.customProgramCacheKey=()=>key+':e10-deck-service-plates-v3'+(local?':local':'');material.needsUpdate=true;
}

/** Both image resolutions decode during readiness; switching is synchronous. */
export function setDeckQuality(world: T.Object3D, high: boolean): void {
  const active=new Set<T.Texture>();
  for(const floor of streamedFloors.get(world) ?? floorNames.map(name=>world.getObjectByName(name))){
    if(!(floor instanceof T.Mesh)||!(floor.material instanceof T.MeshStandardMaterial))continue;
    const m=floor.material,sets=deckSets.get(m);if(!sets)continue;
    const [color,normal,orm,decals]=high?sets.high:sets.low;
    if(sets.selected!==high){sets.selected=high;m.map=color;m.normalMap=normal;m.aoMap=m.roughnessMap=orm;m.emissiveMap=decals;m.needsUpdate=true;}
    for(const texture of [color,normal,orm,decals,m.lightMap])if(texture)active.add(texture);
  }
  world.userData.e10FloorTextureBytes=[...active].reduce((bytes,texture)=>{
    const image=texture.image as {width:number;height:number};return bytes+image.width*image.height*4*(texture.generateMipmaps?4/3:1);
  },0);
}

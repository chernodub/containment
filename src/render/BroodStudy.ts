import * as T from 'three';
import type { GuardianKind } from '../game/enemies/bossDefinitions';
import { studyTimeline, type StudyTimeline } from './BroodTimeline';
import type { StandardEnemyId } from '../game/enemies/types';
import { StudyRelief } from './StudyRelief';
import type { ActorPool } from './ActorPool';
import type { ActorModel } from './models';

type Species = StandardEnemyId | GuardianKind;
export type StudyPose = 'idle' | 'walk' | 'attack' | 'melee';
export type SpecimenView = {
  id: Species;
  elite: boolean;
  pose: StudyPose;
  yaw: number;
  pitch: number;
  zoom: number;
  paused: boolean;
  slow: boolean;
  broken: number;
  firstPlate: 'left' | 'right';
  canvas?: HTMLCanvasElement;
  seekFrame?: number | 'strike' | 'repeat';
  presentFrame?: (timeline: StudyTimeline, frame: number) => void;
};

// The combat canvas has no MSAA. When a pose is held still, refine the
// existing 2D copy with subpixel pairs. Render the center first, so
// dragging, zooming and playback cost one render and never mix poses.
const samples = [
  [0,0], [1,3], [-1,-3], [-3,1], [3,-1], [4,2], [-4,-2], [-2,4], [2,-4],
] as const;
const bearing = Math.PI / 2;
const championOf = (id: Species) => id==='warden'||id==='matron' ? id : undefined;
const familyOf = (id: Species) => id==='warden' ? 'brute' : id==='matron' ? 'carrier' : id;

// Radius and fore/aft travel in units of the neutral footprint. A take
// can move a whole body length between two frames. Stage that complete
// sweep before playback, without tracking a moving bone with the lens.
type Stage = readonly [radius:number, forward:number, rise?:number];
const attacks: Partial<Record<Species,Stage>> = {
  crawler:[.89,.16], skate:[.747,.17,2.34], needle:[.758,.17,1.14], leech:[.878,.24,1.44], blister:[.801,-.023,1.32],
  stalker:[1.21,.45,1.38], reaper:[1.205,.39,1.6], harrier:[.905,.276,2.14], viper:[.779,.074,1.12],
  spitter:[.745,-.034,1.11], mortar:[.728,-.03,1.025], siren:[.72,0,1.25], quillback:[.73,0,1.10],
  carrier:[.75,.06], choir:[.696,-.02,1.12], bell:[.69,0,1.12], weaver:[.68,-.03,1.18],
  brute:[1.06,.31,1.42], warden:[.64,.008,1.03], ram:[.665,.012,1.16], mauler:[.995,.32,1.27], bastion:[.817,.292,1.05], matron:[.67,0,1.21],
};
// A wider elite shield changes the neutral footprint used as the
// ruler. Measure its short punch from that rim to keep the chin centred.
const eliteAttacks: Partial<Record<Species,Stage>> = {
  bastion:[.694,.166,1.04], mauler:[.875,.201,1.27], brute:[.924,.263,1.42],
};
const melee: Partial<Record<Species,Stage>> = {
  spitter:[.872,.123,1.05], mortar:[.823,.165,1.1], quillback:[.824,.14,1.16], siren:[.735,.10,1.31],
  weaver:[.792,.12,1.16], choir:[.782,.04,1.08], bell:[.829,.09,1.12], ram:[.912,.229,1.21],
  warden:[.65,.015,1.03], matron:[.71,.012,1.12],
};
const strides: Partial<Record<Species,Stage>> = {
  crawler:[.72,0], leech:[.72,.018,1.11], blister:[.727,.04,1.09], skate:[.69,.035,1.46], needle:[.665,0,1.1],
  stalker:[.79,-.105], viper:[.785,-.089,1.1], reaper:[.822,-.022,1.1], harrier:[.653,.038,1.69],
  mortar:[.872,0,1.02], spitter:[.86,.041,1.02], siren:[.836,.013,1.12], quillback:[.795,.066,1.09],
  brute:[.69,.035,1.28], warden:[.65,.03,1.02], mauler:[.738,.025,1.19],
  bell:[.762,-.043,1.05], choir:[.721,-.01,1.03], weaver:[.665,-.01,1.03],
};
const rest: Stage = [.665,0];

// A painted steel measuring turntable. The graduations circle the actual
// footprint. The disk is a single opaque surface, including its rim.
function turntable() {
  const size=1024, r=size/2;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d')!;
  const finish=ctx.createRadialGradient(r,r,0,r,r,r);
  finish.addColorStop(0,'#1b252b');
  finish.addColorStop(.47,'#3b454d');
  finish.addColorStop(.83,'#2a343c');
  finish.addColorStop(1,'#24313b');
  ctx.fillStyle=finish;
  ctx.fillRect(0,0,size,size);
  ctx.translate(r,r);
  for(let i=0;i<180;i++){
    const major=i%15===0;
    ctx.fillStyle=major?'#d7b070':i%5===0?'#99b5b8':'#5a7179';
    ctx.fillRect(-1.5,454,major?6:3,major?32:i%5===0?19:8);
    ctx.rotate(Math.PI/90);
  }
  for(const [rad, width, color] of [[504,16,'#111c25'],[492,3,'#9bafaf'],[449,3,'#93b7b4'],
    [438,8,'#1c2831'],[405,2,'#647985'],[227,2,'#6a7d85']] as const){
    ctx.beginPath();
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.arc(0,0,rad,0,2*Math.PI);
    ctx.stroke();
  }
  // Recessed rim sockets and a fine concentric machining texture.
  for(let i=0;i<24;i++){
    ctx.fillStyle=i%6===0?'#d99749':'#101b25';
    ctx.fillRect(-14,403,28,8);
    ctx.rotate(Math.PI/12);
  }
  ctx.lineWidth=.9;
  for(let i=0;i<100;i++){
    ctx.strokeStyle=i%2?'#a1aeb71f':'#080f191f';
    ctx.beginPath();
    ctx.arc(0,0,i*4.3,0,Math.PI*2);
    ctx.stroke();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const deck=new T.Mesh(new T.CircleGeometry(1,128),new T.MeshStandardMaterial({map,roughness:.72,metalness:.18}));
  deck.rotation.x=-Math.PI/2;
  deck.receiveShadow=true;
  return deck;
}

/** The bright measuring band and bevel are rings of the same lathe. */
function turntableBase(){
  const profile=[
    [1,-.084,0x0b1621], [1.018,-.073,0x1e3944], [1.018,-.061,0x13292d],
    [1.015,-.058,0x76a09a], [1.014,-.048,0xc0ebe1], [1.013,-.045,0x233440],
    [1.01,-.014,0x233440], [1,0,0x51616a],
  ];
  const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),128);
  const values=[];
  for(let i=0;i<geometry.getAttribute('position').count;i++){
    const color=new T.Color(profile[i%profile.length][2]);
    values.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(values,3));
  return new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.5}));
}

/** The turntable is brushed steel. Darken its reflected light near
 * the actual feet, tail and belly as they move. Sample one low vertex per
 * patch on a scan change, then follow just those vertices at display rate.
 * The receiving surface owns the map, so this needs no coplanar cards. */
class ContactShade {
  private readonly size=96;
  private pixels=new Uint8Array(this.size*this.size);
  readonly texture=new T.DataTexture(this.pixels,this.size,this.size,T.RedFormat);
  private pads:Array<{mesh:T.SkinnedMesh; index:number; part:number}>=[];
  private point=new T.Vector3();

  constructor(){
    this.texture.minFilter=this.texture.magFilter=T.LinearFilter;
  }

  measure(root:T.Group,box:T.Box3,span:number){
    const grid=16;
    const heights=new Float32Array(grid*grid).fill(Infinity);
    const patches:typeof this.pads=[];
    const p=this.point;
    root.traverseVisible(mesh=>{
      if(!(mesh instanceof T.SkinnedMesh))return;
      const count=mesh.geometry.getAttribute('position').count;
      const parts=mesh.geometry.getAttribute('_broodpart');
      for(let i=0;i<count;i+=3){
        mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);
        const x=Math.min(grid-1,Math.floor(grid*(p.x-box.min.x)/span));
        const z=Math.min(grid-1,Math.floor(grid*(p.z-box.min.z)/span));
        const bin=z*grid+x;
        if(p.y<heights[bin]){
          patches[bin]={mesh,index:i,part:parts?.getX(i)??0};
          heights[bin]=p.y;
        }
      }
    });
    this.pads=patches.filter(Boolean);
  }

  update(deck:T.Mesh,span:number,missing=0){
    const {size,pixels,point:p}=this;
    pixels.fill(255);
    const scale=.5*size/deck.scale.x;
    for(const {mesh,index,part} of this.pads){
      if(part&missing)continue;
      mesh.getVertexPosition(index,p).applyMatrix4(mesh.matrixWorld).sub(deck.position);
      const h=Math.max(0,p.y/span);
      if(h>=.45)continue;
      const x=size*.5+p.x*scale-.5,y=size*.5-p.z*scale-.5;
      const r=span*scale*(.058+.46*h), inv=1/(r*r);
      const a=.94*(1-T.MathUtils.smoothstep(h,.27,.45))/(1+8*h+63*h*h);
      for(let j=Math.max(0,Math.ceil(y-r));j<=Math.min(size-1,y+r);j++){
        const dy=(j-y)*(j-y);
        for(let i=Math.max(0,Math.ceil(x-r));i<=Math.min(size-1,x+r);i++){
          const w=1-((i-x)*(i-x)+dy)*inv;
          if(w>0){
            const k=j*size+i;
            pixels[k]=Math.round(pixels[k]*(1-a*w*w*w));
          }
        }
      }
    }
    this.texture.needsUpdate=true;
  }
}

/** Isolated presentation of a recovered scan. Borrow a clean production
 * actor and use the game's one context, while the opaque HQ covers it.
 * The archive owns only its small set and lights. No room scene, events,
 * clock, input, gameplay or saved state are driven from this pass. */
export class BroodStudy {
  private scene=new T.Scene();
  private camera=new T.PerspectiveCamera(29,1,.04,90);
  private deck=turntable();
  private shade=new ContactShade();
  private relief=new StudyRelief();
  private base=turntableBase();
  private key=new T.DirectionalLight(0xffe6ca,3.2);
  private fill=new T.DirectionalLight(0x9edbff,1.1);
  private rim=new T.DirectionalLight(0x9dedff,2.7);
  private center=new T.Vector3();
  private look=new T.Vector3();
  private extent=new T.Vector3();
  private viewport=new T.Vector4();
  private scissor=new T.Vector4();
  private actor?:ActorModel;
  private species?:Species;
  private elite=false;
  private pose?:StudyPose;
  private cast:T.SkinnedMesh[]=[];
  private halo?:T.Object3D;
  private spill?:T.Object3D;
  private time=0;
  private elapsed=0;
  private rise=1;
  private actionTime=0;
  private timeline?:StudyTimeline;
  private heldFrame?:number;
  private lastView?:HTMLCanvasElement;
  private lastYaw=0;
  private lastPitch=0;
  private lastZoom=0;
  private lastBroken=0;
  private settled=0;

  constructor(private pool:ActorPool, environment:T.Texture|null){
    this.deck.material.aoMap=this.shade.texture;
    // The softbox fill and rim have no shadow maps. Attenuate their
    // spill where a toe or a coil is resting against the steel.
    this.deck.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        reflectedLight.directDiffuse *= mix(.215, 1., ambientOcclusion);
        reflectedLight.directSpecular *= mix(.33, 1., ambientOcclusion);
      `);
    };
    this.deck.material.customProgramCacheKey=()=>'brood-study-contact-1';
    this.scene.environment=environment;
    this.scene.environmentIntensity=.43;
    const sky=document.createElement('canvas');
    sky.width=512;
    sky.height=256;
    const bg=sky.getContext('2d')!;
    const halo=bg.createRadialGradient(256,126,37,256,110,267);
    halo.addColorStop(0,'#365664');
    halo.addColorStop(.64,'#152e3b');
    halo.addColorStop(1,'#081219');
    bg.fillStyle=halo;
    bg.fillRect(0,0,512,256);
    // Faint vertical gantries give the silhouette depth at grazing angles.
    for(const x of [36,86,424,474]){
      bg.fillStyle='#06152244';
      bg.fillRect(x-9,0,18,256);
      bg.fillStyle='#9ecfdf18';
      bg.fillRect(x-8,0,1,256);
      bg.fillRect(x+8,0,1,256);
    }
    const backdrop=new T.CanvasTexture(sky);
    backdrop.colorSpace=T.SRGBColorSpace;
    this.scene.background=backdrop;
    this.scene.add(this.key,this.key.target,this.fill,this.rim,new T.HemisphereLight(0xdce9ff,0xa18078,.92),this.deck,this.base);
    this.key.castShadow=true;
    this.key.shadow.mapSize.set(1024,1024);
    this.key.shadow.bias=-.00016;
    this.key.shadow.radius=2;
    this.key.shadow.intensity=.93;
  }

  private release(){
    for(const mesh of this.cast)mesh.castShadow=false;
    this.cast.length=0;
    if(this.actor)this.pool.release(this.actor);
    this.actor=this.halo=this.spill=undefined;
  }

  private settle(reduced:boolean){
    const actor=this.actor!;
    actor.reset?.();
    actor.setMotionOptions?.(1,reduced);
    actor.setMotionVisible?.(true);
    actor.setMotionSeed?.(1729);
    actor.setThreat?.(0,null,championOf(this.species!),1);
    this.time=this.actionTime=0;
    for(let i=0;i<46;i++)actor.animate(this.time+=1/30,0,bearing);
  }

  private show(view:SpecimenView,reduced:boolean){
    this.release();
    const id=this.species=view.id;
    this.elite=view.elite;
    this.pose=view.pose;
    const champion=championOf(id);
    const actor=this.actor=this.pool.take(familyOf(id),view.elite,champion);
    this.scene.add(actor.root);
    this.halo=actor.root.getObjectByName('elite-ground-halo');
    this.timeline=view.pose==='attack'||view.pose==='melee'?studyTimeline(view):undefined;
    this.heldFrame=undefined;
    // Lock the lens to the neutral envelope for the entire take, even
    // when a claw crosses the rim.
    this.settle(reduced);
    // The first Warden pose creates its deck reflection on the shared Brute rig.
    if(id==='warden')this.spill=actor.root.getObjectByName('warden-maw-spill');
    actor.root.updateMatrixWorld(true);
    const box=new T.Box3(),point=new T.Vector3();
    actor.root.traverseVisible(mesh=>{
      if(!(mesh instanceof T.SkinnedMesh))return;
      if(!mesh.castShadow){mesh.castShadow=true;this.cast.push(mesh);}
      const n=mesh.geometry.getAttribute('position').count;
      for(let i=0;i<n;i++)box.expandByPoint(mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld));
    });
    box.getCenter(this.center);
    box.getSize(this.extent);
    const depth=Math.max(this.extent.x,this.extent.z);
    this.shade.measure(actor.root,box,depth);
    this.relief.measure(actor.root,id,depth);
    const attack=(view.elite?eliteAttacks[id]:undefined)??attacks[id];
    const [size,travel,rise=1]=(view.pose==='melee'?melee[id]:view.pose==='attack'?attack:view.pose==='walk'?strides[id]:rest)??rest;
    const radius=size*depth;
    this.rise=rise;
    this.center.z+=travel*depth;
    this.deck.scale.setScalar(radius);
    this.deck.position.set(this.center.x,box.min.y-.006,this.center.z);
    this.base.scale.setScalar(radius);
    this.base.position.copy(this.deck.position);
    this.key.target.position.copy(this.center);
    const span=radius*1.28;
    this.key.shadow.normalBias=span*.004;
    Object.assign(this.key.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.1,far:span*8});
    this.key.shadow.camera.updateProjectionMatrix();
    if(view.paused&&view.pose==='walk')for(let i=0;i<12;i++)this.advance(view,1/30);
    if(view.paused&&this.timeline&&view.seekFrame===undefined){
      view.seekFrame=Math.round(this.timeline.strike*.85);
    }
  }

  // Hinges, recoil, gait and the second coil have history. On a backward
  // seek replay just this actor from its settled pose without reborrowing,
  // remeasuring, touching the scene camera or retaining any skinned frames.
  private seek(view:SpecimenView,reduced:boolean,fresh:boolean){
    const take=this.timeline!,request=view.seekFrame!;
    view.seekFrame=undefined;
    const goal=typeof request==='number'?Math.max(0,Math.min(take.last,request)):take[request]||take.strike;
    if(this.heldFrame===undefined||this.heldFrame>goal){
      if(!fresh)this.settle(reduced);
      this.heldFrame=0;
      this.advance(view,0,0);
    }
    while(this.heldFrame<goal){
      const seconds=take.seconds(++this.heldFrame);
      this.advance(view,seconds-this.actionTime,seconds);
    }
  }

  private advance(view:SpecimenView,dt:number,at?:number){
    const actor=this.actor!,id=view.id;
    if(this.timeline){
      const {primary,profile,first,charge,channel,spit,power,active,recovery,retry,second,end}=this.timeline;
      const previous=this.actionTime;
      this.actionTime=at??(previous+dt)%end;
      const follow=this.actionTime>=retry;
      const release=follow?retry+second:first,windup=follow?second:first;
      const t=follow?(this.actionTime===release?second:this.actionTime-retry):this.actionTime;
      const left=Math.max(0,windup-t), strike=t>=windup&&t<windup+active;
      const progress=t<windup?t/windup:strike?(t-windup)/active:
        Math.min(1,(t-windup-active)/recovery);
      actor.setThreat?.((spit||charge)?left*1000:0,left?(spit?'spit':charge?'charge':null):null,championOf(id),1,windup*1000);
      actor.setBossState?.(0,primary&&id==='matron'?left*1000:0,charge&&strike?(windup+active-t)*1000:0,primary&&id==='matron'&&strike?6000:0);
      const phase=spit||charge||channel?'approach':left?'windup':strike?'strike':progress<1?'recovery':'approach';
      const duration=left?windup:strike?active:recovery;
      actor.setAttackState?.(phase,progress,bearing,profile.shape,channel&&power&&progress<1?{
        id:power.id,phase:left?'warning':strike?'active':'recovery',
        durationMs:duration*1000,remainingMs:(1-progress)*duration*1000,
      }:undefined);
      // In the study, show a successful feed and empty the sacs before the replay.
      if(id==='leech')actor.setBloodFill?.(t>=windup&&t<windup+active+recovery+.39?1:0);
      if(previous<release&&this.actionTime>=release)actor.attack?.(power?.id,spit);
    }
    actor.animate(this.time+=dt,view.pose==='walk'?1:0,bearing);
  }

  render(renderer:T.WebGLRenderer,view:SpecimenView,delta:number,reduced:boolean){
    const canvas=view.canvas;
    if(!canvas?.isConnected)return;
    const switched=view.id!==this.species||view.elite!==this.elite||view.pose!==this.pose;
    const breach=view.firstPlate==='left'?view.broken:-view.broken;
    const moved=view.seekFrame!==undefined||canvas!==this.lastView||this.lastYaw!==view.yaw||this.lastPitch!==view.pitch||
      this.lastZoom!==view.zoom||this.lastBroken!==breach;
    this.elapsed+=Math.min(.05,delta);
    if(!switched&&!moved&&this.elapsed<1/30)return;
    const world=renderer.domElement;
    const scale=Math.min(1.75,world.width/canvas.clientWidth,world.height/canvas.clientHeight);
    const w=Math.floor(canvas.clientWidth*scale),h=Math.floor(canvas.clientHeight*scale);
    if(!w||!h)return;
    const stable=!switched&&!moved&&view.paused&&canvas.width===w&&canvas.height===h;
    const sample=stable?this.settled:0;
    if(sample===samples.length)return;
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    if(switched)this.show(view,reduced);
    // Removing the final Mauler plate speeds up its windup. Preserve the
    // displayed pose and move the playhead to the same point in that phase.
    if(!switched&&this.timeline&&view.id==='mauler'&&
       (view.broken===3)!==(Math.abs(this.lastBroken)===3)){
      const old=this.timeline.first;
      this.timeline=studyTimeline(view);
      const next=this.timeline.first;
      this.actionTime=this.actionTime<old?this.actionTime*next/old:next+(this.actionTime-old);
      this.heldFrame=undefined;
    }
    const seeking=!!this.timeline&&view.seekFrame!==undefined;
    if(seeking)this.seek(view,reduced,switched);
    else view.seekFrame=undefined;
    if(this.lastBroken!==breach||((switched||seeking)&&view.broken)){
      // Changing plates leaves the lens, actor and animation clock alone.
      this.actor!.damage?.inspectPlates(view.broken,view.firstPlate);
      this.lastBroken=breach;
    }
    // Slow the pose clock while keeping input and presentation at the same cadence.
    if(!view.paused){
      this.heldFrame=undefined;
      this.advance(view,Math.min(.05,this.elapsed)*(view.slow ? .4 : 1));
    }
    if(this.timeline&&!sample)view.presentFrame?.(this.timeline,this.timeline.frame(this.actionTime));
    this.elapsed=0;
    this.lastView=canvas;
    this.lastYaw=view.yaw;
    this.lastPitch=view.pitch;
    this.lastZoom=view.zoom;
    const {camera,center,extent}=this;
    camera.aspect=w/h;
    const depth=Math.max(extent.x,extent.z);
    this.actor!.root.updateMatrixWorld(true);
    if(!sample)this.shade.update(this.deck,depth,this.actor!.damage?.missingParts);
    const angle=Math.sin(view.pitch),horizontal=Math.cos(view.pitch);
    // Perspective support distances for the near lip, far shoulder, and
    // widest visible section, including when a player orbits to deck level.
    const tangent=Math.tan(camera.fov*Math.PI/360);
    const rim=this.deck.scale.x*1.018;
    const support=center.y-this.deck.position.y;
    const off=Math.min(extent.y*.165,depth*.113)-.40*(this.rise-1)*extent.y;
    const floor=support+rim*.083-off;
    const rise=extent.y*this.rise-support+off;
    const fit=1/(.94*tangent);
    const nearLip=rim*(horizontal+angle*fit)+floor*(horizontal*fit-angle);
    const shoulder=rise*(angle+horizontal*fit)+rim*Math.abs(horizontal-angle*fit);
    const width=rim*Math.hypot(horizontal,fit/camera.aspect)+rise*angle;
    const distance=Math.max(shoulder,nearLip,width)/view.zoom;
    this.look.copy(center);
    this.look.y-=off/view.zoom;
    camera.position.set(Math.sin(view.yaw)*horizontal,angle,Math.cos(view.yaw)*horizontal)
      .multiplyScalar(distance).add(this.look);
    camera.lookAt(this.look);
    if(sample)camera.setViewOffset(w,h,samples[sample][0]/9,samples[sample][1]/9,w,h);
    else camera.updateProjectionMatrix();
    this.key.position.set(-2.2,3.9,2.1).multiplyScalar(depth).applyAxisAngle(T.Object3D.DEFAULT_UP,view.yaw).add(center);
    this.fill.position.set(3,1.5,2).applyAxisAngle(T.Object3D.DEFAULT_UP,view.yaw);
    this.rim.position.set(1,2,-3).applyAxisAngle(T.Object3D.DEFAULT_UP,view.yaw);

    // Keep the shared context's viewport, target and cached shadow decisions.
    // Copy directly between canvases before the browser discards the frame.
    const ratio=renderer.getPixelRatio(),target=renderer.getRenderTarget();
    const test=renderer.getScissorTest(),shadows=renderer.shadowMap;
    const enabled=shadows.enabled,needsUpdate=shadows.needsUpdate;
    const halo=this.halo,visible=halo?.visible,spill=this.spill,lit=spill?.visible;
    renderer.getViewport(this.viewport);
    renderer.getScissor(this.scissor);
    try{
      renderer.setRenderTarget(null);
      renderer.setViewport(0,0,w/ratio,h/ratio);
      renderer.setScissor(0,0,w/ratio,h/ratio);
      renderer.setScissorTest(true);
      shadows.enabled=true;
      shadows.needsUpdate=!sample;
      if(halo)halo.visible=false;
      if(spill)spill.visible=false;
      this.relief.apply();
      renderer.render(this.scene,camera);
      ctx.globalAlpha=1/(sample+1);
      ctx.drawImage(world,0,world.height-h,w,h,0,0,w,h);
      this.settled=view.paused?sample+1:0;
    }finally{
      ctx.globalAlpha=1;
      if(sample)camera.clearViewOffset();
      this.relief.restore();
      if(halo)halo.visible=visible!;
      if(spill)spill.visible=lit!;
      renderer.setViewport(this.viewport);
      renderer.setScissor(this.scissor);
      renderer.setScissorTest(test);
      renderer.setRenderTarget(target);
      shadows.enabled=enabled;
      shadows.needsUpdate=needsUpdate;
    }
  }

  dispose(){
    this.release();
    this.key.shadow.dispose();
    this.shade.texture.dispose();
    this.relief.dispose();
    this.deck.geometry.dispose();
    this.deck.material.map?.dispose();
    this.deck.material.dispose();
    this.base.geometry.dispose();
    this.base.material.dispose();
    if(this.scene.background instanceof T.Texture)this.scene.background.dispose();
    this.scene.clear();
    this.scene.environment=null;
    this.lastView=undefined;
  }
}

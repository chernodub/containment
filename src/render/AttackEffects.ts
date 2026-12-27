import { submitInstances, uploadPrefix } from './InstanceUploads';
import { grenadeHeight, DISCHARGE } from './vfx/Ordnance';
import type { CombatMotion } from './CombatMotion';
import { EliteTelegraphs, ELITE_INK } from './vfx/EliteTelegraphs';
import { Ichor } from './vfx/Ichor';
import { BoonVisuals } from './vfx/BoonVisuals';
import { formPalette } from './vfx/EvolutionArt';
import { emitSpecializationMuzzle, specMuzzlePalette } from './vfx/logisticsFx';
import { FULL_COMBAT_VIEWPORT, type CombatViewport } from './camera/HudCombatFraming';
import { BOSS_BODIES } from '../game/enemies/bossDefinitions';
import { SPECIES_RIG, isBroodSpecies } from '../game/enemies/species';
import { meleeStrikeContains, type MeleeStrikeShape } from '../game/enemies/meleeAttacks';
import { BROOD_PROJECTILES } from './vfx/BroodProjectiles';
import { MORTAR_DELAY_MS, MORTAR_POOL_SECONDS, MORTAR_WINDUP_MS, MORTAR_RADIUS, QUILL_ANGLES, QUILL_RADIUS, QUILL_SPEED, plated, shoots, swarms, type Shooter } from '../game/enemies/speciesTactics';
import { chargeReach, ENEMY_ATTACK_SHAPES } from '../game/enemies/attackShapes';
import { airspace, clipExpeditionLane } from '../game/world/expeditionGeometry';
import type { Telegraph } from './vfx/TelegraphBatch';
import type { EnemySnapshot } from '../game/enemies/EnemySystem';
import type { DepthGame, Bullet, GameEffect, Pool } from '../DepthGame';
import * as T from 'three';
import type { WeaponId } from '../game/combat/types';
import { EMPTY_LOOK, type BuildLook } from './abilities/BuildLook';
import { WallSurfaceProbe } from './wallSurface';
import type { GraphicsOptions } from './graphicsOptions';
import type { GraphicsTier } from './FrameBudget';
import type { DeathCue } from './DeathRagdolls';
import { VfxEngine, type VfxFeedback, type WeaponImpactTier } from './vfx/core/VfxEngine';
import { StampKind, StampOrient } from './vfx/core/VfxStampPool';
import { RibbonOrient, RibbonProfile } from './vfx/core/VfxRibbonPool';
import { ParticleKind } from './vfx/core/VfxParticlePool';
import { DECK_Y_BURST, hash1 } from './vfx/core/VfxMotion';
import type { VfxPaletteId } from './vfx/core/VfxPalette';

const WHITE = new T.Color(0xffffff);
const WARNING_LIMIT = 57;
const rackLength = (progress: number, mortar: boolean) => (.22 + .13 * progress) * (mortar ? .36 : 1);
// In the most spread-out case every hazard has its own quad. Keep the
// existing space for every spitter, recovery cue and elite on top of that.
const NATIVE_WARNING_CAPACITY = WARNING_LIMIT + 1 + 64;
const meleeWarningWeight = (family: string, elite = false) =>
  family === 'blister' ? .61 : swarms(family) ? (elite ? .17 : .12) :
    family === 'reaper' || family === 'stalker' ? .56 : plated(family) || family === 'carrier' || family === 'bell' ? .48 :
    family === 'viper' || family === 'harrier' ? .44 : elite ? .34 : .24;

export type AttackEffectOptions = Partial<GraphicsOptions> & { reducedMotion?: boolean; tier?: GraphicsTier };
export type AttackFeedback = {
  flash?: (event: { position: T.Vector3; color: number; intensity: number; radius: number; duration: number; priority: number }) => void;
  shockwave?: (event: { position: T.Vector3; radius: number; strength: number; duration: number }) => void;
  heat?: (event: { position: T.Vector3; radius: number; strength: number; duration: number }) => void;
  implode?: (event: { position: T.Vector3; radius: number; strength: number; duration: number }) => void;
  bounce?: (event: { position: T.Vector3; radius: number; color: number; strength: number; duration: number }) => void;
};

type StableWarning = { length?: number; angle?: number; p: T.Vector3; radius: number; age: number; life: number; arrival?: boolean; leak?: boolean };

export const PRIORITY_ACTOR_LIMIT = 130;

function weaponPalette(id: WeaponId | undefined, look?: BuildLook): VfxPaletteId {
  const core = look?.weapon?.core;
  if (core === 'cryo') return 'cryo';
  if (core === 'pyro') return 'pyro';
  if (core === 'arc') return 'arc';
  if (id === 'plasma') return 'plasma';
  if (id === 'rocket' || id === 'shotgun') return 'pyro';
  return 'ballistic';
}

const vertex = `uniform float style;attribute float effectFrame;varying float vFrame;attribute vec4 effectShape;varying vec4 vShape;attribute float effectAlpha;varying vec2 vUv;varying vec3 vColor;varying float vAlpha;varying vec3 warningAt;
void main(){vShape=effectShape;vFrame=effectFrame;vUv=uv;vColor=instanceColor;vAlpha=effectAlpha;warningAt=(modelMatrix*instanceMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}`;

const fragment = `uniform float flashScale;varying float vFrame;uniform float style;varying vec4 vShape;varying vec2 vUv;varying vec3 vColor;varying float vAlpha;
${ELITE_INK}
${BROOD_PROJECTILES}
uniform vec4 warningOrigin[${WARNING_LIMIT}];uniform vec4 warningSize[${WARNING_LIMIT}];uniform vec4 warningTime[${WARNING_LIMIT}];
uniform int primaryWarning;uniform float warningFillScale;varying vec3 warningAt;
uniform sampler2D warningDeck;
uniform vec2 warningDeckScale;
void main(){vec2 p=vUv*2.0-1.0;float d=length(p);float alpha=vAlpha;vec3 color=vColor;
vec2 warningWorld=warningAt.xz;
if(style>6.5){
 if(vFrame<-.5){
  if(d>1.0)discard;
  color=vec3(.008,.012,.007);alpha*=.36*(1.0-smoothstep(.20,1.0,d));
 }else if(vFrame>2.5){
  vec4 jet=mortarJet(p,vShape.xyz);
  color=jet.rgb; alpha*=jet.a;
 }else if(vFrame>1.5){
  vec4 pod=mortarGlob(p,vShape.x*7.5,1.);
  color=pod.rgb; alpha*=pod.a;
 }else if(vFrame>.5){
  vec4 shaft=shedSpine(p);
  color=shaft.rgb; alpha*=shaft.a;
 }else{
  // A liquid charge shears off two satellite drops. Its bright head sits
  // over the projectile and the whole wake stays inside the same quad.
  float beat=vShape.x*9.+vShape.y*2.;
  float tail=clamp((p.x+.92)/1.13,.0,1.);
  float bend=.15*sin(beat-p.x*6.)*(1.-tail);
  float ripple=.06*cos(2.*beat-p.x*9.);
  vec2 q=vec2(p.x-.18,p.y-bend);
  float bulb=length(vec2(q.x*1.09,q.y))-.685;
  float stream=max(abs(q.y)-(.066+.54*tail*tail+.036*ripple),abs(p.x+.42)-.54);
  float bead=length(vec2((p.x+.54-.036*sin(beat))*1.68,p.y-.51-bend))-.10;
  float fleck=length(vec2((p.x+.76)*1.51,p.y+.35-.054*cos(beat)))-.067;
  float sdf=min(min(bulb,stream),min(bead,fleck));
  float aa=clamp(fwidth(sdf)*.68,.016,.115);
  float skin=1.-smoothstep(-aa,aa,sdf);
  float coat=1.-smoothstep(-.16-aa,-.085+aa,sdf);
  float fluid=smoothstep(-.57,.14,q.y+.12*sin(beat+q.x*5.));
  float seed=length(vec2(q.x-.061,q.y-.022))-.256-ripple;
  float nucleus=1.-smoothstep(-.086,.072,seed);
  float meniscus=1.-smoothstep(.014,.081+aa,abs(bulb+.206));
  float glint=1.-smoothstep(.041,.15+aa,length((q-vec2(.195,.31))*vec2(.9,1.38)));
  color=mix(vec3(.012,.036,.006),mix(vec3(.125,.33,.017),vec3(.65,.92,.16),fluid),coat);
  color=mix(color,vec3(.91,1.,.52),max(nucleus,.76*meniscus*tail));
  color=mix(color,vec3(1.,1.,.78),max(glint,1.-smoothstep(-.036,aa,min(bead,fleck))));
  color+=vec3(.16,.29,.12)*flashScale*(glint+.66*nucleus);
  alpha*=skin*smoothstep(-1.,-.84,p.x);
 }
}
else if(style>5.5 && vFrame>3.5){
 vec4 elite=eliteInk(p,vFrame,vShape,flashScale);
 color=elite.rgb; alpha=elite.a;
}
else if(style>5.5 && vFrame>2.5){
 // A spent attack scrapes hot metal off the deck. Flecks drift back
 // against the attack direction until the actual recovery window ends.
 float heat=0.,dust=0.;
 for(int i=0;i<9;i++){
  float k=float(i)+vShape.y*16.;
  float seed=fract(k*.75488);
  float life=fract(seed-vShape.x*(1.15+.52*seed));
  float side=fract(k*.567+seed)*2.-1.;
  float reach=.37+.41*fract(k*.346);
  float u=p.x+.27-life*.56+(seed-.5)*.84;
  float v=p.y-side*(.72+.25*life)-u*(.24*side+.14*sin(k*9.));
  float tip=length(vec2(u/(.09+reach*.38),v/(.018+.016*seed)));
  float pulse=sin(life*3.14159);
  heat=max(heat,pulse*(1.-smoothstep(.46,1.05,tip)));
  dust=max(dust,pulse*(1.-smoothstep(.4,1.3,length(vec2(u*2.7,v*6.)))));
 }
 color=mix(vec3(.64,.30,.055),vec3(1.,.88,.55),heat);
 alpha*=max(heat,.38*dust)*(1.-smoothstep(.84,1.,d));
}
else if(style>5.5 && vFrame>1.5){
 vec4 volley=vShape.y>.5 ? mortarGlob(p,vShape.x*3.,0.) : quillRack(p,vShape.x);
 color=volley.rgb; alpha*=volley.a;
}
else if(style>5.5 && vFrame>.5){
 // Spitters draw a bead of acid forward between two closing mandibles.
 // This remains a short sign at the mouth, never a fake projectile path.
 float t=smoothstep(.04,1.,vShape.x);
 float x=vUv.x;
 float y=abs(p.y);
 float jaw=(.24+.44*(1.-t))*(1.-smoothstep(.19,.85,x));
 float pinch=smoothstep(.05,.24,x)*(1.-smoothstep(.68,.93,x));
 float barb=(1.-smoothstep(.07,.34,abs(y-jaw)))*pinch;
 float bead=length(vec2((x-.15-.24*t)*6.6,y));
 float pool=1.-smoothstep(.34+.23*t,.78+.14*t,bead);
 float pearl=1.-smoothstep(.04,.44,bead);
 color=mix(vec3(.31,.43,.09),vec3(.93,.65,.16),t);
 color=mix(color,vec3(.87,1.,.51)+.22*flashScale,pearl);
 alpha*=max(barb*(.33+.36*t),pool*(.53+.42*t));
}
else{
 float fill=0.,core=0.,key=0.,pulseInk=0.,queuedInk=0.,laneBoundary=1e4;
 float sweepInk=0.,laneFocus=0.,laneSparks=0.,laneHeat=0.,crest=0.;
 float grain=0.;
 bool painted=false;
 float leakRim=0.,leakFoam=0.,leakBase=0.,leakFill=0.;
 int first=int(vShape.x+.5),end=int(vShape.y+.5);
 for(int i=first;i<end;i++){
  vec4 o=warningOrigin[i],sz=warningSize[i],tm=warningTime[i];
  vec2 delta=warningWorld-o.xy;
  vec2 q=vec2(dot(delta,o.zw),dot(delta,vec2(-o.w,o.z)));
  bool lane=sz.w>.5&&sz.w<1.5;
  float radial=length(lane?vec2(q.x-clamp(q.x,0.,sz.y),q.y):q);
  float boundary=radial-sz.x, swing=0.;
  if(boundary>.08)continue;
  if(sz.w>1.5){
   float angle=atan(q.y,q.x);
   swing=angle/max(.001,sz.z);
   boundary=max(boundary,sin(clamp(abs(angle)-sz.z,-1.5708,1.5708))*radial);
  }
  if(boundary>.08)continue;
  if(tm.z<0.){
   // A queued claw leaves a faint nick at its reach, never a second
   // full attack silhouette over the committed swing.
   float nick=sz.w>1.5 ? smoothstep(.08,.27,sz.x+boundary-radial) : 0.;
   float width=sz.w>1.5 ? .042+.052*(1.-abs(clamp(swing,-1.,1.))) : .028;
   queuedInk=max(queuedInk,.18*(1.-.81*nick)*(1.-smoothstep(.008,width,abs(boundary))));
   continue;
  }
  // Only inked pixels need the stationary deck grain. Overlapping
  // silhouettes share that surface and one readable edge.
  if(!painted){
   vec2 grit=mat2(16.1,8.5,-11.3,20.7)*warningWorld;
   grain=.53*sin(grit.x)+.31*sin(grit.y*2.7)+.16*sin(grit.x*4.8-grit.y);
   painted=true;
  }
  if(tm.z>1.5){
   // Viscous folds collect at the locked radius. The warm pockets rise
   // through the film and break apart in the stippled light on the lip.
   float depth=-boundary;
   float phase=mix(.43,tm.x,warningMotion);
   vec2 flow=q*3.1+sin(q.yx*2.7+phase*vec2(-4.3,3.8));
   float curl=sin(flow.x+.79*sin(flow.y)+phase*3.7);
   float breakage=sin(1.7*flow.y+curl*1.6-phase*5.4);
   float beads=smoothstep(-.39,.9,.42*curl+.74*breakage+.13*grain);
   float fold=depth-.16-.097*curl-.26*beads-.019*grain;
   float lip=1.-smoothstep(.009,.053+.052*beads,abs(fold));
   float slick=1.-smoothstep(.024,.23,abs(fold+.081));
   float boil=smoothstep(.57,.98,.44*curl+.43*breakage+.23*sin(flow.x*2.7-flow.y+phase*7.));
   float pocket=1.-smoothstep(.02,.119,abs(boil-.49));
   float foam=max(lip*(.13+.73*beads),max(.44*slick*beads,.48*pocket+.24*boil));
   float rim=1.-smoothstep(.01,.034+.026*beads,abs(depth));
   leakRim=max(leakRim,rim);
   leakFoam=max(leakFoam,smoothstep(.039,.099,depth)*foam);
   leakBase=max(leakBase,1.-smoothstep(.047,.079+.042*beads,abs(depth-.019)));
   leakFill=max(leakFill,smoothstep(0.,.04,depth)*(.071+.087*tm.x+.061*beads+.1*slick)*warningFillScale);
   continue;
  }
  int leader=int(tm.w);
  bool primary=leader==primaryWarning || i==primaryWarning;
  float pulse=primary ? sin(3.14159*clamp(warningTime[max(0,primaryWarning)].y/.2,0.,1.))*flashScale : 0.;
  float urgent=primary?1.-smoothstep(.05,.42,tm.y):0.;
  float advance=lane?smoothstep(0.,max(.08,sz.y+sz.x),q.x):smoothstep(0.,sz.x,radial);
  float progress=clamp(tm.x,0.,1.);
  float phase=mix(.47,progress,warningMotion);
  float inside=1.-smoothstep(-.02,.0,boundary);
  float charge=smoothstep(.17,.95,progress);
  float focus=primary ? 1. : (tm.z>.5 ? .79 : .51);
  fill=max(fill,inside*(.036+.052*advance+.044*charge*focus)*warningFillScale);
  if(lane){
   // Keep the locked shot connected between moving streaks.
   if(sz.z>0.)core=max(core,.36*inside*(1.-smoothstep(.028,.083,abs(q.y))));
   laneBoundary=min(laneBoundary,boundary);
   laneFocus=max(laneFocus,focus);
   vec4 lead=warningOrigin[leader],extent=warningSize[leader];
   float along=dot(warningWorld-lead.xy,lead.zw);
   float front=mix(0.,extent.y+extent.x,clamp(warningTime[leader].x,.12,1.));
   float crosswind=dot(warningWorld-lead.xy,vec2(-lead.w,lead.z));
   float side=clamp(crosswind/max(.001,extent.x),-1.,1.);
   // The centre leads two slipping shoulders. Broken splinters peel
   // back from the advancing pressure wave, all inside the same union.
   float shoulderLag=side*side*min(.73,.59*extent.x);
   float gust=sin(side*7.7+phase*6.)*.033+.018*grain;
   float edge=abs(along-front+shoulderLag+gust);
   float hull=1.-smoothstep(-.015,.035,boundary);
   float stroke=hull*(1.-smoothstep(.032+.005*pulse,.085+.014*pulse,edge));
   // Short hot filings race down the shoulders of a charge. Its leading
   // edge still follows the first enemy in the native union.
   float gusts=sin(q.x*2.7-phase*7.+q.y*2.4);
   float rake=q.y*19.+1.37*gusts+.29*grain;
   float skip=sin(along*5.5-18.*phase+1.3*sin(q.y*13.));
   float fleck=smoothstep(.39,1.,sin(rake)*.82+.42*skip+.26*grain);
   float shoulder=smoothstep(.23,.83,abs(q.y)/sz.x);
   float filings=fleck*shoulder*max(.29,.64+.37*skip);
   float glow=1.-smoothstep(.03,.47,edge);
   float wake=1.-smoothstep(.011,.045,abs(along-front+.24+shoulderLag+gust*1.7+.15*side));
   float behind=front-along-shoulderLag;
   float roll=smoothstep(-.1,.33,behind)*(1.-smoothstep(.4,2.46,behind));
   float peel=abs(abs(side)-.94+.34/(1.+max(0.,behind)*2.)+.54*gust);
   float jets=roll*(1.-smoothstep(.01,.094,peel));
   float blade=(1.-smoothstep(.009,.073,edge))*smoothstep(-.9,.09,side+.52+.37*grain);
   // A shadow immediately ahead of the crest separates it from lamps
   // in Freight Hold. The centre travels on the native warning clock.
   float ridge=1.-smoothstep(.012,.154,abs(behind+.064-gust));
   key=max(key,inside*focus*.68*ridge);
   crest=max(crest,inside*focus*max(.88*blade,.95*jets));
   laneHeat=max(laneHeat,focus*smoothstep(-.64,.94,.71*gusts+.52*skip+.29*grain));
   laneSparks=max(laneSparks,inside*focus*(.33+.52*fleck+.15*skip));
   sweepInk=max(sweepInk,inside*focus*max(.72*filings+.22*glow,.61*wake*shoulder)*warningFillScale);
   core=max(core,stroke*(.72+.28*abs(side))*(primary ? .68+.21*urgent : .41));
   pulseInk=max(pulseInk,stroke*pulse);
  }else if(sz.w>1.5){
   // Strike from the heel of a curved talon to the tip. Feather the
   // sides back to the foot. The native distance still clips every mark.
   float depth=sz.x-radial;
   float u=clamp(.5+.5*swing,0.,1.);
   float arch=4.*u*(1.-u);
   float head=phase*1.14-.07;
   float whip=1.-smoothstep(.018,.28,abs(u-head));
   float after=smoothstep(-.05,.17,head-u)*(1.-smoothstep(.2,.7,head-u));
   float drag=sin(q.y*8.6+q.x*3.1+phase*3.8);
   float tooth=smoothstep(-.58,.81,.62*grain+.54*drag);
   float wet=.012*drag+.016*grain;
   float depthScale=min(1.,.51*sz.x);
   float shoulder=arch*(1.17-.53*u);
   float brush=depthScale*shoulder*(.12+.14*whip+.083*after+.09*tooth);
   float blade=1.-smoothstep(.01,.048+brush,depth+wet);
   float tip=1.-smoothstep(.004,.027+.036*whip,abs(depth-.016+wet*.59));
   // Splinter the broad shoulder into two uneven, curved undercuts.
   float hook=depthScale*(.065+.41*arch+.44*(1.-u)*(1.-u));
   float split=abs(depth-hook+.036*grain-.045*drag);
   float spur=1.-smoothstep(.005,.014+.089*shoulder,split);
   float tine=1.-smoothstep(.006,.056,abs(depth-1.42*hook+.036*drag));
   float rake=(.73*spur+.49*tine)*arch*(.46+.33*tooth+.55*after+.42*whip);
   // Leave a scorched, soft edge down the flanks, with only short
   // trailing streaks in the direction of the blow.
   float side=(1.-abs(swing))*radial*sz.z;
   float feather=smoothstep(-.004,.126+.25*(1.-tooth),side);
   float flank=1.-smoothstep(.013,.16+.27*tooth,abs(side-.16-.16*drag-.15*grain));
   float ember=flank*tooth*(.11+.42*advance);
   float front=sz.x*(.10+.90*phase);
   float wash=1.-smoothstep(.026,.22,abs(radial-front+.081*grain+.046*drag));
   float heat=max(ember,max(rake,blade*(.50+.32*tooth+.17*after)))*feather;
   float soot=1.-smoothstep(.032,.128+brush,abs(depth));
   key=max(key,focus*soot*(.55+.18*charge)*feather*(1.-smoothstep(.0,.061,boundary)));
   sweepInk=max(sweepInk,inside*focus*max(heat,wash*(.08+.29*tooth)*feather)*warningFillScale);
   float bevel=(1.-smoothstep(.003,.023,boundary))*tip*(.29+.76*arch);
   core=max(core,focus*bevel*(.54+.19*urgent+.08*pulse));
   crest=max(crest,inside*focus*whip*blade*(.39+.32*tooth+.13*pulse)*feather);
   pulseInk=max(pulseInk,max(bevel*pulse,inside*whip*blade*focus*.63));
  }else{
   float edge=abs(boundary);
   float limit=1.-smoothstep(.003,.032,boundary);
   float front=sz.x*(.10+.90*phase);
   float curl=sin(q.y*11.7+q.x*3.3+phase*4.1);
   float chips=smoothstep(-.41,.84,.43*curl+.87*grain);
   float sweep=1.-smoothstep(.009,.17,abs(radial-front+.064*grain+.039*curl));
   float stroke=limit*(1.-smoothstep(.008+.005*pulse,.028+.006*pulse,edge));
   float dark=1.-smoothstep(.029,.083+.049*chips,edge);
   key=max(key,(primary?.72:.42)*dark);
   float lip=1.-smoothstep(.019,.083+.26*chips,edge);
   float rake=sin(21.*q.y+1.5*curl-1.6*q.x*q.x+.4*grain);
   float scratch=smoothstep(.64,.99,rake)*smoothstep(.23,.82,advance+.21*grain);
   float streak=(.061+.22*chips)*scratch*(.4+.6*charge);
   float fire=lip*(.16+.45*chips)+sweep*(.083+.3*chips);
   sweepInk=max(sweepInk,inside*focus*max(streak,fire)*warningFillScale);
   core=max(core,stroke*(primary?.58+.19*urgent+.08*pulse:.36));
   pulseInk=max(pulseInk,stroke*pulse);
  }
 }
 if(!painted&&queuedInk<.003)discard;
 // Draw the torn wake against the outside of the merged lanes. An
 // uninterrupted hairline at the true limit stays visible between sparks.
 float hullInk=0.,emberLip=0.;
 if(laneFocus>0.){
  float hullDistance=abs(laneBoundary);
  float hair=1.-smoothstep(.004,.023+.012*laneHeat,hullDistance);
  float lick=1.-smoothstep(.018,.083+.29*laneHeat,hullDistance);
  float peel=abs(laneBoundary+.056+.23*laneHeat+.033*grain);
  float shard=1.-smoothstep(.008,.028+.054*laneHeat,peel);
  emberLip=max(lick*(.37+.63*laneHeat),shard*(.31+.77*laneHeat))*laneSparks;
  hullInk=max(hair*(.17+.13*laneFocus+.39*laneHeat),emberLip);
  float soot=1.-smoothstep(.024,.068+.048*laneHeat,hullDistance);
  key=max(key,soot*(.17+.34*laneFocus+.24*laneHeat));
 }
 vec3 ember=vec3(.94,.066,.023);
 vec3 primaryEmber=vec3(1.,.32,.08);
 float ink=max(fill,key);
 color=mix(vec3(.012,.008,.009),vec3(.36,.09,.06),fill/max(.001,fill+key));
 color=mix(color,mix(ember,primaryEmber,emberLip*.9),clamp(hullInk*2.2,0.,1.));
 color=mix(color,mix(ember,primaryEmber,clamp(pulseInk+.31+.21*grain,0.,1.)),clamp(core*1.8,0.,1.));
 alpha=max(max(ink,hullInk),core);
 float paint=smoothstep(.04,.17,sweepInk)*smoothstep(-.24,.05,sweepInk-alpha);
 color=mix(color,mix(ember,primaryEmber,clamp(.24+.27*grain+.64*pulseInk,0.,1.)),paint);
 alpha=max(alpha,sweepInk);
 color=mix(color,vec3(1.,.51,.12),crest);
 alpha=max(alpha,crest);
 if(queuedInk>alpha){color=vec3(.38,.13,.10);alpha=queuedInk;}
 if(leakFill>alpha){color=vec3(.63,.10,.018);alpha=leakFill;}
 if(leakBase>alpha){color=vec3(.018,.008,.004);alpha=.92*leakBase;}
 float ventInk=max(leakRim,leakFoam);
 color=mix(color,mix(vec3(1.,.19,.022),vec3(1.,.60,.075),leakFoam),ventInk);
 alpha=max(alpha,.96*ventInk);
}
// Keep the warning on the deck. Raised links and mouth cues can span a gap.
// The projectile material and worlds without a map leave the scale at zero.
if(warningDeckScale.x>0. && warningAt.y<.10){
 vec2 uv=warningWorld*warningDeckScale;
 if(any(greaterThan(abs(uv-.5),vec2(.5))))discard;
 alpha*=smoothstep(.56,.94,texture2D(warningDeck,uv).a);
}
if(alpha<.003)discard;gl_FragColor=vec4(color,alpha);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

function createWarningPool(scene: T.Scene, geometry: T.BufferGeometry, count: number, style: number) {
  geometry.setAttribute('effectShape', new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('effectFrame', new T.InstancedBufferAttribute(new Float32Array(count), 1));
  const alpha = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  alpha.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('effectAlpha', alpha);
  const material = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      style: { value: style }, flashScale: { value: 1 }, warningMotion: { value: 1 },
      warningDeck: { value: null }, warningDeckScale: { value: new T.Vector2() },
    },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.NormalBlending,
  });
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0, WHITE);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

/**
 * Clean-slate combat effects owner.
 * Owns the single `VfxEngine`, plus the preserved hostile warning union, hostile projectiles,
 * EliteTelegraphs, and Ichor decal/spray systems.
 * ZERO legacy fire/glow/smoke/debris/pulse/slash/beam pools or flipbook PNGs.
 */
export class AttackEffects {
  readonly elite = new EliteTelegraphs();
  readonly ichor: Ichor;
  readonly vfx: VfxEngine;
  readonly boons: BoonVisuals;
  readonly vfxMeshesReady: Promise<void>;

  private readonly emptyPriorityTexture = new T.DataTexture(new Uint8Array(4), 1, 1, T.RGBAFormat);
  private readonly maskedGround: T.ShaderMaterial[] = [];

  private nativeCount = 0;
  private readonly nativeWarnings = Array.from({ length: 40 }, () => ({
    bearingOffset: 0,
    active: false, brooding: false, secondPod: { shape: 'circle', x: 0, z: 0 } as Telegraph,
    id: 0, family: '', melee: false, later: false, striking: false, heavy: false,
    weight: 1, durationMs: 1, remainingMs: 0,
    shape: { shape: 'line', x: 0, z: 0, length: -1, width: 0, angle: 0 } as Telegraph,
  }));
  private readonly shooters = new Map<number, { family: Shooter; x: number; y: number; z: number; angle: number; progress: number; fade: number }>();
  // Bind once at launch. A later stun, turn, death or ID reuse cannot
  // tow a round that's already airborne back to the animal.
  private readonly mortarOrigins = new WeakMap<Pool, T.Vector3>();
  private readonly shotOrigins = new WeakMap<Bullet, { x: number; y: number; z: number; range: number }>();
  private readonly clawArc: number[] = [];
  private readonly activeShooters = new Set<number>();
  private readonly warningFrom = { x: 0, y: 0 };
  private readonly warningTo = { x: 0, y: 0 };
  private warningFrustum: T.Frustum | undefined;
  private readonly warningBounds = new T.Sphere();
  private readonly stableWarnings: StableWarning[] = [];

  private hostileMesh: T.InstancedMesh;
  private hostileWarningMesh: T.InstancedMesh;
  private bossWarning: { x: number; z: number; radius: number; progress: number } | null = null;
  private readonly priorityViewport = new T.Vector2(1, 1);
  private priorityCamera: T.Camera | undefined;
  private readonly priorityPoint = new T.Vector3();
  private readonly warningMarineShape: { kind: 'cone' | 'line'; range: number; width: number; halfAngle: number } = { kind: 'cone', range: 0, width: 0, halfAngle: 0 };
  private readonly primaryWarning = { value: -1 };
  private readonly warningOrigins = Array.from({ length: WARNING_LIMIT }, () => new T.Vector4());
  private readonly warningSizes = Array.from({ length: WARNING_LIMIT }, () => new T.Vector4());
  private readonly warningTimes = Array.from({ length: WARNING_LIMIT }, () => new T.Vector4());
  private readonly originBuffer = new Float32Array(this.warningOrigins.length * 4);
  private readonly sizeBuffer = new Float32Array(this.warningSizes.length * 4);
  private readonly timeBuffer = new Float32Array(this.warningTimes.length * 4);
  private lastStrikeOwner = -1;
  private releaseStrength = 0;
  private readonly warningOwners = new Int32Array(WARNING_LIMIT);
  private readonly warningFamilies: string[] = Array(WARNING_LIMIT).fill('');
  private readonly warningParents = new Int16Array(WARNING_LIMIT);
  private readonly warningSoonest = new Int16Array(WARNING_LIMIT);
  private warningCount = 0;
  private readonly patches = Array.from({ length: WARNING_LIMIT }, () => ({
    minX: 0, minZ: 0, maxX: 0, maxZ: 0, first: 0, end: 0,
  }));
  private patchCount = 0;
  private readonly unionFillScale = { value: 1 };
  private warningCoverage = 0;

  private readonly dummy = new T.Object3D();
  private readonly forward = new T.Vector3();
  private readonly bulletPosition = new T.Vector3();
  private readonly boonOrigin = new T.Vector3();
  private readonly lookV = new T.Vector3();
  private readonly contactPoint = new T.Vector3();
  private readonly shooterRayEnd = new T.Vector3();
  private readonly priorityShape = { shape: 'circle' as const, x: 0, z: 0, radius: 0 };

  private options: AttackEffectOptions = { flashIntensity: 1, reducedMotion: false, tier: 'high', dynamicLights: true, distortion: true };
  private feedback: AttackFeedback = {};
  private readonly gatedVfxFeedback: VfxFeedback = {
    flash: event => {
      if (this.options.dynamicLights === false || !(this.options.flashIntensity ?? 1)) return;
      this.feedback.flash?.(event);
    },
    shockwave: event => {
      if (this.options.distortion === false || this.options.reducedMotion) return;
      this.feedback.shockwave?.(event);
    },
    heat: event => {
      if (this.options.distortion === false || this.options.reducedMotion) return;
      this.feedback.heat?.(event);
    },
    implode: event => {
      if (this.options.distortion === false || this.options.reducedMotion) return;
      this.feedback.implode?.(event);
    },
    bounce: event => this.feedback.bounce?.(event),
  };
  private look: BuildLook = EMPTY_LOOK;
  private wallProbe = new WallSurfaceProbe();
  private readonly wallQueue: (() => void)[] = [];
  private disposed = false;
  private seed = 1;
  // The native hit can precede this frame's muzzle pose or follow another
  // discharge. Start each shot at the socket, then keep the last rendered
  // tip to span the gap between the last in-flight sample and the contact.
  private readonly shotTips = Array.from({ length: 16 }, () => ({ id: '', point: new T.Vector3() }));
  private readonly bridges = Array.from({ length: 32 }, () => ({
    id: '', end: new T.Vector3(), fx: 0, fz: 0, palette: 'ballistic' as VfxPaletteId, weapon: 'pistol' as WeaponId,
  }));
  private muzzleCursor = 0;
  private bridgeCount = 0;
  private readonly rocketTrails = new Map<Bullet, number>();
  private readonly liveRockets = new Set<Bullet>();
  private readonly bulletIds = new WeakMap<Bullet, number>();
  private nextBulletId = 1;

  constructor(scene: T.Scene, _loader?: T.TextureLoader, private world?: T.Object3D) {
    this.emptyPriorityTexture.needsUpdate = true;

    this.ichor = new Ichor(scene, this.emptyPriorityTexture);
    this.maskedGround.push(this.ichor.batch.mesh.material);

    this.vfx = new VfxEngine(scene, this.emptyPriorityTexture);
    this.vfxMeshesReady = this.vfx.prepare();

    this.boons = new BoonVisuals(this.vfx, {
      flash: (x, y, z, color, intensity, radius, duration, priority) =>
        this.flash(this.boonOrigin.set(x, y, z), color, intensity, radius, duration, priority),
      shockwave: (x, z, radius, strength, duration) => {
        if (this.options.distortion === false || this.options.reducedMotion) return;
        this.feedback.shockwave?.({ position: this.boonOrigin.set(x, .1, z), radius, strength, duration });
      },
      heat: (x, z, radius, strength, duration) => {
        if (this.options.distortion === false || this.options.reducedMotion) return;
        this.feedback.heat?.({ position: this.boonOrigin.set(x, .1, z), radius, strength, duration });
      },
      implode: (x, z, radius, strength, duration) => {
        if (this.options.distortion === false || this.options.reducedMotion) return;
        this.feedback.implode?.({ position: this.boonOrigin.set(x, .1, z), radius, strength, duration });
      },
      bounce: (x, z, radius, color, strength, duration) => {
        this.feedback.bounce?.({ position: this.boonOrigin.set(x, .1, z), radius, color, strength, duration });
      },
    });

    this.hostileMesh = createWarningPool(scene, new T.PlaneGeometry(2, 2), 320, 7);
    this.hostileMesh.name = 'hostile-projectiles';
    this.hostileMesh.renderOrder = 40;
    (this.hostileMesh.material as T.Material).depthTest = true;

    this.hostileWarningMesh = createWarningPool(scene, new T.PlaneGeometry(2, 2), NATIVE_WARNING_CAPACITY + 16, 6);
    this.hostileWarningMesh.name = 'hostile-warning-union';
    this.hostileWarningMesh.renderOrder = 30;
    (this.hostileWarningMesh.material as T.Material).depthTest = true;
    Object.assign((this.hostileWarningMesh.material as T.ShaderMaterial).uniforms, {
      warningOrigin: { value: this.originBuffer },
      warningSize: { value: this.sizeBuffer },
      warningTime: { value: this.timeBuffer },
      primaryWarning: this.primaryWarning,
      warningFillScale: this.unionFillScale,
    });
  }

  /** Borrow the room light field. Only its alpha describes deck coverage. */
  setWarningDeck(texture: T.Texture | undefined, width: number, depth: number): void {
    const u = (this.hostileWarningMesh.material as T.ShaderMaterial).uniforms;
    u.warningDeck.value = texture ?? null;
    u.warningDeckScale.value.set(texture ? 1 / width : 0, texture ? 1 / depth : 0);
  }

  setWarningFrustum(frustum: T.Frustum): void { this.warningFrustum = frustum; }
  private warningVisible(x: number, z: number, radius: number, length = 0, angle = 0, y = .04): boolean {
    if (!this.warningFrustum) return true;
    const halfLength = length * .5;
    this.warningBounds.center.set(x + Math.cos(angle) * halfLength, y, z + Math.sin(angle) * halfLength);
    this.warningBounds.radius = halfLength + radius;
    return this.warningFrustum.intersectsSphere(this.warningBounds);
  }

  warningNear(x: number, z: number, padding = .8): boolean {
    if (this.elite.near(x, z, padding)) return true;
    for (const warning of this.nativeWarnings) {
      if (!warning.active) continue;
      if (warning.brooding && Math.hypot(x - warning.secondPod.x, z - warning.secondPod.z) <= (warning.secondPod.radius ?? 0) + padding) return true;
      const w = warning.shape, dx = x - w.x, dz = z - w.z, angle = w.angle ?? 0;
      const reach = Math.max(w.radius ?? 0, w.length ?? 0) + (w.width ?? 0) * .5 + padding;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      if (w.shape === 'line' || w.shape === 'wall') {
        const along = dx * Math.cos(angle) + dz * Math.sin(angle), side = -dx * Math.sin(angle) + dz * Math.cos(angle);
        const outside = Math.max(0, -along, along - (w.length ?? 0)), radius = (w.width ?? 0) * .5 + padding;
        if (outside * outside + side * side <= radius * radius) return true;
      } else {
        const radius = (w.radius ?? 0) + padding;
        if (dx * dx + dz * dz > radius * radius) continue;
        if (w.shape !== 'cone' || Math.abs(Math.atan2(Math.sin(Math.atan2(dz, dx) - angle), Math.cos(Math.atan2(dz, dx) - angle))) <= (w.arc ?? Math.PI) * .5 + Math.asin(Math.min(1, padding / Math.max(padding, Math.hypot(dx, dz))))) return true;
      }
    }
    for (const w of this.stableWarnings) if (w.age < w.life && Math.hypot(x - w.p.x, z - w.p.z) <= w.radius + padding) return true;
    const boss = this.bossWarning;
    return !!boss && Math.hypot(x - boss.x, z - boss.z) <= boss.radius + padding;
  }

  forEachHostilePriority(visit: (shape: Readonly<Telegraph>) => void): void {
    this.elite.visit(visit);
    for (const warning of this.nativeWarnings) if (warning.active && warning.shape.length !== -1) {
      visit(warning.shape);
      if (warning.brooding) visit(warning.secondPod);
    }
    for (const w of this.stableWarnings) {
      if (w.age >= w.life) continue;
      const s = this.priorityShape;
      s.x = w.p.x; s.z = w.p.z; s.radius = w.radius;
      visit(s);
    }
    if (this.bossWarning) {
      const s = this.priorityShape, w = this.bossWarning;
      s.x = w.x; s.z = w.z; s.radius = w.radius;
      visit(s);
    }
  }

  forEachShooterPriority(visit: (x: number, y: number, z: number, angle: number, id: number) => void): void {
    for (const [id, cue] of this.shooters) visit(cue.x, cue.y, cue.z, cue.angle, id);
  }

  setGroundPriorityTexture(texture: T.Texture | undefined, sample = true): void {
    const tex = texture ?? this.emptyPriorityTexture;
    for (const material of this.maskedGround) {
      material.uniforms.abilityPriorityMap.value = tex;
      material.uniforms.diagnosticPrioritySampling.value = sample;
    }
    this.vfx.setPriorityTexture(tex, sample);
  }

  showFloorDecals(visible: boolean): void {
    this.ichor.batch.mesh.visible = visible;
  }

  setOptions(options: AttackEffectOptions): void {
    this.options = { ...this.options, ...options, flashIntensity: T.MathUtils.clamp(options.flashIntensity ?? this.options.flashIntensity ?? 1, 0, 1) };
    const low = this.options.tier === 'low';
    const calm = !!this.options.reducedMotion;
    const flash = (this.options.flashIntensity ?? 1) * (calm ? .55 : 1);
    this.ichor.setOptions(low, calm);
    this.vfx.setOptions(low, calm, flash);
    this.boons.setOptions(low, calm, flash);
    (this.hostileMesh.material as T.ShaderMaterial).uniforms.flashScale.value = flash;
    const warning = (this.hostileWarningMesh.material as T.ShaderMaterial).uniforms;
    warning.flashScale.value = flash;
    warning.warningMotion.value = calm ? 0 : 1;
  }

  setFeedback(feedback: AttackFeedback): void {
    this.feedback = feedback;
    this.vfx.setFeedback(this.gatedVfxFeedback);
  }

  prepareContact(deck: DepthGame['geometry'], impacts: readonly GameEffect[]): void {
    const feedback = this.feedback;
    this.feedback = {};
    this.vfx.setFeedback({});
    try {
      this.ichor.setDeck(deck, new T.Frustum());
      for (const hit of impacts) this.event(hit, 'none', 'crawler');
    } finally {
      this.feedback = feedback;
      this.vfx.setFeedback(this.gatedVfxFeedback);
      this.clear();
    }
  }

  setBuildLook(look: BuildLook): void { this.look = look; }
  setPriorityScene(scene: T.Object3D): void { scene.add(this.hostileMesh); }
  setPriorityViewport(width: number, height: number): void { this.priorityViewport.set(Math.max(1, width), Math.max(1, height)); }
  beginPriorityActors(camera: T.Camera): void { this.priorityCamera = camera; this.vfx.setCamera(camera); }
  addPriorityActor(_x: number, _z: number, _radius: number, _height: number): void {}
  setWorld(world: T.Object3D, probe: WallSurfaceProbe): void { this.wallQueue.length = 0; this.world = world; this.wallProbe = probe; }

  private flash(position: T.Vector3, color: number, intensity: number, radius: number, duration: number, priority: number): void {
    if (this.options.dynamicLights === false || !(this.options.flashIntensity ?? 1)) return;
    this.feedback.flash?.({
      position, color,
      intensity: intensity * (this.options.flashIntensity ?? 1) * (this.options.reducedMotion ? .5 : 1),
      radius, duration, priority,
    });
  }

  shot(p: T.Vector3, angle: number, id: WeaponId, form?: GameEffect['form'], spec?: GameEffect['spec'], heatFraction?: number, ejectPos?: T.Vector3, precision?: boolean, shotId?: string): void {
    if (this.disposed) return;
    if (shotId) {
      const tip = this.shotTips[this.muzzleCursor++ % this.shotTips.length];
      tip.id = shotId;
      tip.point.copy(p);
    }
    // Unified SINGLE muzzle flash tinted by weapon form / specialization (zero stacked 6-stamp muzzles!).
    const pal = formPalette(form) ?? specMuzzlePalette(spec) ?? weaponPalette(id, this.look);
    const formBoost = form === 'Daybreak' || form === 'Quake' ? 1.14 : form ? 1.06 : 1;
    const power = (id === 'shotgun' ? 1.24 : id === 'rocket' ? 1.30 : id === 'rifle' ? 1.0 : id === 'pistol' ? 0.84 : 0.98) * formBoost;
    const profile = DISCHARGE[id];
    const kind = (id === 'pistol' || id === 'rifle' || id === 'shotgun' || id === 'plasma' || id === 'rocket') ? id : undefined;
    // skipLight: DepthRenderer.muzzle owns the dedicated player PointLight, freeing LightPool slots for impacts
    this.vfx.emitMuzzle(
      p.x, p.y, p.z, angle, pal, power,
      id !== 'plasma' && id !== 'rocket',
      profile.light * 0.72,
      kind,
      ejectPos,
      { precision, heatFraction, skipLight: true },
    );
    if (spec) emitSpecializationMuzzle(this.vfx, p.x, p.y, p.z, angle, spec);
  }

  event(e: GameEffect, deathCue: DeathCue = 'none', targetFamily?: string, frozenBody?: T.Vector3,
    actor?: { root: T.Object3D; height: number }, lift = 0): void {
    if (this.disposed) return;
    if (e.type === 'brood-heal') {
      const x=e.x/32,z=e.y/32;
      if(e.family==='leech'){
        // Draw the droplets from the near side of the suit into the crop.
        // The same wet bead as the acid splash, without its bounce or trail.
        const dx=((e.fromX??e.x)-e.x)/32, dz=((e.fromY??e.y)-e.y)/32;
        const height=(actor?.height??1)*.71;
        for(let i=0;i<6;i++){
          const a=i*2.4,life=.16+i*.022;
          const ox=.74*dx+.15*Math.cos(a),oz=.74*dz+.15*Math.sin(a);
          const y=.86+.19*Math.sin(a*2);
          this.vfx.particles.spawn({
            kind:ParticleKind.AcidDrop,palette:'hostileStrike',x:x+ox,y,z:z+oz,
            vx:-ox/life,vy:(height-y)/life+6*life,vz:-oz/life,
            gravity:12,drag:0,bounce:0,size:.107+.017*Math.cos(a),life,delay:i*.013,
            midRgb:[.68,.005,.033],coreRgb:[1,.11,.17],hdr:1.28,
          });
        }
        return;
      }
      for(let i=0;i<5;i++){
        const a=i*2.4, life=.21+i*.032;
        const ox=.43*Math.cos(a),oz=.43*Math.sin(a);
        this.vfx.stamps.spawn({kind:StampKind.ElectricBurst, palette:'plasma',
          x:x+ox,y:.45+.09*i,z:z+oz, vx:-ox/life,vy:.54,vz:-oz/life,
          scale0:.19,scale1:.41,life,hdr:.96});
      }
      return;
    }
    if ((e.type === 'enemy-warning' || e.type === 'enemy-attack') && e.elitePower && e.elitePower !== 'charge') {
      if ((e.elitePower === 'link' || e.elitePower === 'mend') && e.elitePhase === 'break') {
        this.elite.snap(e);
        this.vfx.stamps.spawn({
          kind: StampKind.ElectricBurst, palette: 'hostileStrike',
          x: e.x / 32, y: 0.72, z: e.y / 32, scale0: 0.55, scale1: 1.18, life: 0.20, hdr: 1.10,
        });
      } else if (e.elitePhase === 'active' && e.elitePower !== 'mend') {
        this.vfx.stamps.spawn({
          kind: StampKind.ShockRing, palette: 'hostileStrike',
          x: e.x / 32, y: DECK_Y_BURST, z: e.y / 32, scale0: 0.55, scale1: 1.45, life: 0.20, orient: StampOrient.Deck, inkWidth: 0.0, hdr: 0.86,
        });
      }
      return;
    }
    if (e.elementalImpact) {
      this.boons.event(e);
      return;
    }
    if (e.type === 'card-paid' || e.type === 'protocol-trigger') {
      this.boons.event(e);
      return;
    }
    if (e.type === 'boon' && !e.planReaction) {
      this.boons.event(e);
      // Single ownership: VfxEngine.emitExplosion already owns explosion shockwaves.
      return;
    }

    const p = this.lookV.set(e.x / 32, (e.type === 'explosion' || e.radius !== undefined) ? .12 : .82, e.y / 32);
    if (e.bodyImpact) {
      p.y = T.MathUtils.clamp((actor?.height ?? 1) * .62, .35, 2.2);
      this.ichor.spray(p, e.angle ?? 0, .86, false, false);
      this.vfx.emitImpact(p.x, p.y, p.z, e.angle ?? 0, 'breacher', 'medium', false);
      return;
    }
    if (e.planReaction) {
      this.vfx.ribbons.tracer(e.x / 32, .55, e.y / 32, (e.targetX ?? e.x) / 32, .55, (e.targetY ?? e.y) / 32, 'logistics', 0.14, 0.28, 1.10);
      return;
    }
    if (e.type === 'recovery-stagger' || e.type === 'arrival-wound') {
      this.vfx.stamps.spawn({
        kind: e.type === 'arrival-wound' ? StampKind.ImpactStar : StampKind.ShockRing,
        palette: e.type === 'arrival-wound' ? 'hostileStrike' : 'breacher',
        x: p.x, y: e.type === 'arrival-wound' ? 0.65 : DECK_Y_BURST, z: p.z,
        scale0: 0.4, scale1: e.type === 'arrival-wound' ? 1.2 : 1.1,
        life: 0.26, orient: e.type === 'arrival-wound' ? StampOrient.Billboard : StampOrient.Deck,
        inkWidth: e.type === 'arrival-wound' ? 0.015 : 0.0,
        hdr: e.type === 'arrival-wound' ? 1.04 : 0.84,
      });
      return;
    }
    if (e.type === 'wall-slam' && e.wall) {
      const wx = p.x, wz = p.z, nx = e.wall.x, nz = e.wall.y;
      const impulse = e.impulse ?? 0;
      this.wallQueue.push(() => this.wallSlam(wx, .8, wz, nx, nz, impulse));
      return;
    }
    if (e.type === 'corpse') {
      this.death(e, p, deathCue, frozenBody);
      return;
    }
    const angle = e.angle ?? 0;
    if (e.contact) {
      const blocked = e.contact !== 'damage';
      const isWallRicochet = e.contact === 'wall' || (e.contact === 'blocked' && e.targetId === undefined && !e.rocketUnarmed);
      const fx = Math.cos(angle), fz = Math.sin(angle);
      const normal = e.hitNormal ?? e.wall;
      const nx = normal?.x ?? -fx, nz = normal?.y ?? -fz;
      const impactTier: WeaponImpactTier =
        e.weapon === 'rocket' ? 'blast'
        : (e.weapon === 'shotgun' || e.lethal || e.plateBroken) ? 'heavy'
        : e.weapon === 'pistol' ? 'light'
        : 'medium';

      if (actor && !isWallRicochet) {
        // Minimal inset so flashes sit on the outer skin of Brutes/Carriers/Wardens — never buried inside!
        const inset = blocked ? .04 : .10;
        const skinBias = blocked ? .10 : .12;
        p.x += (actor.root.position.x - p.x) * inset + nx * skinBias;
        p.z += (actor.root.position.z - p.z) * inset + nz * skinBias;
        const scatter = (hash1(this.seed++) - 0.5) * Math.min(0.28, actor.height * 0.22);
        p.y = lift + T.MathUtils.clamp(actor.height * .56 + scatter, .24, 2.9);
      } else if (!isWallRicochet) {
        p.x += nx * (blocked ? .09 : .10);
        p.z += nz * (blocked ? .09 : .10);
      }

      const pal: VfxPaletteId = e.plateBroken ? 'ballistic' : weaponPalette(e.weapon, this.look);
      if (blocked && e.weapon === 'plasma') {
        // The returning ion splash identifies the round. The metal sparks
        // below still distinguish armour and hard cover from flesh.
        this.vfx.stamps.spawn({
          kind: StampKind.IonSplash, palette: pal, x: p.x, y: p.y, z: p.z,
          orient: StampOrient.Deck, rotation: -Math.atan2(nz,nx),
          scale0: .46, scale1: 1.33, life: .19, erodeStart: .27, hdr: 1.09,
        });
      }
      if (e.weapon && e.weapon !== 'rocket' && e.shotId && this.bridgeCount < this.bridges.length) {
        const bridge = this.bridges[this.bridgeCount++];
        bridge.id = e.shotId;
        bridge.end.copy(p);
        bridge.fx = fx; bridge.fz = fz;
        bridge.palette = pal;
        bridge.weapon = e.weapon;
      }
      if (isWallRicochet) {
        this.vfx.emitWallRicochet(p.x, p.y, p.z, nx, nz, pal);
        return;
      }

      const isCrit = !!(e.exposedHit || e.precision || e.plateBroken);
      const specOwnsImpact = e.spec === 'redline' || e.spec === 'fifth-rail' || e.spec === 'twin-feed' || e.spec === 'deadeye';
      if (blocked) {
        this.vfx.emitArmorDeflect(p.x, p.y, p.z, angle, nx, nz);
        if (e.shellGuard && !e.plateBroken) {
          // A shallow return arc hugs the surviving scallop. Use the actual
          // contact normal so this never flashes on an unguarded flank.
          this.vfx.stamps.spawn({
            kind: StampKind.ShockCrescent, palette: 'cryo',
            x: p.x - nx * .26, y: p.y, z: p.z - nz * .26, rotation: -Math.atan2(nz,nx),
            scale0: .44, scale1: .86, life: .17, orient: StampOrient.Deck, hdr: .88,
          });
        }
      } else {
        if (e.spec && e.spec !== 'fast-fuse') {
          this.boons.recordSpecBurst(e.spec, p.x, p.y, p.z, angle, 0, impactTier === 'heavy' || impactTier === 'blast', e.heatFraction ?? 0.75);
        }
        if (!specOwnsImpact) {
          this.vfx.emitImpact(p.x, p.y, p.z, angle, pal, impactTier, false, {
            weapon: e.weapon,
            pellets: e.pellets,
            pierce: !!e.pierced,
            lethal: !!e.lethal,
            crit: isCrit,
            fleshHit: !!targetFamily,
            normalX: nx,
            normalZ: nz,
          });
        }
        if (isCrit && e.spec !== 'deadeye') {
          this.vfx.emitCritAccent(p.x, p.y, p.z, angle, pal, !!e.plateBroken);
        }
      }

      if (!blocked && targetFamily) {
        const heavySplash = !!(e.lethal || (e.weapon === 'shotgun' && (e.pellets ?? 1) >= 3));
        const round = e.weapon === 'rocket' ? 1.24 : e.weapon === 'shotgun' ? .68 + .09 * Math.min(6, e.pellets ?? 1) : e.weapon === 'rifle' ? .64 : e.weapon === 'plasma' ? .82 : e.weapon === 'pistol' ? .52 : .72;
        // Entry back-spatter mist facing shooter
        this.ichor.spray(p, Math.atan2(nz, nx), Math.min(1.1, round * 0.62), true, false);
        // Directional exit spray along shot vector (bigger pool on heavy/lethal/shotgun)
        if (impactTier === 'heavy' || impactTier === 'blast' || e.pierced || e.lethal) {
          const exitDist = actor ? Math.min(0.65, actor.height * 0.28) : 0.28;
          this.contactPoint.set(p.x + fx * exitDist, p.y, p.z + fz * exitDist);
          this.ichor.spray(this.contactPoint, angle, Math.min(1.45, round + (e.lethal ? .30 : 0)), false, heavySplash);
        } else if (e.weapon === 'rifle' || e.weapon === 'pistol') {
          // Crisp light exit mist (3–5 droplets) on non-lethal rifle/pistol hits
          const exitDist = actor ? Math.min(0.50, actor.height * 0.24) : 0.22;
          this.contactPoint.set(p.x + fx * exitDist, p.y, p.z + fz * exitDist);
          this.ichor.spray(this.contactPoint, angle, e.weapon === 'rifle' ? 0.50 : 0.36, false, false);
        }
      }
      return;
    }
    if (e.type === 'acid' && e.targetId === undefined) {
      // The lob's splash is anchored to its native pool, even in slow motion.
      if(e.family!=='mortar')this.acidSplash(p.x, p.y, p.z, angle, e.radius !== undefined ? e.radius / 32 : 1);
      return;
    }
    if (e.type === 'enemy-warning') {
      if (e.id !== undefined && e.family) {
        // Reserve one shape per barb. All four share the real owner's
        // hostile clock, interruption, wall clipping and priority mask.
        const offsets=e.family==='quillback'&&!e.meleeShape?QUILL_ANGLES:[0];
        for(const offset of offsets){
          let warning=this.nativeWarnings.find(w=>w.active&&w.id===e.id&&w.bearingOffset===offset);
          warning??=this.nativeWarnings.find(w=>!w.active);
          if(!warning)break;
          warning.bearingOffset=offset;
          warning.brooding=false; warning.striking=false; warning.later=false;
          warning.active=true; warning.id=e.id; warning.melee=!!e.meleeShape;
          warning.weight=e.meleeShape?meleeWarningWeight(e.family,e.elite):e.dangerWeight==='low'?.27:1;
          warning.durationMs=e.durationMs??650; warning.remainingMs=warning.durationMs;
          warning.shape.length=-1;
        }
        return;
      }
      const life = (e.durationMs ?? 650) / 1000;
      const edge = e.targetX !== undefined && e.targetY !== undefined;
      const dx = (e.targetX ?? e.x) - e.x, dy = (e.targetY ?? e.y) - e.y;
      this.stableWarnings.push({ length: edge ? Math.hypot(dx, dy) / 32 : 0, angle: Math.atan2(dy, dx), p: new T.Vector3(p.x, .035, p.z), radius: (e.radius ?? 38) / 32, age: 0, life, arrival: !edge && !e.leak, leak: e.leak });
      return;
    }
    if (e.type === 'enemy-attack') {
      const shooter = e.id === undefined ? undefined : this.shooters.get(e.id);
      if (shooter && e.family && shoots(e.family) && !e.meleeShape) { shooter.fade = .15; shooter.progress = 1; }
      for (const warning of this.nativeWarnings) if (warning.active && warning.id === e.id && !warning.melee) warning.active = false;
      if(e.meleeShape){
        this.broodStrike(e.family,p,angle,e.meleeShape);
        return;
      }
      if(e.id===-1)return;
      if(e.family==='spitter'||e.family==='mortar'){
        this.acidSplash(shooter?.x??p.x,shooter?.y??.8,shooter?.z??p.z,angle,.7);
      }else if(e.family!=='quillback'){
        this.vfx.stamps.spawn({
          kind: StampKind.ShockCrescent, palette: 'hostileStrike',
          x: p.x, y: .42, z: p.z, scale0: 0.9, scale1: 1.55,
          rotation: -angle, life: 0.16, orient: StampOrient.Deck,
        });
      }
      return;
    }
    if (e.type === 'pickup') {
      const xp = e.shardXp !== undefined;
      this.vfx.stamps.spawn({
        kind: xp ? StampKind.ImpactStar : StampKind.HealPulse,
        palette: xp ? 'cryo' : 'logistics',
        x: p.x, y: .6, z: p.z,
        scale0: xp ? 0.45 : 0.65, scale1: xp ? 0.85 : 1.15,
        life: 0.26, overshoot: 1.06,
      });
      return;
    }
    if (e.type === 'hurt' || e.type === 'shot' || e.type === 'sync-corpse') return;

    const explosion = e.type === 'explosion', acid = e.type === 'acid';
    if (explosion || (acid && e.radius)) {
      const r = (e.radius ?? 100) / 32;
      const icy = e.elements?.includes('ice') ?? false;
      const toxic = e.elements?.includes('poison') ?? false;
      if (e.spec === 'fast-fuse' && explosion) {
        this.boons.recordSpecBurst('fast-fuse', p.x, 0.52, p.z, angle, Math.max(1.2, r * 0.92), true, e.heatFraction ?? 0.75);
        return;
      }
      if (e.meta?.id === 'implosion-grenade' || e.meta?.id === 'demolition-protocol') return;
      const pal: VfxPaletteId = acid || toxic ? 'hostileAcid' : icy ? 'cryo' : 'pyro';
      const allowDist = !acid && !this.warningNear(p.x, p.z, r) && this.options.distortion !== false && !this.options.reducedMotion;
      this.vfx.emitExplosion(p.x, 0.52, p.z, Math.max(1.2, r * 0.92), angle, pal, {
        source: e.grenade ? 'grenade' : e.weapon === 'rocket' && e.angle !== undefined ? 'rocket' : undefined,
        decal: true,
        chunks: !acid && !toxic,
        distortion: allowDist,
      });
    } else if (!acid) {
      this.vfx.emitImpact(p.x, p.y, p.z, angle, weaponPalette(e.weapon, this.look), 'medium', false);
    }
  }

  private flushCloseTracers(): void {
    for (let i = 0; i < this.bridgeCount; i++) {
      const { id, end, fx, fz, palette, weapon } = this.bridges[i];
      for (const tip of this.shotTips) {
        if (tip.id !== id) continue;
        const p = tip.point, dx = end.x - p.x, dz = end.z - p.z;
        const d2 = dx * dx + dz * dz;
        // Avoid drawing back into the gun or across a missed ricochet.
        if (d2 > .08 ** 2 && d2 < 2.5 ** 2 && dx * fx + dz * fz > 0) {
          this.vfx.emitTracer(p.x, p.y, p.z, end.x, end.y, end.z, palette, weapon === 'plasma' ? .136 : DISCHARGE[weapon].width, weapon === 'plasma' ? .085 : .075, 1.10);
        }
        break;
      }
    }
    this.bridgeCount = 0;
  }

  /** A brief follow-through within the already resolved strike. All
   * dimensions come from the locked native strike, never from the target.
   * Share the existing ribbons and stamps, with no persistent geometry. */
  private broodStrike(id:string|undefined,p:T.Vector3,angle:number,shape:MeleeStrikeShape){
    const reach=shape.range/32,cos=Math.cos(angle),sin=Math.sin(angle);
    const palette='hostileStrike';
    if(id==='blister'){
      this.vfx.stamps.spawn({kind:StampKind.ShockRing,palette,x:p.x,y:DECK_Y_BURST,z:p.z,
        scale0:.56,scale1:reach*2.08,life:.29,hdr:.90,orient:StampOrient.Deck});
    }else if(id==='reaper'){
      // The hook crosses the centre line on the hit tick. Start the
      // streak partway through its sweep so the edge is already there.
      const low=this.options.tier==='low', steps=low?24:34;
      const arc=this.clawArc;
      arc.length=0;
      for(let j=0;j<=steps;j++){
        const t=j/steps, side=2*t-1, a=angle+side*shape.halfAngle;
        const radius=reach*(.962-(side<0?.69:.52)*side*side);
        arc.push(p.x+radius*Math.cos(a),.12+.32*(1-t),p.z+radius*Math.sin(a));
      }
      this.vfx.ribbons.polyline(arc,palette,.074,.293,.21,{
        profile:RibbonProfile.HostileStrike,orient:RibbonOrient.DeckAligned,
        headDurationFrac:.445,tailStartFrac:.147,hdr:.84,delay:-.058,
      });
      if(!low){
        // A short whisker joins the cutting claw to the outer sweep,
        // curling into it and dying before the follow-through.
        arc.length=0;
        for(let j=0;j<=10;j++){
          const t=j/10, a=angle+(-.03+.16*t)*shape.halfAngle;
          const radius=reach*(.435+.49*t*(2-t));
          arc.push(p.x+radius*Math.cos(a),.12+.32*(1-t),p.z+radius*Math.sin(a));
        }
        this.vfx.ribbons.polyline(arc,palette,.048,.175,.127,{
          profile:RibbonProfile.HostileStrike,orient:RibbonOrient.DeckAligned,
          headDurationFrac:.585,tailStartFrac:.58,hdr:.73,delay:-.072,
        });
      }
    }else if(id==='harrier'){
      // Fold the wing trails into the point of the dive. Keep the outside
      // edges clear so the two safe flanks remain readable through release.
      const arc=this.clawArc, steps=this.options.tier==='low'?5:8;
      const slope=Math.tan(shape.halfAngle)*.85;
      for(let side=-1;side<=1;side+=2){
        arc.length=0;
        for(let j=0;j<=steps;j++){
          const t=j/steps, along=reach*(.14+.77*t);
          const across=side*along*slope*(1-t*t*t);
          arc.push(p.x+cos*along-sin*across,.13+.35*(1-t)*(1-t),p.z+sin*along+cos*across);
        }
        this.vfx.ribbons.polyline(arc,palette,.147,.046,.16,{
          profile:RibbonProfile.HostileStrike,
          orient:RibbonOrient.DeckAligned,headDurationFrac:.48,tailStartFrac:.12,hdr:.87,
        });
      }
    }else if(id==='needle'||id==='viper'){
      const split=id==='viper'?shape.width/32*.29:0;
      for(let j=0;j<(split?2:1);j++){
        const offset=j?split:-split;
        // A single barb or paired tracks from the same locked bite.
        this.vfx.ribbons.segment({
          palette,profile:RibbonProfile.HostileStrike,x0:p.x+cos*reach*.19-sin*offset,y0:split?.73:.32,z0:p.z+sin*reach*.19+cos*offset,
          x1:p.x+cos*reach*.92-sin*offset,y1:.27,z1:p.z+sin*reach*.92+cos*offset,
          w0:split?.101:.157,w1:.048,life:.149,capStart:true,capEnd:true,hdr:.87,
        });
      }
    }else if(id==='ram'){
      // The short butt drives forward, then lifts at the neck. Follow
      // the outer tines through the hook, clear of the straight charge.
      const arc=this.clawArc;
      for(let side=-1;side<=1;side+=2){
        arc.length=0;
        for(let i=0;i<=6;i++){
          const t=i/6, along=reach*(.27+.54*t-.24*t*t*t);
          const across=side*(shape.width/64)*(.49-.22*t);
          arc.push(p.x+cos*along-sin*across,.32+.97*t*t,p.z+sin*along+cos*across);
        }
        this.vfx.ribbons.polyline(arc,palette,.095,.023,.174,{
          profile:RibbonProfile.HostileStrike,headDurationFrac:.53,tailStartFrac:.12,hdr:.85,
        });
      }
    }else if(id==='mauler'||id==='bastion'){
      // Both clubs meet on the centre line. The Bastion drives its
      // closed upper valve straight ahead, then sheds force sideways.
      const club=id==='mauler',travel=reach*(club?.70:.63);
      const x=p.x+cos*travel,z=p.z+sin*travel;
      for(let side=club?-1:0;side<=1;side+=2){
        this.vfx.stamps.spawn({kind:StampKind.ImpactStar,palette,x:x-sin*side*.17,y:.15,z:z+cos*side*.17,
          scale0:.39,scale1:club?.91:1.19,life:.175,rotation:-angle+side*.37,hdr:.91,orient:StampOrient.Deck});
      }
      for(let j=-1;j<=1;j++){
        const a=angle+j*(club?.72:1.33),r=(j? .26 : club?.28:.34)*reach;
        this.vfx.ribbons.segment({
          palette,profile:RibbonProfile.HostileStrike,
          x0:x,y0:.12,z0:z,x1:x+Math.cos(a)*r,y1:club?.35:.14,z1:z+Math.sin(a)*r,
          w0:j?.116:.168,w1:.033,life:j?.136:.172,capEnd:true,hdr:.84,
        });
      }
    }
  }

  private acidSplash(x: number, y: number, z: number, angle: number, r: number): void {
    // Compact translucent core flash so venom clears the marine's silhouette cleanly.
    this.vfx.stamps.spawn({
      kind: StampKind.AcidSplash,
      palette: 'hostileAcid',
      x, y: Math.max(DECK_Y_BURST, y * 0.35), z,
      scale0: 0.14 * r, scale1: 0.34 * r,
      rotation: angle + (hash1(this.seed++) - 0.5) * 0.6,
      life: 0.24, orient: StampOrient.Deck,
      erodeStart: 0.28, inkWidth: 0.018, hdr: 0.92,
    });
    // Sharp directional venom/acid droplet spray (10–14 velocity-stretched darts on High).
    const count = this.options.tier === 'low' ? 5 : 10 + Math.floor(hash1(this.seed++) * 5);
    for (let i = 0; i < count; i++) {
      const s1 = hash1(this.seed++), s2 = hash1(this.seed++);
      const fan = i < count - 2 ? (s1 - 0.5) * 1.15 : (s1 - 0.5) * 2.4;
      const a = angle + fan;
      const spd = (2.8 + s2 * 3.8) * Math.max(0.75, Math.min(1.4, r));
      this.vfx.particles.spawn({
        kind: ParticleKind.AcidDrop,
        palette: 'hostileAcid',
        x: x + Math.cos(a) * 0.08 * r,
        y: Math.max(0.18, y),
        z: z + Math.sin(a) * 0.08 * r,
        vx: Math.cos(a) * spd,
        vy: 1.4 + s2 * 2.2,
        vz: Math.sin(a) * spd,
        size: 0.048 + s1 * 0.036,
        life: 0.24 + s2 * 0.16,
        gravity: 11.5,
        drag: 2.2,
        bounce: 0.30,
        stretch: 2.1 + s1 * 1.2,
        hdr: 0.96,
      });
    }
  }

  private death(e: GameEffect, p: T.Vector3, cue: DeathCue, frozenBody?: T.Vector3): void {
    if (cue === 'none') cue = e.elements?.includes('ice') ? 'frost' : e.elements?.includes('fire') ? 'burn' : e.elements?.includes('poison') ? 'acid' : 'none';
    const id = e.guardian ?? e.family ?? 'crawler';
    const family = isBroodSpecies(id) ? SPECIES_RIG[id] : id;
    const heavyBody = family === 'brute' || family === 'carrier' || family === 'warden' || family === 'matron';
    const dx = p.x, dy = heavyBody ? .72 : .46, dz = p.z;
    const x = frozenBody ? frozenBody.x : dx, y = frozenBody ? frozenBody.y : dy, z = frozenBody ? frozenBody.z : dz;
    const angle = e.angle ?? 0;
    if (cue === 'acid') { this.acidSplash(x, y, z, angle, 1.15); return; }
    if (cue === 'none') {
      const mass = family === 'crawler' ? 0.85 : heavyBody ? 1.32 : 1.05;
      this.vfx.emitKillBurst(x, y, z, angle, family, weaponPalette(e.weapon, this.look));
      this.contactPoint.set(x, y, z);
      this.ichor.spray(this.contactPoint, angle, mass, false, true);
      return;
    }
    const pal: VfxPaletteId = cue === 'frost' ? 'cryo' : cue === 'burn' ? 'pyro' : 'arc';
    const kind = cue === 'frost' ? ParticleKind.Shard : cue === 'burn' ? ParticleKind.Ember : ParticleKind.Spark;
    const count = this.options.tier === 'low' ? 4 : 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + hash1(this.seed++) * 0.4;
      const spd = 2.4 + hash1(this.seed++) * 2.2;
      this.vfx.particles.spawn({
        kind, palette: pal, x, y, z,
        vx: Math.cos(a) * spd, vy: 1.6 + hash1(this.seed++) * 1.6, vz: Math.sin(a) * spd,
        size: 0.1, life: 0.34, gravity: cue === 'burn' ? 2.5 : 8.5,
      });
    }
    this.vfx.stamps.spawn({
      kind: cue === 'frost' ? StampKind.FrostHex : cue === 'burn' ? StampKind.FlameLick : StampKind.ElectricBurst,
      palette: pal, x, y: cue === 'frost' ? DECK_Y_BURST : y, z,
      scale0: 0.55, scale1: 1.2, life: 0.24,
      orient: cue === 'frost' ? StampOrient.Deck : StampOrient.Billboard,
    });
  }

  private wallSlam(x: number, y: number, z: number, nx: number, nz: number, impulse: number): void {
    const n = new T.Vector3(nx, 0, nz).normalize();
    const p = new T.Vector3(x, y, z);
    const surface = this.world && this.wallProbe.resolve(this.world, p, n, .35, impulse > 180);
    const hit = surface ? surface.point : p;
    this.vfx.emitWallSlam(hit.x, hit.y, hit.z, n.x, n.z, impulse > 180);
    if (impulse > 180 && surface) {
      this.ichor.wall(surface, T.MathUtils.clamp(impulse / 850, .78, 1.28));
    }
  }

  dust(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, _growth: number, _aspect: number, _heading?: number): void {
    if (this.disposed) return;
    this.vfx.stamps.spawn({
      kind: StampKind.SmokePuff, palette: 'smoke',
      x, y, z, vx, vy, vz, scale0: size * 0.72, scale1: size * 1.28,
      life: Math.min(0.32, life), erodeStart: 0.34, inkWidth: 0.058, hdr: 0.94,
    });
  }

  grit(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number): void {
    if (this.disposed) return;
    this.vfx.particles.spawn({
      kind: ParticleKind.SootFleck, palette: 'smoke',
      x, y, z, vx, vy, vz, size: size * 1.35, life: Math.min(0.45, life), gravity: 10.5,
    });
  }

  wallPrint(x: number, y: number, z: number, nx: number, nz: number, power: number): void {
    if (this.disposed || this.wallQueue.length >= 6) return;
    this.wallQueue.push(() => {
      const surface = this.world && this.wallProbe.resolve(this.world, this.contactPoint.set(x, y, z), this.forward.set(nx, 0, nz), .35, true);
      if (surface) this.ichor.wall(surface, power);
    });
  }

  private queueWarning(x: number, z: number, radius: number, length: number, angle: number, arc: number, kind: number, progress: number, remaining: number, heavy: boolean, marineX: number, marineZ: number, marineRadius: number, family = '', outlineOnly = false, owner = -1) {
    const i = this.warningCount;
    if (i >= WARNING_LIMIT || radius <= 0) return;
    this.warningOwners[i] = owner;
    this.warningFamilies[i] = family;
    this.warningOrigins[i].set(x, z, Math.cos(angle), Math.sin(angle));
    this.warningSizes[i].set(radius, length, arc, kind);
    this.warningTimes[i].set(progress, Math.max(0, remaining) / 1000, outlineOnly ? -1 : family === 'leak' ? 2 : heavy ? 1 : 0, 0);
    this.warningCount++;
    const shape = this.warningMarineShape;
    shape.kind = kind === 1 ? 'line' : 'cone'; shape.range = kind === 1 ? length : radius; shape.width = radius * 2; shape.halfAngle = arc;
    const hits = kind === 0 ? Math.hypot(marineX - x, marineZ - z) <= radius + marineRadius : meleeStrikeContains(shape, x, z, angle, marineX, marineZ, marineRadius);
    // Lines have no cone angle. Use that component for the per-shot crossing flag.
    if (kind === 1) this.warningSizes[i].z = !outlineOnly && hits && family === 'spitter' ? 1 : 0;
    const previous = this.primaryWarning.value;
    if (!outlineOnly && hits && (previous < 0 || remaining / 1000 < this.warningTimes[previous].y)) this.primaryWarning.value = i;
    const reach = radius + .14, endX = x + (kind === 1 ? Math.cos(angle) * length : 0), endZ = z + (kind === 1 ? Math.sin(angle) * length : 0);
    const minX = Math.min(x, endX) - reach, maxX = Math.max(x, endX) + reach, minZ = Math.min(z, endZ) - reach, maxZ = Math.max(z, endZ) + reach;
    this.coverWarning(i, minX, minZ, maxX, maxZ);
    if (this.priorityCamera) {
      let l = 1, r = -1, t = 1, b = -1;
      for (let k = 0; k < 4; k++) {
        const pt = this.priorityPoint.set(k & 1 ? maxX : minX, .04, k & 2 ? maxZ : minZ).project(this.priorityCamera);
        l = Math.min(l, pt.x); r = Math.max(r, pt.x); t = Math.min(t, pt.y); b = Math.max(b, pt.y);
      }
      const area = Math.max(0, Math.min(1, r) - Math.max(-1, l)) * Math.max(0, Math.min(1, b) - Math.max(-1, t)) * .25;
      const urgency = 1 - T.MathUtils.smoothstep(Math.max(0, remaining) / 1000, .055, .30);
      this.warningCoverage += family === 'leak' ? area * .17 : area * T.MathUtils.lerp(.012, heavy ? .08 : .06, urgency);
    }
  }

  /** One quad per disjoint region, still a single draw. Intersecting bounds
   * must coalesce, including intersections created by a merge, or overlapping
   * warnings would blend twice. Preserve the global leader and timing indices. */
  private coverWarning(index: number, minX: number, minZ: number, maxX: number, maxZ: number) {
    let first = index;
    for (let j = 0; j < this.patchCount;) {
      const patch = this.patches[j];
      if (maxX < patch.minX || maxZ < patch.minZ || minX > patch.maxX || minZ > patch.maxZ) {
        j++;
        continue;
      }
      minX = Math.min(minX, patch.minX); maxX = Math.max(maxX, patch.maxX);
      minZ = Math.min(minZ, patch.minZ); maxZ = Math.max(maxZ, patch.maxZ);
      first = Math.min(first, patch.first);
      this.patches[j] = this.patches[--this.patchCount];
      this.patches[this.patchCount] = patch;
      j = 0;
    }
    const patch = this.patches[this.patchCount++];
    patch.minX = minX; patch.maxX = maxX;
    patch.minZ = minZ; patch.maxZ = maxZ;
    patch.first = first; patch.end = index + 1;
  }

  private warningRoot(i: number): number { while (this.warningParents[i] !== i) i = this.warningParents[i]; return i; }
  private groupWarnings() {
    const n = this.warningCount;
    for (let i = 0; i < n; i++) { this.warningParents[i] = i; this.warningSoonest[i] = i; }
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) {
      if (this.warningTimes[i].z < 0 || this.warningTimes[j].z < 0) continue;
      const a = this.warningOrigins[i], b = this.warningOrigins[j], sa = this.warningSizes[i], sb = this.warningSizes[j];
      const la = sa.w > .5 && sa.w < 1.5 ? sa.y : 0, lb = sb.w > .5 && sb.w < 1.5 ? sb.y : 0;
      if (!la || !lb || this.warningFamilies[i] !== this.warningFamilies[j] || a.z * b.z + a.w * b.w < .92) continue;
      const ax = a.x + a.z * la, az = a.y + a.w * la, bx = b.x + b.z * lb, bz = b.y + b.w * lb;
      if (Math.max(a.x, ax) + sa.x < Math.min(b.x, bx) - sb.x || Math.max(b.x, bx) + sb.x < Math.min(a.x, ax) - sa.x || Math.max(a.y, az) + sa.x < Math.min(b.y, bz) - sb.x || Math.max(b.y, bz) + sb.x < Math.min(a.y, az) - sa.x) continue;
      const dx = b.x - a.x, dz = b.y - a.y, start = dx * a.z + dz * a.w, alignment = b.z * a.z + b.w * a.w, end = start + lb * alignment;
      const from = Math.max(0, start), to = Math.min(la, end), reach = sa.x + sb.x;
      if (from > to + reach) continue;
      const side = dz * a.z - dx * a.w, slope = (b.w * a.z - b.z * a.w) / alignment;
      const sideFrom = side + (T.MathUtils.clamp(from, start, end) - start) * slope;
      const sideTo = side + (T.MathUtils.clamp(to, start, end) - start) * slope;
      if (sideFrom * sideTo > 0 && Math.min(Math.abs(sideFrom), Math.abs(sideTo)) > reach) continue;
      const ra = this.warningRoot(i), rb = this.warningRoot(j);
      if (ra === rb) continue;
      this.warningParents[rb] = ra;
      if (this.warningTimes[this.warningSoonest[rb]].y < this.warningTimes[this.warningSoonest[ra]].y) this.warningSoonest[ra] = this.warningSoonest[rb];
    }
    const primary = this.primaryWarning.value;
    if (primary >= 0) this.warningSoonest[this.warningRoot(primary)] = primary;
    for (let i = 0; i < n; i++) {
      this.warningTimes[i].w = this.warningSoonest[this.warningRoot(i)];
      this.warningOrigins[i].toArray(this.originBuffer, i * 4);
      this.warningSizes[i].toArray(this.sizeBuffer, i * 4);
      this.warningTimes[i].toArray(this.timeBuffer, i * 4);
    }
  }

  syncEnemyWarnings(enemies: DepthGame['enemies']['snapshot']['enemies'], geometry: DepthGame['geometry'], game?: DepthGame, firingSocket?: (id: number) => T.Vector3 | undefined): void {
    if (game) for (const enemy of enemies) {
      if (!game.getEscortRetreat(enemy.id)) continue;
      for (const w of this.stableWarnings) if (w.arrival && Math.hypot(w.p.x - enemy.x / 32, w.p.z - enemy.y / 32) <= w.radius) w.age = w.life;
    }
    this.activeShooters.clear();
    const relayVolley = game?.relayVolley;
    for (const enemy of enemies) {
      if (!shoots(enemy.type) || enemy.pod || enemy.health <= 0 || enemy.pendingAttack !== 'spit' || enemy.windupMs <= 0 || game?.getEscortRetreat(enemy.id)) continue;
      const angle = Math.atan2(enemy.lockY - enemy.y, enemy.lockX - enemy.x);
      const distance = enemy.radius / 32 * .55;
      const cue = this.shooters.get(enemy.id) ?? { family: enemy.type, x: 0, y: 0, z: 0, angle: 0, progress: 0, fade: -1 };
      const socket = firingSocket?.(enemy.id);
      cue.x = socket?.x ?? enemy.x / 32 + Math.cos(angle) * distance;
      cue.z = socket?.z ?? enemy.y / 32 + Math.sin(angle) * distance;
      cue.y = socket ? socket.y + .06 : .99;
      cue.angle = angle;
      cue.family = enemy.type;
      cue.progress = 1 - Math.min(1, enemy.windupMs / enemy.windupDurationMs);
      cue.fade = -1;
      this.activeShooters.add(enemy.id);
      this.shooters.set(enemy.id, cue);
    }
    for (const [id, cue] of this.shooters) if (cue.fade < 0 && !this.activeShooters.has(id)) this.shooters.delete(id);
    for (const warning of this.nativeWarnings) {
      if (!warning.active) continue;
      if (game?.getEscortRetreat(warning.id)) { warning.active = false; continue; }
      const enemy = enemies.find(c => c.id === warning.id);
      warning.family = enemy?.type ?? '';
      warning.heavy = !!enemy && (plated(enemy.type) || enemy.type==='blister' || enemy.type==='mortar' || !!enemy.champion);
      if (warning.melee) {
        if (!enemy || enemy.health <= 0 || (enemy.meleePhase !== 'windup' && enemy.meleePhase !== 'strike')) { warning.active = false; continue; }
        const w = warning.shape, m = enemy.meleeShape;
        w.shape = m.kind === 'line' ? 'line' : m.halfAngle >= Math.PI ? 'circle' : 'cone';
        w.x = enemy.meleeOriginX / 32; w.z = enemy.meleeOriginY / 32; w.angle = enemy.meleeAngle;
        w.radius = m.range / 32; w.length = m.range / 32; w.width = m.width / 32; w.arc = m.halfAngle * 2;
        warning.later = enemy.meleePhase === 'strike' || (enemy.meleeOrder ?? 1) > 1;
        warning.striking = enemy.meleePhase === 'strike';
        w.progress = warning.striking ? 1 : enemy.meleeProgress;
        warning.remainingMs = enemy.meleeRemainingMs;
        warning.weight = enemy.strongBite ? .26 : meleeWarningWeight(enemy.type, enemy.elite);
        continue;
      }
      warning.brooding = false;
      if (enemy?.champion === 'matron' && enemy.health > 0 && enemy.broodRemainingMs) {
        const remaining = enemy.broodRemainingMs / 1000;
        const distance = (BOSS_BODIES.matron.hatchRingMin + BOSS_BODIES.matron.hatchRingMax) / 64;
        const dx = Math.cos(enemy.id * 2.399) * distance, dz = Math.sin(enemy.id * 2.399) * distance;
        const shape = warning.shape;
        shape.shape = 'circle'; shape.length = 0; shape.x = enemy.x / 32 + dx; shape.z = enemy.y / 32 + dz;
        shape.radius = .42 + .68 * remaining; shape.progress = 1 - remaining;
        Object.assign(warning.secondPod, shape, { x: enemy.x / 32 - dx, z: enemy.y / 32 - dz });
        warning.remainingMs = enemy.broodRemainingMs; warning.brooding = true;
        continue;
      }
      if (enemy?.pod && enemy.health > 0 && enemy.podRemainingMs) {
        const shape = warning.shape;
        shape.shape = 'circle'; shape.length = 0; shape.x = enemy.x / 32; shape.z = enemy.y / 32;
        shape.radius = enemy.radius / 32; shape.width = enemy.radius * 2 / 32;
        warning.remainingMs = enemy.podRemainingMs; shape.progress = 1 - enemy.podRemainingMs / warning.durationMs;
        continue;
      }
      if (!enemy || enemy.health <= 0 || enemy.windupMs <= 0 || !enemy.pendingAttack) { warning.active = false; continue; }
      const shape = warning.shape, charge = enemy.pendingAttack === 'charge';
      const quill=enemy.type==='quillback';
      const angle = charge ? Math.atan2(enemy.lockY, enemy.lockX) : Math.atan2(enemy.lockY - enemy.y, enemy.lockX - enemy.x)+warning.bearingOffset;
      const radius = charge ? enemy.radius : quill ? QUILL_RADIUS : enemy.type==='mortar'?MORTAR_RADIUS:ENEMY_ATTACK_SHAPES.spitterProjectileRadius;
      if (!charge && !quill && enemy.id !== relayVolley) {
        shape.shape = 'circle'; shape.x = enemy.lockX / 32; shape.z = enemy.lockY / 32; shape.radius = radius / 32; shape.width = radius * 2 / 32; shape.length = 0; shape.angle = angle;
        const flight=enemy.type==='mortar'?MORTAR_DELAY_MS:0;
        warning.remainingMs=enemy.windupMs+flight;
        shape.progress=1-warning.remainingMs/(warning.durationMs+flight);
        continue;
      }
      shape.shape = 'line';
      if (game || !charge || shape.length! < 0 || Math.abs((shape.angle??0)-angle)>.003 || Math.hypot(shape.x - enemy.x / 32, shape.z - enemy.y / 32) > .03) {
        const maximum = charge ? (enemy.chargeWarningLength ?? chargeReach(enemy.type)) : (quill?QUILL_SPEED:ENEMY_ATTACK_SHAPES.spitterProjectileSpeed) * ENEMY_ATTACK_SHAPES.spitterProjectileLife;
        this.warningFrom.x = enemy.x; this.warningFrom.y = enemy.y;
        this.warningTo.x = enemy.x + Math.cos(angle) * maximum;
        this.warningTo.y = enemy.y + Math.sin(angle) * maximum;
        // A barrier can appear or break after a volley locks. The world
        // overlay and the HUD use the same live collision query.
        const {point} = game ? game.clipHostileLane(this.warningFrom, this.warningTo, radius, charge, enemy.id) :
          clipExpeditionLane(charge ? geometry : airspace(geometry), this.warningFrom, this.warningTo, radius);
        shape.length = Math.hypot(point.x - enemy.x, point.y - enemy.y) / 32;
      }
      shape.x = enemy.x / 32; shape.z = enemy.y / 32; shape.angle = angle; shape.width = radius * 2 / 32;
      warning.remainingMs = enemy.windupMs; shape.progress = 1 - enemy.windupMs / warning.durationMs;
    }
  }

  setBossWarning(x: number, z: number, radius: number, progress: number, visible = true): void {
    if (!visible) { this.bossWarning = null; return; }
    const w = this.bossWarning ?? (this.bossWarning = { x: 0, z: 0, radius: 0, progress: 0 });
    w.x = x; w.z = z; w.radius = radius; w.progress = T.MathUtils.clamp(progress, 0, 1);
  }

  /** Carry the incoming shell's momentum through a crown of droplets.
   * Each tongue stretches, then breaks off and falls inside the marked pool.
   * Only spare projectile slots are used, after every live round has drawn. */
  private mortarSplash(pool:Pool, camera:T.Camera, index:number):number {
    // At handoff the independently decremented clocks may differ by an ulp.
    const age=Math.max(0,MORTAR_POOL_SECONDS-pool.life);
    if(age>=.41)return index;
    const mesh=this.hostileMesh,attrs=mesh.geometry.attributes;
    const x=pool.x/32,z=pool.y/32,radius=pool.radius/32;
    const bearing=Math.atan2(pool.y-(pool.fromY??pool.y),pool.x-(pool.fromX??pool.x));
    const calm=this.options.reducedMotion;
    const count=calm?5:this.options.tier==='low'?8:13;
    for(let i=0;i<count&&index<mesh.instanceMatrix.count;i++){
      const seed=pool.id*73+i*5;
      const t=age/(.18+.23*hash1(seed));
      if(t>=1)continue;
      // Golden-angle spacing avoids spokes when Low emits fewer drops.
      const a=i*2.399963+(hash1(seed+1)-.5)*.49;
      const reach=radius*(.54+.28*hash1(seed+2))*(.84+.16*Math.cos(a));
      const travel=reach*(.035+.965*t*(1.79-.79*t));
      const dx=Math.cos(a+bearing)*travel,dz=Math.sin(a+bearing)*travel;
      const peak=(calm ? .21 : .59)*(.53+1.12*hash1(seed+3));
      const dy=4*peak*t*(1-t);
      const variation=hash1(seed+4);
      const width=(.065+.113*variation)*(1-.62*t)+.104*(1-T.MathUtils.smoothstep(t,0,.26));
      const tail=.5*(1-T.MathUtils.smoothstep(t,.19,.52));
      this.dummy.position.set(x+dx*(1-tail),.145+dy*(1-tail),z+dz*(1-tail));
      this.dummy.quaternion.copy(camera.quaternion);
      this.forward.set(dx,dy,dz).applyQuaternion(this.dummy.quaternion.invert());
      const span=tail*Math.hypot(this.forward.x,this.forward.y);
      this.dummy.quaternion.copy(camera.quaternion);
      this.dummy.rotateZ(Math.atan2(this.forward.y,this.forward.x));
      this.dummy.scale.set(span+width,width,1);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(index,this.dummy.matrix);
      mesh.setColorAt(index,WHITE);
      attrs.effectShape.setXYZW(index,span/(span+width),t,variation,0);
      attrs.effectFrame.setX(index,3);
      attrs.effectAlpha.setX(index++,1-T.MathUtils.smoothstep(t,.64,1));
    }
    return index;
  }

  // A native shot starts inside the collider. Ease the visible round from
  // the loaded mouth onto its flight path using the interpolated distance.
  // Never move the hit, even during time slow or the shooter's recoil.
  private releaseShot(b: Bullet, p: T.Vector3): number {
    if (b.hostileOwner === undefined || b.sourceX === undefined || b.sourceY === undefined ||
        b.life < ENEMY_ATTACK_SHAPES.spitterProjectileLife - .35) return 1;
    const x = b.sourceX / 32, z = b.sourceY / 32;
    const d = Math.hypot(p.x - x, p.z - z);
    let load = this.shotOrigins.get(b);
    if (!load) {
      const muzzle = this.shooters.get(b.hostileOwner);
      if (!muzzle || muzzle.fade < 0 || muzzle.family !== b.hostileFamily) return 1;
      // Match the spine centre or the bead's bulb in drawShooterCues.
      // Settle onto the native path before the shortest firing distance.
      const reach = muzzle.family === 'quillback' ? .34 : .47;
      const u = muzzle.x + Math.cos(b.request.angle) * reach - x;
      const v = muzzle.z + Math.sin(b.request.angle) * reach - z;
      const range = T.MathUtils.clamp(2.65 * Math.hypot(u, v), 1.65, 2.7);
      load = { x: u, y: muzzle.y - p.y, z: v, range };
      this.shotOrigins.set(b, load);
    }
    if (d >= load.range) return 1;
    const t = 1 - d / load.range;
    const bias = t * t;
    p.x += load.x * bias;
    p.z += load.z * bias;
    p.y += load.y * bias * (3 - 2 * t);
    return 1 - bias * (b.hostileFamily === 'quillback' ? .26 : .5);
  }

  private finish(mesh: T.InstancedMesh, count: number): void {
    submitInstances(mesh, count);
    if (!count) return;
    const attributes = mesh.geometry.attributes;
    uploadPrefix(attributes.effectFrame as T.InstancedBufferAttribute, count);
    uploadPrefix(attributes.effectAlpha as T.InstancedBufferAttribute, count);
    uploadPrefix(attributes.effectShape as T.InstancedBufferAttribute, count);
  }

  update(dt: number, camera: T.Camera, bullets: readonly Bullet[], marineX = Infinity, marineZ = Infinity, marineRadius = 0, targets?: readonly EnemySnapshot[], actorPosition?: (id: number) => T.Vector3 | undefined, strikePosition?: (id: number) => T.Vector3 | undefined, viewport: CombatViewport = FULL_COMBAT_VIEWPORT, game?: DepthGame, motion?: CombatMotion, overclockMs = 0): void {
    if (this.disposed) return;
    if (this.bridgeCount) this.flushCloseTracers();
    if (dt <= 0) {
      if (this.elite.visible || this.hostileWarningMesh.count > this.nativeCount)
        this.finish(this.hostileWarningMesh, this.elite.draw(this.hostileWarningMesh, this.nativeCount, 0));
      return;
    }
    const allowProbe = this.wallQueue.length < 2;
    for (let i = 0; i < 2 && this.wallQueue.length; i++) this.wallQueue.shift()!();
    this.ichor.update(dt, camera, this.wallProbe, this.world, allowProbe);

    let hostile = 0;
    // A shell stays visible in flight after its shooter dies. Project it
    // using the same clock as its landing footprint, including time slow.
    if(game)for(const pool of game.pools){
      if(!pool.mortarOwner || pool.warning<=0 || hostile>=318)continue;
      const t=1-pool.warning*1000/MORTAR_DELAY_MS;
      let origin=this.mortarOrigins.get(pool);
      if(!origin){
        const muzzle=this.shooters.get(pool.mortarOwner);
        const start=rackLength(1,true);
        origin=muzzle&&muzzle.fade>=0?new T.Vector3(
          muzzle.x+Math.cos(muzzle.angle)*start,muzzle.y,muzzle.z+Math.sin(muzzle.angle)*start):
          new T.Vector3((pool.fromX??pool.x)/32,1.2,(pool.fromY??pool.y)/32);
        this.mortarOrigins.set(pool,origin);
      }
      const dx=pool.x/32-origin.x,dz=pool.y/32-origin.z;
      const x=origin.x+dx*t,z=origin.z+dz*t;
      const height=T.MathUtils.lerp(origin.y,.11,t)+8.1*t*(1-t);
      const attrs=this.hostileMesh.geometry.attributes;
      // The soft patch separates from the rising shell and sharpens as
      // it approaches the marked deck. Both stay on the native arc.
      const shade=.28+.065*height;
      this.dummy.position.set(x,.051,z);
      this.dummy.rotation.set(-Math.PI/2,0,0);
      this.dummy.scale.set(shade,shade,1);
      this.dummy.updateMatrix();
      this.hostileMesh.setMatrixAt(hostile,this.dummy.matrix);
      this.hostileMesh.setColorAt(hostile,WHITE);
      attrs.effectFrame.setX(hostile,-1);
      attrs.effectAlpha.setX(hostile++,1.28-.32*height);
      this.dummy.position.set(x,height,z);
      // Tangent of the actual parabolic path, projected into the billboard.
      this.dummy.quaternion.copy(camera.quaternion);
      this.forward.set(dx,.11-origin.y+8.1*(1-2*t),dz).applyQuaternion(this.dummy.quaternion.invert());
      this.dummy.quaternion.copy(camera.quaternion);
      this.dummy.rotateZ(Math.atan2(this.forward.y,this.forward.x));
      const size=.68+.32*T.MathUtils.smoothstep(t,0,.115);
      this.dummy.scale.set(.55*size,.38*size,1);
      this.dummy.updateMatrix();
      this.hostileMesh.setMatrixAt(hostile,this.dummy.matrix);
      this.hostileMesh.setColorAt(hostile,WHITE);
      attrs.effectShape.setXYZW(hostile,this.options.reducedMotion?0:t,0,0,0);
      attrs.effectFrame.setX(hostile,2);
      attrs.effectAlpha.setX(hostile++,1);
    }
    const overclock = Math.min(1, overclockMs / 450) * (this.options.flashIntensity ?? 1);
    for (const b of bullets) {
      if (b.kind === 'player' && (2 - b.life) * b.request.speed < (b.visualMuzzle?.distance ?? 0)) continue;
      const id = b.request.weaponId, grenade = b.kind === 'grenade', hazard = b.kind === 'hazard';
      const position = motion?.projectile(b) ?? b;
      const p = this.bulletPosition.set(position.x / 32, grenade ? grenadeHeight(b.life,b.supportingCover?.coverHeightM) : b.visualMuzzle?.y ?? .95, position.y / 32);
      if (hazard && hostile < 318) {
        const size = this.releaseShot(b, p);
        this.dummy.position.copy(p); this.dummy.quaternion.copy(camera.quaternion);
        this.forward.set(Math.cos(b.request.angle), 0, Math.sin(b.request.angle)).applyQuaternion(this.dummy.quaternion.invert());
        this.dummy.quaternion.copy(camera.quaternion); this.dummy.rotateZ(Math.atan2(this.forward.y, this.forward.x));
        const quill = b.hostileFamily === 'quillback';
        this.dummy.scale.set((quill ? .44 : .40) * size, (quill ? .14 : .21) * size, 1); this.dummy.updateMatrix();
        this.hostileMesh.setMatrixAt(hostile, this.dummy.matrix); this.hostileMesh.setColorAt(hostile, WHITE);
        (this.hostileMesh.geometry.getAttribute('effectShape') as T.InstancedBufferAttribute).setXYZW(hostile, this.options.reducedMotion ? 0 : b.life, b.request.angle, 0, 0);
        (this.hostileMesh.geometry.getAttribute('effectFrame') as T.InstancedBufferAttribute).setX(hostile, quill?1:0);
        (this.hostileMesh.geometry.getAttribute('effectAlpha') as T.InstancedBufferAttribute).setX(hostile++, 1);
        this.dummy.position.set(p.x, .051, p.z); this.dummy.rotation.set(-Math.PI / 2, 0, -b.request.angle);
        this.dummy.scale.set(.23, .12, 1); this.dummy.updateMatrix();
        this.hostileMesh.setMatrixAt(hostile, this.dummy.matrix); this.hostileMesh.setColorAt(hostile, WHITE);
        (this.hostileMesh.geometry.getAttribute('effectFrame') as T.InstancedBufferAttribute).setX(hostile, -1);
        (this.hostileMesh.geometry.getAttribute('effectAlpha') as T.InstancedBufferAttribute).setX(hostile++, 1);
      } else if (b.kind === 'player' || grenade) {
        // Pellets share a shot ID. Keep their common muzzle until they
        // spread, so no trail ever connects two different pellets.
        if (!grenade && id !== 'rocket' && id !== 'shotgun' && b.request.mutationShotId) {
          for (const tip of this.shotTips) {
            if (tip.id !== b.request.mutationShotId) continue;
            tip.point.copy(p);
            break;
          }
        }
        // Razor-tapered VfxRibbonPool needle clamped strictly to muzzle distance (never pokes through marine!)
        const profile = DISCHARGE[id];
        const vel = b.request.speed / 32;
        const exhaust = !grenade && id === 'rocket';
        const plasma = !grenade && id === 'plasma';
        const exposure = exhaust ? .092 : plasma ? .081 : profile.exposure;
        const fuseTrail = grenade ? Math.min(.18, Math.max(0, 1.1 - b.life), 1.5 / Math.max(vel, .01)) : 0;
        const rawReach = grenade ? vel * fuseTrail :
          Math.min(plasma || exhaust ? 2.85 : 2.1, Math.max(.42, vel * exposure * (1 + overclock * .35)));
        const ax = Math.cos(b.request.angle), az = Math.sin(b.request.angle);
        const pal = grenade ? 'pyro' : weaponPalette(id, this.look);
        const tracerW = grenade ? .108 : exhaust ? .43 : plasma ? .46 : profile.width;
        const distFromMuzzle = b.visualMuzzle
          ? Math.hypot(p.x - b.visualMuzzle.x, p.z - b.visualMuzzle.z)
          : rawReach;
        const reach = Math.min(rawReach, distFromMuzzle);
        let bid = this.bulletIds.get(b);
        if (bid === undefined) {
          bid = this.nextBulletId++;
          this.bulletIds.set(b, bid);
        }
        if (grenade) {
          this.vfx.upsertPersistentStamp(`fuse:${bid}`, {
            kind: StampKind.Fuse, palette: 'pyro', follow: true, x: p.x, y: p.y, z: p.z,
            scale: .86, hdr: 1.07, progress: 1 - b.life / 1.1,
            fadeInSec: .04, fadeOutSec: .04,
          });
        }
        if (reach > 0.08) {
          const forwardDot = b.visualMuzzle
            ? (p.x - b.visualMuzzle.x) * ax + (p.z - b.visualMuzzle.z) * az
            : 1;
          if (forwardDot > 0) {
            // Correct for the distance between the animated barrel and the
            // logical lane. The wake leaves the bore, then straightens out.
            const m = b.visualMuzzle;
            const attach = m ? 1 - T.MathUtils.smoothstep(distFromMuzzle, rawReach, rawReach + .64) : 0;
            const tailX = p.x - ax * reach + (m ? (m.x - p.x + ax * distFromMuzzle) * attach : 0);
            const tailZ = p.z - az * reach + (m ? (m.z - p.z + az * distFromMuzzle) * attach : 0);
            const tailY = grenade ? grenadeHeight(b.life + fuseTrail,b.supportingCover?.coverHeightM) : p.y;
            // Flight is already interpolated by the projectile renderer.
            // A second interpolation leaves the wake behind fast rounds.
            this.vfx.upsertPersistentRibbon(`bullet:${bid}`, {
              palette: pal, follow: true,
              profile: exhaust ? RibbonProfile.Exhaust : plasma ? RibbonProfile.Plasma : RibbonProfile.Stroke,
              x0: tailX, y0: tailY, z0: tailZ,
              x1: p.x, y1: p.y, z1: p.z,
              w0: tracerW * (exhaust || plasma ? 1 : .30), w1: tracerW,
              orient: RibbonOrient.CameraFacing,
              inkWidth: 0.06,
              hdr: 1.08,
              fadeInSec: .016,
              fadeOutSec: 0.085,
            });
          }
        }
        // Continuous rocket exhaust smoke wisp + trailing embers/sparks (~25ms cadence)
        if (b.kind === 'player' && id === 'rocket') {
          this.liveRockets.add(b);
          const prevLife = this.rocketTrails.get(b);
          if (prevLife === undefined || prevLife - b.life >= 0.025) {
            this.rocketTrails.set(b, b.life);
            const ex = p.x - ax * 0.28, ez = p.z - az * 0.28;
            const s = hash1(this.seed++);
            if (!this.options.reducedMotion) {
              this.vfx.stamps.spawn({
                kind: StampKind.SmokePuff,
                palette: 'smoke',
                x: ex, y: p.y + (s - 0.5) * 0.08, z: ez,
                vx: -ax * 0.9, vy: 0.35 + s * 0.35, vz: -az * 0.9,
                scale0: 0.22, scale1: 0.56,
                life: 0.28, erodeStart: 0.28, inkWidth: 0.020,
                seed: s, hdr: 0.90,
              });
            }
            const embers = this.options.tier === 'low' ? 1 : 2;
            for (let k = 0; k < embers; k++) {
              const sk = hash1(this.seed++);
              const ea = b.request.angle + Math.PI + (sk - 0.5) * 0.85;
              const espd = 2.0 + sk * 2.8;
              this.vfx.particles.spawn({
                kind: k === 0 ? ParticleKind.Ember : ParticleKind.Spark,
                palette: 'pyro',
                x: ex, y: p.y, z: ez,
                vx: Math.cos(ea) * espd,
                vy: (sk - 0.3) * 1.4,
                vz: Math.sin(ea) * espd,
                size: 0.044 + sk * 0.024,
                life: 0.14 + sk * 0.10,
                gravity: 2.2,
                drag: 2.8,
                stretch: k === 0 ? 1.8 : 2.6,
                hdr: 1.10,
              });
            }
          }
        }
      }
    }
    if (this.rocketTrails.size !== this.liveRockets.size) {
      for (const b of this.rocketTrails.keys()) {
        if (!this.liveRockets.has(b)) this.rocketTrails.delete(b);
      }
    }
    this.liveRockets.clear();
    if(game)for(const pool of game.pools)if(pool.mortarOwner&&pool.warning<=0){
      hostile=this.mortarSplash(pool,camera,hostile);
    }
    this.finish(this.hostileMesh, hostile);
    const low = this.options.tier === 'low';
    const calm = !!this.options.reducedMotion;
    const flash = (this.options.flashIntensity ?? 1) * (calm ? .55 : 1);
    this.boons.update(dt, game, this.warningFrustum, low, calm, flash);
    this.vfx.update(dt, camera);

    this.primaryWarning.value = -1;
    this.warningCount = this.patchCount = this.warningCoverage = 0;
    let write = 0;
    for (const w of this.stableWarnings) {
      w.age += dt;
      if (w.age >= w.life) continue;
      this.stableWarnings[write++] = w;
      if (this.warningVisible(w.p.x, w.p.z, w.radius, w.length, w.angle)) {
        this.queueWarning(w.p.x, w.p.z, w.radius, w.length ?? 0, w.angle ?? 0, 0, w.length ? 1 : 0, w.age / w.life, (w.life - w.age) * 1000, w.radius > 2, marineX, marineZ, marineRadius, w.leak ? 'leak' : '');
      }
    }
    this.stableWarnings.length = write;

    for (const enemy of targets ?? []) {
      if (enemy.feintProgress === undefined) continue;
      const x = enemy.x / 32, z = enemy.y / 32, shape = enemy.meleeShape;
      const angle = Math.atan2(marineZ - z, marineX - x), line = shape.kind === 'line';
      const radius = (line ? shape.width / 2 : shape.range) / 32, length = line ? shape.range / 32 : 0;
      if (this.warningVisible(x, z, radius, length, angle)) this.queueWarning(x, z, radius, length, angle, shape.halfAngle, line ? 1 : 2, enemy.feintProgress, 0, false, marineX, marineZ, marineRadius, enemy.type, true);
    }
    if(game)for(const pool of game.pools)if(pool.mortarOwner&&pool.warning>0){
      const x=pool.x/32,z=pool.y/32,r=pool.radius/32;
      const remaining=pool.warning*1000;
      if(this.warningVisible(x,z,r))this.queueWarning(x,z,r,0,0,0,0,
        1-remaining/(MORTAR_DELAY_MS+MORTAR_WINDUP_MS),remaining,true,marineX,marineZ,marineRadius,'mortar',false,pool.mortarOwner);
    }
    for (const native of this.nativeWarnings) {
      if (!native.active) continue;
      const w = native.shape, sector = w.shape === 'cone', circle = w.shape === 'circle', radius = sector || circle ? w.radius! : w.width! * .5, length = sector || circle ? 0 : w.length!, angle = w.angle ?? 0;
      if (this.warningVisible(w.x, w.z, radius, length, angle)) this.queueWarning(w.x, w.z, radius, length, angle, sector ? w.arc! * .5 : 0, sector ? 2 : circle ? 0 : 1, w.progress ?? 0, native.striking ? 0 : native.remainingMs, native.heavy, marineX, marineZ, marineRadius, native.family, native.melee && native.later, native.id);
      if (native.brooding) {
        const pod = native.secondPod;
        if (this.warningVisible(pod.x, pod.z, radius)) this.queueWarning(pod.x, pod.z, radius, 0, 0, 0, 0, pod.progress ?? 0, native.remainingMs, true, marineX, marineZ, marineRadius, native.family, false, native.id);
      }
    }
    if (this.bossWarning) {
      const w = this.bossWarning;
      if (this.warningVisible(w.x, w.z, w.radius)) this.queueWarning(w.x, w.z, w.radius, 0, 0, 0, 0, w.progress, (1 - w.progress) * 1000, true, marineX, marineZ, marineRadius);
    }
    this.groupWarnings();
    this.unionFillScale.value = Math.min(1, .028 / Math.max(.028, this.warningCoverage));
    const attributes = this.hostileWarningMesh.geometry.attributes;
    for (let i = 0; i < this.patchCount; i++) {
      const { minX, minZ, maxX, maxZ, first, end } = this.patches[i];
      this.dummy.position.set((minX + maxX) * .5, .04, (minZ + maxZ) * .5);
      this.dummy.rotation.set(-Math.PI / 2, 0, 0);
      this.dummy.scale.set((maxX - minX) * .5, (maxZ - minZ) * .5, 1);
      this.dummy.updateMatrix();
      this.hostileWarningMesh.setMatrixAt(i, this.dummy.matrix);
      this.hostileWarningMesh.setColorAt(i, WHITE);
      attributes.effectShape.setXYZW(i, first, end, 0, 0);
      attributes.effectFrame.setX(i, 0);
      attributes.effectAlpha.setX(i, 1);
    }
    const cues = this.drawShooterCues(this.patchCount, dt, camera, viewport);
    this.nativeCount = this.drawRecovery(this.drawFirstLimb(cues, targets, strikePosition), targets, actorPosition);
    this.finish(this.hostileWarningMesh, this.elite.draw(this.hostileWarningMesh, this.nativeCount, dt));
  }

  private drawRecovery(count: number, targets: readonly EnemySnapshot[] | undefined, actorPosition?: (id: number) => T.Vector3 | undefined): number {
    const mesh = this.hostileWarningMesh;
    for (const enemy of targets ?? []) {
      if (!enemy.exposedMs || enemy.health <= 0 || count >= NATIVE_WARNING_CAPACITY) continue;
      const radius = enemy.radius / 32;
      const position = actorPosition?.(enemy.id);
      this.dummy.position.set(position?.x ?? enemy.x / 32, .065, position?.z ?? enemy.y / 32);
      this.dummy.rotation.set(-Math.PI / 2, 0, -enemy.meleeAngle);
      this.dummy.scale.set(radius * 1.53, radius * 1.53, 1);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(count, this.dummy.matrix);
      mesh.setColorAt(count, WHITE);
      (mesh.geometry.getAttribute('effectFrame') as T.InstancedBufferAttribute).setX(count, 3);
      (mesh.geometry.getAttribute('effectShape') as T.InstancedBufferAttribute).setXYZW(count,
        this.options.reducedMotion ? .39 : enemy.exposedMs * .001, hash1(enemy.id), 0, 0);
      (mesh.geometry.getAttribute('effectAlpha') as T.InstancedBufferAttribute).setX(count, .88 * Math.min(1, enemy.exposedMs / 100));
      count++;
    }
    return count;
  }

  get strikeOwner() { return this.primaryWarning.value >= 0 ? this.warningOwners[this.primaryWarning.value] : this.lastStrikeOwner; }
  get strikeStrength() { return this.primaryWarning.value >= 0 ? .32 + .68 * this.warningTimes[this.primaryWarning.value].x : this.releaseStrength; }

  private drawFirstLimb(count: number, targets: readonly EnemySnapshot[] | undefined, _socket?: (id: number) => T.Vector3 | undefined): number {
    const primary = this.primaryWarning.value;
    const id = primary >= 0 ? this.warningOwners[primary] : this.lastStrikeOwner;
    const first = targets?.find(e => e.id === id);
    const recoil = first && swarms(first.type) && first.meleePhase === 'recovery' ? Math.max(0, 1 - first.meleeProgress * first.meleeDurationMs / 120) : 0;
    this.releaseStrength = recoil || 1;
    if (!first || (primary < 0 && first.meleePhase !== 'strike' && !recoil)) { this.lastStrikeOwner = -1; return count; }
    this.lastStrikeOwner = id;
    return count;
  }

  private drawShooterCues(count: number, dt: number, camera: T.Camera, viewport: CombatViewport): number {
    const mesh = this.hostileWarningMesh;
    const frame = mesh.geometry.getAttribute('effectFrame') as T.InstancedBufferAttribute;
    const shape = mesh.geometry.getAttribute('effectShape') as T.InstancedBufferAttribute;
    const alpha = mesh.geometry.getAttribute('effectAlpha') as T.InstancedBufferAttribute;
    for (const [id, cue] of this.shooters) {
      if (cue.fade >= 0) {
        cue.fade = Math.max(0, cue.fade - dt);
        if (cue.fade === 0) this.shooters.delete(id);
        // Keep the socket for the launch light without drawing a second
        // set of projectiles on the face after the live rounds leave.
        continue;
      }
      if (count >= NATIVE_WARNING_CAPACITY - 1) continue;
      // Keep the new loads attached to the animated socket. Edge warnings
      // already describe an offscreen launcher without a floating copy.
      if (cue.family !== 'spitter') {
        const mortar = cue.family === 'mortar';
        const length = rackLength(cue.progress, mortar);
        this.dummy.position.set(cue.x + Math.cos(cue.angle) * length, cue.y, cue.z + Math.sin(cue.angle) * length);
        if (mortar) {
          this.dummy.quaternion.copy(camera.quaternion);
          const radius = .112 + .155 * cue.progress;
          this.dummy.scale.set(radius, radius, 1);
        } else {
          this.dummy.rotation.set(-Math.PI / 2, 0, -cue.angle);
          this.dummy.scale.set(length, length * .98, 1);
        }
        this.dummy.updateMatrix();
        mesh.setMatrixAt(count, this.dummy.matrix);
        mesh.setColorAt(count, WHITE);
        frame.setX(count, 2);
        shape.setXYZW(count, cue.progress, mortar ? 1 : 0, 0, 0);
        alpha.setX(count, 1);
        count++;
        continue;
      }
      const offset = .64;
      this.dummy.position.set(cue.x + Math.cos(cue.angle) * offset, cue.y, cue.z + Math.sin(cue.angle) * offset);
      const projected = this.shooterRayEnd.copy(this.dummy.position).project(camera);
      const x = T.MathUtils.clamp(projected.x, viewport.left + .10, viewport.right - .10);
      const y = T.MathUtils.clamp(projected.y, viewport.bottom + .20, viewport.top - .09);
      if (x !== projected.x || y !== projected.y) {
        const start = this.dummy.position.set(x, y, -1).unproject(camera);
        const ray = projected.set(x, y, 1).unproject(camera).sub(start);
        if (Math.abs(ray.y) > .0001) start.addScaledVector(ray, (cue.y - start.y) / ray.y);
      }
      this.dummy.rotation.set(-Math.PI / 2, 0, -cue.angle);
      this.dummy.scale.set(.46, .085, 1);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(count, this.dummy.matrix);
      mesh.setColorAt(count, WHITE);
      frame.setX(count, 1);
      shape.setX(count, cue.progress);
      alpha.setX(count, 1);
      count++;
    }
    return count;
  }

  clear(): void {
    this.nativeCount = 0; this.elite.clear(); this.lastStrikeOwner = -1; this.wallQueue.length = 0;
    for (const tip of this.shotTips) tip.id = '';
    this.muzzleCursor = this.bridgeCount = 0;
    this.rocketTrails.clear(); this.liveRockets.clear();
    this.shooters.clear(); this.activeShooters.clear(); this.stableWarnings.length = 0;
    for (const warning of this.nativeWarnings) warning.active = false;
    this.warningCount = this.patchCount = 0; this.bossWarning = null;
    this.boons.clear(); this.ichor.clear(); this.vfx.clear();
    this.hostileMesh.count = 0; this.hostileWarningMesh.count = 0;
  }

  get hasMotion(): boolean {
    const c = this.vfx.counts;
    return !!(this.elite.hasMotion || this.boons.hasMotion || this.wallQueue.length || this.shooters.size || this.stableWarnings.length || this.ichor.hasMotion || c.stamps || c.ribbons || c.particles || c.meshes);
  }

  get counts() {
    return this.vfx.counts;
  }

  /** Hostile projectile & warning instanced meshes for prepareScene warmup registration. */
  get hostileWarmupMeshes(): T.InstancedMesh[] {
    return [this.hostileMesh, this.hostileWarningMesh];
  }

  dispose(): void {
    if (this.disposed) return;
    this.clear();
    this.disposed = true;
    this.boons.dispose();
    this.vfx.dispose();
    this.ichor.batch.dispose();
    this.emptyPriorityTexture.dispose();
    this.feedback = {};
    for (const m of [this.hostileMesh, this.hostileWarningMesh]) {
      m.geometry.dispose();
      (m.material as T.Material).dispose();
      m.removeFromParent();
    }
  }
}

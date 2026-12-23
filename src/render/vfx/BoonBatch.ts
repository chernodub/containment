import { fuelSpillShader } from './FuelSpill';
import { filamentShader } from './ElectricChannel';
import { gravityWellShader } from './GravityWellShader';
import { fractureTexture } from './BoonFracture';
import * as T from 'three';
import { bindPriorityMask } from '../abilities/PriorityMask';

export const enum Cut {
  Discharge = -1,
  Glow,
  Strand,
  Splinter,
  Tongue,
  Pearl,
  Shock,
  Rime,
  Cinder,
  Coil,
  Plate,
  Lens,
  Vortex,
  Glacier,
  Fault,
  Infall,
  // Milestone 1 Returnal / Hades II analytical + mask-driven cuts:
  Crescent = 15,
  Starburst = 16,
  Glyph = 17,
  Chevron = 18,
  Corona = 19,
  Beam = 20,
  Plume = 21,
  Reticle = 22,
}

const capacity = 1280;
const lowCapacity = 480;
const stride = 16;

// One world pass. Instance axes describe either the deck, camera-facing artwork
// or a segment between two world contacts. Widths are half-extents in metres.
const vertexShader = `
attribute vec4 centerCut, axisFade, crossPhase, hueMode;
varying vec2 p;
varying vec4 ink;
varying vec2 shape;
varying float halfSpan;
void main(){
 p=position.xy;
 halfSpan=0.;
 ink=vec4(hueMode.rgb,axisFade.w);
 shape=vec2(centerCut.w,crossPhase.w);
 vec4 v=modelViewMatrix*vec4(centerCut.xyz,1.);
 if(hueMode.w<.5){
   v.xyz+=mat3(modelViewMatrix)*(p.x*axisFade.xyz+p.y*crossPhase.xyz);
 }else if(hueMode.w<1.5){
   v.xy+=p.x*axisFade.xy+p.y*crossPhase.xy;
 }else{
   vec3 tangent=mat3(modelViewMatrix)*axisFade.xyz;
   vec2 normal=vec2(-tangent.y,tangent.x)/max(.001,length(tangent.xy));
   v.xyz+=p.x*tangent;
   v.xy+=normal*crossPhase.x*p.y;
   if(centerCut.w<-.5){
     // Round the joins in the same quad, including on Low without glow cards.
     halfSpan=length(tangent.xy)/max(.0001,crossPhase.x);
     v.xy+=vec2(normal.y,-normal.x)*crossPhase.x*p.x;
     p.x*=halfSpan+1.;
   }
 }
 gl_Position=projectionMatrix*v;
}`;

const fragmentShader = `
varying vec2 p;
varying vec4 ink;
varying vec2 shape;
varying float halfSpan;
uniform float flashScale;
uniform sampler2D fractures;
uniform sampler2D boonMasks;
float edge(float x,float at,float softness){
 return 1.-smoothstep(at-softness,at+softness,x);
}
${gravityWellShader}
${fuelSpillShader}
${filamentShader}
void main(){
 float kind=shape.x, phase=shape.y;
 float a=ink.a, d=length(p);
 vec3 c=ink.rgb;
 // The soft light and hard body share a draw, with separate extinction.
 float cover=.18;
 if(kind<-.5){
   // A secondary kink along each span returns to the centre at both
   // joints. The white channel, blue sheath and violet air share the quad.
   float tip=max(0.,abs(p.x)-halfSpan);
   float kink=max(0.,1.-abs(p.x)/max(.001,halfSpan));
   float offset=p.y-phase*kink;
   float y=length(vec2(offset,tip));
   float core=filamentCoverage(offset,.108)*edge(tip,.105,.095);
   float sheath=max(0.,1.-y*2.7);
   float glow=max(0.,1.-y);
   c=vec3(2.9,3.8,4.)*core+vec3(.17,.61,2.1)*sheath+c*1.65;
   a*=max(glow*glow,core)*edge(abs(p.y),.93,.07);
 }else if(kind<.5){
   float glow=max(0.,1.-d);
   a*=glow*glow*glow*flashScale;
 }else if(kind<1.5){
   float y=abs(p.y)/mix(1.,.51+.46*p.x,phase);
   float aa=clamp(fwidth(p.y)*.5,.07,.63);
   float core=edge(y,.16,aa)*min(1.,.23/aa);
   float body=max(0.,1.-y);
   a*=max(core,body*body*.58)*mix(1.,smoothstep(-1.,.68,p.x)*edge(p.x,.92,.08),phase);
   c=mix(c*1.35,c*1.55+vec3(.85),core);
 }else if(kind<2.5){
   // An asymmetric cut, a dark back facet, reflected light and a bevel.
   float u=p.x+.13*p.y, w=min((1.-p.y)*.71,(p.y+1.)*1.84);
   float rim=w-abs(u);
   a*=smoothstep(-.07,.08,rim);
   float face=smoothstep(.16*p.y-.035,.16*p.y+.035,u);
   float cap=step(.35+p.y*.47,abs(u));
   c=c*mix(.36,1.35,face)+cap*c*.4;
   c+=vec3(.68,.92,1.)*max(edge(abs(u-.16*p.y),.035,.04),edge(rim,.08,.07))*.82;
   cover=.94;
 }else if(kind<3.5){
   float h=.5+.5*p.y;
   float x=p.x+.24*sin(h*6.-phase)*h+.12*sin(phase*1.3+h*12.);
   float body=abs(x)+h*.83+.085*sin(phase+h*14.+x*6.);
   float heat=edge(body,.59,.09)*edge(h,.6,.25);
   float lick=edge(abs(x+.12*sin(phase+h*8.)),.14,.085)*edge(h,.59,.18);
   a*=edge(body,.88,.09)*smoothstep(0.,.16,h)*edge(h,.87,.13);
   // Solar gold-amber -> deep ochre cooling, never hostile crimson-red.
   c=mix(c*vec3(.65,.30,.04),c*1.9+vec3(.45,.26,.04),heat)+vec3(1.6,1.45,.72)*lick;
   cover=.86;
 }else if(kind<4.5){
   float spec=edge(length(p+vec2(.24,-.29)),.16,.09);
   float shell=edge(abs(d-.7),.08,.06);
   float meniscus=edge(abs(d-.59),.03,.05)*smoothstep(.06,.53,-p.y);
   a*=edge(d,.83,.09);
   c=c*(.48+shell*.83+max(0.,.3-p.y))+spec*vec3(1.7)+meniscus*c*.69;
   cover=.74;
 }else if(kind<5.5){
   float angle=atan(p.y,p.x);
   float wind=sin(angle*7.+phase)+.52*sin(angle*13.-phase);
   float shred=sin(angle*27.+phase)*sin(angle*19.+phase);
   float line=d-.88-.019*wind-.008*shred;
   float lip=edge(abs(line),.009,.011);
   float skirt=edge(abs(line+.044),.036,.06);
   float echo=edge(abs(line+.065+.039*wind),.006,.009);
   a*=(lip*.84+skirt*.28+echo*.42)*smoothstep(-1.25,.78,wind+shred)*edge(d,.98,.02);
   c*=.81+lip;
 }else if(kind<7.5){
   if(d>1.)discard;
   vec2 uv=p*.61+vec2(.13,.21)*phase;
   vec4 plate=texture2D(fractures,uv);
   vec4 grain=texture2D(fractures,mat2(2.4,-1.7,1.7,2.4)*uv);
   float vein=edge(plate.r,.061,.041);
   float splinter=edge(grain.r,.082,.062);
   float rim=step(0.,phase)*edge(abs(d-.968),.006,.009)*smoothstep(.15,.55,plate.g);
   float body=edge(d+.12*(grain.g-.5)+.2*(plate.g-.5),.76,.18);
   if(kind<6.5){
     float frost=plate.g*.24+plate.b*.08+grain.a*.076;
     float joints=vein*(.15+.62*grain.g)+splinter*plate.b*.26;
     a*=max(body*(frost+joints),rim*.81);
     c=mix(vec3(.026,.18,.31),c*1.27,clamp(frost*1.56+joints+rim,0.,1.));
     c+=vec3(.32,.44,.49)*vein;
   }else{
     float heat=smoothstep(.22,.91,.32*plate.g+.24*grain.g+.23*plate.b+.48*vein+.3*splinter);
     // Negative phases belong to the short jets, which keep their narrow wake.
     if(phase>=0.){
       #ifdef HAS_ABILITY_PRIORITY_MASK
       // Keep a subdued cinder bed beneath hostile warnings.
       prioritySample*=.64;
       #endif
       float edgeDist=fuelSpill(vec2(p.x,-p.y),phase)+.22*(plate.g-.5)+.1*(grain.g-.5);
       vec3 oilBase,oilEmit;float oilAlpha;
       fuelOilSurface(edgeDist,vec2(p.x,-p.y)*1.35,phase*1.7,plate.g,grain.g,oilBase,oilEmit,oilAlpha);
       float diskMask=edge(d,.95,.05);
       a*=oilAlpha*diskMask;
       c=oilBase+oilEmit*(.55+.55*heat)+vec3(.92,.68,.18)*vein*heat*.42;
       cover=.84;
     }else{
       a*=body*(.51+.45*heat);
       // Deep ochre-charred bed -> solar amber embers, avoiding hostile crimson.
       c=mix(vec3(.045,.030,.016),c*1.88,heat)+vec3(1.1,.78,.20)*vein*heat;
       cover=.76;
     }
   }
   if(kind<6.5)cover=.76;
 }else if(kind<8.5){
   float angle=atan(p.y,p.x);
   float gate=smoothstep(-.44,-.15,cos(angle*4.+phase));
   float rim=edge(abs(d-.95),.016,.015)*gate;
   float inner=edge(abs(d-.78),.012,.013)*smoothstep(.88,.96,cos(angle*16.+phase*4.));
   a*=max(inner*.76,rim);
 }else if(kind<9.5){
   float bevel=max(abs(p.x)+abs(p.y)*.45,abs(p.y));
   float rim=edge(abs(bevel-.82),.076,.05);
   a*=edge(bevel,.89,.06)*(.3+.7*rim);
   c*=.53+rim;
   cover=.65;
 }else if(kind<14.5){
   if(d>1.)discard;
   float angle=atan(p.y,p.x);
   float rim=edge(d,.91,.09);
   if(kind<10.5){
     vec4 lens=gravityLens(p,phase);
     c=lens.rgb;
     a*=rim;
     cover=min(1.,lens.a);
   }else if(kind<11.5){
     // Hot hooked leading edges and broken, cooling tails. Leave the eye clear.
     float swirl=angle*3.-d*8.+phase;
     float v=.5+.5*sin(swirl+.27*sin(7.*angle+phase));
     float grit=texture2D(fractures,p*.39+vec2(.21*sin(phase),.23*cos(phase))).g;
     float tongue=smoothstep(.77,1.02,v+grit*.11);
     float wick=edge(abs(v-.92),.016,.031)*(.48+grit);
     float tail=.35+.65*pow(.5+.5*cos(angle*2.+d*12.+phase*.6),2.);
     a*=rim*smoothstep(.09,.4,d)*(.035+(wick+tongue*.56)*tail);
     c=mix(c*vec3(1.,.58,.14),vec3(2.6,1.95,.55),wick);
     cover=.46;
   }else if(kind<12.5){
     float hex=cos(mod(angle+.523599,1.047198)-.523599)*d;
     float lip=edge(abs(hex-.81),.009,.013);
     float arms=abs(sin(angle*3.))*d;
     float stem=edge(arms,.019,.016);
     float vein=edge(abs(arms-.52*fract(6.*d)),.014,.016)*edge(arms,.22,.05);
     float ice=texture2D(fractures,p*.84).r;
     a*=max(lip,(stem+.65*vein+edge(ice,.036,.03)*.39)*edge(hex,.8,.02)*smoothstep(.15,.55,d));
     c+=vec3(.53,.71,.83)*(lip+stem);
   }else if(kind<13.5){
     float cell=fract(angle*1.90986+.5);
     float serration=abs(cell-.5);
     float wedge=edge(abs(d-.78+serration*.54),.038,.023);
     a*=rim*(wedge*step(.23,cell)*step(cell,.77)+.6*edge(abs(d-.84),.014,.01));
     c+=vec3(.7,.47,.29)*wedge;
   }else{
     vec4 wake=gravityWake(d,angle,phase);
     c=wake.rgb;
     cover=wake.a;
     a*=rim;
   }
 }else if(kind<15.5){
   // Cut.Crescent (15): Hades II razor slash / arc sweep with rich saturated body + crisp inked edge.
   if(d>1.02)discard;
   float ang=atan(p.y,p.x);
   float normA=ang/3.14159265;
   float sweep=clamp(phase,0.,1.);
   float arcU=(normA+0.88-sweep*0.25)/1.45;
   float taper=pow(max(0.,sin(clamp(arcU,0.,1.)*3.14159265)),0.85);
   float thickness=0.032+0.27*taper*taper;
   float radCenter=0.71-0.07*(1.-taper);
   float distFromArc=abs(d-radCenter);
   float aa=max(0.012,fwidth(distFromArc)*1.1);
   float maskErode=texture2D(boonMasks,p*1.25+vec2(sweep*0.55,-sweep*0.35)).a;
   float streakErode=texture2D(boonMasks,vec2(arcU*2.4,(d-radCenter)*3.2)).a;
   float body=edge(distFromArc,thickness,aa)*step(0.,arcU)*step(arcU,1.);
   float tailFade=smoothstep(0.0,0.48,arcU)*smoothstep(0.0,0.14,1.-arcU);
   float erodeKeep=smoothstep(0.16+sweep*0.36,0.34+sweep*0.36,maskErode*0.55+streakErode*0.45+tailFade*0.58);
   float leadEdge=edge(abs(d-(radCenter+thickness*0.7)),0.028,aa*1.15)*smoothstep(0.28,0.92,arcU);
   float inkLip=edge(abs(d-(radCenter-thickness*0.92)),0.036,aa*1.1)*smoothstep(0.08,0.75,arcU);
   a*=max(max(leadEdge,inkLip*0.85),body*erodeKeep)*edge(d,0.99,0.03);
   // Rich dark-saturated body -> bright leading edge (never pastel wash).
   vec3 bodyCol=mix(c*0.28,c*0.92,smoothstep(0.12,0.78,tailFade));
   bodyCol=mix(bodyCol,vec3(0.03,0.04,0.07),inkLip*0.82);
   c=mix(bodyCol,mix(c,vec3(1.0),0.78)*1.95,leadEdge);
   cover=mix(0.58,0.95,clamp(leadEdge+inkLip*0.8+body*0.45,0.,1.));
 }else if(kind<16.5){
   // Cut.Starburst (16): Crisp 4+4 polygonal diamond impact flare with dark inked collar.
   if(d>1.02)discard;
   float aa=max(0.012,fwidth(d));
   float x=abs(p.x), y=abs(p.y);
   vec2 pr=vec2(p.x*0.7071068-p.y*0.7071068,p.x*0.7071068+p.y*0.7071068);
   float rx=abs(pr.x), ry=abs(pr.y);
   float major=max(0.,1.-pow(x,0.52)*1.02-pow(y,0.52)*1.02);
   float majorSpike=edge(min(x*max(0.16,y*3.4+0.12),y*max(0.16,x*3.4+0.12)),0.044*(1.-d*0.84),aa*0.8)*edge(d,0.98,0.04);
   float minorSpike=edge(min(rx*max(0.24,ry*4.0+0.18),ry*max(0.24,rx*4.0+0.18)),0.028*(1.-d*0.9),aa*0.9)*edge(d,0.68,0.05);
   float diamondCore=edge(x+y,mix(0.25,0.14,clamp(phase,0.,1.)),aa*1.1);
   float collar=edge(abs(d-0.34),0.046,0.026)*(1.-majorSpike*0.45);
   float flare=clamp(major*0.95+majorSpike+minorSpike*0.82+diamondCore,0.,1.);
   a*=max(flare,collar*0.72)*edge(d,0.99,0.02);
   vec3 rayCol=mix(c*0.42,c*1.05,smoothstep(0.05,0.72,flare));
   rayCol=mix(rayCol,vec3(0.03,0.04,0.07),collar*0.78*(1.-diamondCore));
   c=mix(rayCol,mix(c,vec3(1.0),0.86)*2.1,clamp(diamondCore+majorSpike*0.35*(1.-d),0.,1.));
   cover=mix(0.45,0.92,clamp(diamondCore+collar*0.7,0.,1.));
 }else if(kind<17.5){
   // Cut.Glyph (17): Geometric hexagonal tactical seal with segmented ticks + Voronoi core.
   if(d>1.02)discard;
   float ang=atan(p.y,p.x);
   float hex=cos(mod(ang+0.523599,1.047198)-0.523599)*d;
   float aa=max(0.01,fwidth(hex)*1.2);
   float outerHex=edge(abs(hex-0.84),0.02,aa);
   float innerHex=edge(abs(hex-0.58),0.015,aa);
   float backHex=edge(abs(hex-0.84),0.042,aa)*0.45;
   float tickMask=smoothstep(0.55,0.76,cos(ang*12.));
   float ticks=edge(abs(d-0.72),0.034,aa)*tickMask;
   float cornerDots=edge(abs(d-0.91),0.028,aa)*smoothstep(0.84,0.95,cos(ang*6.));
   float fillSweep=smoothstep(0.0,0.04,clamp(phase,0.,1.)-(ang/6.2831853+0.5));
   float fillRing=edge(abs(hex-0.71),0.022,aa)*mix(0.24,1.0,fillSweep);
   float vor=texture2D(boonMasks,p*0.9+vec2(0.11*phase,0.07*phase)).r;
   float cracks=edge(vor,0.085,0.038)*edge(hex,0.56,0.03)*0.72;
   float centerCross=edge(min(abs(p.x),abs(p.y)),0.016,aa)*edge(d,0.22,0.02);
   float shapeMask=max(max(max(outerHex,backHex),innerHex*0.9),max(ticks,max(cornerDots,max(fillRing,max(cracks,centerCross)))));
   a*=shapeMask;
   float hot=max(cornerDots,centerCross*0.9);
   vec3 baseGlyph=mix(vec3(0.04,0.05,0.08),c*0.88,clamp(max(outerHex,max(innerHex,max(ticks,max(fillRing,cracks)))),0.,1.));
   c=mix(baseGlyph,mix(c,vec3(1.0),0.72)*1.65,hot);
   cover=0.82;
 }else if(kind<18.5){
   // Cut.Chevron (18): Forward-pointing V-chevron shockfront with trailing Mach slip-lines.
   float aa=max(0.012,fwidth(p.x+p.y));
   float absY=abs(p.y);
   float spine=p.x+absY*0.88;
   float lead=edge(abs(spine-0.46),0.082,aa);
   float leadInk=edge(abs(spine-0.36),0.038,aa);
   float inner=edge(abs(spine-0.12),0.046,aa)*0.82;
   float echo=edge(abs(spine+0.26),0.032,aa)*0.56;
   float slip=edge(abs(absY-0.52),0.02,aa)*smoothstep(-0.82,0.1,p.x)*edge(spine,0.48,0.03);
   float mask=max(max(max(lead,leadInk*0.72),inner),max(echo,slip));
   float span=edge(absY,0.82,0.18)*smoothstep(-0.92,-0.48,p.x)*edge(p.x,0.72,0.12);
   float bevel=edge(spine,0.52,0.028)*smoothstep(0.18,0.52,spine);
   a*=mask*span;
   c=mix(c*0.65,c*0.96,max(inner,echo));
   c=mix(c,vec3(0.04,0.04,0.06),leadInk*0.72*(1.-bevel));
   c=mix(c,mix(c,vec3(1.0),0.78)*1.85,lead*bevel);
   cover=0.86;
 }else if(kind<19.5){
   // Cut.Corona (19): Layered solar/plasma ring modulated by G (flame caustics) & B (arc filaments).
   if(d>1.02)discard;
   float ang=atan(p.y,p.x);
   vec2 mUv=vec2(ang*0.31831+phase*0.18,d*0.85-phase*0.28);
   vec4 m=texture2D(boonMasks,mUv);
   vec4 m2=texture2D(boonMasks,mUv*vec2(1.9,1.3)+vec2(-phase*0.22,0.31));
   float wave=(m.g-0.45)*0.16+(m2.b-0.3)*0.09;
   float ringR=d+wave;
   float aa=max(0.012,fwidth(ringR));
   float body=edge(abs(ringR-0.66),0.19,0.085);
   float innerRidge=edge(abs(ringR-0.51),0.036,aa*1.4);
   float inkLip=edge(abs(ringR-0.84),0.042,aa*1.3);
   float filament=smoothstep(0.58,0.92,m.b)*body;
   float caustic=smoothstep(0.28,0.82,m.g)*body;
   a*=max(max(body*(0.52+0.48*caustic),innerRidge),max(filament*0.9,inkLip*0.75))*edge(d,0.98,0.04);
   // Rich saturated midtone ring -> dark outer ink lip -> bright hot inner crest.
   c=mix(c*0.22,c*0.95,caustic);
   c=mix(c,vec3(0.04,0.03,0.025),inkLip*0.76*(1.-innerRidge));
   c=mix(c,mix(c,vec3(1.0),0.72)*1.85,clamp(innerRidge*0.95+filament*0.65,0.,1.));
   cover=mix(0.56,0.92,clamp(innerRidge+inkLip*0.78,0.,1.));
 }else if(kind<20.5){
   // Cut.Beam (20): Braided dual-helix tether/lance around a razor white-hot core.
   float along=halfSpan>0.001?p.x/halfSpan:p.x;
   float endTaper=smoothstep(0.,0.16,1.-abs(along));
   vec2 mUv=vec2(along*1.6-phase*0.55,p.y*0.45+0.5);
   float crackle=(texture2D(boonMasks,mUv).b-0.35)*0.22;
   float h1=sin(along*10.5+phase*4.5)*0.34*endTaper+crackle*0.42;
   float h2=-sin(along*10.5+phase*4.5+0.35)*0.34*endTaper-crackle*0.32;
   float aa=max(0.025,fwidth(p.y)*1.2);
   float core=edge(abs(p.y-crackle*0.24),0.088*endTaper+0.018,aa);
   float s1=edge(abs(p.y-h1),0.068*endTaper+0.016,aa);
   float s2=edge(abs(p.y-h2),0.068*endTaper+0.016,aa);
   float aura=max(0.,1.-abs(p.y)/max(0.1,0.72*endTaper));
   float mask=max(core,max(max(s1,s2)*0.96,aura*aura*0.38));
   a*=mask*endTaper;
   vec3 col=mix(c*0.36,c*0.98,max(s1,s2));
   col=mix(col,mix(c,vec3(1.0),0.88)*2.15,core);
   c=col;
   cover=mix(0.42,0.9,clamp(core+max(s1,s2)*0.45,0.,1.));
 }else if(kind<21.5){
   // Cut.Plume (21): Stylized 3-band Hades II cel-shaded billow/steam/smoke cloud.
   if(d>1.02)discard;
   vec2 mUv=p*0.76+vec2(phase*0.14,-phase*0.22);
   vec4 m=texture2D(boonMasks,mUv);
   float billow=(1.-d*0.96)+m.g*0.38+m.a*0.28-0.3;
   float aa=max(0.018,fwidth(billow)*1.1);
   float outerBand=smoothstep(0.16-aa,0.16+aa,billow);
   float midBand=smoothstep(0.40-aa,0.40+aa,billow);
   float hotRim=smoothstep(0.70-aa,0.70+aa,billow);
   float topBias=smoothstep(-0.55,0.65,p.y-p.x*0.35);
   a*=outerBand*edge(d,0.98,0.06);
   // Distinct 3-band Hades II cel shading: deep inked ochre/slate -> saturated mid -> crisp hot crest.
   vec3 darkShade=c*0.20+vec3(0.025,0.028,0.038);
   vec3 midTone=c*0.78;
   vec3 brightBand=mix(c,vec3(1.0),0.72)*1.65;
   c=mix(darkShade,midTone,midBand);
   c=mix(c,brightBand,hotRim*(0.35+0.65*topBias));
   cover=0.92;
 }else{
   // Cut.Reticle (22): Anticipation / countdown telegraph ring with shrinking lock brackets.
   if(d>1.04)discard;
   float ang=atan(p.y,p.x);
   float prog=clamp(phase,0.,1.);
   float aa=max(0.012,fwidth(d)*1.2);
   float shrinkR=mix(0.92,0.42,prog*prog);
   float bracketMask=step(0.42,abs(cos(ang*2.)));
   float brackets=edge(abs(d-shrinkR),0.044,aa)*bracketMask;
   float bracketInk=edge(abs(d-shrinkR),0.062,aa)*bracketMask;
   float baseRing=edge(abs(d-0.42),0.018,aa)*0.72;
   float arcFrac=(ang+3.14159265)/6.2831853;
   float fillArc=edge(abs(d-0.31),0.038,aa)*step(arcFrac,prog);
   float ticks=edge(abs(d-0.54),0.028,aa)*smoothstep(0.88,0.96,cos(ang*8.))*0.72;
   float mask=max(max(bracketInk,baseRing),max(fillArc,ticks));
   a*=mask;
   vec3 baseRet=mix(vec3(0.04,0.04,0.07),c*0.92,max(brackets,max(baseRing,ticks)));
   c=mix(baseRet,mix(c,vec3(1.0),0.78)*1.95,clamp(fillArc+brackets*step(0.7,prog),0.,1.));
   cover=0.88;
 }
 if(a<.004)discard;
 gl_FragColor=vec4(c*(.58+.42*flashScale),min(a,1.));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb*=gl_FragColor.a;
 gl_FragColor.a*=cover;
}`;

export class BoonBatch {
  private readonly fractures = fractureTexture();
  private readonly geometry = new T.InstancedBufferGeometry();
  private readonly data = new T.InstancedInterleavedBuffer(new Float32Array(stride * capacity), stride).setUsage(
    T.DynamicDrawUsage,
  );
  // Two-band staging arrays: 100% of deck imprints render beneath 100% of air bursts in 1 draw call.
  private readonly deckFloats = new Float32Array(stride * capacity);
  private readonly airFloats = new Float32Array(stride * capacity);
  private deckCount = 0;
  private airCount = 0;
  readonly material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      flashScale: { value: 1 },
      fractures: { value: this.fractures },
      boonMasks: { value: this.fractures },
    },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  });
  readonly mesh = new T.Mesh(this.geometry, this.material);
  private limit = capacity;
  private low = false;
  constructor(scene: T.Scene, empty: T.Texture) {
    const g = this.geometry;
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    ['centerCut', 'axisFade', 'crossPhase', 'hueMode'].forEach((name, i) =>
      g.setAttribute(name, new T.InterleavedBufferAttribute(this.data, 4, i * 4)),
    );
    g.instanceCount = 0;
    bindPriorityMask(this.material, empty);
    this.mesh.name = 'boon-artwork';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    scene.add(this.mesh);
  }
  setMaskTexture(texture: T.Texture) {
    this.material.uniforms.boonMasks.value = texture;
    this.material.uniforms.fractures.value = texture;
  }
  begin(low: boolean, flash: number) {
    this.deckCount = 0;
    this.airCount = 0;
    this.low = low;
    this.limit = low ? lowCapacity : capacity;
    this.material.uniforms.flashScale.value = flash;
  }
  get count() {
    return this.deckCount + this.airCount;
  }
  get empty() {
    return this.deckCount === 0 && this.airCount === 0;
  }
  get full() {
    return this.deckCount + this.airCount >= this.limit;
  }
  get remaining() {
    return this.limit - (this.deckCount + this.airCount);
  }
  private put(
    layer: 'deck' | 'air',
    cut: Cut,
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    color: T.Color,
    alpha: number,
    phase: number,
    mode: number,
    hdr = 1,
  ) {
    if (this.full || alpha < 0.004) return;
    const gain = this.low ? Math.min(1.25, hdr) : Math.min(4.0, Math.max(0.5, hdr));
    const arr = layer === 'deck' ? this.deckFloats : this.airFloats;
    const idx = layer === 'deck' ? this.deckCount++ : this.airCount++;
    const i = idx * stride;
    arr[i] = x;
    arr[i + 1] = y;
    arr[i + 2] = z;
    arr[i + 3] = cut;
    arr[i + 4] = ax;
    arr[i + 5] = ay;
    arr[i + 6] = az;
    arr[i + 7] = alpha;
    arr[i + 8] = bx;
    arr[i + 9] = by;
    arr[i + 10] = bz;
    arr[i + 11] = phase;
    arr[i + 12] = color.r * gain;
    arr[i + 13] = color.g * gain;
    arr[i + 14] = color.b * gain;
    arr[i + 15] = mode;
  }
  card(
    cut: Cut,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: T.Color,
    alpha: number,
    angle = 0,
    phase = 0,
    hdr = 1,
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    this.put('air', cut, x, y, z, c * w, s * w, 0, -s * h, c * h, 0, color, alpha, phase, 1, hdr);
  }
  deck(cut: Cut, x: number, z: number, r: number, color: T.Color, alpha: number, phase = 0, hdr = 1) {
    this.put('deck', cut, x, 0.045, z, r, 0, 0, 0, 0, -r, color, alpha, phase, 0, hdr);
  }
  /** Rotated deck imprint for directional decals (e.g. Chevron, Crescent, oriented Glyph). */
  deckRotated(
    cut: Cut,
    x: number,
    z: number,
    rx: number,
    rz: number,
    angle: number,
    color: T.Color,
    alpha: number,
    phase = 0,
    hdr = 1,
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    this.put('deck', cut, x, 0.045, z, c * rx, 0, s * rx, s * rz, 0, -c * rz, color, alpha, phase, 0, hdr);
  }
  line(
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    w: number,
    width: number,
    color: T.Color,
    alpha: number,
    phase = 0,
    cut: Cut.Strand | Cut.Discharge | Cut.Beam = Cut.Strand,
    hdr = 1,
  ) {
    this.put(
      'air',
      cut,
      (x + u) * 0.5,
      (y + v) * 0.5,
      (z + w) * 0.5,
      (u - x) * 0.5,
      (v - y) * 0.5,
      (w - z) * 0.5,
      width,
      0,
      0,
      color,
      alpha,
      phase,
      2,
      hdr,
    );
  }
  end() {
    const total = this.deckCount + this.airCount;
    this.geometry.instanceCount = total;
    this.mesh.visible = total > 0;
    if (!total) return;
    const target = this.data.array as Float32Array;
    const deckLen = this.deckCount * stride;
    const airLen = this.airCount * stride;
    if (deckLen > 0) target.set(this.deckFloats.subarray(0, deckLen), 0);
    if (airLen > 0) target.set(this.airFloats.subarray(0, airLen), deckLen);
    this.data.clearUpdateRanges();
    this.data.addUpdateRange(0, total * stride);
    this.data.needsUpdate = true;
  }
  /** Keep a zero-scale dummy instance visible during renderer preparation so WebGL compiles once. */
  warm(): () => void {
    const prevCount = this.geometry.instanceCount;
    const prevVisible = this.mesh.visible;
    if (prevCount === 0) {
      const a = this.data.array as Float32Array;
      a.fill(0, 0, stride);
      a[3] = Cut.Glow;
      a[15] = 1;
      this.geometry.instanceCount = 1;
      this.data.clearUpdateRanges();
      this.data.addUpdateRange(0, stride);
      this.data.needsUpdate = true;
    }
    this.mesh.visible = true;
    return () => {
      this.geometry.instanceCount = prevCount;
      this.mesh.visible = prevVisible;
    };
  }
  clear() {
    this.deckCount = this.airCount = this.geometry.instanceCount = 0;
    this.mesh.visible = false;
  }
  private disposed = false;
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.fractures.dispose();
  }
}

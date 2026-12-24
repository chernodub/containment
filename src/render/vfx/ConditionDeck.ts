import { applySurfacePolygonOffset } from '../world/surfaceDepthLayers';
import * as T from 'three';
import {clipDeckRect,shipDeckPolygons} from '../world/ShipDeckGeometry';

const filamentShader = `
float filamentCoverage(float offset, float radius) {
  float aa=max(radius*.36, .55*fwidth(offset));
  return (1.-smoothstep(radius-aa,radius+aa,abs(offset)))*min(1.,1.5*radius/aa);
}
`;

const electricChannelShader = `
${filamentShader}
float arcHash(vec2 p){
 p=fract(p*vec2(123.34,456.21));
 p+=dot(p,p+45.32);
 return fract(p.x*p.y);
}
float electricLeader(float x,float seed){
 vec2 p=vec2(floor(x),seed);
 return 2.*mix(arcHash(p),arcHash(p+vec2(1.,0.)),fract(x))-1.;
}
vec4 electricChannel(float s,float v,float along,float t,float seed,float width,vec3 tint){
   float arch=4.*v*(1.-v);
   float sweep=sin(t*4.5+seed)*.34;
   float coarse=electricLeader(along*1.52,seed);
   float fine=electricLeader(along*4.8+sweep,seed+3.);
   float path=arch*(coarse*.37+fine*.15);
   float delta=s-path;
   float core=filamentCoverage(delta,width*.85);
   float sheath=max(0.,1.-abs(delta)/(width*3.7));
   float haze=max(0.,1.-abs(delta)*1.48);
   float fork=delta-arch*(.31+coarse*.16-.29*fine);
   float trace=filamentCoverage(fork,width*.38);
   vec3 channel=vec3(1.15,1.55,1.85)*core+vec3(.08,.30,1.15)*sheath*sheath;
   vec3 light=channel+vec3(.20,.04,.65)*haze*haze*haze+(tint+vec3(.30,.38,.70))*trace;
   return vec4(light,core*.8+trace*.36+haze*.08);
}
`;
import type {ExpeditionGeometry} from '../../game/world/expeditionGeometry';
import type {ConditionZone} from '../../game/roguelike/RoomConditionRuntime';

/** x is across the fitting; y follows its long axis. Both are in metres. */
export function conditionDeck(){
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{
  size:{value:new T.Vector2()},source:{value:new T.Vector2()},kind:{value:0},charge:{value:0},clock:{value:0},
  neighbours:{value:[new T.Vector3(0,0,-1),new T.Vector3(0,0,-1)]}
 },vertexShader:`
 varying vec2 coord,world;
 void main(){
   coord=uv*2.-1.;
   vec4 p=modelMatrix*vec4(position,1.);
   world=p.xz;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`,fragmentShader:`
 uniform vec2 size,source;
 uniform vec3 neighbours[2];
 uniform float kind,charge,clock;
 varying vec2 coord,world;
 ${electricChannelShader}
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec2 p=coord*size;
 float d=length(vec2(p.x,max(0.,abs(p.y)-(size.y-size.x))))-size.x;
 float aa=max(.002,fwidth(d)),mask=1.-smoothstep(-aa,aa,d);
 if(mask<=0.)discard;
 vec3 c;float a;
 if(kind<.5){
   // Each wet fragment belongs to its closest spill. The shared world-space
   // shoreline and glints are continuous where the physical slicks join.
   for(int i=0;i<2;i++){
    vec3 zone=neighbours[i];
    if(zone.z>0. && distance(world,zone.xy)-zone.z<d)discard;
   }
   float grain=noise(world*3.7),cloud=noise(world*.85);
   float shore=d+.12+.50*cloud+.37*noise(world*.48)+.12*grain;
   mask*=1.-smoothstep(-.08,.06,shore);
   float rim=exp(-abs(shore+.09)*9.)*grain*cloud;
   vec2 cell=world*1.55,base=floor(cell),offset=fract(cell);
   float first=9.,second=9.;
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 n=vec2(float(i),float(j)),key=base+n;
    vec2 v=n+.16+.68*vec2(hash(key),hash(key+18.7))-offset;
    float ds=dot(v,v);second=min(second,max(first,ds));first=min(first,ds);
   }
   float seam=(second-first)*1.6;
   float frost=(1.-smoothstep(.012,.05,seam))*(.25+.75*grain);
   float shine=exp(-abs(world.x-source.x+.35*(world.y-source.y)+cloud*.6)*2.)*exp(-abs(world.y-source.y)*.33);
   c=mix(vec3(.035,.105,.13),vec3(.40,.68,.74),clamp(rim*.70+frost*.29*cloud+shine*.58,0.,1.));
   float ripple=sin(world.x*3.2-world.y*5.7+cloud*6.4-clock*1.18);
   c+=vec3(.22,.41,.53)*(rim+.26*shine)*smoothstep(.43,.97,ripple);
   a=.22+.25*cloud+.08*rim;
 }else if(kind<1.5){
   float rail=1.-smoothstep(.055,.13,abs(coord.x+.16));
   float cable=1.-smoothstep(.02,.06,abs(coord.x-.13-.022*sin(p.y*1.8)));
   float wave=charge<1.?exp(-abs(coord.y-(charge*2.-1.))*7.)*charge:1.;
   c=mix(vec3(.036,.039,.068),vec3(.24,.23,.33),max(rail,cable*.64));
   // The travelling charge stays on the rails until the bus is live.
   c+=vec3(.48,.35,.92)*(rail*(.14+wave*.58)+cable*wave*.65);
   float corona=1.-smoothstep(.07,.38,abs(coord.x+.16));
   c+=vec3(.20,.14,.36)*corona*wave*(.72+.16*sin(clock*2.5+p.y*4.));
   if(charge>=1.){
     vec4 arc=electricChannel(coord.x,coord.y*.5+.5,p.y,clock,dot(source,vec2(.73,1.17)),.046,vec3(.44,.16,1.));
     c+=arc.rgb*.68;
   }
   a=.80;
 }else{
   float grain=noise(world*3.7),cloud=noise(world*.85);
   mask*=1.-smoothstep(.55,1.,length(coord)+cloud*.18);
   c=mix(vec3(.10,.056,.043),vec3(.35,.22,.125),grain*cloud);
   float branch=abs(sin(atan(coord.y,coord.x)*3.+.32*sin(length(p)*2.4)));
   float vein=(1.-smoothstep(.04,.15,branch))*exp(-length(coord)*1.6);
   float beat=smoothstep(.22,.93,sin(clock*3.6-length(p)*2.1+cloud));
   c+=vec3(.50,.27,.16)*vein*(.76+.49*beat);
   c+=vec3(.17,.05,.024)*smoothstep(.63,.9,grain)*beat;
   a=.64+.18*vein;
 }
 gl_FragColor=vec4(c,a*mask);
 #include <tonemapping_fragment>
 }`});
 applySurfacePolygonOffset(material,'recessedDisplay');
 return material;
}

export function clippedConditions(geometry:ExpeditionGeometry,zones:readonly ConditionZone[],brood:boolean){
 const obstacles=geometry.blockers.map(b=>[{x:b.x,y:b.y},{x:b.x+b.width,y:b.y},{x:b.x+b.width,y:b.y+b.height},{x:b.x,y:b.y+b.height}]);
 const deck=shipDeckPolygons({...geometry.bounds,boundary:geometry.boundary,voids:[...geometry.voids??[],...obstacles]});
 return zones.map(zone=>{
  const end=zone.end??zone,r=zone.radius*(brood?2.8:1),dx=end.x-zone.x,dy=end.y-zone.y;
  const cx=zone.x+dx/2,cy=zone.y+dy/2,a=Math.atan2(dx,dy),halfLength=r+Math.hypot(dx,dy)/2;
  const positions:number[]=[],uv:number[]=[];
  for(const poly of deck){
   const clipped=clipDeckRect(poly,Math.min(zone.x,end.x)-r,Math.min(zone.y,end.y)-r,Math.max(zone.x,end.x)+r,Math.max(zone.y,end.y)+r);
   for(let j=1;j+1<clipped.length;j++){
    const tri=[clipped[0],clipped[j],clipped[j+1]];
    const [p,q,h]=tri;
    if((q.x-p.x)*(h.y-p.y)>(q.y-p.y)*(h.x-p.x))tri.reverse();
    for(const v of tri){
     const x=((v.x-cx)*Math.cos(a)-(v.y-cy)*Math.sin(a))/r;
     const z=((v.x-cx)*Math.sin(a)+(v.y-cy)*Math.cos(a))/halfLength;
     positions.push(x,0,z);uv.push(.5+x*.5,.5+z*.5);
    }
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return g;
 });
}

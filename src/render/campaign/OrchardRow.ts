import * as T from 'three';
import { grain, screenVertex } from './sky';
import { pear } from '../maps/valeArrival';
import { print, text } from '../maps/campaignProps';
import { installRenderLocalSurface } from '../world/surfaceDepthLayers';

// The sun is where PURSER put it on the supper table in the Atrium.
// Hills, clouds and the moon hold direction through a small camera move.
function evening(){
  return new T.ShaderMaterial({
    name: 'New Earth / west', vertexShader: screenVertex, depthWrite: false, depthTest: false, toneMapped: false,
    fragmentShader: grain + `
      uniform mat4 projectionMatrix;
      varying vec2 at;
      void main(){
        vec3 ray=normalize(vec3(at.x/projectionMatrix[0][0],at.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix));
        vec2 p=ray.xy/-ray.z;
        float east=p.x+.195;
        float altitude=p.y-.082;
        float r=length(vec2(east,altitude));
        vec3 sun=vec3(1.,.51,.166);
        vec3 sky=mix(vec3(1.,.436,.175),vec3(.31,.36,.48),smoothstep(.016,.194,p.y));
        sky=mix(sky,vec3(.014,.092,.183),smoothstep(.112,.285,p.y));
        sky+=vec3(.223,.096,.033)*exp(-r*4.45);
        vec2 moon=(p-vec2(.031,.192))/.062;
        float d=length(moon);
        float crescent=1.-smoothstep(.994,1.005,d);
        vec3 n=vec3(moon,sqrt(max(0.,1.-d*d)));
        float phase=smoothstep(-.032,.04,dot(n,normalize(vec3(-.84,-.43,-.65))));
        sky=mix(sky,vec3(.127,.213,.326),.25*crescent);
        sky+=vec3(.57,.376,.137)*phase*crescent*(.31+stratus(moon*7.)*.4);
        float cloud=stratus(p*vec2(4.,38.)+.8*stratus(p*vec2(8.,28.)));
        float body=smoothstep(.42,.77,cloud);
        sky=mix(sky,vec3(.641,.33,.298)+vec3(.38,.216,.054)*body,body*.63);
        sky+=vec3(.59,.192,.033)*smoothstep(.51,.68,cloud)*(1.-smoothstep(.68,.76,cloud));
        sky+=sun*(.57*exp(-r*16.)+2.35*exp(-r*79.));
        sky+=vec3(1.,.832,.485)*(1.-smoothstep(.027,.0278,r));
        for(int i=0;i<4;i++){
          float k=float(i);
          float x=p.x+(2.+k*3.);
          float valley=1.-exp(-abs(east)*5.);
          float ridge=stratus(vec2(x*(4.+.72*k),k*13.+.1))*.145;
          float y=(.045+ridge)*(.23+.81*valley)-.027*k;
          vec3 rock=mix(vec3(.64,.219,.12),vec3(.026,.049,.097),.37+k*.204);
          rock+=sun*exp(-abs(east)*8.)*(.44-k*.095);
          rock+=vec3(.23,.079,.053)*smoothstep(0.,.061,y-p.y);
          sky=mix(sky,rock,1.-smoothstep(y-.001,y+.0003,p.y));
        }
        sky+=sun*(.27*exp(-r*7.2)+.32*exp(-abs(altitude)*70.-abs(east)*9.));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  });
}

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const color=(hex:number)=>new T.Color(hex);
const tau=2*Math.PI;
const stem=color(0x714128),bark=color(0x945736),gilt=color(0xffcc66),reed=color(0xbc7c35);

/** The wind is evaluated in world space, using the rest height above each
 * joint. Leaves share roots and move with their branch, grass bends from soil.
 * All the silhouettes, including the distant rows, fit in one draw. */
class Grove {
  constructor(private readonly markers: ReturnType<typeof print>[]) {}
  private positions:number[]=[];
  private tints:number[]=[];
  private sway:number[]=[];
  private seed=14042;
  rand(){
    this.seed=Math.imul(this.seed,1664525)+1013904223>>>0;
    return this.seed/4294967296;
  }
  tri(a:T.Vector3,b:T.Vector3,c:T.Vector3,ink:T.Color,bend=0,base=0){
    this.positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    for(let i=0;i<3;i++)this.tints.push(ink.r,ink.g,ink.b);
    this.sway.push(base,base,base+bend);
  }
  stick(a:T.Vector3,b:T.Vector3,r:number,end:number,ink:T.Color,segments=5){
    const up=b.clone().sub(a).normalize();
    const dir=v(1,0,0).cross(up).normalize();
    const side=up.clone().cross(dir);
    const pt=(o:T.Vector3,rad:number,t:number)=>o.clone()
      .addScaledVector(dir,rad*Math.cos(t)).addScaledVector(side,rad*Math.sin(t));
    for(let j=0;j<segments;j++){
      const left=tau*j/segments,right=tau*(j+1)/segments;
      const p=pt(a,r,left),q=pt(a,r,right),s=pt(b,end,left),t=pt(b,end,right);
      this.tri(p,s,q,ink);
      this.tri(q,s,t,ink);
      this.tri(s,b,t,ink);
    }
  }
  blade(base:T.Vector3,angle:number,h:number,w:number,ink:T.Color){
    const tip=base.clone().add(v(h*(.16+.38*Math.cos(angle)),h,h*.36*Math.sin(angle)));
    this.tri(base.clone().add(v(-w,0,w)),base.clone().add(v(w,0,-w)),tip,ink,h*.11);
  }
  leaf(base:T.Vector3,angle:number,scale:number,distal:boolean){
    const left=Math.cos(angle);
    const dir=v(left,this.rand()*.9-(distal ? .25 : .64),Math.sin(angle)*.71);
    const normal=v(.04,.34+this.rand(),.65+this.rand()).normalize();
    const side=dir.clone().cross(normal).normalize().multiplyScalar(scale*.31);
    const ridge=base.clone().addScaledVector(dir,scale*.46);
    const tip=base.clone().addScaledVector(dir,scale);
    tip.y-=scale*.11;
    const t=this.rand(), green=color(t<.25?0xacbf45:t<.77?0x65943d:0x96a730);
    const shade=green.clone().multiplyScalar(.55);
    const rib=ridge.clone().addScaledVector(normal,scale*.066);
    for(const sign of [-1,1]){
      const a=base.clone().lerp(ridge,.63).addScaledVector(side,sign);
      const b=ridge.clone().lerp(tip,.29).addScaledVector(side,sign*.91);
      const face=sign>0?green:shade;
      this.tri(base,a,rib,face,0,.015);
      this.tri(a,b,rib,face,0,.015);
      this.tri(b,rib,tip,face,.021,.015);
      if(sign===1)this.tri(a,b,a.clone().addScaledVector(side,.071),gilt,0,.015);
    }
  }
  sapling(x:number,z:number){
    const root=v(x,-.06,z),fork=v(x+.025,1.05,z);
    this.stick(root,fork,.038,.023,stem,9);
    this.stick(fork,v(x-.049,1.52,z+.01),.024,.016,bark,8);
    this.stick(v(x-.049,1.518,z+.01),v(x+.033,1.96,z+.01),.0165,.002,bark);
    for(let n=0;n<11;n++){
      const a=n*2.47+.4;
      const h=1.015+n*.082;
      const o=v(x+.025-.073*Math.min(1,(h-1.05)/.47)+.08*Math.max(0,(h-1.52)/.44),h,z);
      const len=(.47-.019*n)*(.73+.34*this.rand());
      const b=o.clone().add(v(Math.cos(a)*len,len*(.12+this.rand()*.36),Math.sin(a)*len));
      const c=b.clone().add(v(.25*len*Math.cos(a),.28*len,.32*len*Math.sin(a)));
      this.stick(o,b,.012,.007,bark);
      this.stick(b,c,.008,.003,bark);
      for(let j=0;j<5;j++){
        this.leaf(o.clone().lerp(b,.31+j*.17),a+(j%2?1.12:-1.12),.132+.055*this.rand(),false);
      }
      this.leaf(b,a-.93,.16,true);
      this.leaf(c,a,.163,true);
      this.leaf(c,a+1.23,.131,true);
    }
  }
  row(x:number,z:number,person?:readonly [string,string]){
    const h=.98+.63*this.rand(),lean=.22*(this.rand()-.5),yaw=this.rand()*tau;
    const base=v(x,-.018,z),tip=v(x+lean,h,z);
    this.stick(base,tip,.027,.009,stem,5);
    for(let k=0;k<6;k++){
      const a=yaw+k*2.7,s=.16+.18*this.rand(),p=base.clone().lerp(tip,.48+k*.094);
      const b=p.clone().add(v(Math.cos(a)*s,s*(.42+.69*this.rand()),Math.sin(a)*s));
      this.stick(p,b,.012,.003,stem,3);
      this.leaf(b,a,.16,true);
      this.leaf(b,a+1.6,.12,true);
      this.leaf(p.clone().lerp(b,.63),a-1.6,.138,false);
    }
    this.leaf(tip,yaw,.122,true);
    const stake=v(x-.28,.65+.21*this.rand(),z+.03);
    this.stick(v(x-.278,0,z+.04),stake,.035,.035,bark,5);
    const slant=(this.rand()-.5)*.51;
    if(person){
      // These near stakes are close enough for a name. Match the sunset
      // haze on the distant unlettered stakes without a transparent decal.
      const [name,record]=person,far=z< -5;
      const plaque=print(name,.58,.262,far?0xc89b6e:0xd9b47d,c=>{
        c.fillStyle=far?'#bb784f':'#a75030';
        c.fillRect(0,0,512,26);
        c.fillRect(0,236,512,20);
        text(c,name,256,132,100,464,far?'#78513a':'#533324');
        text(c,record,256,203,58,428,'#87523c');
        for(const lx of [16,496]){
          c.fillStyle='#594134';c.beginPath();c.arc(lx,14,6,0,tau);c.fill();
        }
      },true);
      plaque.material.toneMapped=false;
      plaque.position.copy(stake).add(v(0,-.18,.052));
      plaque.rotation.set(.035,-Math.atan(slant),slant*.22);
      this.markers.push(plaque);
      return;
    }
    const strip=(w:number,y:number,d:number,depth:number,ink:T.Color)=>{
      const px=stake.x,py=stake.y+y,pz=stake.z+depth;
      const a=v(px-w,py,pz-w*slant),b=v(px+w,py,pz+w*slant);
      const c=v(px-w,py+d,pz-w*slant),e=v(px+w,py+d,pz+w*slant);
      this.tri(a,b,c,ink);this.tri(b,c,e,ink);
    };
    strip(.286,-.31,.26,.055,color(0xe4c58e));
    strip(.286,-.10,.046,.069,color(0xc56934));
    strip(.172+.057*Math.cos(x*7),-.175,.028,.071,stem);
    strip(.137+.029*Math.sin(z*3+x),-.227,.016,.070,stem);
  }
  plots(){
    // Nursery lines converge on the first settlement. Each stake marks a name.
    const neighbors=[
      [['LIN KO','119'],['TALA MORI','508']],
      [['DR. LINDQVIST','MEDICAL'],['POD 4112','COLONY GUARD']],
      [['REYES','ENGINEERING'],['OKORO','WATCH']],
    ] as const;
    for(let i=-6;i<=6;i++)for(let j=0;j<7;j++){
      const x=.76+i*3.25,z=-3.27-j*3.82;
      if(Math.abs(x)<4-z*.97)this.row(x,z,Math.abs(i)===1?neighbors[j]?.[i<0?0:1]:undefined);
    }
    const grass=[0x4c6029,0x6a8735,0xa4772b,0x98a040,0x374426,0xd19b40].map(color);
    const flowers=[0xc04923,0xe68c32,0xc45718,0xffdc86,0xf2f1cf].map(color);
    for(let i=0;i<4000;i++){
      const z=2.2-19*this.rand()**2,x=(this.rand()-.5)*(7-z*1.35);
      if(Math.abs(x+.38+z*.037)<.59&&z<.64)continue;
      if(Math.hypot(x-.57,z)<.71&&this.rand()>.36)continue;
      const root=v(x,-.018,z),h=.048+.166*this.rand();
      const tone=grass[Math.floor(this.rand()*grass.length)];
      for(let j=0;j<4;j++)this.blade(root,j*1.67,h*(.72+.41*this.rand()),.012,tone);
      if(this.rand()>.143)continue;
      const a=root.clone().add(v(.065,h+.106,-.037));
      this.tri(root,root.clone().add(v(.012,0,0)),a,reed);
      const petal=flowers[i%flowers.length];
      for(let j=0;j<6;j++){
        const u=j*tau/6;
        this.tri(a,a.clone().add(v(.038*Math.cos(u),.011+.023*this.rand(),.037*Math.sin(u))),
          a.clone().add(v(.037*Math.cos(u+.98),.025,.036*Math.sin(u+.98))),petal,.005);
      }
    }
    this.sapling(.78,0);
    this.stick(v(.34,-.14,.11),v(.34,1.1,.11),.056,.057,bark,8);
    for(const y of [.942,.967]){
      this.stick(v(.34,y,.16),v(.765,y+.036,.026),.011,.012,gilt,6);
      this.stick(v(.34,y,.06),v(.771,y-.026,-.026),.011,.013,reed,6);
    }
    this.stick(v(.332,.974,.159),v(.298,.884,.2),.012,.006,reed);
    this.stick(v(.328,.97,.17),v(.27,.913,.201),.01,.003,gilt);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.tints,3));
    geo.setAttribute('sway',new T.Float32BufferAttribute(this.sway,1));
    return geo;
  }
}

function foliage(){
  const raw=new T.ShaderMaterial({
    name:'Orchard Row / nursery',vertexColors:true,toneMapped:false,
    uniforms:{time:{value:0},calm:{value:1}},
    vertexShader:`
      uniform float time,calm;
      attribute float sway;
      varying vec3 point,paint;
      void main(){
        point=position;
        float gust=sin(.94*time+position.x*1.41+position.z)+.49*sin(time*2.35+position.x*2.37);
        point.x+=gust*sway*calm;
        point.z+=sway*.6*calm*sin(time*2.31+position.z*3.47);
        paint=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }
    `,
    fragmentShader:`
      varying vec3 point,paint;
      void main(){
        vec3 n=normalize(cross(dFdx(point),dFdy(point)));
        float shade=dot(n,normalize(vec3(-.69,.55,-.33)));
        float edge=1.-abs(n.z);
        vec3 c=paint*(vec3(.35,.47,.52)+max(shade,0.)*vec3(1.,.58,.15));
        float canopy=smoothstep(.71,1.64,point.y);
        float through=canopy*max(-shade,0.);
        c+=vec3(.92,.44,.066)*paint.g*through;
        c+=vec3(.51,.28,.05)*(canopy+.21)*pow(edge,4.)*max(-n.x,0.);
        c*=mix(.48,1.,smoothstep(.0,.32,point.y));
        vec3 look=normalize(point-cameraPosition);
        float shaft=exp(-17.*abs(look.x+.195));
        float fog=1.-exp(-.082*max(-point.z,0.));
        vec3 veil=mix(vec3(.364,.184,.128),vec3(1.,.59,.204),shaft);
        c=mix(c,veil,fog)+vec3(.68,.35,.097)*shaft*(.013+.25*fog);
        c+=vec3(.98,.46,.112)*exp(-25.*length(look.xy-vec2(-.195,.082)))*fog;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mat=installRenderLocalSurface(raw,'defaultSurface',T.DoubleSide);
  raw.dispose();
  return mat;
}

function meadow(){
  return new T.ShaderMaterial({
    name:'Orchard Row / footpath',toneMapped:false,vertexShader:`
      varying vec3 point;
      void main(){
        point=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:grain+`
      varying vec3 point;
      void main(){
        vec2 p=point.xz;
        float soil=stratus(p*4.3);
        float haze=exp(-.082*max(0.,-p.y));
        float path=1.-smoothstep(.46,.79,abs(p.x+.38+p.y*.037)+.18*soil);
        vec3 c=mix(vec3(.06,.099,.034),vec3(.28,.136,.047),path)*(.71+.53*soil);
        c*=.82+.37*ink(p*49.);
        c*=.67+.27*smoothstep(.0,.73,length((p-vec2(.63,.04))*vec2(.78,1.04)));
        vec2 cut=p-vec2(.34,.12);
        float stripe=smoothstep(-.4,.01,cut.y)*(1.-smoothstep(1.67,2.1,cut.y));
        c*=1.-.43*stripe*(1.-smoothstep(.024,.092,abs(cut.x-.23*cut.y)));
        float reflection=exp(-abs(normalize(point-cameraPosition).x+.195)*11.);
        c+=vec3(.29,.146,.039)*reflection*(1.12-haze);
        c=mix(vec3(.52,.233,.123),c,haze);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

function address(){
  // A local hand copied the luggage tag. There is no surviving cargo.
  const plate=print('The Vales',.97,.45,0xf1dfac,c=>{
    c.fillStyle='#aa4d23';
    c.fillRect(0,0,512,24);
    c.fillRect(0,230,512,26);
    c.fillStyle='#a07a4e';
    c.fillRect(18,96,330,3);
    text(c,'MARA + OREN VALE',182,83,56,322,'#3b3731');
    text(c,'14 Orchard Row',188,164,72,329,'#183b43','Kalam');
    text(c,'NEW EARTH',183,211,41,279,'#863d2a');
    pear(c,430,132,1.08);
    for(const x of [18,494])for(const y of [12,242]){
      c.fillStyle='#403526';c.beginPath();c.arc(x,y,5,0,tau);c.fill();
    }
  },true);
  plate.material.toneMapped=false;
  plate.position.set(.35,.68,.186);
  plate.rotation.set(-.064,-.156,-.051);
  return plate;
}

/** One continuous shot from the last line to the debrief. The camera clears
 * the nearest grass even in a narrow desktop window. */
export class OrchardRow {
  readonly scene=new T.Scene();
  readonly camera=new T.PerspectiveCamera(31.7,1.78,.06,110);
  private markers:ReturnType<typeof print>[]=[];
  private trees=new T.Mesh(new Grove(this.markers).plots(),foliage());
  private sky=new T.Mesh(new T.PlaneGeometry(2,2),evening());
  private field=new T.Mesh(new T.PlaneGeometry(76,66).rotateX(-Math.PI/2).translate(0,0,-29),meadow());
  private plaque=address();
  constructor(){
    this.sky.frustumCulled=false;
    this.sky.renderOrder=-2;
    this.scene.add(this.sky,this.field,this.trees,this.plaque,...this.markers);
    this.pose(16/9,0,false);
  }
  pose(aspect:number,age:number,reduced:boolean){
    const t=reduced ? .52 : T.MathUtils.smoothstep(age,0,7.5);
    this.trees.material.uniforms.time.value=age;
    this.trees.material.uniforms.calm.value=reduced?0:1;
    this.camera.aspect=aspect;
    this.camera.position.set(-.28+.5*t,.81+.08*t,(4.49-.55*t)*Math.max(1,1.30/aspect));
    this.camera.lookAt(.13,1.015,.02);
    this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);
  }
  dispose(){
    for(const mesh of [this.sky,this.trees,this.field,this.plaque,...this.markers]){
      mesh.geometry.dispose();mesh.material.dispose();
    }
  }
}

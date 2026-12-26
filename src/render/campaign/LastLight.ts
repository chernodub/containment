import * as T from 'three';
import type { CampaignFrame } from '../../game/campaign/Meridian';
import { meridianHull } from './MeridianHull';

import {grain,screenVertex} from './sky';

const smooth=T.MathUtils.smoothstep;

// The outbound bearing, with a distant blue world in the starboard window.
// All grain, stars and cloud detail are spatial. Only the framing moves.
function sky(view:T.IUniform<T.Vector3>){
  return new T.ShaderMaterial({
    name:'New Earth / approach',uniforms:{view},vertexShader:screenVertex,depthWrite:false,depthTest:false,
    toneMapped:false,fragmentShader:grain+`
      uniform vec3 view;
      varying vec2 at;
      float stars(vec2 p,float scale,float density){
        vec2 cell=p*scale;
        float id=hash(floor(cell));
        vec2 centre=vec2(.21+.58*fract(id*718.73),.16+.68*fract(id*516.71));
        float r=length(fract(cell)-centre)/scale;
        float pixel=max(.0014,fwidth(p.y));
        float size=.00114+.0007*fract(id*929.81);
        float w=smoothstep(density,1.,id)*min(1.,size/pixel);
        float dotSize=max(size,pixel*.85);
        return (exp(-r*234.)*.062+.96*exp(-r*r/(dotSize*dotSize)))*w;
      }
      void main(){
        vec2 p=at*vec2(view.x,1.);
        float earth=step(6.09,view.z);
        p.x+=.016*view.y;
        vec2 band=mat2(.92,-.39,.39,.92)*p;
        float dust=stratus(band*vec2(1.75,4.4)+7.);
        float cloud=stratus((band+vec2(.2,dust*.17))*vec2(6.7,8.5));
        float arm=exp(-abs(band.y+.17+dust*.42)*2.65);
        vec3 c=mix(vec3(.0014,.0032,.009),vec3(.004,.016,.03),dust);
        c+=mix(vec3(.007,.057,.091),vec3(.055,.078,.152),.46+.44*band.x)*arm*(.23+1.5*dust*dust);
        c+=vec3(.021,.078,.131)*arm*arm*smoothstep(.35,.91,dust+cloud*.3);
        c+=vec3(.08,.053,.041)*pow(arm,3.)*pow(cloud,3.);
        c*=.81+.34*cloud;
        float light=stars(p,17.,.87)+stars(p,42.,.961)*.52+stars(p,74.,.98)*.19;
        c+=light*mix(vec3(.57,.84,1.),vec3(1.,.89,.71),step(.51,dust));
        vec2 centre=mix(vec2(.724*view.x,.464),vec2(.54,-2.86),earth);
        vec2 q=(p-centre)/mix(.121,3.04,earth);
        float d=length(q);
        vec3 key=normalize(mix(vec3(-.84,.37,-.31),vec3(-.45,.33,-.74),earth));
        float facing=clamp(dot(vec3(q,0.),key)/max(d,.001),0.,1.);
        c+=vec3(.069,.315,.62)*pow(facing,2.)*exp(-max(0.,d-1.)*mix(4.9,22.,earth));
        c+=vec3(.0016,.018,.04)*exp(-d*.49);
        if(d<1.035){
          vec3 n=vec3(q,sqrt(max(0.,1.-d*d)));
          float shade=dot(key,n);
          vec2 uv=vec2(atan(n.x,n.z),asin(clamp(n.y,-1.,1.)))*3.34;
          if(earth>.5)uv=vec2(n.x*8.6+.054*view.y,n.z*7.7+n.x*1.6)+2.17;
          float land=stratus(uv+3.3);
          float vapour=stratus(uv*vec2(1.28,3.8)+land*1.1)+.15*stratus(uv*24.);
          vec3 albedo=mix(vec3(.012,.139,.31),vec3(.164,.322,.24),smoothstep(.41,.53,land));
          albedo=mix(albedo,vec3(.82,.91,.92),smoothstep(.5,.71,vapour));
          vec3 night=vec3(.0013,.005,.012)+.042*albedo;
          vec3 surface=night+max(shade,0.)*albedo;
          float city=smoothstep(.64,.83,stratus(uv*15.+land))*smoothstep(.405,.5,land);
          surface+=vec3(1.,.51,.15)*city*earth*(1.-smoothstep(.32,.68,vapour));
          surface+=vec3(.039,.35,.76)*(.39+.61*facing)*pow(d,mix(8.,24.,earth));
          surface+=vec3(.78,1.,1.)*pow(d,mix(32.,159.,earth))*facing;
          c=mix(c,surface,1.-smoothstep(.993,1.+mix(.032,.009,earth),d));
        }
        vec2 sun=p-vec2(-.61,-2.86+sqrt(3.04*3.04-1.15*1.15));
        c+=earth*vec3(1.,.66,.35)*(2.2*exp(-length(sun)*14.)+.47*exp(-length(sun)*3.));
        c+=earth*vec3(1.,.56,.31)*.39*exp(-abs(sun.y)*96.-abs(sun.x)*2.5);
        c*=1.-.4*smoothstep(.75,1.65,length(at));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

// A single light front. The shell gets cooler and thinner as it overtakes
// the debris. A muted flash setting preserves the sequence without a whiteout.
function blast(view:T.IUniform<T.Vector3>,centre:T.IUniform<T.Vector2>,safe:T.IUniform<number>){
  return new T.ShaderMaterial({
    name:'Meridian / light front',uniforms:{view,centre,safe},vertexShader:screenVertex,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,toneMapped:false,
    fragmentShader:grain+`
      varying vec2 at;
      uniform vec3 view;
      uniform vec2 centre;
      uniform float safe;
      void main(){
        vec2 p=(at-centre)*vec2(view.x,1.);
        float age=view.z;
        float t=max(0.,age);
        float start=smoothstep(-1.35,.03,age);
        float radius=length(p);
        float R=.04+pow(t,.73)*1.52;
        vec2 radial=p/max(radius,.001);
        float granules=stratus(radial*8.15+p*1.63);
        float shock=radius/R;
        float streaks=pow(max(0.,granules-.23),3.);
        float shell=abs(shock-.91-.15*granules);
        float crest=exp(-shell*34.);
        float front=exp(-shell*7.)*(.25+streaks);
        float core=exp(-pow(radius/(.065+R*.25),1.72));
        float beam=exp(-abs(p.y+.063*p.x)*65.)*exp(-abs(p.x)*.98);
        vec3 burn=vec3(1.,.47,.12)*exp(-radius*7.)*.42+vec3(.36,.88,1.)*beam*.12;
        vec3 c=burn*start*exp(-t*3.);
        float flash=smoothstep(.0,.15,t)*exp(-t*4.);
        float fire=smoothstep(.0,.19,t)*exp(-t*1.85);
        c+=flash*(vec3(.47,.74,1.)*(safe*.32+beam*2.6)+vec3(.95,.94,1.)*core*2.5);
        float turbulence=stratus(p*6./(.153+R)+radial*1.52);
        float veil=exp(-abs(shock-.54*turbulence-.13)*5.)*turbulence;
        c+=fire*vec3(1.,.45,.14)*(.86*core+1.12*veil+streaks*exp(-radius*2.3)*2.6);
        c+=fire*vec3(.176,.65,.95)*(.69*front+crest*1.28);
        float ash=stratus(p*6./(.55+t)+radial*1.82);
        c+=vec3(.44,.19,.064)*pow(ash,2.)*smoothstep(.3,1.,t)*exp(-t*.81)*exp(-radius*1.31);
        // Blend the energy of the front with the underlying plate image.
        // Converting each additive pass to sRGB would blow out the fragments.
        gl_FragColor=vec4(c*mix(.26,1.,safe),1.);
      }`,
  });
}

function ejecta(clock:T.IUniform<T.Vector3>){
  // Short, independently rotating pieces of the outer hull. Their positions
  // are evaluated analytically so pause, review and tier changes cost no drift.
  let seed=4112;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const count=1400,velocity=new Float32Array(4*count),spin=new Float32Array(4*count);
  for(let n=0;n<count;n++){
    const a=6.283*random(),density=random(),speed=(.45+1.85*random())*(6.9-3.1*density);
    const origin=n%3?random()*16.7-5.3:0;
    const delay=Math.abs(origin)*.057+random()*.35;
    velocity.set([Math.cos(a)*speed+origin*.34,Math.sin(a)*speed,(random()-.5)*8,origin],4*n);
    spin.set([delay,(random()-.5)*8.7,density,random()],4*n);
  }
  const geo=new T.InstancedBufferGeometry(),shard=new T.BoxGeometry();
  geo.setIndex(shard.index);
  geo.setAttribute('position',shard.attributes.position);
  geo.setAttribute('normal',shard.attributes.normal);
  geo.setAttribute('speed',new T.InstancedBufferAttribute(velocity,4));
  geo.setAttribute('spin',new T.InstancedBufferAttribute(spin,4));
  geo.instanceCount=count;
  const mat=new T.ShaderMaterial({
    name:'Meridian / fragments',uniforms:{view:clock},transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute vec4 speed,spin;
      uniform vec3 view;
      varying vec3 ember;
      varying float alive;
      mat2 rotatePlate(float a){
        float c=cos(a),s=sin(a);
        return mat2(c,s,-s,c);
      }
      void main(){
        float t=max(0.,view.z-spin.x);
        vec3 plate=position,n=normal;
        // Cut the ribs on a bevel and leave a lip on one side of the tear.
        plate.x+=plate.y*(spin.w-.5);
        plate.y*=.62-.46*spin.w+.19*plate.x;
        plate.z*=.13+.14*spin.w;
        plate*=.034+.31*spin.z*spin.z;
        mat2 roll=rotatePlate(spin.y*(.32+t)),yaw=rotatePlate(6.28*spin.w+t*(.8+spin.z*3.1));
        plate.xy*=roll;n.xy*=roll;
        plate.xz*=yaw;n.xz*=yaw;
        vec3 torn=speed.w*vec3(.99,.112,-.075);
        vec3 pt=torn+speed.xyz*(.1+t)+plate;
        alive=smoothstep(.03,.14,t)*(1.-smoothstep(1.7,4.35,t+spin.w*.5));
        float light=max(0.,dot(n,normalize(vec3(.52,.9,.42))));
        float heat=exp(-t*(.84+spin.w))*(1.12-.72*spin.w);
        vec3 metal=vec3(.091,.19,.28)*(.22+.78*light);
        vec3 fire=mix(vec3(.61,.13,.03),vec3(1.65,.63,.18),light);
        ember=mix(metal,fire,heat);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
      }`,
    fragmentShader:`
      varying vec3 ember;
      varying float alive;
      void main(){
        gl_FragColor=vec4(ember,alive);
        #include <colorspace_fragment>
      }`,
  });
  const flakes=new T.Mesh(geo,mat);
  flakes.frustumCulled=false;
  flakes.renderOrder=3;
  return flakes;
}

/** A dedicated closing shot on the same renderer. No room colliders,
 * changes to the run camera or additional framebuffer are needed. */
export class LastLight {
  readonly scene=new T.Scene();
  readonly camera=new T.PerspectiveCamera(28,1,.4,100);
  private view={value:new T.Vector3(1.777,0,-5)};
  private heat={value:0};
  private safe={value:1};
  private centre={value:new T.Vector2()};
  private focus=new T.Vector3();
  private liner=meridianHull(this.heat);
  private fragments=ejecta(this.view);
  private glass=new T.PlaneGeometry(2,2);
  private space=sky(this.view);
  private flare=blast(this.view,this.centre,this.safe);
  constructor(){
    const stars=new T.Mesh(this.glass,this.space),front=new T.Mesh(this.glass,this.flare);
    stars.frustumCulled=front.frustumCulled=false;
    stars.renderOrder=-2;front.renderOrder=2;
    this.scene.add(stars,this.liner.model,this.fragments,front);
    this.pose(16/9,'core-window',1,false,1);
  }
  pose(aspect:number,beat:CampaignFrame['beat'],age:number,reduced:boolean,flash:number){
    const t=beat==='core-window'?age-5:beat==='names'?6.1+age:age;
    const pan=reduced ? .52 : smooth(t,-5,4);
    this.safe.value=reduced?0:T.MathUtils.clamp(flash,0,1);
    this.view.value.set(aspect,pan,t);
    this.heat.value=(.31*smooth(t,-1.4,.12)+.89*smooth(t,.01,.36))*(.34+.66*this.safe.value);
    this.liner.model.rotation.set(-.142,.075,.113);
    this.liner.update(t);
    const yaw=-.83+pan*.72;
    const radius=(24.5-1.05*pan)/(.49866*Math.min(aspect,1.84));
    const camera=this.camera;
    camera.aspect=aspect;
    camera.far=Math.max(100,radius*1.04+24);
    camera.position.set(radius*Math.sin(yaw),radius*.265,radius*Math.cos(yaw));
    camera.lookAt(1.21-pan*.82,-.21+pan*.53,0);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    this.focus.set(-2.87,-.343,.22);
    this.fragments.position.copy(this.focus);
    this.fragments.visible=t>=0&&t<5;
    this.focus.project(camera);
    this.centre.value.set(this.focus.x,this.focus.y);
  }
  dispose(){
    this.glass.dispose();this.space.dispose();this.flare.dispose();
    this.liner.dispose();this.fragments.geometry.dispose();this.fragments.material.dispose();
  }
}

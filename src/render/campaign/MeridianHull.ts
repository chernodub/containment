import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {grain} from './sky';

const dark=0x192a38, core=0x293d49, steel=0x647e8c, pearl=0xcad3cf;
const white=0xe6e1d1, amber=0xe89043, fuel=0x568b9e, bronze=0x99512e;
const arc=Math.PI*2;
const X=new T.Vector3(1,0,0);
const up=new T.Vector3(0,1,0);

/** Draw the profile from the independent test cell at ship scale. Aft bells,
 * twin service spines and six cryo sections end at the blunt docking cap.
 * Independent closed sections keep a real silhouette as the hull parts. */
class Plate {
  private parts:T.BufferGeometry[]=[];
  add(g:T.BufferGeometry,hex:number,glow=0) {
    const n=g.index?g.toNonIndexed():g;
    if(n!==g)g.dispose();
    const pos=n.attributes.position, ink=new T.Color(hex);
    const color=new T.BufferAttribute(new Float32Array(pos.count*3),3);
    const light=new T.BufferAttribute(new Float32Array(pos.count*2),2);
    for(let i=0;i<pos.count;i++){
      color.setXYZ(i,ink.r,ink.g,ink.b);
      // Remember the pressure front in intact ship space. Once a deck
      // shears off, its own spin cannot change when the shock reached it.
      light.setXY(i,glow,.057*Math.hypot(pos.getX(i)+2.87,pos.getY(i),pos.getZ(i)));
    }
    n.setAttribute('color',color);
    n.setAttribute('emission',light);
    this.parts.push(n);
  }
  block(c:number,x:number,h:number,z:number,w:number,rise:number,d:number,r=0,turn=0,glow=0){
    const g=r?new RoundedBoxGeometry(w,rise,d,1,r):new T.BoxGeometry(w,rise,d);
    this.add(g.translate(x,h,z).rotateX(turn),c,glow);
  }
  drum(c:number,x:number,h:number,z:number,len:number,r0:number,r1=r0,glow=0,steps=32) {
    this.add(new T.CylinderGeometry(r1,r0,len,steps).rotateZ(-Math.PI/2).translate(x,h,z),c,glow);
  }
  stay(c:number,a:number[],b:number[],width:number){
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const centre=start.clone().lerp(end,.5);
    const q=new T.Quaternion().setFromUnitVectors(up,end.clone().sub(start).normalize());
    this.add(new T.CylinderGeometry(width,width,start.distanceTo(end)+.03,7)
      .applyQuaternion(q).translate(centre.x,centre.y,centre.z),c);
  }
  finish(){
    const shape=mergeGeometries(this.parts)!;
    for(const g of this.parts)g.dispose();
    this.parts.length=0;
    return shape;
  }
}

function shipInk(heat:T.IUniform<number>,age:T.IUniform<number>,insignia:T.Texture) {
  return new T.ShaderMaterial({
    name:'Meridian / ceramic hull',vertexColors:true,uniforms:{heat,age,insignia:{value:insignia}},toneMapped:false,
    vertexShader:`
      attribute vec2 emission;
      varying float lit,impact;
      varying vec2 label;
      varying vec3 pigment,normalW,fromEye,plate;
      void main(){
        pigment=color;
        normalW=normalize(mat3(modelMatrix)*normal);
        lit=emission.x; impact=emission.y;
        label=uv;
        plate=position;
        vec4 at=modelMatrix*vec4(position,1.);
        fromEye=at.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*at;
      }`,
    fragmentShader:grain+`
      uniform float heat,age;
      uniform sampler2D insignia;
      varying float lit,impact;
      varying vec2 label;
      varying vec3 pigment,normalW,fromEye,plate;
      void main(){
        vec3 n=normalize(normalW),v=-normalize(fromEye);
        vec3 sun=normalize(vec3(.52,.9,.42));
        float r=dot(sun,n),edge=1.-clamp(dot(n,v),0.,1.);
        float cloud=pow(max(0.,dot(n,normalize(vec3(-.2,.7,-.85)))),3.);
        vec3 light=vec3(.08,.14,.21)+vec3(1.05,.95,.8)*smoothstep(-.075,.18,r)*(.18+.84*max(r,0.));
        light+=vec3(.14,.46,.75)*(cloud*1.35+.14*max(-n.y,0.));
        float glint=pow(max(0.,dot(reflect(-sun,n),v)),26.);
        float rim=smoothstep(.72,1.,edge);
        float weld=abs(fract(plate.x*2.7+.05)-.5);
        float wear=(.82+.18*smoothstep(.0,.046,weld));
        vec3 c=pigment*light*wear+vec3(.35,.52,.62)*(.52*glint+.48*rim);
        c+=max(0.,lit)*pigment*(1.+.42*rim);
        if(lit<0.)c=texture2D(insignia,label).rgb;
        c+=vec3(1.,.4,.15)*heat*(.16+.78*max(0.,-n.x)+.33*rim);
        if(age>impact){
          // Burn through uneven seams in each tumbling section. The grain
          // moves with the metal, leaving a luminous torn edge and dark slag.
          vec2 skin=plate.xy+plate.z*vec2(.73,-.84);
          float seam=stratus(skin*3.4+plate.yz*.85);
          float pitting=ink(skin*19.7);
          float molten=age-impact-.092-.31*seam-.084*pitting;
          if(molten>0.)discard;
          float coal=smoothstep(-.282,-.106,molten);
          float fissure=1.-smoothstep(.0,.053,abs(seam-.374));
          float glow=smoothstep(-.14,.0,molten)+fissure*.77*coal;
          c=mix(c,c*.16+vec3(.09,.021,.01),coal);
          c+=heat*(vec3(2.8,.47,.06)*glow+vec3(1.,1.24,.92)*smoothstep(-.047,0.,molten));
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

function nameBoard(){
  const page=document.createElement('canvas');
  page.width=1024;page.height=152;
  const c=page.getContext('2d')!;
  c.fillStyle='#ced5cd';
  c.fillRect(0,0,1024,152);
  c.fillStyle='#142d39';
  c.font='700 136px "Barlow Condensed", sans-serif';
  c.textAlign='center';
  c.fillText('M E R I D I A N',536,124,824);
  c.fillStyle='#bd5622';c.fillRect(0,0,53,152);c.fillRect(64,0,9,152);
  for(const x of [98,997])for(const y of [15,137]){
    c.fillStyle='#52626b';c.beginPath();c.arc(x,y,6,0,arc);c.fill();
  }
  const map=new T.CanvasTexture(page);
  map.anisotropy=4;
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

type Unit={mesh:T.Mesh;rest:T.Vector3;impulse:T.Vector3;twist:T.Vector3;delay:number};

/** Project each exhaust along the bell's actual axis. Only the feathered
 * edge faces the lens. Loss of drive precedes the fracture by a fraction. */
function drive(light:T.IUniform<number>){
  return new T.ShaderMaterial({
    name:'Meridian / ion drive',uniforms:{light},depthWrite:false,transparent:true,
    toneMapped:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 nozzle;
      void main(){
        vec4 origin=modelViewMatrix*vec4(0.,0.,0.,1.);
        vec2 axis=normalize((-modelViewMatrix[0]).xy);
        nozzle=vec2(1.22+position.x*2.7,position.y*1.48);
        origin.xy+=mat2(axis,vec2(-axis.y,axis.x))*nozzle;
        gl_Position=projectionMatrix*origin;
      }`,
    fragmentShader:`
      varying vec2 nozzle;
      uniform float light;
      void main(){
        float aft=max(0.,nozzle.x);
        float r=length(nozzle);
        float flame=exp(-abs(nozzle.y)*3.1-aft*.73)*smoothstep(-.3,.09,nozzle.x);
        float base=exp(-r*r*2.25)*.66;
        float edge=1.-smoothstep(2.48,3.8,aft);
        vec3 c=vec3(.11,.58,1.)*(base+.49*flame)+vec3(.32,.68,.88)*pow(flame,2.4);
        gl_FragColor=vec4(c,edge*light);
      }`,
  });
}

export function meridianHull(heat:T.IUniform<number>){
  const model=new T.Group();
  model.name='Meridian in flight';
  const age={value:-1},insignia=nameBoard();
  const skins=shipInk(heat,age,insignia),units:Unit[]=[];
  const thrust={value:1},jet=drive(thrust),plane=new T.PlaneGeometry(2,2);
  const hull=new Plate();
  // Section-local origins let the break open like the test-cell projection.
  const part=(x:number,y:number,z:number,vx:number,vy:number,vz:number)=>{
    const shape=hull.finish().translate(-x,-y,-z);
    const mesh=new T.Mesh(shape,skins),rest=new T.Vector3(x,y,z);
    mesh.position.copy(rest);
    model.add(mesh);
    const j=units.length;
    units.push({mesh,rest,impulse:new T.Vector3(vx,vy,vz),delay:.026*Math.hypot(x+2.87,y,z),
      twist:new T.Vector3(1.4*Math.sin(j+12),.94*Math.cos(1.4*j),.93*Math.sin(j*3.6+1))});
    return mesh;
  };

  hull.drum(core,-5.79,0,0,2.1,2.06,1.63);
  hull.drum(steel,-6.85,0,0,.26,2,2.12);
  for(let i=0;i<12;i++){
    const t=i*arc/12;
    hull.block(i%3===0?amber:pearl,-5.92,1.93,0,1.14,.28,.92,.07,t);
    hull.block(dark,-5.73,2.074,0,.43,.045,.36,.015,t);
    hull.block(0xff9947,-5.72,2.109,0,.32,.022,.12,0,t,.96);
  }
  for(const x of [-5.19,-4.88,-4.6])hull.drum(x===-4.88?amber:steel,x,0,0,.185,1.84);
  part(-5.65,0,0,-4.8,1.4,-2.8);
  // One drive bell per radial quadrant, with a ceramic heat shield and
  // separate induction coils. Pale blue brake jets face away from the bow.
  for(let i=0;i<4;i++){
    const angle=(i+.5)*arc/4;
    const h=1.21*Math.sin(angle),z=1.21*Math.cos(angle);
    hull.drum(core,-7.16,h,z,.72,.69,.78);
    hull.drum(steel,-7.88,h,z,.93,.79,.51);
    for(let j=0;j<4;j++)hull.drum(j===0?bronze:dark,-8.25+j*.21,h,z,.076,.825-.061*j);
    hull.drum(dark,-8.4,h,z,.13,.83);
    hull.drum(fuel,-8.49,h,z,.08,.725);
    hull.drum(0x49cfff,-8.55,h,z,.09,.636,.636,1.3);
    hull.drum(0xd0ffff,-8.61,h,z,.078,.515,.515,2.1);
    const bell=part(-7.75,h,z,-6.2-i*.47,4*h,3.8*z);
    const exhaust=new T.Mesh(plane,jet);
    exhaust.position.x=-.96;
    bell.add(exhaust);
  }

  // The six reserve rings match the cutaway in Diagnostics. Recessed
  // observation ports run along the deck seams between ceramic shutters.
  for(let i=0;i<6;i++){
    const x=-3.85+1.32*i;
    hull.drum(dark,x,0,0,1.35,1.44);
    hull.drum(i===0||i===5?amber:steel,x-.577,0,0,.116,1.72);
    for(let j=0;j<10;j++){
      const a=j*arc/10;
      const paint=(i+j)%3===0?0xa9bbc0:pearl;
      hull.block(core,x,1.425,0,1.22,.342,.98,.08,a);
      hull.block(paint,x,1.586,0,1.146,.21,.735,.056,a);
      hull.block(steel,x-.33,1.68,0,.29,.052,.51,.015,a);
      hull.block(dark,x+.18,1.697,.057,.56,.05,.213,.008,a);
      for(const d of [-1,0,1]){
        hull.block(0x8fedff,x+.18+d*.16,1.732,.064,.092,.032,.088,0,a,1.22);
      }
      hull.block(i%2?steel:amber,x-.03,1.66,-.408,.48,.046,.078,.016,a);
    }
    part(x,0,0,(x+3.1)*1.48,(i%2===0?-1:1)*(2.68+.54*i),Math.cos(i*2.35)*5.6);
  }

  // Vacuum feeds, spine braces and detached tank end caps, above and below.
  for(let i=0;i<4;i++){
    const t=i*arc/4+.4, h=2.14*Math.sin(t),z=2.14*Math.cos(t);
    const paint=i%2?steel:fuel;
    hull.drum(paint,-.35,h,z,9.26,.343);
    hull.drum(white,4.52,h,z,.53,.355,.235);
    hull.drum(steel,4.84,h,z,.17,.247,.111);
    for(let j=0;j<8;j++){
      const x=-4.57+j*1.32;
      hull.drum(j%3===0?bronze:core,x,h,z,.15,.4);
      hull.stay(steel,[x,h,z],[x+.26,h*.71,z*.71],.087);
    }
    hull.drum(0xbdeeff,-5.04,h,z,.17,.268,.268,.84);
    part(-.2,h,z,1.7*Math.sin(t),3.7*h,3.4*z);
  }

  // The bow is a pressure vessel behind a broad rub rail, with a lit flight
  // gallery, a separate docking snout, two antenna spars and the ship's name.
  hull.drum(steel,3.49,0,0,.56,1.77,1.91);
  hull.drum(white,4.81,0,0,2.13,1.93,1.79);
  hull.drum(fuel,5.97,0,0,.36,1.83,1.73);
  hull.drum(pearl,6.82,0,0,1.52,1.74,1.25);
  hull.drum(dark,7.63,0,0,.28,1.26,1.2);
  hull.drum(white,7.99,0,0,.58,1.213,.837);
  hull.drum(bronze,8.34,0,0,.32,.77);
  hull.drum(steel,8.6,0,0,.28,.58,.35);
  for(let i=0;i<12;i++){
    const a=arc*i/12;
    hull.block(dark,4.55,1.823,0,1.27,.23,.293,.059,a);
    for(let j=0;j<6;j++)hull.block(0xffc475,4.03+j*.205,1.944,0,.122,.021,.132,0,a,1.54);
    hull.block(steel,6.65,1.6,0,.6,.176,.52,.038,a);
  }
  hull.block(core,5.28,.19,1.878,3.31,.642,.32,.064);
  hull.block(amber,5.28,-.262,1.851,3.52,.153,.245,.023);
  hull.block(pearl,5.28,.614,1.811,3.48,.195,.322,.036);
  for(const side of [-1,1]){
    hull.stay(steel,[7,.128,side*.841],[9.36,.166,side*.82],.043);
    hull.block(0xe2883a,9.36,.166,side*.82,.115,.076,.076,0,0,1.25);
  }
  hull.block(pearl,5.28,.19,2.05,2.82,.425,.046,0,0,-1);
  part(5.92,0,0,9.8,-1.7,-2.9);

  // The transmitter the player turned. One brace is longer to keep the horn
  // above the upper tank even with the dish locked onto its outbound bearing.
  hull.stay(steel,[2.45,1.34,.12],[3.25,2.83,.08],.107);
  hull.stay(fuel,[3.55,1.52,.11],[3.29,2.83,.06],.08);
  const centre=new T.Vector3(3.2,2.78,.09);
  const dishAxis=new T.Vector3(.7,.57,.324).normalize();
  const dishQ=new T.Quaternion().setFromUnitVectors(up,dishAxis);
  const bowl=new T.LatheGeometry([new T.Vector2(.03,-.08),new T.Vector2(.5,.015),
    new T.Vector2(1.07,.27),new T.Vector2(1.06,.36),new T.Vector2(.48,.102),new T.Vector2(.015,.07)],36);
  hull.add(bowl.applyQuaternion(dishQ).translate(centre.x,centre.y,centre.z),white);
  const focal=centre.clone().addScaledVector(dishAxis,1.08);
  for(let j=0;j<3;j++){
    const pt=X.clone().applyAxisAngle(up,j*arc/3).setY(.33).applyQuaternion(dishQ).add(centre);
    hull.stay(steel,pt.toArray(),focal.toArray(),.03);
  }
  hull.add(new T.SphereGeometry(.127,12,8).translate(focal.x,focal.y,focal.z),0x6fffff,2);
  part(3.2,2.78,.09,7.9,6.3,1.3);
  return {
    model,
    update(seconds:number){
      age.value=seconds;
      thrust.value=1-T.MathUtils.smoothstep(seconds,-.55,.09);
      for(const {mesh,rest,impulse,twist,delay} of units){
        const since=Math.max(0,seconds-delay);
        const t=since*since/(since+.13);
        mesh.position.copy(rest).addScaledVector(impulse,t);
        mesh.rotation.set(twist.x*t,twist.y*t,twist.z*t);
      }
      model.visible=seconds<1.25;
    },
    dispose(){
      for(const {mesh} of units)mesh.geometry.dispose();
      insignia.dispose();
      skins.dispose();jet.dispose();plane.dispose();
    },
  };
}

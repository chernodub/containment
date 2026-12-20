import * as T from 'three';
import {litByMap} from './light';

/** World space keeps the mill marks continuous across cut triangles. Only
 * the rolled stock and the removable rubber inserts get a surface finish. */
export function finishCheckpoint(model:T.Group){
 for(const name of ['brushed','tread']){
  const mesh=model.getObjectByName(name);
  if(!(mesh instanceof T.Mesh))continue;
  const rubber=name==='tread';
  const material=litByMap(new T.MeshStandardMaterial({
   name:'checkpoint-'+name,vertexColors:true,
   roughness:rubber ? .79 : .56,metalness:rubber ? .02 : .22,
  }));
  material.userData.mapFinish=true;
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
   compile.call(material,shader,renderer);
   shader.vertexShader='varying vec2 plate;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    plate=(modelMatrix*vec4(transformed,1.)).xz;
   `);
   shader.fragmentShader=`
    varying vec2 plate;
    float tooth(vec2 p){
     vec3 u=fract(p.xyx*vec3(.1031,.1030,.0973));
     u+=dot(u,u.yzx+33.33);
     return fract((u.x+u.y)*u.z);
    }
    float grain(vec2 p){
     vec2 i=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     return mix(mix(tooth(i),tooth(i+vec2(1,0)),f.x),
                mix(tooth(i+vec2(0,1)),tooth(i+1.),f.x),f.y);
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',rubber?`
    #include <color_fragment>
    vec2 studs=plate*9.;
    studs.x+=.5*mod(floor(studs.y),2.);
    vec2 d=fract(studs)-.5;
    float lip=length(d);
    float lug=(1.-smoothstep(.26,.39,lip))*(.11-d.y*.73);
    diffuseColor.rgb*=.72+lug+.43*grain(plate*14.);
   `:`
    #include <color_fragment>
    float polish=grain(plate*vec2(1.33,1.8));
    // Stock from the narrow press runs across the grain. Foot traffic
    // burnishes the cuts in patches, leaving angled cart scrapes.
    bool across=(plate.y>10.344&&plate.y<14.031)||(plate.y>19.156&&plate.y<22.312);
    vec2 stock=across?plate.yx:plate;
    float hair=grain(stock*vec2(3.7,33.));
    float nicks=grain((mat2(.8,-.6,.6,.8)*plate)*vec2(9.2,24.));
    float cut=smoothstep(.73,.93,mix(nicks,hair,smoothstep(.2,.6,polish)));
    diffuseColor.rgb*=.62+.31*polish+.25*hair+.2*nicks+.32*cut;
    diffuseColor.rgb+=vec3(.029,.024,.021)*cut;
   `);
  };
  material.customProgramCacheKey=()=>key+':checkpoint-'+name;
  mesh.material=material;
 }
}

/** The fallen lamp grazes the receiver. Its stock, muzzle and ammunition
 * box interrupt the fan on the floor. The first map lamp lights the gear. */
export function fallenFlood(){
 const shape=new T.PlaneGeometry(4.5,4.2,56,56).rotateX(-Math.PI/2);
 const position=shape.getAttribute('position'),colors=[];
 const smooth=T.MathUtils.smoothstep;
 for(let i=0;i<position.count;i++){
  const x=position.getX(i)+2.25,z=position.getZ(i),u=x/4.5;
  const edge=.24+x*.36;
  const focus=1-smooth(Math.abs(z+x*.14),edge*.84,edge+.04);
  const shadow=(start:number,axis:number,slope:number,half:number)=>{
   const spread=(x-start)*.12;
   return smooth(x,start-.08,start+.09)*
    (1-smooth(Math.abs(z-axis-slope*(x-start)),half,half+.095+Math.max(0,spread)));
  };
  const mask=1-.8*Math.max(shadow(.34,-.098,-.105,.084),shadow(.94,-.28,-.20,.12),
   shadow(.69,.17,.22,.059),shadow(1.79,-.08,.015,.19));
  const energy=1.65*mask*focus*(1-u)**1.19*smooth(x,0,.065);
  colors.push(energy,energy*.982,energy*.91);
 }
 shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const light=new T.Mesh(shape,new T.MeshBasicMaterial({
  transparent:true,blending:T.AdditiveBlending,vertexColors:true,
  depthWrite:false,fog:false,opacity:1,
 }));
 light.name='fallen-flood';
 light.position.set(834.33/32+2.25,.016,533/32);
 light.userData.ragdollCollision=false;
 return light;
}

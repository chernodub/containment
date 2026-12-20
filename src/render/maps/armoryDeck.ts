import * as T from 'three';
import {litByMap} from './light';

/** World-space grain and pressure wear on the Armory's two floor stocks. */
export function finishArmoryDeck(model:T.Group){
 for(const name of ['blocks','stock']){
  const mesh=model.getObjectByName(name);
  if(!(mesh instanceof T.Mesh))continue;
  const steel=name==='stock';
  const material=litByMap(new T.MeshStandardMaterial({
   name:'armory-'+name,vertexColors:true,
   roughness:steel ? .54 : .78,metalness:steel ? .24 : .055,
  }));
  material.userData.mapFinish=true;
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
   compile.call(material,shader,renderer);
   shader.vertexShader='varying vec2 shop;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    shop=(modelMatrix*vec4(transformed,1.)).xz;
   `);
   shader.fragmentShader=`
    varying vec2 shop;
    float chip(vec2 p){
     vec3 u=fract(p.xyx*vec3(.1031,.1030,.0973));
     u+=dot(u,u.yzx+33.33);
     return fract((u.x+u.y)*u.z);
    }
    float grain(vec2 p){
     vec2 i=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     return mix(mix(chip(i),chip(i+vec2(1,0)),f.x),
                mix(chip(i+vec2(0,1)),chip(i+1.),f.x),f.y);
    }
    float groove(float d,float w){
     return 1.-smoothstep(w,w+.028,abs(d));
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float patina=grain(shop*2.7);
    float nick=grain(mat2(.8,-.6,.6,.8)*shop*vec2(6.,30.));
    vec2 spindle=shop-vec2(452.,407.)/32.;
    float radius=length(spindle);
    ${steel?`
     float cut=grain(shop*vec2(29.,2.2));
     float shoe=groove(radius-2.37,.11);
     float race=groove(radius-2.2,.027)+groove(radius-2.98,.034);
     float turned=grain(vec2(radius*34.,shop.x*.93));
     float oil=.54+.67*patina;
     diffuseColor.rgb*=.49+.34*cut+.33*patina+.24*nick;
     diffuseColor.rgb*=mix(vec3(.64,.75,.83),vec3(1.),smoothstep(2.33,3.8,radius));
     diffuseColor.rgb*=1.-.43*race-.38*shoe*oil;
     diffuseColor.rgb+=vec3(.19,.168,.132)*(groove(radius-2.85,.052)+shoe*.61)*turned;
     diffuseColor.rgb*=.46+.54*smoothstep(1.93,2.52,radius);
    `:`
     // Narrow end-grain inserts protect dropped parts around the machines.
     // Wide anti-static blocks run between them, patched a course at a time.
     vec2 cell=floor(shop/vec2(1.5,.75));
     bool press=cell.x>=17.&&cell.x<21.&&cell.y>=8.&&cell.y<23.
         &&(cell.x>17.||cell.y>9.)&&(cell.x<20.||cell.y<21.);
     bool rack=cell.x>=6.&&cell.x<13.&&cell.y>=12.&&cell.y<23.
         &&(cell.x>6.||cell.y>13.)&&(cell.x<12.||cell.y<21.);
     bool sill=cell.y<6.&&cell.x>=14.&&cell.x<18.;
     bool insert=press||rack||sill;
     vec2 size=insert?vec2(.75,.375):vec2(1.5,.75);
     vec2 block=shop/size;
     block.x+=.5*mod(floor(block.y),2.);
     vec2 edge=fract(block)*size;
     vec2 gap=min(edge,size-edge);
     float joint=min(gap.x,gap.y);
     float lot=chip(floor(block));
     float batch=chip(floor(cell/vec2(2.,4.)));
     float polish=grain(shop*vec2(1.7,6.1));
     if(insert){
      diffuseColor.rgb*=mix(vec3(.86,.64,.47),vec3(1.7,1.09,.68),lot);
      diffuseColor.rgb*=.74+.28*patina+.22*polish+.07*nick;
     }else{
      diffuseColor.rgb*=.54+.27*lot+.19*batch+.19*patina+.2*polish;
      diffuseColor.rgb+=vec3(.049,.041,.032)*smoothstep(.76,.97,nick)*patina;
     }
     diffuseColor.rgb*=.61+.39*smoothstep(.001,.022,joint);
     diffuseColor.rgb+=.04*(1.-smoothstep(.01,.048,min(edge.x,edge.y)))*polish;
     diffuseColor.rgb*=.67+.33*smoothstep(3.14,3.54,radius);

     // Scoured steel and rubber dragged out of the one folded east shoe.
     vec2 strike=vec2(37.,12.57)-shop;
     float drag=strike.y+.19*strike.x+.12*(polish-.5);
     float smear=(1.-smoothstep(.26,2.38,strike.x))*(1.-smoothstep(.17,.68,abs(drag)));
     diffuseColor.rgb*=1.-smear*(.39+.34*patina+.17*nick);
     diffuseColor.rgb+=vec3(.25,.171,.087)*smear*groove(abs(drag)-.27,.018)*nick;
    `}
    // The hoist trolley pivots past the loader and straightens at the lock.
    float turn=max(shop.y-4.,0.);
    float wheel=abs(shop.x-23.9-.012*turn*turn)-.694;
    // The other wheel set swings wide when the cart is turned for loading.
    float arc=abs(length(shop-vec2(18.64,4.))-5.25)-.689;
    float burnish=smoothstep(4.,6.,shop.y)*smoothstep(17.,20.,shop.x);
    diffuseColor.rgb+=vec3(.155,.125,.089)*burnish*
       (groove(arc-.057,.006)+.45*groove(arc+.026,.018))*(.23+patina);
    float skid=abs(radius-3.74)-.344;
    float sweep=smoothstep(.35,2.7,spindle.y-spindle.x)*smoothstep(.16,.76,patina);
    float traffic=(1.-smoothstep(9.,17.,shop.y))*groove(wheel,.14)+sweep*groove(skid,.106);
    float scrape=(1.-smoothstep(9.,17.,shop.y))*groove(wheel+.06,.006)+sweep*groove(skid-.087,.009);
    diffuseColor.rgb*=1.-.37*traffic*(patina+.19);
    diffuseColor.rgb+=vec3(.193,.16,.113)*scrape*(.12+nick*patina);
   `);
  };
  material.customProgramCacheKey=()=>key+':armory-'+name;
  mesh.material=material;
 }
}

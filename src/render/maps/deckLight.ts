import * as T from 'three';
import type {MapPlan} from '../../game/maps/contract';
import type {DeckBeam,DeckLight,MapBuilder,MapScene} from './contract';

type Point=Readonly<{x:number;y:number}>;

const ink=(color:number)=>'#'+color.toString(16).padStart(6,'0');

function outline(points:readonly Point[]){
 const path=new Path2D();
 for(const p of points)path.lineTo(p.x,p.y);
 path.closePath();
 return path;
}

/** Light through the ribs of a high window. A broad penumbra grows away
 * from the sill. The silhouette stays fixed in room space during a pan. */
function windowLight(c:CanvasRenderingContext2D,[x,y,tx,ty,width,panes,color]:DeckBeam){
 const length=Math.hypot(tx-x,ty-y),step=width/panes;
 c.save();
 c.translate(x,y);
 c.rotate(Math.atan2(y-ty,x-tx)+Math.PI/2);
 const veil=c.createLinearGradient(0,0,0,length);
 const tint=ink(color);
 veil.addColorStop(0,tint+'00');
 veil.addColorStop(.14,tint);
 veil.addColorStop(.36,tint+'e0');
 veil.addColorStop(.74,tint+'47');
 veil.addColorStop(1,tint+'00');
 c.fillStyle=veil;
 for(let pane=0;pane<panes;pane++){
  const center=(pane-(panes-1)/2)*step;
  for(let i=0;i<6;i++){
   const a=step*(.46-.02*i),b=step*(.72-.087*i);
   c.beginPath();
   c.moveTo(center-a,0);c.lineTo(center+a,0);
   c.lineTo(center*1.25+b,length);c.lineTo(center*1.25-b,length);
   c.closePath();
   c.globalAlpha=1/6;
   c.fill();
  }
 }
 c.restore();
}

function bake(plan:MapPlan,light:DeckLight){
 const image=document.createElement('canvas');
 // Four game units per texel (12.5 cm). One filtered lookup in the existing
 // material replaces a set of unshadowed lights and separate contact decals.
 image.width=Math.ceil(plan.width/4);image.height=Math.ceil(plan.height/4);
 const c=image.getContext('2d')!;
 c.scale(image.width/plan.width,image.height/plan.height);
 c.fillStyle=ink(light.shade);
 c.fillRect(0,0,plan.width,plan.height);
 c.globalCompositeOperation='lighter';
 for(const [x,y,w,d,color,angle=0] of light.pools){
  c.save();
  c.translate(x,y);c.rotate(angle);c.scale(w,d);
  const g=c.createRadialGradient(0,0,0,0,0,1),tint=ink(color);
  g.addColorStop(0,tint);g.addColorStop(.3,tint+'c8');g.addColorStop(.72,tint+'31');g.addColorStop(1,tint+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);
  c.restore();
 }
 for(const beam of light.beams??[])windowLight(c,beam);

 // The shaft mouth is a change in elevation, with very little geometry
 // above the walking surface to interrupt the light.
 c.globalCompositeOperation='source-over';
 c.strokeStyle='#02091255';c.lineJoin='round';c.lineWidth=4;
 c.shadowColor='#030916';c.shadowBlur=5;
 for(const pit of plan.pits)c.stroke(outline(pit));
 const map=new T.CanvasTexture(image);
 map.name=plan.id+'-deck-light';
 map.flipY=false;
 map.generateMipmaps=false;
 map.minFilter=T.LinearFilter;
 return map;
}

type Binding={
 map:{value:T.Texture};scale:{value:T.Vector2};
 sill:{value:T.Vector4};spill:{value:T.Vector4};
};

/** The objective can be a long way in front of the actual doorway. Sample
 * the two pivots instead. This follows the hand-cranked lift, too, including
 * a partial turn, a skip, or a cached room coming back with motion reduced. */
function threshold(root:T.Group,side:MapPlan['exit']['side'],color:number,field:Binding){
 const a=root.getObjectByName('door-left'),b=root.getObjectByName('door-right');
 if(!a||!b)return;
 const x=(a.position.x+b.position.x)/2,z=(a.position.z+b.position.z)/2;
 const along=side==='north'||side==='south'?'x':'z';
 const closed=b.position[along]-a.position[along];
 const sign=side==='west'||side==='north'?1:-1;
 field.sill.value.set(x,z,along==='z'?sign:0,along==='x'?sign:0);
 const tint=new T.Color(color).multiplyScalar(2.45);
 field.spill.value.set(tint.r,tint.g,tint.b,0);
 return ()=>{field.spill.value.w=Math.max(0,(b.position[along]-a.position[along]-closed)/2);};
}

const bindings=new WeakMap<T.Material,Binding>();

/** One texture per prepared room, including inactive rooms. The binding is
 * material-local: warming or restoring another room can't change its light. */
export function lightDeck(plan:MapPlan,scene:ReturnType<MapBuilder>):MapScene{
 const map=bake(plan,scene.deckLight);
 const field:Binding={
  map:{value:map},scale:{value:new T.Vector2(32/plan.width,32/plan.height)},
  sill:{value:new T.Vector4(0,0,0,0)},spill:{value:new T.Vector4(0,0,0,0)},
 };
 let sampleDoor:ReturnType<typeof threshold>;
 return {
  ...scene,deckTexture:map,
  ready:scene.ready.then(async()=>{
   const color=scene.deckLight.beyond;
   if(color!==undefined)sampleDoor=threshold(scene.root,plan.exit.side,color,field);
   let png:string|undefined;
   scene.root.traverse(o=>{
    if(o.userData.deckOcclusion){
     png=o.userData.deckOcclusion;
     delete o.userData.deckOcclusion;
    }
    if(o instanceof T.Mesh){
     for(const m of Array.isArray(o.material)?o.material:[o.material])bindings.set(m,field);
    }
   });
   if(png){
    // Bake only static meshes. The packed image starts at the plan origin
    // and may extend past the room, so clip it at its original scale.
    const mask=new Image();
    mask.src='data:image/png;base64,'+png;
    await mask.decode();
    const c=map.image.getContext('2d')!;
    c.save();
    c.shadowBlur=0;c.shadowColor='transparent';
    c.globalCompositeOperation='multiply';
    c.drawImage(mask,0,0,mask.width*4,mask.height*4);
    c.restore();
   }
   // The deck is opaque. Keep half alpha beyond the hull and down in the
   // wells so the canvas still carries RGB for ledges overhanging a drop.
   // Mark this last, after multiplying the opaque lamp shadow into the field.
   const outside=outline(plan.boundary);
   outside.rect(0,0,plan.width,plan.height);
   for(const pit of plan.pits)outside.addPath(outline(pit));
   const c=map.image.getContext('2d')!;
   c.save();
   c.shadowColor='transparent';
   c.globalCompositeOperation='destination-out';
   c.fillStyle='rgba(0,0,0,.5)';
   c.fill(outside,'evenodd');
   c.restore();
   map.needsUpdate=true;
  }),
  update(frame){
   const moved=scene.update(frame);
   if(moved)sampleDoor?.();
   return moved;
  },
  dispose(){map.dispose();scene.dispose();},
 };
}

export function deckLightFor(material:T.Material){return bindings.get(material);}

import * as T from 'three';

const LOCKED=new T.Color(0x8c1f14),READY=new T.Color(0x3fd07a);
const SECONDS=.9;

/**
 * Drive a door from the shared door model: groups `door-left` and `door-right` slide
 * apart by `travel` metres along `axis`, and the lens of `door-lamp` turns from red to green.
 */
export function slidingDoor(model:T.Object3D,travel=1.4,axis:'x'|'z'='x'){
 const left=model.getObjectByName('door-left'),right=model.getObjectByName('door-right'),lens=model.getObjectByName('door-lamp');
 const closed=[left?.position[axis]??0,right?.position[axis]??0];
 let lamp:T.MeshBasicMaterial|undefined,open=-1;
 lens?.traverse(object=>{
  if(object instanceof T.Mesh){lamp=(object.material as T.MeshBasicMaterial).clone();lamp.vertexColors=false;object.material=lamp;}
 });
 return {
  update(dt:number,ready:boolean,reducedMotion:boolean){
   const target=ready?1:0;
   if(open===target)return;
   // The first frame shows the door as it is. Later changes are played.
   open=open<0||reducedMotion?target:T.MathUtils.clamp(open+Math.sign(target-open)*dt/SECONDS,0,1);
   const slide=travel*open*open*(3-2*open);
   for(const [leaf,pos] of [[left,closed[0]-slide],[right,closed[1]+slide]] as const)if(leaf){
    leaf.position[axis]=pos;
    // The room's transforms are frozen once it stands, so a moving part refreshes its own.
    leaf.updateMatrix();leaf.updateMatrixWorld(true);
   }
   lamp?.color.copy(ready?READY:LOCKED).multiplyScalar(1.6);
  },
 };
}

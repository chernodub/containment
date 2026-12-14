import * as T from 'three';
import type {DepthGame} from '../../DepthGame';
import type {ActorModel} from '../models';

/** Weapon trails and the body follow the same low arc up to the native landing. */
export function gunFlightLift(t:number,speed:number,reduced:boolean){
  const peak=reduced ? .16*Math.min(1,speed/1850) : 1.12*Math.min(1,speed/1650);
  return 4*t*(1-t)*peak;
}

/** Pivot about the thorax in root space. The native root and its shadow stay on the deck. */
export class Tumble {
  private readonly base=new T.Vector3();
  private readonly rotation=new T.Quaternion();
  private readonly axis=new T.Vector3();
  private readonly turn=new T.Quaternion();
  private readonly offset=new T.Vector3();
  private flight?:ReturnType<DepthGame['flight']>;
  private readonly previousTurn=new T.Quaternion();
  private previousLift=0;
  private baseScaleY=1;
  private landing=0;
  private recover=0;
  private lift=0;
  get elevation(){return this.lift;}
  readonly exit={x:0,z:0};

  restore(model:ActorModel){
    model.body.position.copy(this.base);
    model.body.quaternion.copy(this.rotation);
    model.body.scale.y=this.baseScaleY;
  }

  pose(model:ActorModel,f:ReturnType<DepthGame['flight']>,dt:number,reduced:boolean){
    const body=model.body;
    this.base.copy(body.position);
    this.rotation.copy(body.quaternion);
    this.baseScaleY=body.scale.y;
    if(f!==this.flight){
      // A follow-up can redirect a live launch or finish it in mid-air.
      // Keep the last displayed pose through the beginning of the new arc.
      this.previousTurn.copy(this.turn);
      this.previousLift=this.lift;
      this.flight=f;
    }
    if(f){
      const t=Math.min(1,f.age/f.duration),arc=4*t*(1-t);
      const force=Math.min(1,f.speed/1850);
      let roll=(reduced?.22:1.15)*arc*force;
      if(f.weaponHit){
        this.lift=gunFlightLift(t,f.speed,reduced);
        // Survivors brace for the deck. A finisher keeps tipping into the
        // ragdoll instead of completing a flip and landing on its feet.
        if(!reduced&&f.weaponHit==='lethal'){
          const topple=.18+.82*T.MathUtils.smoothstep(f.speed,450,1250);
          roll=Math.PI*topple*t*(1.4-.4*t);
        }else if(!reduced){
          roll=1.1*force*arc*(1.5-t);
        }
        this.landing=Math.min(1,f.speed/950);
      }else{
        if(!reduced&&f.speed>=970)roll=2*Math.PI*(t+.08*Math.sin(t*Math.PI));
        this.lift=arc*(reduced?.16:1.55)*force;
        this.landing=0;
      }
      const a=f.angle+model.root.rotation.y;
      this.axis.set(Math.sin(a),0,-Math.cos(a));
      this.turn.setFromAxisAngle(this.axis,roll);
      if(!reduced&&this.previousLift>0&&f.age<110){
        const blend=(1-f.age/110)**2;
        this.lift=T.MathUtils.lerp(this.lift,this.previousLift,blend);
        this.turn.slerp(this.previousTurn,blend);
      }
      this.recover=1;
      const residual=Math.min(14,f.speed/32*Math.exp(-.004*f.age));
      this.exit.x=Math.cos(f.angle)*residual;this.exit.z=Math.sin(f.angle)*residual;
    }else{
      // Wall contact can cut a launch short. Unwind from the displayed pose.
      this.recover=Math.max(0,this.recover-dt*6);
      if(!this.recover)return false;
      this.turn.identity().slerp(this.previousTurn,this.recover);
      this.lift=this.previousLift*(this.landing?this.recover**2:this.recover*(2-this.recover));
    }
    const pivot=model.height*.46;
    this.offset.set(0,pivot,0);
    body.position.sub(this.offset).applyQuaternion(this.turn).add(this.offset);
    body.position.y+=this.lift;
    body.quaternion.premultiply(this.turn);
    if(!f&&this.landing&&!reduced&&!model.root.userData.visualStatus?.frozen){
      // Absorb the landing once at the feet, then ease back to full height.
      const compression=.14*this.landing*Math.min(1,(1-this.recover)*6)*this.recover;
      body.scale.y*=1-compression;
      body.position.y*=1-compression;
    }
    return true;
  }
}

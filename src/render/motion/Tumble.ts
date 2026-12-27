import * as T from 'three';
import type {DepthGame} from '../../DepthGame';
import type {ActorModel} from '../models';
import {BODY_GRAVITY,bodyClass} from '../physics/bodyTypes';

/** Weapon trails and the body follow the same low arc up to the native landing. */
export function gunFlightLift(t:number,speed:number,reduced:boolean,lethal=false){
  const maxLift=lethal ? .68 : .42;
  const peak=reduced ? .12*Math.min(1,speed/1850) : maxLift*Math.min(1,speed/1650);
  return 4*t*(1-t)*peak;
}

/** Pivot about the thorax in root space. The native root and its shadow stay on the deck.
 * The springs trail the limbs in flight and absorb the landing over planted feet. */
export class Tumble {
  private readonly base=new T.Vector3();
  private readonly rotation=new T.Quaternion();
  private readonly axis=new T.Vector3(1,0,0);
  private readonly turn=new T.Quaternion();
  private readonly offset=new T.Vector3();
  private readonly travel=new T.Vector3();
  private readonly inverse=new T.Quaternion();
  private flight?:ReturnType<DepthGame['flight']>;
  private readonly previousTurn=new T.Quaternion();
  private previousLift=0;
  private lift=0;
  private climb=0;
  /** Seconds since the native flight ended, and the pace this mass recovers at. */
  private down=0;
  private pace=1;
  private hops=0;
  get elevation(){return this.lift;}
  readonly exit={x:0,z:0};

  restore(model:ActorModel){
    model.body.position.copy(this.base);
    model.body.quaternion.copy(this.rotation);
  }

  pose(model:ActorModel,f:ReturnType<DepthGame['flight']>,dt:number,reduced:boolean){
    const body=model.body,springs=model.root.userData.visualStatus?.frozen?undefined:model.springs;
    this.base.copy(body.position);
    this.rotation.copy(body.quaternion);
    if(f!==this.flight){
      const ended=this.flight;
      // A follow-up can redirect a live launch or finish it in mid-air.
      // Keep the last displayed pose through the beginning of the new arc.
      this.previousTurn.copy(this.turn);
      this.previousLift=this.lift;
      this.flight=f;
      const kg=(model.bodyClass??bodyClass(model.root.name.replace('alien-',''))).kg;
      this.pace=Math.cbrt(70/kg);
      if(f){
        // The feet leave first. Head, limbs and sacs are still where they were.
        const speed=Math.min(14,f.speed/32*.45)*(reduced?.3:1),a=f.angle+model.root.rotation.y;
        springs?.surge(-Math.cos(a)*speed,-speed*.2,-Math.sin(a)*speed,.16);
      }else if(ended){
        this.down=this.hops=0;
        // Ice holds the pose, but a body that lands frozen must not thaw mid-air.
        model.springs?.touchdown();
        const left=ended.duration-ended.age,speed=Math.min(14,ended.speed/32*Math.exp(-.004*ended.age));
        if(left>50&&this.previousLift>.05){
          // A wall took the travel. The mass keeps going into it, then drops.
          const a=ended.angle+model.root.rotation.y;
          springs?.surge(Math.cos(a)*speed*.8,0,Math.sin(a)*speed*.8,.5);
          this.climb=Math.min(0,this.climb);
        }else{
          this.climb=Math.min(this.climb,-ended.speed/32*.09);
          this.lift=0;
          this.land(model,springs,kg,reduced,speed,ended.angle+model.root.rotation.y);
        }
      }
    }
    let contact=1;
    if(f){
      const t=Math.min(1,f.age/f.duration),arc=4*t*(1-t);
      const force=Math.min(1,f.speed/1850),from=this.lift;
      let roll=(reduced?.22:1.15)*arc*force;
      if(f.weaponHit){
        this.lift=gunFlightLift(t,f.speed,reduced,f.weaponHit==='lethal');
        // Survivors brace for the deck. A finisher keeps tipping into the
        // ragdoll instead of completing a flip and landing on its feet.
        if(!reduced&&f.weaponHit==='lethal'){
          const topple=.18+.82*T.MathUtils.smoothstep(f.speed,450,1250);
          roll=Math.PI*topple*t*(1.4-.4*t);
        }else if(!reduced){
          roll=1.1*force*arc*(1.5-t);
        }
      }else{
        if(!reduced&&f.speed>=970)roll=2*Math.PI*(t+.08*Math.sin(t*Math.PI));
        this.lift=arc*(reduced?.14:.68)*force;
      }
      const a=f.angle+model.root.rotation.y;
      this.axis.set(Math.sin(a),0,-Math.cos(a));
      this.turn.setFromAxisAngle(this.axis,roll);
      if(!reduced&&this.previousLift>0&&f.age<110){
        const blend=(1-f.age/110)**2;
        this.lift=T.MathUtils.lerp(this.lift,this.previousLift,blend);
        this.turn.slerp(this.previousTurn,blend);
      }
      if(dt>0)this.climb=T.MathUtils.clamp((this.lift-from)/dt,-12,12);
      const residual=Math.min(14,f.speed/32*Math.exp(-.004*f.age));
      this.exit.x=Math.cos(f.angle)*residual;this.exit.z=Math.sin(f.angle)*residual;
      if(springs&&!reduced){
        this.travel.set(Math.cos(a)*residual,this.climb*.6,Math.sin(a)*residual);
        this.travel.applyQuaternion(this.inverse.copy(this.turn).invert());
        springs.fly(this.travel.x,this.travel.y,this.travel.z,T.MathUtils.smoothstep(this.lift,0,model.height*.35));
      }
    }else{
      this.down+=dt;
      if(this.lift>0||this.climb>0){
        this.climb-=BODY_GRAVITY*dt;
        this.lift=Math.max(0,this.lift+this.climb*dt);
        if(!this.lift)this.land(model,springs,(model.bodyClass??bodyClass(model.root.name.replace('alien-',''))).kg,reduced,0,0);
      }
      // Wall contact can cut a launch short. Right the body at its own pace.
      const settle=this.down*17*this.pace,left=(1+settle)*Math.exp(-settle);
      contact=Math.min(1,left);
      this.turn.identity().slerp(this.previousTurn,left);
      if(left<.004&&!this.lift&&this.climb<=0)return false;
    }
    const pivot=model.height*.46;
    this.offset.set(0,pivot,0);
    body.position.sub(this.offset).applyQuaternion(this.turn).add(this.offset);
    body.position.y+=this.lift;
    body.quaternion.premultiply(this.turn);
    // Keep the lowest foot, claw or belly clear of the deck through flight and touchdown recovery.
    const clearance=f?1:Math.max(contact,1-T.MathUtils.smoothstep(this.down,.18/this.pace,.34/this.pace));
    if(springs)body.position.y+=springs.sunk()*clearance;
    return true;
  }

  /** Living survivors absorb their landing into a weighted crouch; no pogo hop. */
  private land(model:ActorModel,springs:ActorModel['springs'],kg:number,reduced:boolean,speed:number,a:number){
    const impact=Math.min(7,Math.max(0,-this.climb));
    this.climb=0;
    if(this.hops++||impact<.4)return;
    const compress=Math.min(2.6,impact*.42)*(reduced?.4:1);
    springs?.land(Math.cos(a)*speed*.26,-compress,Math.sin(a)*speed*.26);
    if(reduced||kg>45)return;
    springs?.scrabble(Math.min(4.5,impact*.9));
  }
}

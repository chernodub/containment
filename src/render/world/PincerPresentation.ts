import * as T from 'three';
import { PINCER_WINDOW_MS } from '../../game/waves/EncounterDirector';
import type { DepthGame } from '../../DepthGame';
import type { EnemySnapshot } from '../../game/enemies/EnemySystem';
import type { FacilityBreach } from '../../game/world/facilityLayout';
import type { ActorModel } from '../models';
import { HatchLight } from '../markers/HatchLight';
import type { GrillePose } from '../markers/RecoveryGrille';

export class PincerPresentation {
  readonly root = new T.Group();
  private readonly block = new T.BoxGeometry();
  private readonly sac = new T.SphereGeometry(.5,12,8);
  private readonly light = new HatchLight(this.root, 1024, -1);
  get warmupMeshes() { return [this.light.mesh]; }
  private readonly metal = new T.MeshStandardMaterial({color:0x535e65,metalness:.25,roughness:.72});
  private readonly shadow = new T.MeshStandardMaterial({color:0x301b22,roughness:.8});
  private readonly gates = new Map<string, FacilityBreach>();
  private readonly seams: T.Mesh[] = [];
  private readonly pinned = new WeakMap<ActorModel, number>();
  registerWarmup(register: (root: T.Object3D) => void) {
    const variants = new T.Group();
    variants.add(
      new T.Mesh(this.sac,this.metal),
      new T.Mesh(this.block,this.shadow),
    );
    register(variants);
  }

  bossPose(model: ActorModel, enemy: EnemySnapshot, game: DepthGame, unit: number) {
    const original = this.pinned.get(model);
    if (original !== undefined) {
      model.body.rotation.x = original;
      this.pinned.delete(model);
    }
    if (enemy.wallStunAngle !== undefined) {
      model.root.rotation.y = Math.PI / 2 - enemy.wallStunAngle;
      // The Gore ram folds at the shoulders in its wall take. Tilting
      // its whole body again here would push the planted hooves under.
      if (enemy.type !== 'ram') {
        this.pinned.set(model, model.body.rotation.x);
        model.body.rotation.x += .10;
      }
    }
    if (enemy.champion === 'matron' && enemy.broodRemainingMs) {
      model.setEmissionRegion?.('matron-vents', .72 + 1.8 * (1 - enemy.broodRemainingMs / 1000));
    }
    if (enemy.podStage !== 'opening') return;
    const parent = game.enemies.snapshot.enemies.find(actor => actor.champion === 'matron');
    const angle = parent ? Math.atan2(parent.y - enemy.y, parent.x - enemy.x) : 0;
    const progress = 1 - (enemy.podRemainingMs ?? 0) / 500;
    model.root.rotation.y = -angle;
    model.root.rotation.z = -.3 * progress;
    let seam = this.seams.find(mesh => !mesh.visible);
    if (!seam) {
      seam = new T.Mesh(this.block, this.shadow);
      this.root.add(seam);
      this.seams.push(seam);
    }
    seam.visible = true;
    seam.position.set(enemy.x / unit, .12, enemy.y / unit);
    seam.rotation.y = -angle;
    seam.scale.set(.20 + .08 * progress, .075, .78);
  }

  releaseActor(model: ActorModel) {
    const tilt=this.pinned.get(model);
    if(tilt!==undefined)model.body.rotation.x=tilt;
    this.pinned.delete(model);
  }

  private readonly brood = new T.Group();
  private readonly broodSac = new T.Mesh(this.sac, this.metal);
  private readonly broodSplits: T.Mesh[] = [];

  private readonly retreatFlinches = new WeakMap<ActorModel, string>();

  retreatPose(model: ActorModel, game: DepthGame, enemy: EnemySnapshot, unit: number, angle: number, stride: number, velocity: {x:number;y:number}) {
    const movement=game.escortMovement(enemy.id);
    if(movement){
      const dx=movement.to.x-enemy.x,dy=movement.to.y-enemy.y;
      if(movement.speed>0&&Math.hypot(dx,dy)>1){
        const direction=Math.atan2(dy,dx);
        velocity.x=Math.cos(direction)*movement.speed;
        velocity.y=Math.sin(direction)*movement.speed;
        return {angle:direction,stride:1};
      }
      return {angle,stride:.32};
    }
    const retreat = game.getEnemyRetreat(enemy.id);
    if (!retreat) return {angle, stride};
    const direction = Math.atan2(retreat.y - enemy.y, retreat.x - enemy.x);
    const key = `${game.roomRevision}:${enemy.id}`;
    if (retreat.flinching && this.retreatFlinches.get(model) !== key) {
      this.retreatFlinches.set(model,key);
      model.hit?.(.3,direction);
    }
    if (!retreat.flinching) {
      velocity.x = Math.cos(direction) * enemy.baseSpeed * 2.4;
      velocity.y = Math.sin(direction) * enemy.baseSpeed * 2.4;
    }
    if (!retreat.escort) return {angle: direction, stride: 1};
    // Actor poses are evaluated after the hatch pass. Append any escort
    // sparks to the same pooled geometry before the world is submitted.
    this.light.spill(enemy.x / unit, enemy.y / unit, direction, .54, 'escort');
    this.light.finish();
    return {angle: retreat.flinching ? angle : direction, stride: retreat.flinching ? 0 : 1};
  }

  private beat = '';

  constructor() {
    this.root.add(this.brood);
    this.brood.add(this.broodSac);
  }

  update(game: DepthGame, unit: number, grille: GrillePose | undefined, menu: boolean, calm = false) {
    for (const seam of this.seams) seam.visible = false;
    this.brood.visible = false;
    if (!menu) this.updateBrood(game, unit);

    this.light.frame(calm ? .57 : game.elapsed);
    const encounter = game.encounter;
    const pincer = !menu && (game.status === 'playing' || game.status === 'paused') ? encounter.pincer : undefined;
    const key = pincer ? `${game.roomRevision}:${encounter.beat}` : '';
    if (key !== this.beat) {
      this.beat = key;
      this.gates.clear();
      if (pincer) for (const {breachId} of pincer.flankers) {
        const breach = game.geometry.breaches.find(point => point.id === breachId);
        if (breach) this.gates.set(breachId, breach);
      }
    }
    if (menu) {
      this.light.finish();
      return;
    }

    const bearing = game.sealedEntryBearing;
    const closed = bearing && game.geometry.breaches.find(b => b.x === bearing.to.x && b.y === bearing.to.y);
    const reversal = closed ? undefined : game.rehearsalHatchReversal;
    const delayed = closed || reversal ? undefined : game.delayedPincerHatch;
    let special = closed ?? reversal?.breach ?? delayed?.breach;
    if (pincer) {
      for (const [id, breach] of this.gates) {
        // A locked gate overrides its own queued arrival. An active delay
        // otherwise takes over the local light without doubling its brightness.
        if (game.closedFlank === id || pincer.state === 'sealed') {
          if (special?.id === id) special = undefined;
          this.light.breach(breach, unit, 'sealed');
        } else if (special?.id !== id) {
          if (pincer.state === 'staging') {
            this.light.breach(breach, unit, 'waiting', pincer.remainingMs / PINCER_WINDOW_MS);
          } else {
            const age = (pincer.elapsedMs - PINCER_WINDOW_MS) / 650;
            if (age < 1) this.light.breach(breach, unit, 'open', 1, 1 - T.MathUtils.smoothstep(age, .32, 1));
          }
        }
      }
      if (pincer.state === 'sealed') {
        const {exitPoint, bounds} = game.geometry;
        const direction = Math.atan2(bounds.y + bounds.height / 2 - exitPoint.y, bounds.x + bounds.width / 2 - exitPoint.x);
        this.light.spill(exitPoint.x / unit, exitPoint.y / unit, direction, 1.15, 'sealed');
      }
    }

    if (special) {
      const remaining = reversal ? (reversal.remainingMs + reversal.age * 2200) / 650 : (delayed?.arrivals[0] ?? 0) / 4150;
      this.light.breach(special, unit, closed ? 'sealed' : 'waiting', remaining);
    }
    const bend = game.queuedReserveBend;
    if (bend) {
      const recoil = bend.recoilAge;
      this.light.spill(bend.x / unit, bend.y / unit, bend.angle, .515, recoil === undefined ? 'waiting' : 'sealed',
        1, recoil === undefined ? 1 : 1 - T.MathUtils.smoothstep(recoil, .5, 1.1));
    }
    if (grille && (grille.escorts ?? 2) > 0 && grille.state !== 'entered') {
      const locked = grille.state === 'closed';
      const age = game.elapsed - grille.changedAt;
      const span = 1.57 * Math.max(1, (grille.escorts ?? 2) / 2);
      const duration = grille.cut ? 3 : grille.escorts !== undefined ? 2 : 0;
      const fade = locked && duration ? 1 - T.MathUtils.smoothstep(age, duration - .65, duration) : 1;
      this.light.spill(grille.x / unit, grille.y / unit, grille.angle, span, locked ? 'sealed' : 'waiting', 1, fade);
      if (locked && !calm) this.light.latch(grille.x / unit, grille.y / unit, grille.angle, span, age);
    }
    this.light.finish();
  }

  private lastPodRoom = -1;
  private lastPods: readonly {x:number;y:number}[] = [];
  private collapsedPods: readonly {x:number;y:number}[] = [];

  private updateBrood(game: DepthGame, unit: number) {
    const interruption=game.broodInterruption;
    const enemies=game.enemies.snapshot.enemies;
    // A lethal second pod contact can start the interruption after the native
    // collection has already removed the victim. Keep its last rendered mark.
    if(this.lastPodRoom!==game.roomRevision){
      this.lastPods=[];
      this.collapsedPods=[];
      this.lastPodRoom=game.roomRevision;
    }
    const matron=enemies.find(enemy=>enemy.champion==='matron');
    if(!matron)return;
    if(!interruption){
      this.lastPods=enemies.filter(enemy=>enemy.pod);
      this.collapsedPods=[];
    }else if(!this.collapsedPods.length){
      this.collapsedPods=interruption.pods.length?interruption.pods:this.lastPods.slice(0,1);
    }
    if(!matron.broodRemainingMs&&!interruption)return;
    this.brood.visible=true;
    const remaining=interruption?.remainingMs??0;
    this.broodSac.visible=false;
    for(const pod of this.broodSplits)pod.visible=false;
    const wither = Math.min(1, remaining / 1500);
    this.collapsedPods.forEach((point,index)=>{
      const reuseSac=!interruption?.pods.length;
      const pod=reuseSac?this.broodSac:this.broodSplits[index]??new T.Mesh(this.sac,this.metal);
      if(!reuseSac&&!this.broodSplits[index]){
        this.broodSplits.push(pod);
        this.brood.add(pod);
      }
      pod.visible=true;
      const fold = T.MathUtils.smoothstep(1800-remaining, index===0 ? 0 : 120, 650);
      const dx=matron.x-point.x, dz=matron.y-point.y;
      const pull=fold*Math.min(.72,64/Math.max(1,Math.hypot(dx,dz)));
      pod.position.set((point.x+dx*pull)/unit,.36*wither,(point.y+dz*pull)/unit);
      pod.rotation.set(0,-Math.atan2(dz,dx),0);
      pod.scale.set((1.28+.58*fold)*wither,(1.65-1.36*fold)*wither,1.1*wither);
      pod.material=this.metal;
    });
  }

  dispose() {
    this.root.removeFromParent();
    this.light.dispose();
    for (const resource of [this.block, this.sac, this.metal, this.shadow]) resource.dispose();
  }
}

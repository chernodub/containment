import {RecoveryGrille, type GrillePose} from './RecoveryGrille';
import * as T from 'three';
import type {DepthGame} from '../../DepthGame';

import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { DeckCurrent } from './DeckCurrent';
import { FACING } from './HatchLight';
import { BRASS, JADE, RIME } from './LiveBrush';
import { hash2 } from '../vfx/core/VfxMotion';

// The copper shoes mark the first protected step along the route.
// The actual far bank has a separate contact radius farther down the deck.
function coveredBankHead(){
 const parts:T.BufferGeometry[]=[];
 const colors:number[]=[];
 function part(shape:T.BufferGeometry,tint:number){
  const geometry=shape.toNonIndexed();shape.dispose();
  parts.push(geometry);
  const color=new T.Color(tint);
  for(let i=0;i<geometry.attributes.position.count;i++)colors.push(color.r,color.g,color.b);
 }
 part(new T.CircleGeometry(.48,6).rotateX(-Math.PI/2),0x8debff);
 for(const side of [-1,1]){
  part(new T.BoxGeometry(.24,.07,1.5).translate(side*.81,.01,0),0x515d62);
  part(new T.BoxGeometry(.12,.08,1.27).translate(side*.81,.065,0),0x9b866a);
  for(const z of [-.53,0,.53])part(new T.BoxGeometry(.31,.11,.14).translate(side*.81,.09,z),0x808c87);
 }
 const head=mergeGeometries(parts)!;
 parts.forEach(g=>g.dispose());head.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 return head;
}

export type StoryHoldGrace = {id:string;x:number;y:number;ms:number;remainingMs:number;durationMs:number;radius?:number;chargeDurationMs?:number};

export class FloorChoiceMarkers {
 readonly root=new T.Group();
 readonly recovery=new RecoveryGrille();

 private readonly current = new DeckCurrent(this.root, 1152, -2);
 get warmupMeshes() { return [this.current.mesh, ...this.recovery.warmupMeshes]; }
 private graceCharge = 0;
 private graceRoom = -1;
 private graceX = 0;
 private graceZ = 0;
 private graceRadius = 0;

 private hold(grace: StoryHoldGrace | undefined, choices: DepthGame['floorControls'],
   unit: number, dt: number, room: number, time: number) {
   if (room !== this.graceRoom) {
     this.graceRoom = room;
     this.graceCharge = 0;
   }
   const pad = grace && (grace.radius !== undefined ? { ...grace, radius: grace.radius } :
     choices.find(choice => choice.kind === 'gate' && choice.id === grace.id));
   if (grace && pad) {
     this.graceCharge = Math.min(1, grace.ms / (grace.chargeDurationMs ?? 950));
     this.graceX = pad.x / unit;
     this.graceZ = pad.y / unit;
     this.graceRadius = pad.radius / unit;
     const clock = Math.PI * (1 - Math.min(1, grace.remainingMs / grace.durationMs));
     this.current.glints(BRASS, this.graceX, this.graceZ, this.graceRadius * 1.21, clock, .44, time, 1);
   } else this.graceCharge = Math.max(0, this.graceCharge - dt * 2.4);
   if (this.graceCharge > 0) {
     this.current.trace(JADE, this.graceX, this.graceZ, this.graceRadius * 1.05, .081, 1,
       time, 0, Math.PI * 2 * this.graceCharge, 'hold');
   }
 }
 private readonly coverGlyphGeometry=coveredBankHead();
 private readonly bankMaterial=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.72,toneMapped:false,depthWrite:false});
 private readonly coverGlyph=new T.Mesh(this.coverGlyphGeometry,this.bankMaterial);
 private reserve?:{x:number;y:number;life:number;entry?:string;angle?:number};
 closeReserve(x:number,y:number,entry?:string,angle?:number){this.reserve={x,y,life:3,entry,angle};}
 resetRoom() {
   this.reserve = undefined;
   this.graceCharge = 0;
   this.coverGlyph.visible = this.current.mesh.visible = false;
 }
 updateHatches(game: DepthGame, unit: number, dt: number, menu: boolean, lowGuard = false) {
   const reserve = this.reserve;
   const [source, entry] = this.recovery.seals;
   source.visible = entry.visible = false;
   let pose: GrillePose | undefined = menu ? undefined : game.recoveryGrille ?? game.encounterHatch;
   if (reserve && !menu) {
     reserve.life = Math.max(0, reserve.life - dt);
     const age = 3 - reserve.life;
     if (reserve.angle !== undefined) {
       // Guardian cuts close the already deployed shutter at its live bearing.
       if (!pose && reserve.life > 0) pose = { x: reserve.x, y: reserve.y, angle: reserve.angle,
         changedAt: game.elapsed - age, state: 'closed', cut: true };
     } else {
       const breaches = game.geometry.breaches;
       const closed = reserve.entry && breaches.find(point => point.id === reserve.entry);
       const rise = T.MathUtils.smoothstep(age, 0, .19);
       if (closed) {
         entry.visible = true;
         entry.position.set(closed.x / unit, -.57 * (1 - rise), closed.y / unit);
         entry.rotation.y = -FACING[closed.facing];
       }
       if (reserve.life > 0 && (!closed || closed.x !== reserve.x || closed.y !== reserve.y)) {
         const hatch = breaches.find(point => point.x === reserve.x && point.y === reserve.y);
         const lift = rise * T.MathUtils.smoothstep(reserve.life, 0, .24);
         source.visible = true;
         source.position.set(reserve.x / unit, -.57 * (1 - lift), reserve.y / unit);
         source.rotation.y = hatch ? -FACING[hatch.facing] : 0;
       }
     }
     if (reserve.life <= 0 && !reserve.entry) this.reserve = undefined;
   }
   this.recovery.update(pose, game.elapsed, lowGuard, game.geometry);
   return pose;
 }
 constructor(){
  for (const seal of this.recovery.seals) seal.scale.z = .5;
  this.root.add(this.recovery.frame,...this.recovery.seals);
  this.coverGlyph.visible = false;
  this.root.add(this.coverGlyph);
 }
 update(choices: DepthGame['floorControls'], breaches: DepthGame['geometry']['breaches'], unit: number,
   covered: DepthGame['relayShelter'] | undefined, grace: StoryHoldGrace | undefined,
   dt: number, room: number, time: number) {
   this.coverGlyph.visible = !!covered;
   if (covered) this.coverGlyph.position.set(covered.x / unit, .055, covered.y / unit);
   this.current.begin();
   for (const choice of choices) {
     const x = choice.x / unit, z = choice.y / unit;
     const localTime = time + hash2(x, z) * 3.7;
     // Only the non-interactive reserve light breathes. The native countdown
     // wraps each second, so use the continuous (or reduced-motion) deck clock.
     const r = (choice.kind === 'reserve' ? 38 + 3 * Math.sin(time * Math.PI * 2) : choice.radius) / unit;
     const failed = choice.kind === 'failed-bank';
     const ink = choice.kind === 'bank' && choice.id !== '0' ? RIME : BRASS;
     this.current.trace(ink, x, z, r, .058, failed ? .32 : .63, localTime);
     if (failed) continue;
     const breach = choice.kind === 'gate' && breaches.find(point => point.id === choice.id);
     const angle = breach ? Math.atan2(breach.y - choice.y, breach.x - choice.x) : localTime * .76;
     this.current.glints(ink, x, z, r, angle, 1.91, localTime, .92);
     if (breach) this.current.gate(x, z, r, angle, localTime);
   }
   this.hold(grace, choices, unit, dt, room, time);
   this.current.finish();
 }

 dispose() {
   this.recovery.dispose();
   this.current.dispose();
   this.root.removeFromParent();
   this.coverGlyphGeometry.dispose();
   this.bankMaterial.dispose();
 }
}

import * as T from 'three';
import type { CampaignFrame } from '../../game/campaign/Meridian';
import { AI, MARA, RIFLE, type Shot } from '../../game/campaign/screenplay';
import type { ActorModel } from '../models';
import { grabCrank } from './LiftDrive';

const smooth = T.MathUtils.smoothstep;
const radians = T.MathUtils.degToRad;
const landing: Shot = {x: 530, y: 534, height: 1.18, width: 9.2, tilt: 43};
const row: Shot = {...MARA, width: 7.3};
const contacts: Shot = {x: 439, y: 249, height: .51, width: 26.4, tilt: 60, yaw: -8, push: -.18};

/** Temporary lenses cut in only on a safe deck. Re-establish the untouched
 * combat projection before planning the next frame, including on a retry. */
export class StoryCamera {
  private focus = new T.Vector3();
  private rack = new T.Vector3();
  private local = new T.Quaternion();
  private flat = new T.Quaternion().setFromEuler(new T.Euler(0, 1.2, 1.55, 'YXZ'));
  private near?: number;
  private hadScene = false;
  private grip = new T.Vector3(RIFLE.x/32,.255,RIFLE.y/32);
  private switch = new T.Vector3();
  private lastLook = {x: 0, y: 0, height: 1.32, width: 4.65, yaw: 0, tilt: 30, push: .35};

  resetLens(camera: T.Camera & {near:number;updateProjectionMatrix():void}, player: ActorModel) {
    if (this.near !== undefined) {
      camera.near = this.near;
      this.near = undefined;
      camera.updateProjectionMatrix();
    }
    if (this.hadScene) {
      player.root.rotation.x = 0;
      player.setAimPitch?.(0);
      if (player.weapon) player.weapon.visible = true;
      this.hadScene = false;
    }
  }

  pose(frame: CampaignFrame, player: ActorModel, reduced: boolean) {
    this.hadScene = true;
    const {beat, seconds} = frame;
    const r = player.root;
    if (beat === 'home-address' || beat === 'cargo-lin' || beat === 'pulse-pair' || beat === 'pulse-ready' ||
        beat === 'key-insert' || beat === 'key-decide' || beat === 'key-turn' ||
        beat === 'key-commit' && seconds < 1.06) {
      // These inserts look through the operator's eyes. Keep the address,
      // heart traces and key visible from any approach to the prop.
      r.visible = false;
      return;
    }
    if (beat === 'core-lock' || beat === 'core-last') {
      // A last attempt at the suit radio. Use the actual stop and heading
      // from the fight. Don't relocate the marine for the close-up.
      this.lastLook.x = r.position.x * 32;
      this.lastLook.y = r.position.z * 32;
      this.lastLook.yaw = T.MathUtils.radToDeg(r.rotation.y) + 27;
      const age = reduced || beat === 'core-last' ? 3.1 : seconds;
      const reach = smooth(age,.25,1.21);
      const settle = smooth(age,2.18,3.1);
      this.switch.set(.094+.19*settle,1.76-.83*settle,.05+.08*settle).applyQuaternion(r.quaternion).add(r.position);
      player.scenePose?.(0,0,.28*reach-.45*settle,undefined,this.switch,reach);
      return;
    }
    const lifting = beat === 'armed';
    const empty = frame.unarmed ? 1 : lifting ? 1 - smooth(seconds, .6, 1.16) : 0;
    const contact = frame.current?.reach;
    const crank = beat === 'shaft-lift';
    const press = crank ? smooth(seconds, .04, .42) * (1 - smooth(seconds, 1.8, 2.27)) :
      contact ? smooth(seconds, .12, .63) * (1 - smooth(seconds, .77, 1.15)) : 0;
    if (contact) this.switch.set(contact.x / 32, contact.height ?? 1, contact.y / 32);
    if (crank) grabCrank(this.switch, seconds, reduced);
    const bend = lifting ? smooth(seconds, .16, .55) * (1 - smooth(seconds, .63, 1.18))
      : press * T.MathUtils.clamp((1.7-this.switch.y)*.65,.17,.9);
    const listen = frame.line?.[0] === AI ? smooth(seconds, 0, .6) * (.18 + .12 * Math.sin(seconds*1.6)) : 0;
    const lower = frame.stage === 'after' || frame.stage === 'authorization' ?
      (reduced ? 1 : smooth(frame.time, .16, .95)) : 0;
    player.scenePose?.(empty, bend, reduced ? 0 : listen, lifting ? this.grip : undefined, this.switch, press, lower);
    if (frame.opening) {
      r.visible = beat !== 'sealed' && beat !== 'cracked' && (beat !== 'opening' || seconds >= 1.12);
      if (!r.visible) return;
      if (beat === 'opening' || beat === 'thaw') {
        // The hoist tilts its passenger down over the kerb. Feet touch the
        // wet mat first, then the back straightens under the weight of the pack.
        const t = reduced ? 2 : beat === 'opening' ? seconds - 1.12 : seconds + .53;
        const up = smooth(t, 0, .54), down = smooth(t, .35, 1.14);
        r.rotation.y = .32 * smooth(t, .9, 1.65);
        r.rotation.x = -.87 * (1 - up) + .35 * Math.sin(smooth(t, .65, 1.54) * Math.PI);
        r.position.z -= (1 - smooth(t, .04, 1.2)) * 2.45;
        r.position.y = .76 * (1 - down) + .23 * Math.sin(smooth(t, 0, .82) * Math.PI);
        r.updateMatrixWorld(true);
      }
    }
  }

  /** Reuse the issued gun and its real hand socket. No dummy weapon or
   * replacement inventory. The authored pose solver reattaches it every frame. */
  weapon(frame: CampaignFrame, player: ActorModel) {
    const gun = player.weapon;
    if (!gun || (!frame.unarmed && frame.beat !== 'armed')) return;
    const lifted = frame.beat === 'armed' ? smooth(frame.seconds, .58, .91) : 0;
    gun.visible = ['thaw', 'meridian', 'rifle', 'armed'].includes(frame.beat);
    if (!gun.visible || lifted === 1) return;
    this.rack.set(RIFLE.x / 32, .235, RIFLE.y / 32);
    player.root.worldToLocal(this.rack);
    player.root.getWorldQuaternion(this.local).invert().multiply(this.flat);
    gun.position.lerp(this.rack, 1 - lifted);
    gun.quaternion.slerp(this.local, 1 - lifted);
    gun.updateMatrixWorld(true);
  }

  apply(camera: T.PerspectiveCamera|T.OrthographicCamera, frame: CampaignFrame, reduced: boolean) {
    if (!(camera instanceof T.PerspectiveCamera)) return;
    const {beat, seconds} = frame;
    const pod = beat === 'sealed' || beat === 'cracked' || (beat === 'opening' && seconds < 1.12);
    if (pod) {
      const breathing = reduced ? 0 : .013 * Math.sin(frame.time * 2.08);
      const raise = !reduced && beat === 'opening' ? smooth(seconds, .7, 1.14) : 0;
      this.near = camera.near;
      camera.near = .055;
      camera.zoom = .37;
      camera.up.set(0, .58, -.81);
      camera.position.set(16.56, 2.21 + breathing + .095 * raise, 14.24 + .14 * raise);
      camera.lookAt(16.56, 4.35, 14.15 + breathing + .14 * raise);
    } else {
      const shot = beat === 'core-lock' ? this.lastLook : beat === 'opening' ? landing :
        beat === 'vault-restart' && seconds >= 2.17 ? row :
        beat === 'key-commit' && seconds >= 1.06 ? contacts : frame.current?.shot;
      if (!shot) return;
      const drop = beat === 'thaw' && !reduced ? 1 - smooth(seconds, 0, .8) : 0;
      this.place(camera, shot, reduced ? 0 : seconds, drop);
      if (shot === this.lastLook) {
        this.near = camera.near;
        // Cut away any bulkhead between the final firing position and us.
        camera.near = Math.max(.055,camera.position.distanceTo(this.focus)-1.36);
      }
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  private place(camera:T.PerspectiveCamera, shot: Shot, seconds: number, drop: number) {
    const pitch = radians(shot.tilt ?? 48), pan = radians(shot.yaw ?? 0);
    const width = shot.width * (1 - (shot.push ?? 0) * smooth(seconds, 0, 6));
    const distance = width / (2 * Math.tan(radians(camera.fov / 2)) * Math.min(camera.aspect, 1.85));
    const away = distance * Math.cos(pitch);
    this.focus.set(shot.x / 32, shot.height ?? 1, T.MathUtils.lerp(shot.y,landing.y,drop) / 32);
    camera.zoom = 1;
    camera.position.set(away*Math.sin(pan), distance*Math.sin(pitch), away*Math.cos(pan)).add(this.focus);
    camera.lookAt(this.focus);
  }
}

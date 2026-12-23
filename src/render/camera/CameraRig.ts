import * as T from 'three';

/** Shared deck framing tilt. Keep room clamping and safety correction in sync. */
export const CAMERA_OFFSET_Y = 26;
export const CAMERA_OFFSET_Z = 19;
export const CAMERA_DISTANCE = Math.hypot(CAMERA_OFFSET_Y, CAMERA_OFFSET_Z);

const RECOIL_OMEGA = 34;
const RECOIL_ZETA = 0.65;
const RECOIL_CAP = 0.28;
const IMPACT_OMEGA = 30;
const IMPACT_ZETA = 0.62;
const IMPACT_CAP = 0.26;
const COMBINED_OFFSET_CAP = 0.28;
const ROLL_OMEGA = 28;
const ROLL_ZETA = 0.7;
const MAX_ROLL_RAD = T.MathUtils.degToRad(0.45);
const MAX_ZOOM_OUT = 0.055;
const MAX_ZOOM_IN = 0.026;
const POST_KICK_MAX_UV = 0.0035;
const POST_KICK_SCALE = POST_KICK_MAX_UV / COMBINED_OFFSET_CAP;

/** Peak-displacement weapon kick magnitudes (world meters, pre-screenShake). */
const WEAPON_KICK_METERS: Readonly<Record<string, number>> = {
  rifle: 0.032,
  pistol: 0.06,
  shotgun: 0.16,
  plasma: 0.075,
  rocket: 0.24,
};

/** Exact analytic step for a slightly-underdamped 1D harmonic oscillator (0 < zeta < 1). */
function stepUnderdamped(x0: number, v0: number, omega: number, zeta: number, dt: number): [number, number] {
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  const env = Math.exp(-zeta * omega * dt);
  const c = Math.cos(wd * dt);
  const s = Math.sin(wd * dt);
  const a = (v0 + zeta * omega * x0) / wd;
  return [
    env * (x0 * c + a * s),
    env * ((a * wd - zeta * omega * x0) * c - (x0 * wd + zeta * omega * a) * s),
  ];
}

/** Velocity-impulse gain that drives an underdamped spring to the target peak magnitude. */
function peakVelocityGain(omega: number, zeta: number): number {
  const s = Math.sqrt(1 - zeta * zeta);
  const peakFactor = Math.exp((-zeta * Math.atan2(s, zeta)) / s);
  return omega / peakFactor;
}
const RECOIL_VEL_GAIN = peakVelocityGain(RECOIL_OMEGA, RECOIL_ZETA);
const IMPACT_VEL_GAIN = peakVelocityGain(IMPACT_OMEGA, IMPACT_ZETA);

/** Render-only camera response. No clock reads, randomness or gameplay decisions. */
export class CameraRig {
  readonly focus = new T.Vector3();
  private aimOffset = new T.Vector2();
  private zoom = 1;
  private zoomVelocity = 0;
  private zoomReady = false;

  get currentZoom(): number { return this.zoom; }
  get currentAimOffset(): Readonly<{ x: number; y: number }> { return this.aimOffset; }
  get currentRoll(): number { return this.rollPos; }

  private velocity = new T.Vector2();
  private shake = new T.Vector2();
  private recoilPos = new T.Vector2();
  private recoilVel = new T.Vector2();
  private impactPos = new T.Vector2();
  private impactVel = new T.Vector2();
  private rollPos = 0;
  private rollVel = 0;
  private clampedResidual = new T.Vector2();
  private readonly postKickScratch = new T.Vector2();
  private trauma = 0;
  private zoomImpulse = 0;
  private zoomLife = 0;
  private zoomDuration = 0;
  private time = 0;
  private dipAmount = 0;
  private dipAge = Infinity;
  private ready = false;

  /** Snap on room transitions so a previous room never drags the camera. */
  reset(x: number, z: number, zoom?: number) {
    this.focus.set(x, 0, z);
    this.velocity.set(0, 0);
    this.shake.set(0, 0);
    this.recoilPos.set(0, 0);
    this.recoilVel.set(0, 0);
    this.impactPos.set(0, 0);
    this.impactVel.set(0, 0);
    this.clampedResidual.set(0, 0);
    this.postKickScratch.set(0, 0);
    this.rollPos = this.rollVel = 0;
    this.trauma = this.zoomImpulse = this.zoomLife = this.zoomDuration = this.time = 0;
    this.aimOffset.set(0, 0);
    this.dipAge = Infinity;
    this.zoomVelocity = 0;
    this.zoomReady = zoom !== undefined && Number.isFinite(zoom) && zoom > 0;
    if (this.zoomReady && zoom !== undefined) this.zoom = zoom;
    this.ready = true;
  }

  /** Add bounded trauma; squared amplitude keeps small shots quiet. */
  addTrauma(amount: number) {
    this.trauma = T.MathUtils.clamp(this.trauma + Math.max(0, amount), 0, 1);
  }

  setRumbleFloor(amount: number) { this.trauma = Math.max(this.trauma, T.MathUtils.clamp(amount, 0, 1)); }

  /** Add a bounded micro-roll impulse (radians, clamped to ±0.45°). */
  addRoll(radians: number): void {
    if (!Number.isFinite(radians) || radians === 0) return;
    this.rollVel = T.MathUtils.clamp(this.rollVel + radians * 38, -MAX_ROLL_RAD * 50, MAX_ROLL_RAD * 50);
  }

  /** Directional recoil impulse driven into a slightly-underdamped 2D spring. */
  kick(angle: number, amount: number, roll = 0) {
    const mag = T.MathUtils.clamp(Math.max(0, amount) * 1.45, 0, RECOIL_CAP);
    this.injectRecoil(angle, mag, roll);
  }

  /** Crisp per-weapon recoil kick (rifle 0.032m, pistol 0.06m, shotgun 0.16m, plasma 0.075m, rocket 0.24m). */
  weaponKick(angle: number, weapon?: string, strength = 1, roll?: number): void {
    const base = (weapon ? WEAPON_KICK_METERS[weapon] : undefined) ?? 0.06;
    const mag = T.MathUtils.clamp(base * Math.max(0, strength), 0, RECOIL_CAP);
    const heavyRoll = roll !== undefined
      ? roll
      : weapon === 'shotgun' || weapon === 'rocket'
        ? Math.sin(angle) * (weapon === 'rocket' ? 0.0042 : 0.0024) * Math.max(0, strength)
        : 0;
    this.injectRecoil(angle, mag, heavyRoll);
  }

  /** Directional world-space impact spring (blasts, boss slams, heavy player hurt). */
  impactImpulse(angle: number, amount: number, roll = 0): void {
    const mag = T.MathUtils.clamp(Math.max(0, amount), 0, IMPACT_CAP);
    if (mag <= 0) return;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const head = Math.max(0.25, 1 - this.impactPos.length() / IMPACT_CAP);
    this.impactPos.x += dx * mag * 0.28 * head;
    this.impactPos.y += dz * mag * 0.28 * head;
    this.impactVel.x += dx * mag * IMPACT_VEL_GAIN * 0.78 * head;
    this.impactVel.y += dz * mag * IMPACT_VEL_GAIN * 0.78 * head;
    this.impactPos.clampLength(0, IMPACT_CAP);
    if (roll !== 0) this.addRoll(roll);
  }

  private injectRecoil(angle: number, mag: number, roll: number): void {
    if (mag <= 0) return;
    const dx = -Math.cos(angle);
    const dz = -Math.sin(angle);
    // Gentle saturation prevents rapid automatic fire from pinning at the cap.
    const head = Math.max(0.22, 1 - this.recoilPos.length() / RECOIL_CAP);
    this.recoilPos.x += dx * mag * 0.30 * head;
    this.recoilPos.y += dz * mag * 0.30 * head;
    this.recoilVel.x += dx * mag * RECOIL_VEL_GAIN * 0.75 * head;
    this.recoilVel.y += dz * mag * RECOIL_VEL_GAIN * 0.75 * head;
    this.recoilPos.clampLength(0, RECOIL_CAP);
    if (roll !== 0) this.addRoll(roll);
  }

  /** Record world-space impulse lost to RoomCombatFraming clamping for UV micro-kick fallback. */
  setClampedImpulse(lostX: number, lostZ: number): void {
    this.clampedResidual.set(
      Number.isFinite(lostX) ? lostX : 0,
      Number.isFinite(lostZ) ? lostZ : 0,
    );
  }

  /** One heavy body meets the deck: drop, then ease back. Never oscillates or stacks. */
  dip(amount: number) {
    const next = T.MathUtils.clamp(amount, 0, .12);
    if (next <= this.currentDip()) return;
    this.dipAmount = next;
    this.dipAge = 0;
  }

  private currentDip() {
    if (this.dipAge >= .24) return 0;
    const t = this.dipAge < .035 ? this.dipAge / .035 : 1 - (this.dipAge - .035) / .205;
    return this.dipAmount * t * t * (3 - 2 * t);
  }

  /** Bi-directional zoom punch: positive zooms OUT (blasts/slams), negative zooms IN (crits/executes). */
  punch(amount: number, ms: number, mode?: 'out' | 'in') {
    const duration = T.MathUtils.clamp(ms / 1000, 0, 1);
    if (duration === 0 || !Number.isFinite(amount) || amount === 0) return;
    const zoomIn = mode === 'in' || (mode === undefined && amount < 0);
    const signed = zoomIn
      ? -T.MathUtils.clamp(Math.abs(amount), 0, MAX_ZOOM_IN)
      : T.MathUtils.clamp(Math.abs(amount), 0, MAX_ZOOM_OUT);
    const cur = this.currentPunch();
    // Strongest impulse wins without cancelling a bigger opposing explosion.
    if (Math.abs(signed) >= Math.abs(cur) || this.zoomLife <= 0) {
      this.zoomImpulse = signed;
      this.zoomLife = this.zoomDuration = duration;
    } else {
      this.zoomLife = Math.max(this.zoomLife, duration * 0.5);
    }
  }

  /** Precision crit / armor break / execute zoom-in pulse (+1.5% to +2.6%). */
  punchIn(amount = 0.02, ms = 140): void {
    this.punch(T.MathUtils.clamp(Math.abs(amount), 0.015, MAX_ZOOM_IN), ms, 'in');
  }

  updateAimOffset(dt: number, targetX: number, targetZ: number, reducedMotion: boolean): void {
    if (reducedMotion) {
      this.aimOffset.set(0, 0);
      return;
    }
    const step = Math.min(.05, Math.max(0, dt));
    if (step === 0) return;
    const alpha = 1 - Math.exp(-7 * step);
    this.aimOffset.x += (targetX - this.aimOffset.x) * alpha;
    this.aimOffset.y += (targetZ - this.aimOffset.y) * alpha;
  }

  reconcileFocus(dx: number, dz: number): void {
    this.focus.x += dx;
    this.focus.z += dz;
    if (dx !== 0 && Math.sign(this.velocity.x) !== Math.sign(dx)) this.velocity.x = 0;
    if (dz !== 0 && Math.sign(this.velocity.y) !== Math.sign(dz)) this.velocity.y = 0;
  }

  /** Critically damped follow spring + underdamped recoil/impact/roll springs. */
  update(dt: number, x: number, z: number, strength: number, reducedMotion: boolean, targetZoom?: number, smallX = false, smallZ = false) {
    if (!this.ready) this.reset(x, z, targetZoom);
    const validZoom = targetZoom !== undefined && Number.isFinite(targetZoom) && targetZoom > 0;
    if (validZoom && !this.zoomReady) {
      this.zoom = targetZoom;
      this.zoomVelocity = 0;
      this.zoomReady = true;
    }
    // Settings can change while paused. Clear all residual impulses before the
    // zero-delta return so enabling motion later cannot replay a hidden hit.
    if (reducedMotion || strength <= 0) {
      this.trauma = this.zoomImpulse = this.zoomLife = this.zoomDuration = 0;
      this.shake.set(0, 0);
      this.recoilPos.set(0, 0);
      this.recoilVel.set(0, 0);
      this.impactPos.set(0, 0);
      this.impactVel.set(0, 0);
      this.clampedResidual.set(0, 0);
      this.rollPos = this.rollVel = 0;
      this.dipAge = Infinity;
    }
    dt = Math.min(.05, Math.max(0, dt));
    if (dt === 0) return;
    this.time += dt;
    this.dipAge += dt;
    const omega = reducedMotion ? 11 : 14, decay = Math.exp(-omega * dt);
    const dx = this.focus.x - x, dz = this.focus.z - z;
    const tx = (this.velocity.x + omega * dx) * dt;
    const tz = (this.velocity.y + omega * dz) * dt;
    this.focus.x = x + (dx + tx) * decay;
    this.focus.z = z + (dz + tz) * decay;
    this.velocity.set((this.velocity.x - omega * tx) * decay, (this.velocity.y - omega * tz) * decay);
    if (smallX && Math.abs(this.focus.x - x) < .002) {
      this.focus.x = x;
      this.velocity.x = 0;
    }
    if (smallZ && Math.abs(this.focus.z - z) < .002) {
      this.focus.z = z;
      this.velocity.y = 0;
    }
    if (validZoom) {
      const zOmega = reducedMotion ? 6 : 8;
      const zDecay = Math.exp(-zOmega * dt);
      const delta = this.zoom - targetZoom;
      const term = (this.zoomVelocity + zOmega * delta) * dt;
      this.zoom = targetZoom + (delta + term) * zDecay;
      this.zoomVelocity = (this.zoomVelocity - zOmega * term) * zDecay;
    }
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const [rx, rvx] = stepUnderdamped(this.recoilPos.x, this.recoilVel.x, RECOIL_OMEGA, RECOIL_ZETA, dt);
    const [rz, rvz] = stepUnderdamped(this.recoilPos.y, this.recoilVel.y, RECOIL_OMEGA, RECOIL_ZETA, dt);
    this.recoilPos.set(rx, rz);
    this.recoilVel.set(rvx, rvz);
    if (Math.hypot(rx, rz) < 1e-4 && Math.hypot(rvx, rvz) < 1e-3) {
      this.recoilPos.set(0, 0);
      this.recoilVel.set(0, 0);
    }
    const [ix, ivx] = stepUnderdamped(this.impactPos.x, this.impactVel.x, IMPACT_OMEGA, IMPACT_ZETA, dt);
    const [iz, ivz] = stepUnderdamped(this.impactPos.y, this.impactVel.y, IMPACT_OMEGA, IMPACT_ZETA, dt);
    this.impactPos.set(ix, iz);
    this.impactVel.set(ivx, ivz);
    if (Math.hypot(ix, iz) < 1e-4 && Math.hypot(ivx, ivz) < 1e-3) {
      this.impactPos.set(0, 0);
      this.impactVel.set(0, 0);
    }
    const [roll, rollV] = stepUnderdamped(this.rollPos, this.rollVel, ROLL_OMEGA, ROLL_ZETA, dt);
    this.rollPos = T.MathUtils.clamp(roll, -MAX_ROLL_RAD, MAX_ROLL_RAD);
    this.rollVel = Math.abs(roll) < 1e-5 && Math.abs(rollV) < 1e-4 ? 0 : rollV;
    this.zoomLife = Math.max(0, this.zoomLife - dt);
    // Layered low-frequency deterministic trauma tremor (zero Math.random()).
    const t = this.time;
    const amplitude = this.trauma * this.trauma * 0.20;
    const tremorX = 0.52 * Math.sin(t * 19.3 + 0.4) + 0.31 * Math.sin(t * 29.7 + 1.9) + 0.17 * Math.sin(t * 43.1 + 3.7);
    const tremorZ = 0.50 * Math.sin(t * 23.1 + 1.1) + 0.32 * Math.sin(t * 33.9 + 2.6) + 0.18 * Math.sin(t * 47.3 + 4.9);
    this.shake.set(tremorX * amplitude, tremorZ * amplitude * 0.78);
    // Decay clamped fallback residual smoothly in case caller does not refresh every frame.
    this.clampedResidual.multiplyScalar(Math.exp(-dt * 24));
  }

  private currentPunch() {
    if (this.zoomDuration <= 0 || this.zoomLife <= 0) return 0;
    const progress = 1 - this.zoomLife / this.zoomDuration;
    // Fast attack over first 18%, smooth cubic ease-out release.
    const env = progress < 0.18
      ? Math.sin((progress / 0.18) * (Math.PI * 0.5))
      : Math.pow(1 - (progress - 0.18) / 0.82, 2.2);
    return this.zoomImpulse * env;
  }

  applyClean(camera: T.OrthographicCamera | T.PerspectiveCamera, baseZoom: number, viewHeight: number): void {
    const distance = camera instanceof T.PerspectiveCamera
      ? viewHeight / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) : CAMERA_DISTANCE;
    camera.up.set(0, 1, 0);
    camera.position.set(this.focus.x, CAMERA_OFFSET_Y / CAMERA_DISTANCE * distance,
      this.focus.z + CAMERA_OFFSET_Z / CAMERA_DISTANCE * distance);
    camera.lookAt(this.focus.x, 0, this.focus.z);
    if (camera.zoom !== baseZoom) {
      camera.zoom = baseZoom;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  getImpulseOffset(strength: number, out: T.Vector2): T.Vector2 {
    const scale = T.MathUtils.clamp(strength, 0, 1);
    const ox = this.shake.x + this.recoilPos.x + this.impactPos.x;
    const oz = this.shake.y + this.recoilPos.y + this.impactPos.y + this.currentDip();
    out.set(ox, oz).clampLength(0, COMBINED_OFFSET_CAP).multiplyScalar(scale);
    return out;
  }

  /** Screen-space UV micro-kick fallback ([-0.0035, 0.0035]) when room framing clamps world impulse. */
  getPostKick(strength: number, out: T.Vector2 = this.postKickScratch): T.Vector2 {
    const scale = T.MathUtils.clamp(strength, 0, 1);
    if (scale <= 0) return out.set(0, 0);
    const hasResidual = this.clampedResidual.lengthSq() > 1e-8;
    const wx = hasResidual ? this.clampedResidual.x : this.recoilPos.x + this.impactPos.x + this.shake.x * 0.5;
    const wz = hasResidual ? this.clampedResidual.y : this.recoilPos.y + this.impactPos.y + this.shake.y * 0.5;
    // +world X maps right (+u), +world Z maps down (-v).
    out.set(wx * POST_KICK_SCALE * scale, -wz * POST_KICK_SCALE * scale);
    return out.clampLength(0, POST_KICK_MAX_UV);
  }

  /** Convenience snapshot of the current UV micro-kick (read-only). */
  get postKick(): Readonly<{ x: number; y: number }> {
    return this.getPostKick(1, this.postKickScratch);
  }

  getPunchScale(strength: number): number {
    const scale = T.MathUtils.clamp(strength, 0, 1);
    return 1 - this.currentPunch() * scale;
  }

  /** Apply motion including bounded micro-roll; mouse projection uses the same rendered camera. */
  apply(camera: T.OrthographicCamera | T.PerspectiveCamera, baseZoom: number, viewHeight: number, strength = 1, zoomFloor = 0) {
    const scale = T.MathUtils.clamp(strength, 0, 1);
    const ox = this.shake.x + this.recoilPos.x + this.impactPos.x;
    const oz = this.shake.y + this.recoilPos.y + this.impactPos.y + this.currentDip();
    const clampedLen = Math.hypot(ox, oz);
    const k = clampedLen > COMBINED_OFFSET_CAP ? COMBINED_OFFSET_CAP / clampedLen : 1;
    const x = this.focus.x + ox * k * scale;
    const z = this.focus.z + oz * k * scale;
    const distance = camera instanceof T.PerspectiveCamera
      ? viewHeight / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) : CAMERA_DISTANCE;
    const roll = T.MathUtils.clamp(this.rollPos * scale, -MAX_ROLL_RAD, MAX_ROLL_RAD);
    if (Math.abs(roll) > 1e-5) camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    else camera.up.set(0, 1, 0);
    camera.position.set(x, CAMERA_OFFSET_Y / CAMERA_DISTANCE * distance, z + CAMERA_OFFSET_Z / CAMERA_DISTANCE * distance);
    camera.lookAt(x, 0, z);
    const zoom = Math.max(zoomFloor, baseZoom * (1 - this.currentPunch() * scale));
    if (camera.zoom !== zoom) { camera.zoom = zoom; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }
}

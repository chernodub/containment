import * as T from 'three';
import type { DepthGame } from '../../DepthGame';
import { RETURN_PAD, STATION_LINK_TUNING } from '../../game/roguelike/stations';
import { DECK_Y_ZONE, hash1 } from '../vfx/core/VfxMotion';
import { EMBER, FROST, MINT, StationWisps, groundEddies, rime, risingWisp } from './StationWisps';

const pad = Object.fromEntries(RETURN_PAD.stats.map(({key, value}) => [key, value]));
const lane = STATION_LINK_TUNING['cold-crossing'];
const fire = STATION_LINK_TUNING.firebreak;

function iceDust() {
  const dust = new StationWisps(337);
  for (let i = 0; i < 23; i++) {
    const x = .06 + .86 * hash1(i + 11), z = .9 * (hash1(i * 7) - .5);
    const y = .042 + .26 * hash1(i * 3);
    dust.curl([[x - .044, y, z - .02, 0], [x, y + .022, z, .022],
      [x + .011, y + .071, z + .01, 0]], FROST, .85, .018, 4);
  }
  return dust.finish(27);
}

/** Two small tongues lick out crosswise, touching the armed trap reach.
 * The actual jet belongs to the later paid attack. */
function firebreak() {
  const flames = new StationWisps(471);
  for (const side of [-1, 1]) {
    const sweep = side > 0 ? 1 : -.83;
    flames.curl([[.01, .012, side * .11, 0], [-.128 * sweep, .118, side * .35, .38],
      [-.051 * sweep, .131, side * .518, .24], [.061 * sweep, .156, side * .54, .14],
      [.14 * sweep, .32, side * .69, .08], [.03 * sweep, .48, side * .79, 0]], EMBER, .79, .054, 23);
    flames.curl([[-.17, .01, side * .14, .02], [-.08, .036, side * .44, .39],
      [.052, .158, side * .73, .245], [.033, .276, side * .898, .152],
      [-.076, .5, side * .956, .097], [-.058, .705, side * .88, 0]], EMBER, .92, .068, 27);
    flames.curl([[.13, .026, side * .34, 0], [.094, .049, side * .7, .12],
      [.114, .14, side * .92, .075], [.085, .34, side, 0]], EMBER, .93, .039);
    flames.curl([[-.1, .011, side * .6, 0], [-.173, .063, side * .783, .095],
      [-.17, .238, side * .94, .036], [-.12, .287, side * .955, 0]], EMBER, .74, .026);
    for (let i = 0; i < 9; i++) {
      const along = side * (.33 + .59 * hash1(i + side * 4)), h = .07 + .46 * hash1(i * 3);
      const x = .35 * (hash1(i * 7) - .5);
      flames.curl([[x, h, along, 0], [x + .016, h + .088, along + .025 * side, .044],
        [x + .04, h + .182, along + .04 * side, 0]], EMBER, .93, .04, 5);
    }
    flames.curl([[.06, .34, side * .76, 0], [.016, .49, side * .82, .061],
      [.042, .607, side * .86, 0]], EMBER, .95, .06, 8);
  }
  return flames.finish(26);
}

export class FlightDeckMarker {
  private readonly root = new T.Group();
  private readonly wake = groundEddies(127, MINT, 9);
  private readonly charge = risingWisp(812, MINT);
  private readonly trap = firebreak();
  private readonly frost = rime();
  private readonly dust = iceDust();
  private readonly layers = [this.wake, this.charge, this.trap, this.frost, this.dust];
  get warmupMeshes() { return [this.root, ...this.root.children]; }
  private disposed = false;

  constructor(scene: T.Scene) {
    for (const layer of this.layers) this.root.add(layer.mesh);
    this.charge.mesh.position.set(-.15, .012, .094);
    this.charge.mesh.rotation.y = Math.PI;
    this.root.visible = false;
    scene.add(this.root);
  }

  update(site: DepthGame['flightDeckSite'], unit: number, calm = false) {
    this.root.visible = !!site?.landing && site.remainingMs > 0;
    if (!site?.landing || !this.root.visible) return;
    this.root.position.set(site.at.x / unit, DECK_Y_ZONE, site.at.y / unit);
    const dx = site.landing.x - site.at.x, dz = site.landing.y - site.at.y;
    const length = Math.hypot(dx, dz);
    this.root.rotation.y = length > 0 ? -Math.atan2(dz, dx) : 0;

    const radius = pad['pad radius'] / unit;
    const life = T.MathUtils.clamp(site.remainingMs / pad.lifetime, 0, 1);
    const time = calm ? .61 : (pad.lifetime - site.remainingMs) * .001;
    const flare = T.MathUtils.smoothstep(site.flareMs, 0, 300);
    const lit = !!site.cue?.bright;
    const strength = site.spent ? .23 : lit ? 1 : .86;
    this.wake.mesh.scale.set(radius, 1, radius);
    this.wake.move(time, (.48 + .52 * life) * strength);
    // Stored energy drains from the height of the plume, never from reach.
    this.charge.mesh.scale.set(1, .22 + life * .86, 1);
    this.charge.move(time, strength * (.42 + .48 * life) + .09 * flare);

    this.trap.mesh.visible = site.trapReady;
    if (site.trapReady) {
      const armed = site.until - site.remainingMs - site.armedAt;
      const reach = fire['trap radius'] / unit;
      this.trap.mesh.scale.set(reach, calm ? 1 : .54 + .46 * T.MathUtils.smoothstep(armed, 0, 184), reach);
      this.trap.move(time * 1.22, .94);
    }

    const paid = T.MathUtils.clamp(site.paidLaneMs / 450, 0, 1);
    this.frost.mesh.visible = this.dust.mesh.visible = length > .001 && (!!site.cue || paid > 0);
    if (!this.frost.mesh.visible) return;
    const span = Math.min(length, lane.length) / unit, width = lane.width / unit;
    const frost = paid > 0 ? T.MathUtils.smoothstep(paid, 0, .76) : lit ? .91 : .48;
    const release = calm ? 0 : Math.sin(Math.PI * paid);
    this.frost.mesh.scale.set(span, 1 + .85 * release, width);
    this.frost.move(time, frost);
    this.dust.mesh.scale.set(span, 1 + 1.7 * release, width);
    this.dust.mesh.position.y = .008 + .29 * release;
    this.dust.move(time, frost);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    for (const layer of this.layers) layer.dispose();
  }
}

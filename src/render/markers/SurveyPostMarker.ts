import * as T from 'three';
import type { DepthGame } from '../../DepthGame';
import { SURVEY_POST, STATION_LINK_TUNING } from '../../game/roguelike/stations';
import { DECK_Y_ZONE, hash1 } from '../vfx/core/VfxMotion';
import { EMBER, MINT, StationWisps, groundEddies, risingWisp } from './StationWisps';

const post = Object.fromEntries(SURVEY_POST.stats.map(({key, value}) => [key, value]));
const kiln = STATION_LINK_TUNING['kiln-door'];
const JETS = kiln['jets per post'], REARM_MS = 1500;

/** Scraped light, low pressure wake and a few splinters torn loose at
 * the impact. The moving body's near edge is local x = 1. */
function shoveWake() {
  const wake = new StationWisps(339)
    .curl([[0, .013, -.11, 0], [.2, .029, .04, .47], [.56, .055, .1, .32],
      [.81, .167, -.036, .28], [1, .367, -.018, 0]], MINT, .93, .013, 26)
    .curl([[.012, .018, -.067, 0], [.31, .092, -.18, .092],
      [.815, .188, -.13, .053], [.946, .385, -.15, 0]], MINT, .94, .012)
    .curl([[.079, .047, .13, 0], [.33, .206, .19, .23], [.49, .177, .278, .08],
      [.722, .077, .206, .003]], MINT, .56, .022);
  for (let i = 0; i < 13; i++) {
    const x = .22 + .76 * hash1(i + 47), z = (hash1(i + 23) - .5) * .96;
    const h = .07 + hash1(i * 3) * .44;
    wake.curl([[x - .19, h * .53, z * .61, 0], [x - .049, h, z, .028 + .08 * hash1(i * 7)],
      [x, h * 1.08, z * 1.12, 0]], MINT, .79, .017, 6);
  }
  return wake.finish(33);
}

export class SurveyPostMarker {
  private readonly root = new T.Group();
  private readonly reach = groundEddies(541, MINT, 12);
  private readonly vent = groundEddies(812, EMBER, 22, true);
  private readonly charges = [risingWisp(203, MINT), risingWisp(271, MINT)];
  private readonly flames = Array.from({length: JETS}, (_, i) => risingWisp(169 + i, EMBER));
  private readonly kick = shoveWake();
  private readonly layers = [this.reach, this.vent, ...this.charges, ...this.flames, this.kick];
  get warmupMeshes() { return [this.root, ...this.root.children]; }
  private kickLength = 0;
  private shoveAt?: number;
  private disposed = false;

  constructor(scene: T.Scene) {
    for (const layer of this.layers) this.root.add(layer.mesh);
    this.charges[0].mesh.position.set(-.216, .094, .112);
    this.charges[0].mesh.rotation.y = Math.PI;
    this.charges[1].mesh.position.set(.18, .109, -.194);
    this.charges[1].mesh.rotation.y = .48;
    for (let i = 0; i < JETS; i++) {
      // Small separate tongues of fire in the hot air below the nozzle.
      const a = i * 2.4 + .69, r = .695 + .31 * hash1(i);
      this.flames[i].mesh.position.set(Math.sin(a) * r, .02, Math.cos(a) * r);
      this.flames[i].mesh.rotation.y = -a;
    }
    this.root.visible = false;
    scene.add(this.root);
  }

  update(site: DepthGame['surveyPostSite'], unit: number, calm = false) {
    this.root.visible = !!site && site.remainingMs > 0;
    if (!site || !this.root.visible) {
      this.shoveAt = undefined;
      this.kickLength = 0;
      return;
    }
    this.root.position.set(site.at.x / unit, DECK_Y_ZONE, site.at.y / unit);
    const now = site.until - site.remainingMs;
    const time = calm ? .43 : (post.lifetime - site.remainingMs) * .001;
    const flare = T.MathUtils.smoothstep(site.flareMs, 0, 300);
    const life = T.MathUtils.clamp(site.remainingMs / post.lifetime, 0, 1);
    const radius = post.reach / unit;
    const loaded = 1 - T.MathUtils.clamp((site.nextChargeAt - now) / REARM_MS, 0, 1);
    const fired = T.MathUtils.smoothstep(site.nextChargeAt - now, REARM_MS - 265, REARM_MS);
    this.reach.mesh.scale.set(radius, 1, radius);
    this.reach.move(time, T.MathUtils.lerp(site.staggered ? .21 : .52 + .26 * loaded, .95, Math.max(fired, flare)));

    // Each shove consumes a separate plume. After the first, the second
    // gathers from the deck during the native 1.5 s recharge. Its maximum
    // height falls with the post's remaining lifetime.
    for (let i = 0; i < this.charges.length; i++) {
      const current = this.charges[i];
      current.mesh.visible = i < site.chargesLeft;
      if (!current.mesh.visible) continue;
      const charge = site.chargesLeft > 1 ? 1 : .22 + .78 * loaded;
      const surge = calm ? 0 : .16 * flare;
      current.mesh.scale.set(1.24, (.38 + life * 1.18) * charge + surge, 1);
      current.move(time, (.52 + .43 * life) * (.5 + .5 * charge));
    }

    const remaining = site.kiln ? Math.max(0, JETS - site.jets) : 0;
    this.vent.mesh.visible = remaining > 0;
    if (this.vent.mesh.visible) {
      const ventReach = kiln['trigger radius'] / unit;
      this.vent.mesh.scale.set(ventReach, 1, ventReach);
      this.vent.move(time, .58 + .17 * flare);
    }
    for (let i = 0; i < JETS; i++) {
      const flame = this.flames[i];
      flame.mesh.visible = i < remaining;
      if (!flame.mesh.visible) continue;
      const flicker = calm ? 0 : .079 * Math.sin(time * 4.26 + i * 4.1) + .17 * flare;
      flame.mesh.scale.set(.76, .35 + .4 * life + flicker, .76);
      flame.move(time * 1.35, .89);
    }

    // A body that dies during the shove leaves its wake behind. Never give
    // a later shove the distance measured for an earlier victim.
    const kick = site.kick;
    if (!kick || site.shoved?.at !== this.shoveAt) this.kickLength = 0;
    this.shoveAt = site.shoved?.at;
    if (kick?.length !== undefined) this.kickLength = Math.max(0, kick.length / unit);
    this.kick.mesh.visible = !!kick && this.kickLength > .001;
    if (!kick || !this.kick.mesh.visible) return;
    const release = calm ? 0 : Math.sin(Math.PI * kick.ms / 450);
    this.kick.mesh.position.set((kick.from.x - site.at.x) / unit, .036, (kick.from.y - site.at.y) / unit);
    this.kick.mesh.rotation.y = -kick.angle;
    this.kick.mesh.scale.set(this.kickLength, .78 + .63 * release, Math.min(1, this.kickLength * 2) * (1 + .26 * release));
    this.kick.move(time, .96 * T.MathUtils.smoothstep(kick.ms, 0, 200));
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    for (const layer of this.layers) layer.dispose();
  }
}

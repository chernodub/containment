import type {DepthGame} from '../DepthGame';
import {CombatSystem} from '../game/combat/CombatSystem';
import {GUARDIAN_SUPPLIES, serviceRepairAmounts} from '../game/roguelike/economy';
import {progressionFor} from '../game/roguelike/progression';
import type {RunResources} from '../game/roguelike/types';

export type ShopService = 'heal' | 'armor' | 'ammo' | 'medkit' | 'grenade' | 'route-ammo';
export type ShopResource = Readonly<{id: string; label: string; current: number; maximum: number; free: number; after: Readonly<Record<ShopService, number>>}>;
export type ShopProjection = Readonly<{credits: number; resources: readonly ShopResource[]; claimed: boolean; available: Readonly<Record<'heal'|'armor'|'ammo', boolean>>}>;

/** Detached public combat actions mirror recovery boons without changing the run.
 * The UI never applies this preview; claimResources remains the sole authority.
 */
export function getShopProjection(game: DepthGame): ShopProjection {
  const combat = game.combat, act = progressionFor(game.node).act;
  const source = combat.getRunResources();
  const preview = new CombatSystem();
  preview.setModifiers(combat.modifiers);
  preview.setBuild(game.expedition.build);
  preview.restoreRunResources(source);
  const caps = preview.mutationResources();
  const {service, guardianRoute} = game.expedition.run;
  const claimed = service?.nodeId === game.node.id && service.allocationClaimed;
  if (!claimed) {
    if (game.node.reward === 'healing') {
      preview.restoreHealth(35 + act * 5);
      preview.restoreArmor(15 + act * 5);
    } else if (game.node.reward === 'supplies') {
      preview.collectAmmoPack(false);
      preview.collectAmmoPack(false);
      preview.addGrenades(1);
    }
  }
  const repair = serviceRepairAmounts(game.difficulty);
  const free = preview.getRunResources();
  // Each preview starts after the same allocation, just like purchaseService.
  const apply = (action: () => void) => {
    preview.restoreRunResources(free);
    action();
    return preview.getRunResources();
  };
  const heal = apply(() => preview.restoreHealth(repair.heal));
  const armor = apply(() => preview.restoreArmor(repair.armor));
  const ammo = apply(() => preview.refillShopAmmo());
  const grenade = apply(() => preview.addGrenades(2));
  const routeAmmo = apply(() => {
    if (!guardianRoute) return;
    const supply = GUARDIAN_SUPPLIES[guardianRoute];
    preview.grantRouteAmmo(supply.weapon, supply.rounds);
  });
  const medkit = {...free, medkits:Math.min(6, free.medkits + 1)};
  const row = (id: string, label: string, maximum: number, read: (r: RunResources)=>number): ShopResource => ({
    id, label, maximum, current:read(source), free:read(free),
    after:{heal:read(heal), armor:read(armor), ammo:read(ammo), grenade:read(grenade), medkit:read(medkit), 'route-ammo':read(routeAmmo)},
  });
  const resources = [
    row('health','Health',caps.maxHealth,r=>r.health),
    row('armor','Armor',caps.maxArmor,r=>r.armor),
    row('medkits','Medkits',6,r=>r.medkits),
    row('grenades','Grenades',6,r=>r.grenades),
    ...(['rifle','shotgun','plasma','rocket'] as const).map(id=>row(id,id[0].toUpperCase()+id.slice(1),preview.mutationResources(id).maxReserve,r=>r.ammo[id].reserve)),
  ];
  const available = {heal:game.canPurchaseService('heal'), armor:game.canPurchaseService('armor'), ammo:game.canPurchaseService('ammo')};
  return {credits:source.credits, resources, claimed, available};
}

/** Compare paid stock against the included supplies, so the same gain never appears twice. */
export function shopChanges(projection: ShopProjection, service?: ShopService) {
  return projection.resources.flatMap(row => {
    // Damage can leave a fraction of a point missing even when the HUD rounds up.
    const before = service ? row.free : row.current;
    const after = service ? row.after[service] : row.free;
    return before === after ? [] : [{id:row.id, label:row.label, before, after, gain:after-before}];
  });
}

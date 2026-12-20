import * as T from 'three';
import type {OriginalKitInstance} from './OriginalShipKitAssets';

/** Brood masses borrow existing shield/cabinet solids; no new collision owners. */
export function dress13GatePlacements(id: string): OriginalKitInstance[] {
  const pieces: OriginalKitInstance[] = [];
  const add = (asset: string, x: number, z: number, yaw = 0, scale = 1, y = 0, pitch = 0) => {
    pieces.push({pack: 'p11-brood', asset: 'brood-' + asset,
      matrix: new T.Matrix4().compose(new T.Vector3(x / 32, asset.startsWith('creep') && asset !== 'creep-wall' ? .024 : y, z / 32),
        new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')), new T.Vector3(scale, asset.startsWith('creep') && asset !== 'creep-wall' ? .015 : asset.startsWith('web') ? scale * .22 : scale, scale)),
      purpose: 'DRESS13 / architecture under pressure / ' + asset,
      // Resin stays beneath the actor value range; source atlas and shaders remain shared.
      surfaceGain: asset.startsWith('creep') ? .55 : asset.startsWith('web') ? .7 : 1,
      cutaway: asset === 'creep-wall' || !asset.startsWith('creep'), castShadow: !asset.startsWith('creep'),
    });
  };
  if (id === 'manual-control-chamber') {
    // Swallowed service consoles stand on the deck before the cabinet faces.
    // Their small root patches stay at the cabinet foot, off the core floor.
    for (const x of [254, 352, 926, 1024]) {
      pieces.push({pack:'p11-service',asset:'service-console-schematic',
        purpose:'DRESS13 / swallowed floor console',cutaway:true,
        matrix:new T.Matrix4().compose(new T.Vector3(x/32,0,315/32),new T.Quaternion(),new T.Vector3(.55,.55,.5))});
      add('consumed-shell', x, 315, 0, .65);
      add('creep-c', x, 289, .1, .38);
      add('creep-wall', x, 281, 0, .45, .25, Math.PI / 2);
      pieces[pieces.length-1].matrix.scale(new T.Vector3(2,1,1));
      pieces[pieces.length-1].surfaceGain = 1;
    }
    // The nest stands beside the cost-desk's west face, not on its roof.
    // This puts the complete body inside the south-gallery inspection camera.
    add('nest-large', 490, 900, -Math.PI / 2, .55);
    add('creep-c', 490, 930, -Math.PI / 2, .35);
    add('creep-wall', 509, 940, -Math.PI / 2, .45, .25, Math.PI / 2);
    pieces[pieces.length-1].matrix.scale(new T.Vector3(2,1,1));
    pieces[pieces.length-1].surfaceGain = 1;
    add('burst-duct', 1068, 315, .6, .5);
    add('pods-hatched', 345, 322, .4, .45);
    // Paired angled membranes join the console tops; no room-wide span.
    add('web-medium', 254, 315, .02, 1, .85, .65);
    add('web-medium', 926, 315, -.02, 1, .85, -.65);
  }
  return pieces;
}

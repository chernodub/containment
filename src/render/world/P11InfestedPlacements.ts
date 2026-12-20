import * as T from 'three';
import type { OriginalKitInstance } from './OriginalShipKitAssets';

/** Tall takeover pieces stay outside the fight circle; shallow crust remains walkable. */
export function p11InfestedPlacements(id: string): OriginalKitInstance[] {
  const result: OriginalKitInstance[] = [];
  if (id === 'swarm-junction') {
    // Front inner edge of the attached north duct bank, wholly inside its chamfer.
    // The authored Brood kit replaces the thin plenum growth.
    const brood = (asset: string, x: number, z: number, scale = 1, y = 0, angle = 0) => result.push({
      pack: 'p11-brood', asset, purpose: 'DRESS13 / stronghold / ' + asset,
      matrix: new T.Matrix4().compose(new T.Vector3(x / 32, /^brood-creep-[abc]$/.test(asset) ? .024 : y, z / 32),
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), angle), new T.Vector3(scale, /^brood-creep-[abc]$/.test(asset) ? .015 : scale, scale)),
      cutaway: asset === 'brood-creep-wall' || !asset.startsWith('brood-creep'), castShadow: !asset.startsWith('brood-creep'),
      surfaceGain: asset.startsWith('brood-creep') ? .6 : 1,
    });
    // Recreate the modeller's wall-backed group on the actual registered bank
    // face (z340), keeping the crossing bare between the banks and heart.
    for (const [x,z,a] of [[300,341,0],[900,341,0]]) {
      brood('brood-creep-wall',x,z,.55,.15,a);
      result[result.length-1].matrix.scale(new T.Vector3(2,1,1));
      result[result.length-1].matrix.multiply(new T.Matrix4().makeRotationX(Math.PI/2));
    }
  }
  if (id === 'overload-floor') {
    const dead = (asset: string, x: number, z: number, scale = 1, angle = 0, y = 0) => result.push({
      pack: 'p11-brood', asset, purpose: 'DRESS13 / heat-killed perimeter / ' + asset,
      matrix: new T.Matrix4().compose(new T.Vector3(x/32,/^brood-creep-[abc]$/.test(asset) ? .024 : y,z/32),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle),new T.Vector3(scale,/^brood-creep-[abc]$/.test(asset) ? .015 : scale,scale)),
      surfaceGain: .42, emissionGain: .16, cutaway: asset === 'brood-creep-wall' || !asset.startsWith('brood-creep'), castShadow: false,
    });
    result.push({pack:'clinical',asset:'cryo-service-console',purpose:'DRESS13 / scorched gantry machine',cutaway:true,
      matrix:new T.Matrix4().compose(new T.Vector3(970/32,0,240/32),new T.Quaternion(),new T.Vector3(.7,.7,.7))});
    dead('brood-consumed-shell',970,240,.8);
    dead('brood-nest-large',1020,238,.75);
    dead('brood-nest-large',780,664,.55);
    dead('brood-burst-duct',1080,265,.55);
    dead('brood-pods-hatched',860,700,.6);
    for(const [x,z,a] of [[1020,213,.3],[1060,225,.7],[780,650,2],[815,654,2.7]]) dead('brood-creep-c',x,z,.4,a);
    for(const [x,z,a] of [[1020,201,0],[780,641,0]]) {
      dead('brood-creep-wall',x,z,.6,a,.2);
      result[result.length-1].matrix.multiply(new T.Matrix4().makeRotationX(Math.PI/2));
    }
    // Sloping, short wall-to-crown sheets; each endpoint has real support.
    for(const [x,y,z,bx,by,bz] of [[986,1.5,201,1020,2.35,238],[800,.85,641,780,1.7,664]]) {
      const gap=new T.Vector3((bx-x)/32,by-y,(bz-z)/32);
      dead('brood-web-short',x,z,1,0,y);
      result[result.length-1].matrix.compose(new T.Vector3(x/32,y,z/32),
        new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),gap.clone().normalize())
          .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.6)),
        new T.Vector3(gap.length()/1.5,.3,.5));
    }
  }
  return result;
}

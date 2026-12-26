import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {hardware} from './hardware';

/** Okoro's half of the interlock. Matches the profile and dimensions of
 * Reyes's installed key. Origin at the tip, grip along X, thumb lever south. */
export function reactorKey(){
 const brass=0xd6a265,polish=0xffdb94,grip=0xdd5511;
 return hardware('reactor-key-II',[
  [new T.CylinderGeometry(.134,.127,.218,16).translate(0,.109,0),brass],
  [new RoundedBoxGeometry(.14,.155,.132,1,.009).translate(.144,.079,0),brass],
  [new T.CylinderGeometry(.182,.182,.094,16).translate(0,.24,0),brass],
  [new T.CylinderGeometry(.16,.178,.028,16).translate(0,.29,0),polish],
  [new T.CylinderGeometry(.11,.11,.342,16).translate(0,.431,0),brass],
  [new T.CylinderGeometry(.124,.124,.027,16).translate(0,.385,0),0x6a462d],
  [new RoundedBoxGeometry(.246,.192,.53,2,.031).translate(0,.527,.111),grip],
  [new RoundedBoxGeometry(1.13,.219,.247,2,.04).translate(0,.575,-.024),grip],
  [new RoundedBoxGeometry(.083,.227,.26,2,.026).translate(-.492,.588,-.024),brass],
  [new RoundedBoxGeometry(.083,.227,.26,2,.026).translate(.492,.588,-.024),brass],
  // Two inset brass witness marks identify the second grip from either station.
  [new RoundedBoxGeometry(.029,.031,.146,1,.006).translate(-.064,.682,-.022),polish],
  [new RoundedBoxGeometry(.029,.031,.146,1,.006).translate(.064,.682,-.022),polish],
 ]);
}

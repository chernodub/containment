import {defineMap} from './contract';

/** Cross the receiver's two shoulders, then pivot between the window, spine and keel. */
export const TRANSMISSION_CHAMBER=defineMap({
 id:'transmission-chamber',holdout:true,
 width:1160,height:1152,
 boundary:[
  [24,426],[104,346],[502,346],[568,528],[740,496],[800,332],
  [800,156],[916,40],[1116,40],
  [1116,242],[1068,290],[1068,360],[1122,414],[1136,482],[1136,656],
  [1120,724],[1052,792],[1052,884],[1114,964],[1114,1120],[884,1120],
  [784,1020],[784,910],[706,910],[650,972],[472,972],[472,1036],
  [248,1036],[248,956],[118,956],[24,862],
 ],
 cover:[
  [262,516,152,124], // Receiver and the connected trunk on a common cradle.
 ],
 solids:[
  // The feed horn’s matching network screens the keel approach to the relay.
  [636,716,116,54],
 ],
 spawn:{x:494,y:566},
 exit:{x:924,y:564,side:'east'},
 arena:{x:904,y:564},
 hatches:[
  {name:'watch trunk',x:52,y:470,faces:'east'},
  {name:'azimuth drive',x:982,y:68,faces:'south'},
  {name:'cable return',x:52,y:816,faces:'east'},
  {name:'keel lift',x:994,y:1092,faces:'north'},
 ],
 places:[
  {name:'Drive approach',x:856,y:184,width:176,height:128},
  {name:'Relay bulkhead',x:280,y:850,width:156,height:132},
 ],
 // The standalone interception gets its own entrance before the full pack.
 surges:[['watch trunk','keel lift',3],['azimuth drive','cable return',2],['cable return','watch trunk',4],['azimuth drive','keel lift',3]],
 counterattacks:[],
});

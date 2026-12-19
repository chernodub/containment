import {defineMap} from './contract';

/** Take the south-facing barricade, then use its shoulders against the two ducts. */
export const CREW_CHECKPOINT=defineMap({
 id:'crew-checkpoint',
 width:1296,height:944,
 boundary:[
  [16,380],[168,228],[432,228],[560,100],[706,100],[706,212],
  [936,212],[936,152],[1092,152],[1216,276],[1216,410],
  [1264,410],[1264,646],[1216,646],[1054,808],[854,808],
  [740,922],[490,922],[490,892],[224,892],[16,684],
 ],
 // Inspection roller, staggered shoulders, then the watch's gun shields.
 cover:[
  [490,642,154,50],
  [216,578,64,58],[280,542,64,58],
  [790,532,192,70],
 ],
 solids:[
  [958,152,112,44], // Guard log terminal
 ],
 spawn:{x:614,y:754},
 exit:{x:1216,y:528,side:'east'},
 arena:{x:604,y:376},
 hatches:[
  {name:'west cut',x:44,y:426,faces:'east'},
  {name:'plenum drop',x:822,y:240,faces:'south'},
  {name:'east duct',x:1188,y:358,faces:'west'},
  {name:'queue return',x:304,y:864,faces:'north'},
 ],
 places:[
  {name:'Double shoulder',x:66,y:392,width:200,height:180},
  {name:'Inside the watch post',x:694,y:338,width:288,height:190},
 ],
 counterattacks:[
  {grammar:'pincer',label:'Clear one side of the checkpoint',packs:[
   [450,'west cut',7],[2200,'plenum drop',6,'brute'],[4650,'queue return',7],[7000,'east duct',8]]},
  {grammar:'crossfire',label:'Push through the checkpoint under fire',packs:[
   [450,'plenum drop',6,'spitter'],[2450,'queue return',6],[4700,'east duct',7,'spitter'],[6900,'west cut',8]]},
 ],
});

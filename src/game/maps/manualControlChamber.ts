import {defineMap} from './contract';

/** Circle the key desk or take the longer flank around the isolator. */
export const MANUAL_CONTROL_CHAMBER=defineMap({
 id:'manual-control-chamber',
 width:952,height:708,
 boundary:[
  [26,266],[198,90],[384,90],[432,42],
  [650,42],[716,108],[812,108],[918,214],[918,522],[812,628],
  [640,628],[590,678],[220,678],[94,552],[94,486],[26,486],
 ],
 cover:[
  [266,328,184,52], // consoleLead uses the first cover rectangle for the key desk
  [328,380,26,30],  // chair tucked against the turned key, clear of the return
  [682,300,76,156], // service isolator
 ],
 solids:[
  // A voice recorder on the console return screens the turned key from the entrance.
  [266,380,62,90],
 ],
 spawn:{x:128,y:376},
 exit:{x:532,y:104,side:'north'},
 arena:{x:555,y:211},
 hatches:[
  {name:'lock return',x:281,y:119,faces:'south'},
  {name:'isolator feed',x:888,y:258,faces:'west'},
  {name:'chair return',x:320,y:648,faces:'north'},
  {name:'starboard drain',x:768,y:598,faces:'north'},
 ],
 places:[
  {name:'Behind the keys',x:310,y:212,width:140,height:80},
  {name:'Outboard of the isolator',x:779,y:360,width:100,height:120},
 ],
 surges:[['isolator feed','starboard drain',3],['chair return','lock return',3]],
 counterattacks:[
  {grammar:'interception',label:'Cut off the rush at the console',packs:[
   [450,'starboard drain',9],[2350,'lock return',8,'stalker'],
   [4550,'isolator feed',9],[6750,'chair return',8,'brute'],
   [8450,'starboard drain',8],
  ]},
 ],
});

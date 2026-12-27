import {defineMap} from './contract';

/** Fire over the shield well, slip behind the west reader or turn under the east shoe. */
export const CONTAINMENT_ANNULUS=defineMap({
 id:'containment-annulus',
 width:1080,height:808,
 boundary:[
  [32,350],[40,260],[80,181],[154,135],[259,111],
  [369,86],[464,54],[568,42],[671,55],[772,94],
  [858,148],[928,216],[980,285],[1018,326],[1040,362],
  [1040,502],[1010,554],[956,613],[888,658],[796,704],
  [696,742],[626,758],[526,758],[421,741],[321,725],
  [220,723],[145,703],[85,651],[48,576],[32,488],
 ],
 // One continuous rim. A short chord replaces the east arc where the
 // shield shoe rises through the deck. The remaining well is open to fire.
 pits:[[
  [679,475],[669,494],[655,511],[638,525],[619,535],[598,542],[576,544],
  [554,542],[533,535],[514,525],[497,511],[483,494],[473,475],[466,454],
  [464,432],[466,410],[473,389],[483,370],[497,353],[514,339],[533,329],
  [554,322],[576,320],[598,322],[619,329],[638,339],[655,353],[669,370],[679,389],
 ]],
 cover:[
  [201,276,64,106], // freestanding berth repeater
  [679,389,42,86],  // shield shoe, flush against the chord
 ],
 solids:[
  // The induction shoe shields the outer runner from fire across the well.
  [534,254,84,76],
 ],
 spawn:{x:367,y:498},
 exit:{x:976,y:432,side:'east'},
 arena:{x:876,y:432},
 hatches:[
  {name:'port supply',x:323,y:132,faces:'south'},
  {name:'starboard supply',x:812,y:158,faces:'south'},
  {name:'port return',x:208,y:684,faces:'north'},
  {name:'starboard return',x:910,y:605,faces:'west'},
 ],
 places:[
  {name:'Passenger repeater',x:158,y:386,width:150,height:104},
  {name:'Far rim',x:626,y:282,width:120,height:80},
 ],
 surges:[['starboard supply','port supply',3],['port return','starboard return',4]],
 counterattacks:[
  {grammar:'pincer',label:'Break the rush circling the ring',packs:[
   [450,'port supply',8,'brute'],[2100,'starboard supply',9],
   [4050,'starboard return',8],[5950,'port return',8,'stalker'],
   [8100,'port supply',10],
  ]},
 ],
});

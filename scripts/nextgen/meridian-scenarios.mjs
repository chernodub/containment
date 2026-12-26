/** Individual camera studies. For unstaged play use playtest --campaign. */
const excerpts=[
  ['sealed',1.25], ['cracked',.57], ['opening',.68], ['thaw',1.25], ['meridian',1],
  ['rifle',1.3], ['armed',.52,{x:684,y:645,angle:.4}], ['bay-exit',2,{x:998,y:248}],
  ['vault-spare',1.1], ['vault-reserve',.6], ['vault-pump',1.1,{x:928,y:474}],
  ['vault-switch',.76,{x:889,y:422,angle:Math.PI}], ['vault-restart',1.16,{x:889,y:422,angle:Math.PI}], ['vault-online',.8], ['vault-mara',2.2], ['vault-promise',6],
  ['home-lift',.78,{x:561,y:688,angle:-1.28}], ['home-light',2.3], ['home-address',3],
  ['table-sunset',4.8], ['table-oren',3], ['watch-line',2.7], ['watch-lift',.91,{x:1033,y:214,angle:-1.24}],
  ['warden-release',2.5], ['cargo-sort',5.9], ['cargo-lin',2.1,{x:952,y:778}], ['cargo-tools',2.2],
  ['breach-scan',2.3], ['breach-accord',3], ['relay-splice',1.82,{x:789,y:499,angle:-2.3}], ['relay-mirror',5.2],
  ['uplink-wheel',.65,{x:305,y:660,angle:-1.92}], ['uplink-track',1], ['uplink-lock',1.1], ['uplink-send',1.3,{x:459,y:585}],
  ['uplink-warning',3], ['uplink-ack',2.2], ['uplink-course',3.9],
  ['sim-run',3], ['sim-zero',1.5], ['sim-actual',2.8],
  ['audit-print',1.7], ['audit-proof',2.5], ['audit-ask',4.4], ['audit-answer',3.65], ['audit-cost',5.7],
  ['brake-flow',2.2], ['brake-cold',2.5], ['shaft-loss',.3], ['shaft-dark',1.1],
  ['shaft-lift',1.45,{x:954,y:551,angle:-Math.PI/2}], ['mill-stop',1.5], ['mill-clamp',2.4],
  ['matron-pulse',1.9], ['matron-still',3.9], ['gate-copy',2], ['gate-gap',3.1], ['pulse-pair',2.2], ['pulse-ready',4.2],
  ['key-insert',.7], ['key-turn',2], ['key-commit',.59], ['key-live',1,{x:495,y:269,angle:-1.5}],
  ['core-lock',1.58,{x:374,y:210,angle:-1.6}],
  ['core-last',3.2], ['core-pear',1.48], ['core-window',3.65], ['detonate',.43], ['names',3.1], ['orchard',3.7],
];
export const meridianScenes=[
  {id:'meridian-launch',diagnosticOnly:true,state:'menu',setup:async()=>{
    document.querySelector('#start').click();
    document.querySelector('#campaign').click();
  }},
  ...excerpts.map(([beat,seconds,at])=>({
    id:'meridian-'+beat,diagnosticOnly:true,state:'playing',setupArgument:{beat,seconds,at},
    setup:async({beat,seconds,at})=>{
      const d=window.__containmentDebug;
      await d.stageCampaign(beat,seconds,at);
      d.settlePresentation(12);
    },
  })),
];

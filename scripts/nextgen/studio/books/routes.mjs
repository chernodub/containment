// The origin is a landmark on the authored ship plan (native units). Eye and
// aim are metres relative to that mark, as used by the cinematic camera.
const rooms={
  'awakening-bay':{at:[530,490],eye:[-4.7,3.5,7.9],aim:[.35,.75,-.2],key:0xc2dcf1,jamb:false,lamp:false},
  'passenger-vault':{at:[580,910],eye:[-3.4,5.4,6.2],aim:[.35,-.85,-1.25],jamb:false,lamp:false,key:0xcce8f2,keyHeight:-.8},
  'residential-gallery':{at:[398,690],eye:[4.2,3.1,7.8],aim:[-.45,.85,-.85],fov:35,jamb:false,lamp:false,key:0xffe0b5},
  'communal-atrium':{at:[680,656],eye:[-4.1,3.2,7.6],aim:[-.15,1.15,-.15],fov:34,jamb:false,lamp:false,wall:24,key:0xffcf88},
  'crew-checkpoint':{at:[847,555],eye:[3.8,5.25,4.55],aim:[0,.28,-.16],fov:36,jamb:false,lamp:false,key:0xd9edff,wall:18,
    accents:[{at:[.16,.5,-.69],color:0xc2ecff,intensity:2,distance:2.4}]},
  armory:{at:[452,407],eye:[-2.37,6.38,4.82],aim:[0,.77,.62],fov:36,jamb:false,lamp:false,key:0xffe6c6,
    accents:[{at:[-1.28,1.65,.3],color:0xffb560,intensity:2.4,distance:2.2},
      {at:[.77,1.95,1.31],color:0xffbd76,intensity:2.7,distance:2.4}]},
  'freight-hold':{at:[918,685],eye:[-2.85,2.52,8.75],aim:[.24,2.36,0],fov:33,
    jamb:false,lamp:false,key:0xffdea6,wall:21,reflection:.28,fill:.75,keyHeight:2.1,rimHeight:2.55,
    accents:[{at:[-1.11,4.08,.72],color:0xd9efff,intensity:2.8,distance:2.8},
      {at:[2.38,1.54,2.59],color:0xffb257,intensity:3.3,distance:3.6}]},
  'breached-loading-bay':{at:[928,350],eye:[1.32,9.78,7.23],aim:[0,1.66,-.08],fov:35,
    jamb:false,lamp:false,key:0xd9ecff,wall:23,reflection:.23,fill:.75,keyHeight:2.48,rimHeight:2.72,
    accents:[{at:[-3.78,1.87,-.59],color:0xb8deff,intensity:2.1,distance:2.9},
      {at:[.38,1.41,1.58],color:0xb3a5fd,intensity:2.3,distance:2.7}]},
  'relay-racks':{at:[755,422],eye:[-.68,6.12,6.46],aim:[0,1.04,.10],fov:35,key:0xffe6c6,
    jamb:false,lamp:false,wall:21,reflection:.22,fill:.75,keyHeight:2.35,
    accents:[{at:[0,1.82,.45],color:0xffbd76,intensity:4,distance:3.4}]},
  'transmission-chamber':{at:[665,366],eye:[-1.42,8.75,7.23],aim:[.16,-2.62,.08],fov:25,
    jamb:false,lamp:false,key:0xd9f0ff,haze:0x061124,wall:28,fill:.9,reflection:.13,
    keyHeight:-1.2,rimHeight:-1,keyAngle:9,rimAngle:29},
  'diagnostic-gallery':{at:[287,370],eye:[.35,6.65,4.42],aim:[0,1.76,.04],fov:35,
    jamb:false,lamp:false,key:0xd9f4f8,haze:0x07121a,wall:19,fill:.75,keyHeight:2.1,rimHeight:2.4,
    accents:[{at:[.2,1.51,1.46],color:0x79deff,intensity:3.1,distance:3.0}]},
  'safety-interlock-station':{at:[826,654],eye:[-.92,4.75,3.99],aim:[0,1.734,0],fov:34,
    jamb:false,lamp:false,key:0xffe6bc,haze:0x191714,wall:18,fill:.75,keyHeight:1.55,rimHeight:2.2,
    accents:[{at:[-.68,2.4,-.54],color:0xffc068,intensity:2.6,distance:2.85}]},
  'coolant-plant':{at:[1023,490],eye:[1.77,6.41,8.05],aim:[-.2,1.24,-.14],key:0xffe6bf,jamb:false,lamp:false,fov:32},
  'service-shaft-landing':{at:[949,465],eye:[1.92,7.56,8.35],aim:[-.2,1.87,0],key:0xffe6bf,jamb:false,lamp:false,fov:36},
  'infested-workshop':{at:[597,341],eye:[.36,7.36,6.11],aim:[.01,1.37,-.70],key:0xffe6c6,
    fov:34,jamb:false,lamp:false,keyHeight:1.28,rimHeight:2.33,reflection:.24,wall:21,
    accents:[{at:[-.47,2.62,-1.34],color:0xffe5b3,intensity:2.8,distance:3.4}]},
  'swarm-junction':{at:[364,359],eye:[-2.86,4.6,8.67],aim:[-.2,.59,.22],key:0xffe5b3,
    fov:37,jamb:false,lamp:false,wall:22,reflection:.24,fill:.75,keyHeight:1.38,rimHeight:2.1,
    accents:[{at:[-.29,1.63,.88],color:0xffd9a1,intensity:3.7,distance:2.6},
      {at:[3.86,2.38,.16],color:0xd4f383,intensity:3.3,distance:3.2}]},
  'shielding-gate':{at:[489,650],eye:[2.64,4.07,8.35],aim:[0,1.34,.04],key:0xffe6c6,
    fov:33,jamb:false,lamp:false,wall:23,reflection:.28,fill:.76,keyHeight:1.55,rimHeight:2.28,
    accents:[{at:[3.41,1.88,-1.38],color:0xb89aff,intensity:5.7,distance:3.1},
      {at:[-.84,2.1,1.32],color:0xffd69a,intensity:2.6,distance:2.74}]},
  'containment-annulus':{at:[576,400],eye:[-2.6,6.6,5.9],aim:[0,-1.37,.35],key:0xd9ceff,
    fov:32,jamb:false,lamp:false,wall:24,reflection:.22,fill:.71,keyHeight:-1.38,rimHeight:-1.2,
    accents:[{at:[0,-1.38,.34],color:0xb095ff,intensity:6,distance:3.6},
      {at:[0,-2.72,.38],color:0xb69aff,intensity:4,distance:3.3}]},
  'manual-control-chamber':{at:[363,362],eye:[1.15,5.6,3.8],aim:[0,1.02,.08],key:0xffe6bc,
    fov:30,jamb:false,lamp:false,wall:23,reflection:.19,fill:.68,keyHeight:1.04,rimHeight:1.27},
  'overload-floor':{emission:.78,exposure:.98,bloom:{threshold:.77,strength:.39,radius:5},reflection:.22,at:[626,598],eye:[-1.6,6.1,6.9],aim:[0,-1.62,0],lamp:false,jamb:false,key:0xffac69,haze:0x303338},
};

function setRoom(plan,cine,id,spec){
  const shot=plan['route-'+id];
  const {at,eye,aim,key,room=id}=spec;
  const length=Math.hypot(eye[0]-aim[0],eye[2]-aim[2]);
  const x=(eye[0]-aim[0])/length,z=(eye[2]-aim[2])/length;
  const point=(right,up,forward)=>[aim[0]+right*z+forward*x,up,aim[2]-right*x+forward*z];
  const haze=spec.haze??0x263e49;
  Object.assign(shot,{room,origin:at.map(v=>v/32),subjects:spec.subjects??[],transparent:false,
    cine:cine('room',{
      camera:{fov:spec.fov??32,eye,target:aim},roomBeauty:{exposure:spec.exposure??1.07,emissiveGain:spec.emission??.74,studioReflection:spec.reflection??.17,ink:.54},
      environment:.33, lights:{room:'hide',accents:spec.accents??[],
        key:{from:point(3.2,5.6,3),to:point(.15,spec.keyHeight??.55,0),color:key,intensity:5.8,angle:spec.keyAngle??32,penumbra:.89,decay:0,shadow:true},
        rim:[{from:point(-4,3.4,-3.8),to:point(0,spec.rimHeight??.8,0),color:0x91cfdf,intensity:5.7,angle:spec.rimAngle??35,decay:0}],
        fill:{sky:0xc1d7e4,ground:0x8c9ca2,intensity:spec.fill??.56}},
      set:{background:haze,
        aperture:spec.jamb===false?undefined:{at:point(0,0,length*.55),yaw:Math.atan2(x,z),
          width:length*.45*Math.tan((spec.fov??32)*Math.PI/360)*4.5,height:eye[1]+1.7,color:0x9bd6d6,side:spec.side??-1},
        workLamp:spec.lamp===false?undefined:{at:point(1.7,spec.lampY??3.6,-2.7),yaw:Math.atan2(x,z)+.18,width:1.45,color:key},
        backdrop:{kind:'bulkhead',distance:spec.wall??(spec.jamb===false?13:9.8),width:40,height:6.8,color:0x37454c,ribs:9,pipes:true,
          yaw:Math.atan2(x,z)+(spec.side===1?-.22:.14),offset:point(1.4,0,0),glow:0x94d5dc,glowIntensity:1.75},
        vapor:spec.vapor?.map(v=>({...v,yaw:Math.atan2(x,z)})),
        shafts:[{at:point(-2,6,-3.6),width:2.8,height:6,color:0xa9dfe8,opacity:.11,tilt:-12}],haze:{near:length*.78,far:length+19,color:haze}},
      grade:{brightness:.99,contrast:1.04,saturation:1.08,vignette:.34,bloom:spec.bloom??{threshold:.78,strength:.25,radius:4}},
    })});
}

// The combat offers share a plant bay. A round or a pod identifies the contract.
const enemy=(family,champion,pose,aim,frame,x=0,z=0)=>({kind:'enemy',family,champion,pose,aim,frame,x,z});
const supply=(id,x=0,z=0,aim=.2,scale=1)=>({kind:'supply',id,x,z,aim,scale,finish:{}});
const contracts={
  'plate-breaker':{room:'coolant-plant',at:[995,591],lamp:false,jamb:false,eye:[-3.98,2.65,7.72],aim:[-.2,2.08,-.1],key:0xeacdb2,fov:37,
    subjects:[enemy('brute','warden','windup',2.4,.48,.22,0),
      {kind:'ordnance',weapon:'plasma',from:[-3.65,.85,1.65],x:-.35,y:1.83,z:.71,shadow:0}]},
  brood:{room:'coolant-plant',at:[995,591],lamp:false,jamb:false,eye:[-2.7,1.65,5.75],aim:[-.2,.94,-.1],key:0xeacdb2,fov:33,
    subjects:[enemy('carrier','matron','attack',2.52,.68,-.65,-.55),
      {kind:'pod',x:.96,z:.68,scale:.82},{kind:'pod',x:1.75,z:.14,scale:.96,hatchRemainingMs:350},
      {kind:'ordnance',weapon:'rocket',from:[2.85,1.3,1.75],x:1.45,y:.76,z:.81,shadow:0}]},
  'warden-cache':{room:'swarm-junction',at:[413,534],lamp:false,jamb:false,eye:[3.65,3.39,7.89],aim:[.12,1.96,0],fov:38,key:0xffcb92,
    subjects:[enemy('brute','warden','windup',.94,.52,-.72,-.25),supply('cache-closed',1.28,.6,-.48)]},
};

const offers={
  cache:{room:'freight-hold',at:[786,781],eye:[-1.23,2.74,3.56],aim:[-.15,1.36,0],key:0xffcf81,
    subjects:[supply('cache-open',.22,-.06,-.12),supply('credits',-1,.37,-.31,.53)]},
  locker:{room:'crew-checkpoint',at:[572,448],eye:[1.25,2.12,3.15],aim:[0,1.24,0],key:0xc2ecde,
    subjects:[supply('health',-.58,0,-.25),{...supply('grenade',.51,.18,-.21,1.08),finish:{singleGrenade:true}}]},
  armor:{room:'armory',at:[403,529],eye:[-1.2,2.47,3.18],aim:[-.1,1.17,0],key:0xd9e4f0,
    subjects:[supply('armor',-.43,0,.4,1.2),supply('grenade',.70,.04,-.43,.88)]},
  medicine:{room:'awakening-bay',at:[1010,170],eye:[1.45,2.52,2.8],aim:[-.1,1.38,0],key:0xc2f4dc,
    subjects:[{...supply('health',.02,0,-.25,1.06),finish:{statusColor:0x6bbd92}}]},
  capacitor:{room:'relay-racks',at:[711,518],eye:[-1.38,1.75,2.45],aim:[-.12,1.24,0],key:0x9fe5ff,
    subjects:[{...supply('overdrive',.04,0,.29,1.14),finish:{statusColor:0x39c2d6,cellSocket:true}}]},
  'meltdown-capacitor':{room:'overload-floor',at:[577,814],eye:[1.15,1.68,2.45],aim:[.06,1.26,0],key:0xff8549,
    subjects:[{...supply('overdrive',-.06,0,-.55,1.14),finish:{statusColor:0xff691e,cellSocket:true}}]},
  upgrade:{fill:.43,keyHeight:1.2,room:'infested-workshop',at:[609,444],eye:[2.08,2.85,3.97],
    aim:[0,.935,.04],fov:35,key:0xffdbac,lamp:false,jamb:false,rimHeight:1.43,wall:16,
    subjects:[supply('upgrade',.06,0,.24,1.16)]},
};

// Look across the attack axis for the lunge and abdomen, into it for frontal armor.
const creatures={
  skate:{family:'skate',pose:'walk',aim:1.26,frame:.32,eye:[-.25,2.1,4.0],key:0x72d9e7},
  needle:{family:'needle',pose:'windup',aim:2.5,frame:.87,eye:[.35,1.58,4.0],key:0xfeb651},
  leech:{family:'leech',pose:'attack',aim:1.24,frame:.46,eye:[-.2,1.68,4.1],key:0xfa7277},
  blister:{family:'blister',pose:'windup',aim:1.92,frame:.89,eye:[.25,1.61,4.1],key:0xff9358},
  reaper:{family:'reaper',pose:'windup',aim:1.11,frame:.73,eye:[-.25,1.8,4.23],key:0xff9a5e},
  viper:{family:'viper',pose:'idle',aim:2.28,frame:.78,eye:[-.26,1.62,4.3],key:0xade184},
  harrier:{family:'harrier',pose:'walk',aim:1.32,frame:.81,eye:[-.5,2.6,4.45],key:0x9ebafb},
  mortar:{family:'mortar',pose:'windup',aim:2.03,frame:.51,eye:[.2,2.04,4.85],key:0xffb378},
  quillback:{family:'quillback',pose:'spit',aim:1.0,frame:.94,eye:[-.2,2.23,4.5],key:0x80b6ed},
  siren:{family:'siren',pose:'spit',aim:1.78,frame:.9,eye:[.2,1.95,4.7],key:0xf97ed9},
  bastion:{family:'bastion',pose:'walk',aim:1.12,frame:.21,eye:[-.5,2.1,5.7],key:0x91bbef},
  ram:{family:'ram',pose:'ram-load',aim:2.43,frame:.85,eye:[.4,1.12,6.1],key:0xff8857},
  mauler:{family:'mauler',pose:'windup',aim:1.07,frame:.53,eye:[.3,1.97,5.6],key:0xbddeb2},
  weaver:{family:'weaver',pose:'idle',aim:2.1,frame:.5,eye:[.1,2.18,5.1],key:0x8ddfdb},
  bell:{family:'bell',pose:'windup',aim:.91,frame:.85,eye:[-.8,1.8,5.3],key:0xa4b6ff},
  choir:{family:'choir',pose:'walk',aim:1.2,frame:.41,eye:[.1,2.28,5.1],key:0xc2ec84},
  crawler:{family:'crawler',pose:'windup',aim:1.04,frame:.85,eye:[-.25,1.7,4.0],key:0x62c5be},
  stalker:{family:'stalker',pose:'windup',aim:2.09,frame:.76,eye:[.25,2.25,4.3],key:0xa9d2ec},
  spitter:{family:'spitter',pose:'spit',aim:1.88,frame:.92,eye:[.35,1.88,4.6],key:0xb1e55a},
  brute:{family:'brute',pose:'walk',aim:1.04,frame:.24,eye:[-.33,2.18,5.7],key:0xff8653},
  carrier:{family:'carrier',pose:'walk',aim:2.3,frame:.44,eye:[-.65,2.85,5.4],key:0xb98beb},
  warden:{family:'brute',champion:'warden',pose:'ram-load',aim:1.28,frame:.92,eye:[-.6,1.42,6.1],key:0xff8a66},
  matron:{family:'carrier',champion:'matron',pose:'attack',aim:2.38,frame:.7,eye:[2.15,2.9,5.05],key:0xe48cca},
  'legacy-queen':{family:'queen',pose:'attack',aim:1.42,frame:.5,eye:[-1.4,7.5,8.5],key:0xcf82ca},
  'protected-passage':{family:'brute',pose:'walk',aim:.48,eye:[.3,1.65,5.3],key:0x97d4db},
};

function setCreature(plan,cine,id,spec){
  const shot=plan['route-'+(id==='legacy-queen'||id==='protected-passage'?id:'threat-'+id)];
  // The breach rig suppresses the projected footprint on transparent cards.
  shot.breachLight=true;
  shot.subjects=[enemy(spec.family,spec.champion,spec.pose,spec.aim,spec.frame)];
  shot.cine=cine('room',{camera:{fov:28,eye:spec.eye,target:[0,.75,0]},
    actorEdge:{color:spec.key,from:[-3.1,2.9,-2.35],gain:.39},
    fitSubject:{width:.61,height:.78,center:[.5,.5]},roomBeauty:{exposure:.96,studioReflection:.42,ink:.44},environment:.6,set:undefined,grade:undefined,postBloom:false,
    lights:{room:'hide',key:{color:0xe9e5d7,from:[2.8,3.8,3.5],to:[0,.65,0],intensity:3.6,angle:45,shadow:false,decay:0},
      rim:[{color:spec.key,intensity:5.0,from:[-3.1,2.9,-2.35],to:[0,.65,0],angle:33,decay:0},
        {kind:'directional',color:0xaaceda,intensity:1.85,from:[-2.4,-1.2,2.1],to:[0,.8,0]}],
      fill:{sky:0x7796a5,ground:0x3c393c,intensity:.53}}});
  // The archival Queen is much larger than the other actors. A distant key
  // reaches both pauldrons and hands without putting a spot inside the mesh.
  if(id==='legacy-queen'){
    const c=shot.cine;
    c.roomBeauty={exposure:2.35,studioReflection:1.04,ink:.36};
    c.actorEdge={color:0xbfcfea,from:[-4.5,3.8,-3.9],gain:.93,exposure:1.04};
    c.lights.key={kind:'directional',color:0xffe6d5,intensity:4.7,from:[-4.2,6.1,5.7],to:[0,1.65,0],shadow:false};
    c.lights.rim=[
      {kind:'directional',color:0xce99d5,intensity:5.2,from:[3.1,4.2,-4],to:[0,1.7,0]},
      {kind:'directional',color:0xb6d6ef,intensity:3.0,from:[2.9,-1.7,3.2],to:[0,1.7,0]},
    ];
  }
}

export default function apply(plan,cine){
  for(const [id,spec] of Object.entries({...rooms,...contracts}))setRoom(plan,cine,id,spec);
  for(const id of Object.keys(contracts)){
    const shot=plan['route-'+id];
    shot.cine.actorEdge={color:id==='brood'?0xc88fd0:0xc9d2dc,from:[-3,3,-3],gain:.12,exposure:.60};
    shot.cine.lights.key.intensity=4.7;shot.cine.lights.rim[0].intensity=5.0;
  }
  for(const [id,spec] of Object.entries(offers)){
    setRoom(plan,cine,id,{...spec,jamb:false,lamp:false,subjects:spec.subjects.map(s=>({...s,y:id==='upgrade'?0:.88,shadow:0}))});
    const shot=plan['route-'+id];
    const installed=id==='upgrade';
    if(!installed)shot.cine.set.bench={width:3.65,depth:1.72,top:.88,trim:spec.key};
    shot.cine.lights.key.angle=installed?19:24;
    shot.cine.lights.key.intensity=installed?6.1:3.0;
    shot.cine.lights.rim[0].intensity=installed?6.0:4.2;
    shot.cine.roomBeauty.studioReflection=installed ? .14 : .25;
  }
  for(const [id,spec] of Object.entries(creatures))setCreature(plan,cine,id,spec);
}

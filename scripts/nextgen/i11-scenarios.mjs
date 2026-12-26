/** I11 additive integration diagnostics. Production acceptance scenarios retain their guards. */
export function registerI11Scenarios(scenarios) {
  for(const [ability,durationMs]of [['railbreaker',0],['whiteout',8000],['meltdown',8000],['overclock',6000]]){
    for(const room of ['containment-annulus','infested-workshop']){
      const base=scenarios.find(s=>s.id===`v7-state-${ability}-${room}`);
      if(!base)throw Error('Missing native ultimate base '+ability);
      scenarios.push({...base,id:`i11-duration-${ability}-${room}`,
        stepMs:ability==='railbreaker'?150:1000,
        setupArgument:{...base.setupArgument,timeline:true},
        i11Duration:{ability,durationMs},
      });
    }
  }
  for (const guard of [false,true]) scenarios.push({
    id:guard?'i11-legacy-acid-boundary':'i11-legacy-acid-probe',
    room:'reactor-vault',state:'playing',burst:true,diagnosticOnly:!guard,i11NativePointer:true,
    setupArgument:{guard},setup:async ({guard})=>{
      const d=window.__containmentDebug,g=d.game,r=d.renderer;
      await d.gotoRoom('reactor-vault',{version:2,rig:'cryo'});
      d.invulnerable(true);d.setInput({x:0,y:0,fire:false,angle:0,autoAim:false});
      const gl=r.renderer.getContext(),create=gl.createProgram;let programs=0;
      d.finishExplosionCapture=()=>{gl.createProgram=create;};
      gl.createProgram=function(){programs++;if(guard)throw Error('I11 legacy native pool combat shader compile');return create.call(gl);};
      for(let n=0;n<600&&!g.pools.length;n++)d.step(50);
      if(!g.pools.length)throw Error('Native legacy Queen did not create an acid pool');
      const pool=g.pools[0];let target={x:pool.x,y:pool.y};
      // Offset the preview so its endpoints and the hostile rim are both
      // visible. The live mask still takes priority where they overlap.
      for(const dx of [140,100,-100]){
        const candidate={x:pool.x+dx,y:pool.y};
        if(!d.canStand(candidate.x,candidate.y,28))continue;
        g.setAimPoint(candidate);
        if(g.abilities.snapshot.slots.power.ready){target=candidate;break;}
      }
      const point=r.camera.position.clone().set(target.x/32,0,target.y/32).project(r.camera);
      d.i11NativePointer={x:(point.x+1)*innerWidth/2,y:(1-point.y)*innerHeight/2};
      d.g4DangerProof={presentationOnly:true,legacySavesOnly:true,nativeQueenPool:true,
        previewAbility:'glacier',previewTarget:target,
        nativePools:g.pools.map(p=>({...p})),postReadyPrograms:programs,shaderGuard:guard};
      d.refresh();
    },
  });
  for (const rig of ['meltdown', 'overclock', 'whiteout', 'railbreaker']) {
    const base = scenarios.find(s => s.id === `v7-state-${rig}-containment-annulus`);
    const source = base.setup.toString().replace(
      "gl.createProgram=function(){throw Error('V7 state combat shader compile');};",
      `const nativeCreate = gl.createProgram, nativeDraw = r.renderer.renderBufferDirect;
      const compiles = []; let drawing = null;
      r.renderer.renderBufferDirect = function(camera, scene, geometry, material, object, group) {
        drawing = {object:object.name, type:object.type, material:material.name, materialType:material.type,
          defines:material.defines, skin:object.isSkinnedMesh, bones:object.skeleton?.bones.length,
          cacheKey:material.customProgramCacheKey?.(), transparent:material.transparent};
        try { return nativeDraw.call(this, camera, scene, geometry, material, object, group); }
        finally { drawing = null; }
      };
      gl.createProgram = function() { compiles.push({...drawing, at:g.elapsed}); return nativeCreate.call(gl); };
      d.i11CompileProbe = compiles;`,
    ).replace("fixture:'v7-state'", "fixture:'i11-compile-diagnostic',shaderGuard:false,compiles:d.i11CompileProbe");
    scenarios.push({...base, id:`i11-compile-probe-${rig}`, diagnosticOnly:true,
      setup:new Function('arg', `return (${source})(arg);`)});
  }
}

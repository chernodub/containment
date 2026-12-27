import {createServer} from 'vite';
import {writeFile, mkdir} from 'node:fs/promises';

// Resolve the game's actual line IDs and cue mappings, including alternate
// routes and archive-only recordings. Nothing is sent to a service here.
const server = await createServer({
  configFile: false, optimizeDeps: {noDiscovery: true, include: []},
  server: {middlewareMode: true, hmr: false}, logLevel: 'error',
});
try {
  const {DIALOGUE_TAKES: cast} = await server.ssrLoadModule('/src/game/campaign/dialogue.ts');
  const catalog = name => server.ssrLoadModule('/src/game/audio/catalogs/'+name+'Sfx.ts');
  const effects = [
    ...(await catalog('combat')).combatClips(),
    ...(await catalog('ability')).abilityClips(),
    ...(await catalog('creatureAndAlert')).creatureAndAlertClips(),
    ...(await catalog('environmentAndUi')).environmentAndUiClips(),
  ];
  const seen = new Set();
  for (const {id} of effects) {
    if (seen.has(id)) throw new Error('Duplicate effect '+id);
    seen.add(id);
  }
  await mkdir('artifacts/sound', {recursive:true});
  const {CAMPAIGN_CUES} = await server.ssrLoadModule('/src/game/audio/campaignCues.ts');
  const {synthesize} = await server.ssrLoadModule('/src/game/audio/synthesis.ts');
  const scenes = [];
  await mkdir('artifacts/sound/gestures', {recursive:true});
  for (const [cue, recipe] of Object.entries(CAMPAIGN_CUES)) {
    const id = 'scene-' + cue;
    const pcm = synthesize(recipe, 32000);
    await writeFile('artifacts/sound/gestures/' + id, Buffer.from(pcm.buffer));
    scenes.push({id, maxDurationSec:recipe.duration, rmsCap:recipe.rms, targetPeak:recipe.peak});
  }
  await writeFile('artifacts/sound/session.json', JSON.stringify({cast, effects, scenes}, null, 2));
  console.log(cast.length, 'lines,', cast.reduce((sum,c)=>sum+c.text.length,0), 'characters');
  console.log(effects.length, 'effects,', effects.reduce((sum,c)=>sum+c.durationSeconds,0).toFixed(2), 'seconds');
} finally { await server.close(); }

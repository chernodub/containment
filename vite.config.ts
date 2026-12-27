import {defineConfig} from 'vite';
import {readdirSync} from 'node:fs';
import {assetCachePlugin} from './scripts/build/assetCachePlugin';

const uiArt = ['studio','berth13','u10','flight-deck'].flatMap(folder =>
 readdirSync('public/assets/ui/' + folder)
  .filter(name => folder==='u10' ? /^ending-.*\.webp$/.test(name) :
    folder==='flight-deck' ? /\.(webp|jpg|png)$/.test(name) :
    name.endsWith('.webp') || /^key-portrait-.*\.png$/.test(name))
  .sort()
  .map(name => folder + '/' + name));

export default defineConfig({
 plugins: [assetCachePlugin()],
 define: {__UI_ART__: JSON.stringify(uiArt)},
 base:'./',server:{
  host:'0.0.0.0',allowedHosts:['terminal.local'],
  // Keep Vite's default exclusions as well as private recording sessions
  // and receipts off the LAN development server.
  fs:{deny:['.env','.env.*','*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc','.yarnrc.yml','**/.git/**','**/artifacts/sound/**']},
 },
 build:{target:'es2022',rolldownOptions:{output:{codeSplitting:{groups:[
  {
   name:'vendor-rapier-simd',
   test:/\/@dimforge\/rapier3d-simd-compat\//,
  },
  {
   name:'vendor-three',
   test:/\/node_modules\/three\//,
  },
  {
   name:'presentation-shared',
   test:/\/(?:src\/render\/(?:world\/WorldDressing|RoomModelCache|camera\/CameraRig)\.ts|src\/game\/roguelike\/authoredRoomTopologies\.ts)$/,
  },
 ]}}}},
});

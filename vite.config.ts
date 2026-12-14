import {defineConfig} from 'vite';
import {readdirSync} from 'node:fs';

const uiArt = ['studio','berth13','u10'].flatMap(folder =>
 readdirSync('public/assets/ui/' + folder)
  .filter(name => name.endsWith('.webp') || /^key-portrait-.*\.png$/.test(name))
  .map(name => folder + '/' + name));

export default defineConfig({
 define: {__UI_ART__: JSON.stringify(uiArt)},
 base:'./',server:{host:'0.0.0.0',allowedHosts:['terminal.local']},
 build:{target:'es2022',rolldownOptions:{output:{codeSplitting:{groups:[{
  name:'presentation-shared',
  test:/\/(?:three\/build\/three\.core\.js|three\/examples\/jsm\/loaders\/GLTFLoader\.js|src\/render\/(?:world\/WorldDressing|RoomModelCache|camera\/CameraRig)\.ts|src\/game\/roguelike\/authoredRoomTopologies\.ts)$/,
 }]}}}},
});

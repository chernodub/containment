import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

// Lay out the archive renders at print resolution. The embedded font and
// the subjects are the same ones the player sees in Headquarters.
const groups = [
  ['Swarm',   '#75e3d8', ['crawler', 'skate', 'needle', 'leech', 'blister']],
  ['Hunters', '#ff936c', ['stalker', 'reaper', 'viper', 'harrier']],
  ['Ranged',  '#b9afff', ['spitter', 'mortar', 'quillback', 'siren']],
  ['Support', '#c4e982', ['carrier', 'weaver', 'bell', 'choir']],
  ['Heavy',   '#f7c163', ['brute', 'bastion', 'ram', 'mauler']],
];
const labels = {
  crawler: 'Swarm crawler', skate: 'Razor skate', leech: 'Blood leech',
  mortar: 'Mortar snail', carrier: 'Brood carrier', bell: 'Toll bell', ram: 'Gore ram',
};
const portraits = {};
for (const id of [...groups.flatMap(g => g[2]), 'warden', 'matron']) {
  portraits[id] = await readFile(`public/assets/ui/studio/specimen-${id}.webp`, 'base64');
}
const font = await readFile('public/fonts/BarlowCondensed-Bold.ttf', 'base64');
const browser = await chromium.launch({ args: ['--disable-gpu'] });
try {
  const page = await browser.newPage({ offline: true });
  const image = await page.evaluate(async ({groups, labels, portraits, font}) => {
    const face = new FontFace('Barlow Condensed', `url(data:font/ttf;base64,${font})`);
    document.fonts.add(await face.load());
    const atlas = document.createElement('canvas');
    const w=300, h=187, head=53, gap=4;
    atlas.width=2*(5*w-gap);
    atlas.height=2*(head+5*h-gap);
    const ctx = atlas.getContext('2d',{alpha:false});
    ctx.scale(2,2);
    ctx.textBaseline='middle';
    ctx.fillStyle='#061018';
    ctx.fillRect(0,0,atlas.width,atlas.height);
    function label(name,x,y,size,color='#eff7fa',align='center',space=.4) {
      ctx.font=`${size}px "Barlow Condensed"`;
      ctx.letterSpacing=space+'px';
      ctx.fillStyle=color;
      ctx.textAlign=align;
      ctx.fillText(name.toUpperCase(),x,y);
    }
    const card = async id => {
      const img = new Image();
      img.src='data:image/webp;base64,'+portraits[id];
      await img.decode();
      return img;
    };
    const fade=ctx.createLinearGradient(0,91,0,169);
    fade.addColorStop(0,'rgba(4,16,24,0)');
    fade.addColorStop(.58,'rgba(4,16,24,.34)');
    fade.addColorStop(1,'#041018');
    for (const [col,[heading,tint,ids]] of groups.entries()){
      const x=col*w;
      ctx.fillStyle='#132533';
      ctx.fillRect(x,0,w-gap,head-gap);
      ctx.fillStyle=tint;
      ctx.fillRect(x,0,w-gap,3);
      label(heading,x+(w-gap)/2,25,30,tint,'center',1.8);
      for (const [row,id] of ids.entries()) {
        ctx.save();
        ctx.translate(x,head+row*h);
        ctx.drawImage(await card(id),0,0,w-gap,166.5);
        ctx.fillStyle=fade;
        ctx.fillRect(0,0,w-gap,h-gap);
        label(labels[id]??id,(w-gap)/2,161,29);
        ctx.restore();
      }
    }
    for (const [id,col] of [['warden',1],['matron',3]]){
      const x=col*w,y=head+4*h;
      ctx.fillStyle='#12212b';
      ctx.fillRect(x,y,2*w-gap,h-gap);
      ctx.drawImage(await card(id),x,y,325.33,h-gap);
      const veil=ctx.createLinearGradient(x+200,y,x+326,y);
      veil.addColorStop(0,'rgba(18,33,43,0)');
      veil.addColorStop(1,'#12212b');
      ctx.fillStyle=veil;
      ctx.fillRect(x+200,y,126,h-gap);
      label('Guardian',x+335,y+62,24,'#ffc081','left',2);
      label(id,x+333,y+109,56,undefined,'left',1);
    }
    const output = document.createElement('canvas');
    output.width=atlas.width/2;
    output.height=atlas.height/2;
    const dest = output.getContext('2d',{alpha:false});
    dest.imageSmoothingQuality='high';
    dest.drawImage(atlas,0,0,output.width,output.height);
    return output.toDataURL('image/webp',.94).split(',')[1];
  },{groups,labels,portraits,font});
  const sheet = Buffer.from(image,'base64');
  await writeFile(process.argv[2]??'docs/readme/specimens.webp',sheet);
} finally {
  await browser.close();
}

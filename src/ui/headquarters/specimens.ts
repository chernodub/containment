import type { SpecimenView, StudyPose } from '../../render/BroodStudy';
import { plated } from '../../game/enemies/speciesTactics';
import { specimenImage } from '../studioArt';
import { icon } from '../icons';
import { escapeHtml } from '../screens/initialTemplates';
import type { Creature } from './progress';
import type { Exhibit } from './archives';

const initialView={yaw:-.65,pitch:.43,zoom:1};
const special: Partial<Record<Creature,string>> = {
  spitter:'Spit', mortar:'Lob', quillback:'Volley', siren:'Beam',
  weaver:'Ward', choir:'Mend', bell:'Pulse', ram:'Charge',
  matron:'Brood', warden:'Charge',
};

export function selectStudy(view:SpecimenView, id:Creature) {
  if(view.id!==id){view.broken=0;view.seekFrame=undefined;}
  view.id=id;
  if(id==='matron'||id==='warden')view.elite=false;
  if(view.pose==='melee'&&!special[id])view.pose='attack';
  return special[id];
}

export function newStudy(id:Creature):SpecimenView {
  return {...initialView,id,pose:'idle',elite:false,broken:0,firstPlate:'right',slow:false,paused:matchMedia('(prefers-reduced-motion: reduce)').matches};
}

export const plateControls = `<div class="study-plates" id="hq-plates" role="group" aria-label="Armor plates" hidden>
  <button id="hq-break" aria-label="Remove one armor plate" title="Remove one armor plate">−</button>
  <span aria-live="polite" aria-atomic="true"></span>
  <button id="hq-restore" aria-label="Restore one armor plate" title="Restore one armor plate">+</button>
</div>`;

export const attackControls = `<div class="study-timeline" id="hq-timeline" hidden>
  <div aria-hidden="true"><i></i><i hidden></i></div>
  <input id="hq-frame" type="range" min="0" max="1" step="1" value="0" aria-label="Attack frame"
    aria-description="Use the arrow keys to step. Enter jumps to a release. Space toggles playback."
    title="Drag to inspect the attack. Select a gold mark or press Enter to jump to a release.">
</div>`;

export function syncPlates(root:HTMLElement,view:SpecimenView){
  root.querySelector<HTMLElement>('#hq-timeline')!.hidden=view.pose!=='attack'&&view.pose!=='melee';
  const controls=root.querySelector<HTMLElement>('#hq-plates')!;
  controls.hidden=view.id!=='warden'&&!plated(view.id);
  if(controls.hidden)return;
  controls.querySelector('span')!.textContent=`Plates ${3-view.broken}/3`;
  controls.querySelector('#hq-break')!.setAttribute('aria-disabled',String(view.broken===3));
  controls.querySelector('#hq-restore')!.setAttribute('aria-disabled',String(view.broken===0));
}

export function specimenStage(view:SpecimenView, item:Exhibit, index:number) {
  const boss=view.id==='warden'||view.id==='matron';
  const action=special[view.id];
  const poses: [StudyPose,string][]=[['idle','Idle'],['walk','Move'],['attack',action??'Attack']];
  if(action)poses.push(['melee','Melee']);
  return `<section class="study-stage" aria-label="Specimen viewer">
    <div class="study-glass">
      ${specimenImage(view.id,view.elite)}
      <canvas id="hq-model" tabindex="0" role="img"
        aria-label="${view.elite?'Elite ':''}${escapeHtml(item.name)} in 3D. Drag or use arrow keys to turn. Use plus and minus to zoom. Home resets the view."></canvas>
      ${plateControls}
      ${attackControls}
      <span class="study-stamp">Scan ${String(index).padStart(2,'0')}</span>
      ${boss?'<b class="study-rank">Guardian</b>':`<div class="study-rank" role="group" aria-label="Rank">
        <button id="hq-regular" data-rank="regular" aria-pressed="${!view.elite}">Standard</button>
        <button id="hq-elite" data-rank="elite" aria-pressed="${view.elite}">${icon('elite')} Elite</button>
      </div>`}
    </div>
    <div class="study-tools">
      <div role="group" aria-label="Animation">${poses.map(([id,label])=>
        `<button id="hq-pose-${id}" data-pose="${id}" aria-pressed="${view.pose===id}">${label}</button>`).join('')}</div>
      <button id="hq-freeze">${view.paused?'Play':icon('pause')+' Pause'}</button>
      <button id="hq-slow" aria-label="Slow motion" aria-pressed="${view.slow}"
        title="Toggle slow motion">${view.slow?'0.4×':'1×'}</button>
      <div role="group" aria-label="Magnification">
        <button id="hq-out" aria-label="Zoom out" title="Zoom out">−</button>
        <button id="hq-fit" title="Reset view (Home)">Reset</button>
        <button id="hq-in" aria-label="Zoom in" title="Zoom in">+</button>
      </div>
    </div>
  </section>`;
}

export function specimenShelf(view:SpecimenView,items:Exhibit[]){
  // Keep the carousel's discovery order. The selected thumbnail is the
  // grid's one tab stop. A single scan never discloses a locked creature.
  return `<nav class="study-shelf" aria-label="Recovered specimens">
    ${items.map(item=>`<button id="hq-file-${item.id}" data-file="${item.id}"
      aria-label="${escapeHtml(item.name)}" title="${escapeHtml(item.name)}"
      aria-pressed="${item.id===view.id}" tabindex="${item.id===view.id?0:-1}">${specimenImage(item.id,view.elite)}</button>`).join('')}
  </nav>`;
}

export function bindStudy(root:HTMLElement,view:SpecimenView,
  choose:(id:string,focus:string)=>void,show:(focus:string)=>void){
  const button=(id:string)=>root.querySelector<HTMLButtonElement>('#hq-'+id)!;
  const canvas=view.canvas=root.querySelector<HTMLCanvasElement>('#hq-model')!;
  const zoom=(factor:number)=>{view.zoom=Math.max(.65,Math.min(1.95,view.zoom*factor));};
  const tilt=(pitch:number)=>{view.pitch=Math.max(.09,Math.min(1.48,pitch));};
  const reset=()=>Object.assign(view,initialView);
  let drag:{id:number;x:number;y:number;yaw:number;pitch:number}|undefined;
  canvas.onpointerdown=event=>{
    if(event.button!==0||event.pointerType!=='mouse')return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,yaw:view.yaw,pitch:view.pitch};
  };
  canvas.onpointermove=event=>{
    if(!drag||drag.id!==event.pointerId)return;
    view.yaw=drag.yaw-(event.clientX-drag.x)*Math.PI*2/canvas.clientWidth;
    tilt(drag.pitch+(event.clientY-drag.y)*Math.PI*.63/canvas.clientHeight);
  };
  canvas.onlostpointercapture=()=>{drag=undefined;};
  canvas.onwheel=event=>{
    if(event.ctrlKey||event.metaKey)return;
    event.preventDefault();
    zoom(Math.exp(-Math.sign(event.deltaY)*.10));
  };
  canvas.onkeydown=event=>{
    if(event.ctrlKey||event.metaKey||event.altKey)return;
    switch(event.key){
      case 'ArrowLeft':view.yaw+=Math.PI/12;break;
      case 'ArrowRight':view.yaw-=Math.PI/12;break;
      case 'ArrowDown':tilt(view.pitch+.16);break;
      case 'ArrowUp':tilt(view.pitch-.16);break;
      case '+':case '=':zoom(1.18);break;
      case '-':zoom(1/1.18);break;
      case 'Home':reset();break;
      case ' ':button('freeze').click();break;
      default:return;
    }
    event.preventDefault();
  };
  const adjustPlates=(step:number)=>{
    const next=view.broken+step;
    if(next<0||next>3)return;
    // Break the facing shoulder first. Turning a damaged model must
    // leave the wound on that same shoulder until fully restored.
    if(!view.broken)view.firstPlate=Math.sin(view.yaw)>0?'left':'right';
    view.broken=next;
    syncPlates(root,view);
  };
  syncPlates(root,view);
  button('break').onclick=()=>adjustPlates(1);
  button('restore').onclick=()=>adjustPlates(-1);
  button('fit').onclick=reset;
  button('in').onclick=()=>zoom(1.18);
  button('out').onclick=()=>zoom(1/1.18);
  button('freeze').onclick=()=>{
    view.paused=!view.paused;
    button('freeze').innerHTML=view.paused?'Play':icon('pause')+' Pause';
  };
  const track=root.querySelector<HTMLInputElement>('#hq-frame')!;
  const [first,second]=root.querySelectorAll<HTMLElement>('#hq-timeline i');
  let strike=0,repeat=0,usingMouse=false;
  view.presentFrame=(take,frame)=>{
    if(take.strike!==strike||take.repeat!==repeat||+track.max!==take.last){
      strike=take.strike;
      repeat=take.repeat;
      track.max=String(take.last);
      first.style.left=100*strike/take.last+'%';
      second.hidden=!repeat;
      if(repeat)second.style.left=100*repeat/take.last+'%';
    }
    const label=frame===strike?repeat?'First bite':'Release':repeat&&frame===repeat?'Second bite':'';
    track.value=String(frame);
    track.style.setProperty('--played',100*frame/take.last+'%');
    track.setAttribute('aria-valuetext',`Frame ${frame+1} of ${take.last+1}${label?', '+label:''}`);
  };
  const hold=(frame:number)=>{
    if(!view.paused)button('freeze').click();
    view.seekFrame=frame;
    track.value=String(frame);
  };
  track.onpointerdown=e=>{
    if(e.button!==0)return;
    usingMouse=true;
    hold(track.valueAsNumber);
  };
  track.oninput=()=>{
    let n=track.valueAsNumber;
    if(usingMouse){
      const snap=9*Number(track.max)/Math.max(1,track.clientWidth-14);
      if(Math.abs(n-strike)<=snap)n=strike;
      if(repeat&&Math.abs(n-repeat)<=snap)n=repeat;
    }
    hold(n);
  };
  track.onkeydown=e=>{
    usingMouse=false;
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key===' '||e.key==='Enter'){
      e.preventDefault();
      if(e.repeat)return;
      if(e.key===' ')button('freeze').click();
      else hold(repeat&&track.valueAsNumber>=strike&&track.valueAsNumber<repeat?repeat:strike);
    }
    if(e.key.startsWith('Arrow'))e.stopPropagation();
  };
  button('slow').onclick=()=>{
    view.slow=!view.slow;
    button('slow').setAttribute('aria-pressed',String(view.slow));
    button('slow').textContent=view.slow?'0.4×':'1×';
  };
  for(const control of root.querySelectorAll<HTMLButtonElement>('.study-stage [data-rank], .study-stage [data-pose]')){
    control.onclick=()=>{
      if(control.dataset.rank){
        // Keep the contact pose when comparing ranks with different windups.
        if(view.paused&&strike&&(view.pose==='attack'||view.pose==='melee')){
          if(track.valueAsNumber===strike)view.seekFrame='strike';
          else if(repeat&&track.valueAsNumber===repeat)view.seekFrame='repeat';
        }
        view.elite=control.dataset.rank==='elite';
      }
      if(control.dataset.pose){
        view.seekFrame=undefined;
        view.pose=control.dataset.pose as StudyPose;
      }
      show(control.id);
    };
  }
  const tiles=[...root.querySelectorAll<HTMLButtonElement>('.study-shelf [data-file]')];
  for(const [index,tile] of tiles.entries()){
    tile.onclick=()=>choose(tile.dataset.file!,tile.id);
    tile.onkeydown=event=>{
      const columns=getComputedStyle(tile.parentElement!).gridTemplateColumns.split(' ').length;
      let next=index;
      switch(event.key){
        case 'ArrowLeft':next--;break;
        case 'ArrowRight':next++;break;
        case 'ArrowUp':next-=columns;break;
        case 'ArrowDown':next+=columns;break;
        case 'Home':next=0;break;
        case 'End':next=tiles.length-1;break;
        default:return;
      }
      event.preventDefault();
      tiles[Math.min(tiles.length-1,Math.max(0,next))].click();
    };
  }
}

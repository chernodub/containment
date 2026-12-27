import {CONDITION_LIGHT_RADIUS} from './game/roguelike/shipConditions';
import {aimPointer} from './aimPointer';
import {ranged} from './game/enemies/speciesTactics';
import type {DepthGame,GameInput} from './DepthGame';
import type {DepthRenderer} from './render/DepthRenderer';
const WEAPONS=['pistol','rifle','shotgun','plasma','rocket'] as const;
const LEGACY_KEY_CODES:Readonly<Record<string,string>>={
 x:'KeyX',c:'KeyC',y:'KeyY',enter:'Enter',shift:'ShiftLeft',q:'KeyQ',f:'KeyF',v:'KeyV',r:'KeyR',g:'KeyG',e:'KeyE',
 w:'KeyW',a:'KeyA',s:'KeyS',d:'KeyD',arrowup:'ArrowUp',arrowdown:'ArrowDown',
 arrowleft:'ArrowLeft',arrowright:'ArrowRight',' ':'Space',escape:'Escape',
 '1':'Digit1','2':'Digit2','3':'Digit3','4':'Digit4','5':'Digit5',
};
const GAMEPLAY_CODES=new Set([...Object.values(LEGACY_KEY_CODES),'ShiftRight']);
/** Native input uses physical positions; key-only fallback preserves synthetic callers. */
function gameplayCode(event:KeyboardEvent):string|undefined{
 if(event.code)return GAMEPLAY_CODES.has(event.code)?event.code:undefined;
 const key=event.key.toLowerCase();return Object.hasOwn(LEGACY_KEY_CODES,key)?LEGACY_KEY_CODES[key]:undefined;
}
function shortcutModifier(event:KeyboardEvent):boolean{
 return event.ctrlKey||event.metaKey||event.altKey||/^(Control|Meta|Alt)(Left|Right)$/.test(event.code)
  ||!event.code&&['control','meta','alt','altgraph'].includes(event.key.toLowerCase());
}
/** Any focusable HUD/overlay owns its native keyboard interaction. */
function uiOwnsKeys(target: HTMLElement|null): boolean {
 if(target?.tagName==='CANVAS')return false;
 return !!(target?.isContentEditable || target?.closest?.('button,a[href],input,select,textarea,summary,[contenteditable],[tabindex],[role="button"],[role="tab"],[role="slider"]') || target?.matches?.('input,select,textarea,[contenteditable="true"],[contenteditable=""]'));
}
/** Desktop keyboard movement, mouse aiming and Space aim assist. */
export class InputController {
 private keys=new Set<string>();private mouse={x:0,y:0,active:false};private held=false;
 assistedTarget:{x:number;y:number}|null=null;
 private pressed=false;
 private get shooting(){return this.held||this.pressed;}
 private set shooting(value:boolean){this.held=value;}
 constructor(private game:DepthGame,private view:DepthRenderer,private onPause:(toggle?:boolean)=>void,private gameplayReady:()=>boolean=()=>true,private onLoadoutChange?:()=>void){
  const canvas=view.canvas;
  const trackPointer=(e:PointerEvent)=>{
   if(e.pointerType!=='mouse')return;
   const rect=view.pointerBounds;
   // Retain the edge position on exit, including captured drags. Never let
   // off-window coordinates extend aim or camera look-ahead beyond the view.
   this.mouse={x:Math.max(rect.left,Math.min(rect.right,e.clientX)),
    y:Math.max(rect.top,Math.min(rect.bottom,e.clientY)),active:true};
   if(!(e.buttons&1))this.shooting=false;
  };
  canvas.addEventListener('pointermove',trackPointer);
  canvas.addEventListener('pointerleave',trackPointer);
  canvas.addEventListener('pointerdown',e=>{if(!this.gameplayReady()||e.pointerType!=='mouse'||e.button!==0||game.status!=='playing')return;canvas.focus?.({preventScroll:true});
   if(game.inScene){game.interact();return;}
   this.pressed=true;this.shooting=true;this.mouse={x:e.clientX,y:e.clientY,active:true};canvas.setPointerCapture(e.pointerId);});['pointerup','pointercancel','lostpointercapture'].forEach(t=>canvas.addEventListener(t,()=>{this.shooting=false;if(t==='pointercancel')this.pressed=false;}));
  window.addEventListener('mouseup',e=>{if(e.button===0)this.shooting=false;},true);
  document.addEventListener('keydown',e=>{
   if(e.defaultPrevented)return;
   if(shortcutModifier(e)){this.keys.clear();game.turnKey(false);return;}
   const code=gameplayCode(e),target=e.target as HTMLElement|null;
   if(code!=='Escape'&&uiOwnsKeys(target)){this.reset();return;}
   if(!code)return;
   if(game.status==='playing'&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))e.preventDefault();
   if(code==='Escape'){if(!e.repeat){if(game.status==='playing'||game.status==='paused')e.preventDefault();this.onPause(true);}return;}
   if(!this.gameplayReady()||game.status!=='playing')return;
   if(game.inScene){
    if(code==='Enter'||code==='KeyC'||code==='KeyX'||code==='KeyY'){
     e.preventDefault();
     if(!e.repeat&&!this.keys.has(code)){
      this.keys.add(code);
      if(code==='KeyX')game.interact();
      else if(code==='KeyY')game.turnKey(true);
      else game.advanceDialogue(code==='KeyC');
     }
     return;
    }
    if(!['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))return;
   }
   if(this.keys.has(code))return;
   this.keys.add(code);
   if(e.repeat)return;
   const slot=({ShiftLeft:'dash',ShiftRight:'dash',KeyQ:'tactical',KeyF:'power',KeyV:'overdrive'} as const)[code as 'ShiftLeft'|'ShiftRight'|'KeyQ'|'KeyF'|'KeyV'];
   if(slot){const intent=this.sample();if(intent.angle!==null)game.player.angle=intent.angle;game.setAimPoint(intent.aimPoint??null);game.abilities.setIntent(intent.x,intent.y,intent.aimPoint??null);game.useAbility(slot);}
   if(code==='KeyR')game.reload(this.sample().angle??game.player.angle);
   else if(code==='KeyG')game.grenade(this.mouse.active?this.view.pointer(this.mouse.x,this.mouse.y):null);
   else if(code==='KeyE')game.heal();
   else if(/^Digit[1-5]$/.test(code))game.switchWeapon(WEAPONS[Number(code.slice(-1))-1]);
   else return;
   this.onLoadoutChange?.();
  });
  document.addEventListener('focusin',e=>{if(uiOwnsKeys(e.target as HTMLElement|null))this.reset();});
  document.addEventListener('keyup',e=>{
   const code=gameplayCode(e);if(code)this.keys.delete(code);
   if(code==='KeyY')game.turnKey(false);
   if(shortcutModifier(e))this.keys.clear();
  });
  window.addEventListener('blur',()=>{this.reset();this.onPause();});document.addEventListener('visibilitychange',()=>{if(document.hidden){this.reset();this.onPause();}});document.addEventListener('contextmenu',e=>e.preventDefault());
 }
 reset(){this.assistedTarget=null;this.game.turnKey(false);this.keys.clear();this.pressed=false;this.shooting=false;this.mouse.active=false;this.game.setAimPoint(null);}
 read():GameInput{
  const input=this.sample();
  this.pressed=false;
  return input;
 }
 private sample():GameInput{this.assistedTarget=null;if(!this.gameplayReady()){this.reset();return{x:0,y:0,fire:false,angle:null,autoAim:false};}const k=this.keys;const x=(k.has('KeyD')||k.has('ArrowRight')?1:0)-(k.has('KeyA')||k.has('ArrowLeft')?1:0),y=(k.has('KeyS')||k.has('ArrowDown')?1:0)-(k.has('KeyW')||k.has('ArrowUp')?1:0);if(this.game.inScene)return{x,y,fire:false,angle:null,autoAim:false};let angle:number|null=null;let aimPoint:{x:number;y:number}|null=null;if(this.mouse.active){const point=aimPointer(this.view,this.game,this.mouse.x,this.mouse.y);if(point){aimPoint=point;if(this.shooting||!k.has('Space'))angle=Math.atan2(point.y-this.game.player.y,point.x-this.game.player.x);}}// Resolve screen-dependent aim assist at the input boundary. The game receives
  // an explicit angle and never calls back into a renderer to select a target.
  let locked=false;
  if(k.has('Space')&&!this.shooting){
   const q=this.game.boss.snapshot,player=this.game.player;
   // Only a closer candidate (or the lower ID on a tie) needs a visibility
   // and line-of-sight query. Keep the original range and offscreen rules.
   const range=this.game.condition?.id==='dark'?CONDITION_LIGHT_RADIUS:720;
   let nearest:number=range, selectedId=Infinity;
   angle=player.angle;
   for(const t of this.game.targets()){
    if(t.health<=0||t.id===-1&&!q.vulnerable)continue;
    const dx=t.x-player.x,dy=t.y-player.y,distance=Math.hypot(dx,dy);
    if(distance>=range||distance>nearest||distance===nearest&&t.id>=selectedId)continue;
    if(!this.view.visible(t.x,t.y)){
     if(distance>430)continue;
     const enemy=this.game.enemies.getSnapshot(t.id);
     if(!(enemy&&ranged(enemy.type)||enemy?.pendingAttack||enemy?.chargeMs||
      enemy?.meleePhase==='windup'||enemy?.meleePhase==='strike'||t.id===-1))continue;
    }
    if(!this.game.canAutoAim(t))continue;
    locked=true;
    this.assistedTarget=t;nearest=distance;selectedId=t.id;angle=Math.atan2(dy,dx);
   }
  }
  return{x,y,angle,aimPoint,autoAim:false,fire:this.shooting||locked};}
}

/** Diagnostic only (no gate): counts the words a player can read on screen right now.
 *  `transient` is text that appears because of combat (callouts, receipts, toasts, hints, labels); `chrome` is the standing HUD
 *  (vitals, dock, room panel). A word is a whitespace-separated token with a letter in it, so numerals, key caps of one letter and
 *  bare counts like "x2" are not sentences; `tokens` also lists them for the record. Runs in the page. */
export function countCombatWords(){
  const TRANSIENT='#capstone-callout,#capstone-bursts,#hud-toasts,#contextual-onboarding,#room-objective,.mastery-layer,.siege-label,#combat-text,#threat-indicators,#ability-denial,#work-strip,.settlement-note,.combat-icon-burst,.combat-pop,#story-hud,#story-presentation,#story-prompt,.ability-tooltip';
  const visible=node=>{
    for(let e=node;e&&e!==document.body;e=e.parentElement){
      if(e.hidden)return false;
      const s=getComputedStyle(e);
      if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)<.12)return false;
    }
    return true;
  };
  const result={transient:0,chrome:0,tokens:[]};
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const text=node.nodeValue?.replace(/\s+/g,' ').trim();
    const parent=node.parentElement;
    if(!text||!parent||['SCRIPT','STYLE','NOSCRIPT'].includes(parent.tagName)||!visible(parent))continue;
    const box=parent.getBoundingClientRect();
    // Key caps are controls, not words; a 1px clipped node is announced text, not drawn.
    if(parent.closest('kbd')||box.width<=2||box.height<=2)continue;
    if(!box.width||!box.height||box.right<0||box.bottom<0||box.left>innerWidth||box.top>innerHeight)continue;
    const words=text.split(' ').filter(t=>/[A-Za-z]{2,}/.test(t));
    if(!words.length)continue;
    const kind=parent.closest(TRANSIENT)?'transient':'chrome';
    result[kind]+=words.length;
    result.tokens.push([kind,text]);
  }
  return result;
}

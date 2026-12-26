import type {UiCue} from '../../game/audio/contract';

// Only choices that carry a preview get a detent. Plain text, sliders, links,
// the transcript and a stationary pointer over a newly drawn panel stay silent.
const previews = 'button:is(.action,[data-mutation],[data-handling],[data-route],[data-purchase],[data-terminal],[data-difficulty],[data-liaison],[data-infinite-rig]):enabled:not([aria-disabled=true],[data-inspect=true])';
const blocked = 'button:disabled:is(#reroll,#claim,[data-purchase],#hq-specialize,#hq-train,#hq-repair,#infinite-begin)';

export function installControlSounds(root: HTMLElement, play: (cue: Extract<UiCue,'hover'|'denied'>) => void) {
  const controller = new AbortController();
  const {signal} = controller;
  let pointer: Element | null = null;
  let pending: number | undefined;
  const cancel = () => {
    window.clearTimeout(pending);
    pointer = null;
  };
  const resting = (key: Element) => root.contains(key) && !key.closest('[inert]') && document.hasFocus();

  root.addEventListener('pointermove', event => {
    if (event.buttons || !(event.target instanceof Element)) return;
    const key = event.target.closest(previews);
    if (pointer === key) return;
    cancel();
    pointer = key;
    if (key) pending = window.setTimeout(() => {
      if (resting(key) && key.matches(':hover')) play('hover');
    }, 90);
  }, {signal, passive: true});
  root.addEventListener('pointerdown', event => {
    cancel();
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    const key = event.target.closest(blocked);
    if (key && resting(key)) play('denied');
  }, {signal, capture: true});
  root.addEventListener('pointerleave', cancel, {signal});
  root.addEventListener('click', cancel, {signal, capture: true});

  // Observe where native focus actually lands. A shortcut that commits a
  // choice or replaces the screen already has a sound of its own.
  window.addEventListener('keydown', event => {
    if (!root.childElementCount) return;
    cancel();
    if (event.repeat || !/^(Tab|Home|End|Arrow(Left|Right|Up|Down))$/.test(event.key)) return;
    const from = document.activeElement;
    pending = window.setTimeout(() => {
      const key = document.activeElement;
      if (from?.isConnected && key !== from && key?.matches(previews) && resting(key)) play('hover');
    }, 45);
  }, {signal, capture: true});
  window.addEventListener('blur', cancel, {signal});
  return () => { cancel(); controller.abort(); };
}

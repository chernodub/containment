import { DEFAULT_MASTER_VOLUME, type AudioPreferences } from '../../../game/audio/preferences';

const marks = {
  continue: '<path d="M17 7 Q17 3 21 5 L50 22 Q54 24 50 26 L21 43 Q17 45 17 41Z"/>',
  start:
    '<path fill-rule="evenodd" d="M30 1L56 45 30 35 4 45ZM30 13 19 34 30 29 41 34Z"/><path d="M27 37 30 38 33 37 30 47Z"/>',
  infinite:
    '<path fill="none" stroke="currentColor" stroke-width="6.8" d="M30 24C24 16 21 11 14 11A13 13 0 0 0 14 37C27 37 32 11 46 11A13 13 0 0 1 46 37C38 37 35 30 30 24Z" transform="translate(4 3) scale(.87)"/>',
  headquarters:
    '<path fill-rule="evenodd" d="M30 2 52 15V37L30 48 8 37V15ZM30 9 14 18V33L20 36V21L30 15 40 21V36L46 33V18ZM26 40 30 42 34 40V24L30 21 26 24Z"/>',
};
const note = `<span class="tape" aria-hidden="true">Upgrade ready<svg class="curl" viewBox="0 0 37 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5Q24 1 26 29M17 19 26 29 33 17"/></svg></span>`;

export function modeKey(
  id: keyof typeof marks,
  name: string,
  status: string,
  readout: string,
  progress = 0,
  repair = false,
) {
  const action = [...new Set([name, status, readout])].join('. ');
  return `<button id="${id}" class="action" data-status="${status}" data-readout="${readout}" data-progress="${progress}" aria-label="${action}">
    <span class="cap">
      <svg viewBox="0 0 60 48" aria-hidden="true" fill="currentColor">${marks[id]}</svg>
      <span class="name">${name}</span>
    </span>${repair ? note : ''}
  </button>`;
}

export const instrument = `<div class="instrument">
  <div class="tube" aria-hidden="true"><div class="tube-inner">
    <div class="status"></div><div class="readout"></div>
    <div class="gauge">${'<i></i>'.repeat(20)}</div>
  </div></div>
</div>`;

export const volumeDial = `<button id="title-audio" aria-label="Master audio" aria-pressed="false">
  <span class="scale" aria-hidden="true">${Array.from({ length: 23 }, (_, i) => `<i style="--a:${i * 12 - 132}deg"></i>`).join('')}</span>
  <span class="sleeve"><span class="knob"></span></span>
  <span class="caption"><i></i><span>Audio</span></span>
</button>`;

/** One object per rendered menu. The screen manager replaces the whole subtree. */
export function bindConsole(root: HTMLElement, play: () => void) {
  const panel = root.querySelector<HTMLElement>('.fd-console');
  if (!panel) return;
  const tube = panel.querySelector<HTMLElement>('.tube-inner')!;
  const label = tube.querySelector<HTMLElement>('.status')!;
  const readout = tube.querySelector<HTMLElement>('.readout')!;
  const segments = tube.querySelectorAll('i');
  const keys = [...panel.querySelectorAll<HTMLElement>('button:enabled, summary')];
  const record = panel.querySelector<HTMLDetailsElement>('.title-field-record');
  let selected: HTMLElement | undefined;
  const select = (key: HTMLElement, withSound = true) => {
    if (!key.classList.contains('action') || selected === key) return;
    selected?.classList.remove('lit');
    selected = key;
    key.classList.add('lit');
    label.textContent = key.dataset.status!;
    const text = key.dataset.readout!;
    readout.textContent = text;
    readout.style.setProperty('--length', String(text.length));
    readout.classList.toggle('long', text.length > 18);
    segments.forEach((bar, i) => bar.classList.toggle('on', i < Number(key.dataset.progress)));
    panel.dataset.picture = key.id;
    if (withSound) play();
  };
  select(keys[0], false);
  if (panel.inert) return;
  for (const key of keys) {
    key.addEventListener('focus', () => select(key));
    // Keep native Enter/Space aligned with the illuminated destination.
    key.addEventListener('pointermove', () => {
      if (key.classList.contains('action') && key !== document.activeElement) key.focus({ preventScroll: true });
    });
  }
  panel.addEventListener('pointerdown', (event) => {
    if (record?.open && event.target instanceof Node && !record.contains(event.target)) record.open = false;
  });
  record?.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && !record.contains(event.relatedTarget)) record.open = false;
  });
  panel.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    if (event.key === 'Escape' && record?.open) {
      event.preventDefault();
      record.open = false;
      return;
    }
    const step = ['ArrowLeft', 'ArrowUp'].includes(event.key)
      ? -1
      : ['ArrowRight', 'ArrowDown'].includes(event.key)
        ? 1
        : 0;
    if (!step && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const i = keys.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === 'Home' ? 0 : event.key === 'End' ? keys.length - 1 : (i + step + keys.length) % keys.length;
    keys[next].focus({ preventScroll: true });
  });
}

/** The physical knob and the Settings slider share one persisted master level. */
export function bindVolumeDial(
  dial: HTMLButtonElement,
  initial: AudioPreferences,
  commit: (sound: AudioPreferences, click: boolean) => void,
) {
  const caption = dial.querySelector<HTMLElement>('.caption span')!;
  let sound = initial;
  let drag: { x: number; y: number; level: number; moved: boolean } | undefined;
  const level = () => (sound.muted ? 0 : Math.round(sound.master * 100));
  const show = () => {
    dial.style.setProperty('--rotation', `${level() * 2.64 - 132}deg`);
    dial.setAttribute('aria-pressed', String(level() > 0));
    dial.setAttribute('aria-label', `Master audio ${level()}%. Toggle sound or use plus and minus to adjust.`);
    dial.title = `Master volume ${level()}% · Click to ${level() ? 'mute' : 'unmute'}, drag or scroll to adjust`;
  };
  const set = (value: number) => {
    const next = Math.max(0, Math.min(100, Math.round(value)));
    if (next === level()) return;
    const tick = Math.floor(next / 10) !== Math.floor(level() / 10);
    sound = { ...sound, master: next / 100, muted: false };
    commit(sound, tick);
    show();
  };
  show();
  dial.addEventListener('click', (event) => {
    if (event.detail && drag?.moved) {
      drag = undefined;
      return;
    }
    sound = { ...sound, master: sound.master || DEFAULT_MASTER_VOLUME, muted: level() > 0 };
    commit(sound, true);
    show();
  });
  dial.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || !['+', '=', '-', '_'].includes(event.key)) return;
    event.preventDefault();
    set(level() + (['+', '='].includes(event.key) ? 5 : -5));
  });
  // One conventional wheel notch is about 100 CSS pixels. Accumulate smaller
  // trackpad deltas so scrolling doesn't issue a write for every input sample.
  let wheelPixels = 0;
  dial.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey || !event.deltaY) return;
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 32 :
        event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 100 : 1;
      if (wheelPixels * event.deltaY < 0) wheelPixels = 0;
      wheelPixels += Math.max(-100, Math.min(100, event.deltaY * unit));
      const change = Math.trunc(wheelPixels / 20);
      wheelPixels -= 20 * change;
      if (change) set(level() - change);
    },
    { passive: false },
  );
  dial.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, level: level(), moved: false };
    dial.setPointerCapture(event.pointerId);
  });
  dial.addEventListener('pointermove', (event) => {
    if (!drag || !dial.hasPointerCapture(event.pointerId)) return;
    const delta = drag.y - event.clientY + (event.clientX - drag.x) * 0.65;
    if (Math.abs(delta) < 4 && !drag.moved) return;
    drag.moved = true;
    dial.classList.add('turning');
    set(drag.level + delta);
    caption.textContent = level() + '%';
  });
  dial.addEventListener('lostpointercapture', () => {
    dial.classList.remove('turning');
    caption.textContent = 'Audio';
  });
}

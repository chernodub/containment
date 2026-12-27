import { replayLine } from './replay';
import { incidentRecords, rescueSummary } from './incidentRecords';
import type { DepthGame } from '../../DepthGame';
import type { DepthRenderer } from '../../render/DepthRenderer';
import { AI, DISH, PILOT } from '../../game/campaign/screenplay';
import { getCampaign, projectWorld } from '../gameAdapter';
import { CryoCanopy } from './CryoCanopy';
import { isPassengerMessage, passengerMessages } from '../../game/campaign/recordings';
import './campaign.css';

const markup = `
  <div class="scene-vignette"></div>
  <div class="scene-location"><small></small><strong></strong><div class="scene-task"></div><span class="scene-walk"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</span></div>
  <div class="scene-guide" aria-hidden="true">
    <svg viewBox="0 0 32 32"><path d="M3 9 16 15 29 9 16 24Z" fill="currentColor"/></svg><span></span>
  </div>
  <div class="scene-instrument"></div>
  <div class="scene-save" role="status" hidden></div>
  <div class="sr-only" role="alert" aria-atomic="true"></div>
  <label class="scene-tuner" hidden>
    <span><b>Aim at New Earth</b> <span>Drag or use <kbd>A</kbd> <kbd>D</kbd></span></span>
    <span class="dish-scale">
      <i aria-hidden="true"></i>
      <input type="range" min="0" max="${DISH.limit}" value="0" step="1"
        aria-label="Dish angle in degrees. Aim for ${DISH.bearing} degrees.">
    </span>
    <span class="dish-angles"><span></span><b>PURSER &nbsp; ${DISH.bearing}°</b></span>
  </label>
  <section class="scene-interlock" aria-labelledby="turn-title" hidden>
    <small>Reactor control &nbsp; / &nbsp; Local only</small>
    <h2 id="turn-title">Destroy Meridian</h2>
    <p id="turn-warning">${rescueSummary} Overloading the reactor will stop them.
      <strong>You and all 4,111 sleeping passengers will die.</strong> There is no escape. This cannot be undone.</p>
    ${incidentRecords}
    <button type="button" aria-describedby="turn-warning turn-stop">
      <i aria-hidden="true"></i><span>Hold <kbd>Y</kbd> to turn Key II</span>
    </button>
    <div id="turn-stop">Hold for 2.4 seconds · Release to cancel</div>
  </section>
  <button type="button" class="scene-act"><kbd>X</kbd><b></b></button>
  <div class="scene-subtitles">
    <div class="scene-caption">
      <strong class="scene-speaker"></strong><p></p>
    </div>
    <div class="scene-keys">
      <button type="button" data-next>Next <kbd>Enter</kbd></button>
      <button type="button" data-review>Review <kbd>J</kbd></button>
      <button type="button" data-skip>Skip dialogue <kbd>C</kbd></button>
    </div>
  </div>`;

const set = (element: HTMLElement, value: string) => {
  if (element.textContent !== value) element.textContent = value;
};
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Keep the scene in the live world. Only speech and the control within reach take pointer input. */
export class CampaignHud {
  private host = document.createElement('section');
  private announcement = document.createElement('span');
  private canopy: CryoCanopy;
  private location: HTMLElement;
  private task: HTMLElement;
  private address: HTMLElement;
  private room: HTMLElement;
  private guide: HTMLElement;
  private range: HTMLElement;
  private action: HTMLButtonElement;
  private actionLabel: HTMLElement;
  private subtitles: HTMLElement;
  private speaker: HTMLElement;
  private speech: HTMLElement;
  private instrument: HTMLElement;
  private saveNote: HTMLElement;
  private warning: HTMLElement;
  private consent: string;
  private tuner: HTMLElement;
  private dial: HTMLInputElement;
  private angle: HTMLElement;
  private interlock: HTMLElement;
  private travel: HTMLElement;
  private point = {x: 0, y: 0, visible: false};
  private head = {x: 0, y: 0, visible: false};
  private next: HTMLElement;
  private skip: HTMLElement;
  private lastBeat = '';

  constructor(private game: DepthGame, private renderer: DepthRenderer, parent: HTMLElement, review: () => void,
    private ready: () => boolean, private voicesAvailable: () => boolean) {
    const host = this.host;
    host.id = 'meridian';
    host.hidden = true;
    host.setAttribute('aria-label', 'Meridian story');
    host.innerHTML = markup;
    this.canopy = new CryoCanopy(host);
    const find = (selector: string) => host.querySelector<HTMLElement>(selector)!;
    this.location = find('.scene-location');
    this.task = find('.scene-task');
    this.address = find('.scene-location small');
    this.room = find('.scene-location strong');
    this.guide = find('.scene-guide');
    this.range = find('.scene-guide span');
    this.action = find('.scene-act') as HTMLButtonElement;
    this.actionLabel = find('.scene-act b');
    this.subtitles = find('.scene-subtitles');
    this.speaker = find('.scene-speaker');
    this.speech = find('.scene-subtitles p');
    this.instrument = find('.scene-instrument');
    this.instrument.addEventListener('pointerdown', event => {
      if ((event.target as Element).closest('summary')) event.preventDefault();
    });
    // Keep arrow navigation within the selector. X still uses the console after
    // choosing a tape or comparing readings, including when outside its radius.
    this.instrument.addEventListener('keydown', event => {
      if (event.code !== 'KeyX' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || !this.ready()) return;
      event.preventDefault();
      event.stopPropagation();
      this.game.interact();
      this.renderer.canvas.focus({preventScroll: true});
    });
    this.saveNote = find('.scene-save');
    this.warning = find('[role=alert]');
    this.consent = ['#turn-title','#turn-warning','.scene-interlock button','#turn-stop']
      .map(selector => find(selector).textContent!.trim()).join('. ');
    this.tuner = find('.scene-tuner');
    this.dial = find('.dish-scale input') as HTMLInputElement;
    this.angle = find('.dish-angles span');
    this.tuner.style.setProperty('--target', DISH.bearing / DISH.limit * 100 + '%');
    this.dial.addEventListener('input', () => {
      if (this.ready()) this.game.aimDish(this.dial.valueAsNumber);
    });
    this.dial.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || !this.ready()) return;
      if (e.code === 'KeyA' || e.code === 'KeyD') {
        e.preventDefault();
        this.dial.valueAsNumber += e.code === 'KeyA' ? -1 : 1;
        this.game.aimDish(this.dial.valueAsNumber);
      }
    });
    this.interlock = find('.scene-interlock');
    this.interlock.querySelectorAll('summary').forEach(summary => {
      summary.addEventListener('pointerdown', event => event.preventDefault());
    });
    this.travel = find('.scene-interlock i');
    this.bindKey(find('.scene-interlock button'));
    this.next = find('[data-next]');
    this.skip = find('[data-skip]');
    parent.append(host);
    // Keep an empty live region mounted before the first subtitle. The HUD
    // itself can be hidden or inert when a recording becomes unavailable.
    this.announcement.className = 'sr-only';
    this.announcement.setAttribute('role', 'status');
    this.announcement.setAttribute('aria-live', 'polite');
    this.announcement.setAttribute('aria-atomic', 'true');
    parent.after(this.announcement);
    const bind = (selector: string, press: () => void) => {
      const button = find(selector);
      button.addEventListener('pointerdown', event => event.preventDefault());
      button.addEventListener('click', () => {
        if (!this.ready() || this.game.status !== 'playing') return;
        press();
        if (this.game.status==='playing') this.renderer.canvas.focus({preventScroll: true});
      });
    };
    bind('[data-review]', review);
    bind('[data-next]', () => this.game.advanceDialogue());
    bind('[data-skip]', () => this.game.advanceDialogue(true));
    bind('.scene-act', () => this.game.interact());
  }

  /** Space/Enter on the focused control and the mouse require the same
   * uninterrupted hold as Y. A click, key repeat or focus change never turns it. */
  private bindKey(button: HTMLElement) {
    const stop = () => this.game.turnKey(false);
    button.addEventListener('pointerdown', e => {
      if (!this.ready() || e.pointerType !== 'mouse' || e.button !== 0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      this.game.turnKey(true);
    });
    button.addEventListener('pointermove', e => {
      if (!button.hasPointerCapture(e.pointerId)) return;
      const box = button.getBoundingClientRect();
      if (!(e.buttons & 1) || e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) stop();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) button.addEventListener(type, stop);
    const turnsKey = (e: KeyboardEvent) => ['Space', 'Enter', 'KeyY'].includes(e.code);
    button.addEventListener('keydown', e => {
      if (!turnsKey(e) || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (this.ready() && !e.repeat) this.game.turnKey(true);
    });
    button.addEventListener('keyup', e => { if (turnsKey(e)) stop(); });
  }

  present(reduced: boolean, flash: number) {
    const {game, host} = this;
    const frame = getCampaign(game);
    if (!frame?.quiet || game.status !== 'playing') {
      if (!host.hidden) {
        host.hidden = true;
        set(this.announcement, '');
        set(this.warning, '');
        this.canopy.update(null, 0, true, 0);
        document.body.removeAttribute('data-scene');
        this.lastBeat = '';
      }
      return;
    }
    if (this.ready() && replayLine(frame)) this.game.advanceDialogue();
    const {beat, seconds, action, line} = frame;
    const pod = beat === 'sealed' || beat === 'cracked' || beat === 'opening' ? beat : null;
    if (this.lastBeat !== beat) {
      this.lastBeat = beat;
      document.body.dataset.scene = beat;
      host.hidden = false;
      this.location.hidden = !!pod || frame.stage === 'finale' || !!action?.turnKey;
      set(this.address, 'MIGRATION SHIP MERIDIAN   /   ' + String(game.node.depth + 1).padStart(2, '0'));
      set(this.room, game.storyRoom?.name ?? '');
      this.task.hidden = !action?.site;
      set(this.task, action?.verb ?? '');
      set(this.actionLabel, action?.verb ?? '');
      this.interlock.hidden = !action?.turnKey;
      if (!action?.turnKey) this.interlock.querySelectorAll('details[open]').forEach(record => record.removeAttribute('open'));
      set(this.warning, action?.turnKey ? this.consent : '');
      if (!action?.aimDish && document.activeElement === this.dial) this.renderer.canvas.focus({preventScroll: true});
      this.tuner.hidden = !action?.aimDish;
      this.instrument.innerHTML = instrumentFor(beat);
      const passenger = frame.message && passengerMessages[frame.message];
      if (beat === 'uplink-send') {
        this.instrument.innerHTML = '<label>Attach a message <select><option value="">None</option>' +
          Object.entries(passengerMessages).map(([id, [,name]]) => `<option value="${id}">${name}</option>`).join('') +
          '</select></label><span aria-live="polite"></span>';
        const menu = this.instrument.querySelector('select')!;
        const text = this.instrument.querySelector('span')!;
        menu.value = frame.message ?? '';
        set(text, passenger?.[3] ?? '');
        let pointer = false;
        menu.onpointerdown = () => { pointer = true; };
        menu.onkeydown = () => { pointer = false; };
        menu.onchange = () => {
          const message = isPassengerMessage(menu.value) ? menu.value : undefined;
          if (game.attachMessage(message)) set(text, message ? passengerMessages[message][3] : '');
          if (pointer) this.renderer.canvas.focus({preventScroll: true});
        };
      } else if (passenger && ['uplink-ack','brake-cold','names'].includes(beat)) {
        const [,name, pod] = passenger;
        if (beat === 'brake-cold') this.instrument.innerHTML = `<b>${name}</b><span>${pod} · Asleep</span><span>Consent to purge · Never asked</span>`;
        else this.instrument.innerHTML += `<span>${beat === 'names' ? 'In memory of' : 'Message received from'} ${name}</span>`;
      }
      this.instrument.hidden = !this.instrument.firstElementChild;
      host.toggleAttribute('data-pod', !!pod);
      host.toggleAttribute('data-shot', !!frame.current?.shot);
    }
    const status = game.checkpointStatus;
    const saved = status === 'saved' && ((frame.stage === 'after' && frame.time < 2.4) || beat === 'key-commit');
    this.saveNote.hidden = !saved && !game.checkpointWarning;
    if (!this.saveNote.hidden) {
      this.saveNote.toggleAttribute('data-warning', !saved);
      if (this.saveNote.title !== game.checkpointNote) this.saveNote.title = game.checkpointNote;
      set(this.saveNote, saved ? 'Checkpoint saved' : status === 'superseded' ? 'Checkpoint changed in another tab · Saving stopped' : status === 'unavailable' ? 'Saving unavailable'
        : status === 'clear-failed' ? 'Couldn’t remove old save' : 'Save failed · Progress at risk');
    }
    if (action?.turnKey) this.travel.style.transform = 'scaleX(' + frame.progress + ')';
    if (action?.aimDish) {
      const bearing = Math.round(frame.bearing);
      if (document.activeElement !== this.dial) this.dial.valueAsNumber = bearing;
      this.tuner.style.setProperty('--bearing', frame.bearing / DISH.limit * 100 + '%');
      set(this.angle, 'Dish  ' + bearing + '°');
    }
    if (beat === 'sim-run') {
      set(this.instrument.lastElementChild as HTMLElement, seconds < 1.8 ? 'Core breach' :
        seconds < 3.8 ? 'Cryo decks breached' : 'All decks destroyed');
    }
    this.canopy.update(pod, seconds, reduced, flash);
    this.subtitles.hidden = !line;
    if (line) {
      const [name, text] = line;
      const speaker = name === AI && (pod || beat === 'meridian') ? 'PURSER · Ship AI' : name;
      // Changing aria-live alone would miss a failure after the text appeared.
      set(this.announcement, !this.voicesAvailable() && this.ready() && !document.hidden ? speaker + '. ' + text : '');
      this.next.hidden = this.skip.hidden = !!action && frame.lineIndex === (frame.current?.lines?.length ?? 0) - 1;
      if (this.speaker.textContent !== speaker) {
        this.subtitles.dataset.who = name === AI ? 'ship' : name === PILOT ? 'player' : 'record';
        set(this.speaker, speaker);
      }
      set(this.speech, text);
    } else set(this.announcement, '');
    const near = frame.inReach(game.player);
    this.action.hidden = !near || !!action?.cross || !!action?.turnKey || !!action?.aimDish;
    this.action.disabled = seconds < (frame.current?.minimum ?? 0);
    this.guide.hidden = !action?.site;
    if (action?.site) {
      const {x, y, height} = action.site;
      const point = projectWorld(this.renderer, x, y, this.point, height);
      const w = innerWidth, h = innerHeight;
      const right = w - 80, bottom = h * (line ? .68 : .81);
      const px = clamp(point.x, 80, right), py = clamp(point.y - 36, 124, bottom);
      const head = projectWorld(this.renderer, game.player.x, game.player.y, this.head, 2.12);
      this.guide.hidden = near && Math.abs(px - head.x) < 70 && Math.abs(py - head.y) < 120;
      const ang = Math.atan2(point.y - py, point.x - px) - Math.PI / 2;
      this.guide.style.transform = `translate3d(${px}px,${py}px,0)`;
      this.guide.style.setProperty('--bearing', ang + 'rad');
      set(this.range, near ? '' : Math.ceil(frame.distance(game.player) / 32) + ' m');
      this.action.style.left = clamp(px, 198, w - 198) + 'px';
      const top = Math.abs(px - head.x) < 225 ? Math.min(py - 54, head.y - 48) : py - 54;
      this.action.style.top = clamp(top, 75, bottom - 30) + 'px';
    } else {
      this.action.style.left = '50%';
      this.action.style.top = '65%';
    }
  }
}

// The two luggage marks meet again over the last view of the vault.
function orchardTag(mara: boolean) {
  const mark = mara
    ? '<path d="M17 10Q16 4 21 2M17 8Q7 7 8 2Q16 1 17 8M16 10C10 9 12 15 7 20C0 32 30 33 25 21C19 15 22 10 16 10Z"/>'
    : '<path d="M3 15L16 4L29 15M7 13V28H25V13M10 18L13 16V24M20 24V16L16 21H22"/>';
  return `<span class="orchard-tag"><svg aria-hidden="true" viewBox="0 0 32 32">${mark}</svg>
    ${mara ? '042 · Mara Vale' : '043 · Oren Vale'}</span>`;
}

function instrumentFor(id: string) {
  switch (id) {
    case 'vault-mara':
    case 'home-address':
      return orchardTag(true);
    case 'table-oren':
    case 'table-empty':
      return orchardTag(false);
    case 'core-pear':
      return orchardTag(true) + orchardTag(false) + '<span>14 Orchard Row</span>';
    case 'vault-reserve':
      return '<b>042 &nbsp; Mara Vale</b><span>Reserve cooling</span>';
    case 'vault-restart':
      return '<b>Cooling circuit</b><span>Restoring flow</span>';
    case 'vault-online':
    case 'vault-promise':
      return '<b>4,111 alive</b><span>Cooling stable</span>';
    case 'watch-reyes':
      return '<b>Reactor key II</b><span>Recovered</span>';
    case 'breach-accord':
      return '<b>Seal intact</b><span>Scheduled transfer</span>';
    case 'uplink-lock':
      return '<b>New Earth</b><span>Carrier locked</span>';
    case 'uplink-warning':
    case 'uplink-guard':
      return '<b>War warning</b><span>Transmitting · Awaiting reply</span>';
    case 'uplink-ack':
      return '<b>New Earth</b><span>Warning received</span>';
    case 'uplink-course':
      return '<b>No intercept</b><span>Helm severed · Landing in 9 days</span>';
    case 'sim-run':
      return '<b>Purge simulation</b><span></span>';
    case 'sim-zero':
      return '<b>0 survivors</b><span>Simulation · All decks destroyed</span>';
    case 'sim-actual':
      return '<b>4,111 alive</b><span>Live count · Overload off</span>';
    case 'audit-pull':
      return '<b>Live · 4,111 asleep</b><details><summary>Compare purge result</summary><span>Simulation · 0 survivors</span><span>Pull strip for receipt time</span></details>';
    case 'audit-proof':
      return '<b>Purge result received</b><span>PURSER · 2 min before wake</span>';
    case 'brake-flow':
      return '<b>Braking circuit</b><span>Repaired with alien resin</span>';
    case 'shaft-dark':
    case 'shaft-crank':
      return '<b>PURSER offline</b><span>Local control only</span>';
    case 'key-commit':
    case 'key-live':
      return '<b>Overload authorized</b><span>Defend the relays</span>';
    case 'core-lock':
    case 'core-last':
    case 'core-window':
      return '<b>4,111 alive</b><span>Overload locked</span>';
    case 'names':
      return '<b>Meridian lost</b><span>No survivors</span>';
    default: return '';
  }
}

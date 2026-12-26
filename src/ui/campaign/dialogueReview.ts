import type { AudioSystem } from '../../game/audio/AudioSystem';
import { dialogueId, recordingIds } from '../../game/campaign/dialogue';
import { AI, PILOT, type Line } from '../../game/campaign/screenplay';
import { escapeHtml } from '../screens/initialTemplates';

const mark = `<svg viewBox="0 0 32 32" width="22" height="22" fill="currentColor" aria-hidden="true">
  <path d="M8 4 28 16 8 28Z"/><path d="M6 6h20v20H6Z"/></svg>`;

export function transcriptLine(line: Line) {
  const [speaker, text] = line;
  const id = dialogueId(line);
  const who = speaker === AI ? 'ship' : speaker === PILOT ? 'player' : 'record';
  return `<p class="dialogue-line" tabindex="-1" data-who="${who}"${id ? ` id="review-${id}"` : ''}>
    ${id ? `<button type="button" id="replay-${id}" data-review-ids="${id}" aria-label="Play line" aria-describedby="line-${id}">${mark}</button>` : ''}
    <span${id ? ` id="line-${id}"` : ''}><b>${escapeHtml(speaker)}</b> ${escapeHtml(text)}</span></p>`;
}

export function playRecording(id: string) {
  const ids = recordingIds(id);
  return ids.length ? `<button type="button" id="hq-listen" data-review-ids="${ids.join(' ')}"
    aria-describedby="hq-transcript">${mark}<span>Play recording</span><canvas aria-hidden="true" width="256" height="40"></canvas></button>` : '';
}

/** Listening in the archive never seeks the live scene. Only the most recent
 * gesture may play, even if a device resumes after the panel has closed. */
export function createDialogueReview(root: HTMLElement, audio: AudioSystem) {
  let active: {button: HTMLButtonElement} | undefined;
  let animation = 0;

  // Use the performance envelope. No microphone or analyser is involved.
  function draw(button: HTMLButtonElement) {
    const canvas = button.querySelector('canvas'), ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const ids = button.dataset.reviewIds!.split(' ');
    const cursor = active?.button === button ? audio.dialogueCursor : null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = getComputedStyle(button).color;
    const width = canvas.width / ids.length;
    ids.forEach((id, index) => {
      const levels = audio.dialogueEnvelope(id);
      if (!levels) return;
      const column = width / levels.length;
      levels.forEach((level, i) => {
        const height = Math.max(2, Math.round(level * .4));
        const elapsed = cursor?.review && (index < cursor.index ||
          index === cursor.index && i / levels.length <= cursor.time / cursor.duration);
        ctx.globalAlpha = elapsed ? 1 : cursor ? .34 : .68;
        ctx.fillRect(index * width + i * column, (canvas.height - height) / 2, column - 1, height);
      });
    });
    if (active?.button === button) animation = requestAnimationFrame(() => draw(button));
  }

  function label(button: HTMLButtonElement, playing: boolean, guidance = '') {
    const action = playing ? 'Stop' : 'Play';
    const caption = button.querySelector('span');
    const title = guidance || action + (caption ? ' recording' : ' line');
    if (caption) caption.textContent = title;
    button.title = title;
    button.setAttribute('aria-label', title);
    button.toggleAttribute('data-playing', playing);
    if (caption) {
      cancelAnimationFrame(animation);
      draw(button);
    }
  }

  function stop() {
    if (!active) return;
    const {button} = active;
    active = undefined;
    label(button, false);
    audio.stopReview();
  }

  function failure(button?: HTMLButtonElement) {
    root.querySelector('.review-failure')?.remove();
    const message = button ? 'Recording unavailable. Try again.' : '';
    // The HQ archive already has a live region. Pause and debrief have
    // their own status inside the modal, ready before a request can fail.
    const status = root.querySelector<HTMLElement>('[data-review-status]');
    if (status) status.textContent = message;
    if (!button) return;
    const note = document.createElement('small');
    note.className = 'review-failure';
    note.textContent = message;
    (button.closest('.dialogue-line') ?? button).after(note);
  }

  async function toggle(button: HTMLButtonElement) {
    const stopping = active?.button === button;
    stop();
    if (stopping || document.hidden) return;
    failure();
    const request = {button};
    active = request;
    label(button, true);
    const ended = (played = true) => {
      if (active !== request) return;
      active = undefined;
      label(button, false);
      if (!played) failure(button);
    };
    try {
      const ready = await audio.unlock();
      if (active !== request) return;
      if (!ready) return ended(false);
      if (!button.isConnected || button.closest('details:not([open])') || document.hidden) return stop();
      audio.reviewDialogue(button.dataset.reviewIds!.split(' '), ended);
    } catch { ended(false); }
  }

  function updateGuidance(voiceGuidance?: string) {
    const location = root.querySelector('.dialogue-levels') ? '' : ' in Settings';
    const guidance = audio.voiceMuted ? (voiceGuidance || 'Check audio') + location : '';
    // A replay can still be waiting for a device unlock when the player mutes it.
    if (guidance) { stop(); failure(); }
    const notice = root.querySelector<HTMLElement>('.dialogue-muted');
    if (notice) {
      notice.hidden = !guidance;
      notice.textContent = guidance;
    }
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-review-ids]')) {
      button.disabled = !!guidance;
      label(button, false, guidance);
    }
  }

  function bind(voiceGuidance?: string) {
    updateGuidance(voiceGuidance);
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-review-ids]')) {
      button.onclick = () => void toggle(button);
      button.onkeydown = event => {
        if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
      };
    }
  }

  const onToggle = (event: Event) => {
    const details = event.target;
    if (active && details instanceof HTMLDetailsElement && !details.open && details.contains(active.button)) stop();
  };
  const onVisibility = () => { if (document.hidden) stop(); };
  root.addEventListener('toggle', onToggle, true);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('blur', stop);
  return {bind, updateGuidance, stop, dispose() {
    stop();
    root.removeEventListener('toggle', onToggle, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', stop);
  }};
}

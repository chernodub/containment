/** Only a visible draft can consume Escape; native combat pause remains available. */
export function dismissesBoonInspection(key: string, draftVisible: boolean, inspectionActive: boolean): boolean {
  return key === 'Escape' && draftVisible && inspectionActive;
}

/** Deliberate draft inspection never changes a choice or consumes native Tab navigation. */
export function installBoonInspection(root: HTMLElement): () => void {
  const held = new Set<string>();
  let pinned: HTMLElement | null = null;
  let preview: HTMLElement | null = null;
  let lastCard: HTMLElement | null = null;
  const choices = () => [...root.querySelectorAll<HTMLElement>('[data-reward-step="cards"] [data-mutation]')];
  function syncButton(): void {
    const button = root.querySelector<HTMLElement>('[data-cache-details]');
    if (!button) return;
    const label = pinned ? 'Close details' : 'Details';
    button.setAttribute('aria-pressed', String(Boolean(pinned)));
    button.setAttribute('aria-label', label);
    button.title = label;
    const text = button.querySelector('[data-details-label]');
    if (text) text.textContent = label;
    const take = root.querySelector<HTMLButtonElement>('[data-take-reviewed]');
    if (take) {
      take.hidden = !pinned;
      take.textContent = pinned ? `Take ${pinned.querySelector('h3')?.textContent ?? 'card'}` : '';
    }
    const index = root.querySelector('[data-card-index]');
    const cards = choices();
    if (index) index.textContent = pinned ? `${cards.indexOf(pinned) + 1} / ${cards.length}` : '';
  }
  function clearPinned(restore = false): void {
    const previous = pinned;
    if (previous) delete previous.dataset.inspect;
    pinned = null;
    syncButton();
    if (restore && previous && root.contains(previous)) previous.focus();
    sync();
  }
  /** A pointer or focus can establish the current card before the footer gets focus. */
  function pinCard(card: HTMLElement | null): void {
    const target = card ?? (lastCard && root.contains(lastCard) ? lastCard : root.querySelector<HTMLElement>('[data-reward-step="cards"] [data-mutation]'));
    if (!target) return;
    if (pinned !== target) {
      if (pinned) delete pinned.dataset.inspect;
      const detail = target.querySelector<HTMLElement>('.boon-inspect-detail');
      if (detail) detail.scrollTop = 0;
    }
    pinned = lastCard = target;
    target.dataset.inspect = 'true';
    sync();
    syncButton();
    if (!card) target.focus({preventScroll:true});
  }
  function compare(current: HTMLElement, step: number, focus: boolean): void {
    const cards = choices();
    if (!cards.includes(current)) return;
    const next = cards[(cards.indexOf(current) + step + cards.length) % cards.length];
    if (pinned) pinCard(next);
    if (focus) next.focus({preventScroll: true});
  }
  function sync(): void {
    // A held preview belongs to exactly one offer. Never let a stationary
    // pointer paint a second sheet over a keyboard comparison.
    const active = held.size && !pinned && lastCard && root.contains(lastCard)
      && lastCard.matches(':hover, :focus-within') ? lastCard : null;
    if (preview === active) return;
    if (preview) delete preview.dataset.preview;
    preview = active;
    if (preview) preview.dataset.preview = 'true';
  }
  function onKeyDown(event: KeyboardEvent): void {
    if (pinned && !root.contains(pinned)) clearPinned();
    const draft = document.body.dataset.state === 'reward' && root.querySelector('.cf-cache[data-reward-step="cards"] [data-mutation]');
    if (!draft) return;
    if (!event.repeat && (event.key === 'Tab' || event.key === 'Alt')) {
      held.add(event.key);
      sync();
    }
    const target = event.target instanceof HTMLElement ? event.target : null;
    const card = target?.closest<HTMLElement>('[data-mutation]');
    if (!pinned && !held.size && !event.altKey && !event.metaKey && !event.ctrlKey) {
      const next = event.key === 'ArrowDown' && target?.matches('[data-starter]') ? choices()[0]
        : event.key === 'ArrowUp' && card ? root.querySelector<HTMLElement>('[data-starter][aria-pressed=true]') : null;
      if (next) {
        event.preventDefault(); event.stopImmediatePropagation();
        next.focus();
        return;
      }
    }
    if (!event.altKey && !event.metaKey && !event.ctrlKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const groups = [...root.querySelectorAll<HTMLButtonElement>('[data-starter]')];
      if (!pinned && groups.length && (!target?.closest('button') || target.matches('[data-starter]'))) {
        event.preventDefault(); event.stopImmediatePropagation();
        const index = groups.findIndex(button => button.ariaPressed === 'true');
        groups[(index + (event.key === 'ArrowRight' ? 1 : -1) + groups.length) % groups.length].click();
        return;
      }
      const current = pinned ?? card;
      if (!target?.closest('.cache-sheet')) {
        event.preventDefault(); event.stopImmediatePropagation();
        const step = event.key === 'ArrowRight' ? 1 : -1;
        if (current) compare(current, step, true);
        else choices().at(step === 1 ? 0 : -1)?.focus();
        return;
      }
    }
    const activate = event.key === 'Enter' || event.key === ' ';
    const draftAction = activate || /^[1-4rx]$/i.test(event.key) || /^(Digit[1-4]|KeyR|KeyX)$/.test(event.code);
    if (event.code === 'KeyI' || event.key.toLowerCase() === 'i') {
      event.preventDefault();
      if (event.repeat) return;
      if (pinned) clearPinned(true);
      else pinCard(card ?? null);
    } else if (dismissesBoonInspection(event.key, Boolean(draft), Boolean(pinned || held.size))) {
      held.clear(); clearPinned(true);
      event.preventDefault(); event.stopImmediatePropagation();
    } else if ((pinned || held.size) && draftAction) {
      if (activate && target?.closest('.cache-sheet, [data-cache-details], [data-compare], [data-take-reviewed]')) return;
      event.preventDefault(); event.stopImmediatePropagation();
    } else if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) {
      const inspected = pinned ?? preview;
      const detail = inspected?.querySelector<HTMLElement>('.boon-inspect-detail');
      if (detail && detail.offsetParent) {
        event.preventDefault();
        if (event.key === 'Home') detail.scrollTop = 0;
        else if (event.key === 'End') detail.scrollTop = detail.scrollHeight;
        else detail.scrollTop += (event.key.endsWith('Up') ? -1 : 1) * (event.key.startsWith('Page') ? detail.clientHeight * .8 : 40);
      }
    }
  }
  function onKeyUp(event: KeyboardEvent): void {
    if (held.delete(event.key)) sync();
  }
  function onClick(event: MouseEvent): void {
    if (event.target instanceof Element && event.target.closest('[data-take-reviewed]') && pinned && root.contains(pinned)) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (event.altKey || held.size) return;
      const reviewed = pinned;
      clearPinned();
      reviewed.click();
      return;
    }
    const direction = event.target instanceof Element && event.target.closest<HTMLElement>('[data-compare]')?.dataset.compare;
    if (pinned && root.contains(pinned) && direction) {
      event.preventDefault(); event.stopImmediatePropagation();
      compare(pinned, Number(direction), false);
      return;
    }
    if (pinned && !root.contains(pinned)) clearPinned();
    const toggle = event.target instanceof Element ? event.target.closest('[data-cache-details]') : null;
    if (toggle) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (pinned) clearPinned(true); else pinCard(null);
      return;
    }
    // The fitted-form choice has its own Details button: it presses I on the option in hand.
    const info = event.target instanceof Element ? event.target.closest('[data-handling-info]') : null;
    if (info) {
      event.preventDefault(); event.stopImmediatePropagation();
      const options = [...root.querySelectorAll<HTMLElement>('[data-handling]')];
      const option = options.find(button => button.getAttribute('aria-pressed') === 'true') ?? options[0];
      option?.focus();
      option?.dispatchEvent(new KeyboardEvent('keydown', {key: 'i', code: 'KeyI', bubbles: true, cancelable: true}));
      return;
    }
    // Reading a revealed panel must not install the button beneath it.
    if (event.target instanceof Element && (event.target.closest('.boon-inspect-detail')
      || (pinned || held.size || event.altKey) && event.target.closest('[data-mutation], #salvage, #reroll'))) {
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }
  let pointerX = -1, pointerY = -1;
  function remember(event: Event): void {
    // Removing the sheet can fire pointerover on a different card under a still cursor.
    if (event instanceof PointerEvent) {
      if (pointerX===event.clientX && pointerY===event.clientY) return;
      pointerX=event.clientX; pointerY=event.clientY;
    }
    // Pinning a recipe rebuilds the entire draft. Focus can arrive on the new
    // cards before the next keydown, and must not reopen the discarded sheet.
    if (pinned && !root.contains(pinned)) clearPinned();
    const card = event.target instanceof Element && event.target.closest<HTMLElement>('[data-mutation]');
    if (!card) return;
    if (!pinned) { lastCard = card; if (held.size) sync(); }
    else if (event.type === 'focusin' && pinned !== card) pinCard(card);
  }
  function leave(): void {
    if (preview && !preview.matches(':hover, :focus-within')) sync();
  }
  root.addEventListener('pointerout', leave);
  root.addEventListener('focusout', leave);
  root.addEventListener('pointermove', remember);
  root.addEventListener('focusin', remember);
  function reset(): void { clearPinned(); held.clear(); sync(); }
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('keyup', onKeyUp);
  root.addEventListener('click', onClick, true);
  window.addEventListener('blur', reset);
  return () => {
    reset();
    root.removeEventListener('pointerout', leave);
    root.removeEventListener('focusout', leave);
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('keyup', onKeyUp);
    root.removeEventListener('pointermove', remember);
    root.removeEventListener('focusin', remember);
    root.removeEventListener('click', onClick, true);
    window.removeEventListener('blur', reset);
  };
}

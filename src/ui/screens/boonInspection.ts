/** Only a visible draft can consume Escape; native combat pause remains available. */
export function dismissesBoonInspection(key: string, draftVisible: boolean, inspectionActive: boolean): boolean {
  return key === 'Escape' && draftVisible && inspectionActive;
}

/** Deliberate draft inspection never changes a choice or consumes native Tab navigation. */
export function installBoonInspection(root: HTMLElement): () => void {
  const held = new Set<string>();
  let pinned: HTMLElement | null = null;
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
    const index = root.querySelector('[data-card-index]');
    const cards = choices();
    if (index) index.textContent = pinned ? `${cards.indexOf(pinned) + 1} / ${cards.length}` : '';
  }
  function clearPinned(): void {
    if (pinned) delete pinned.dataset.inspect;
    pinned = null;
    syncButton();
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
    syncButton();
  }
  function compare(current: HTMLElement, step: number, focus: boolean): void {
    const cards = choices();
    if (!cards.includes(current)) return;
    const next = cards[(cards.indexOf(current) + step + cards.length) % cards.length];
    if (pinned) pinCard(next);
    if (focus) next.focus({preventScroll: true});
  }
  function sync(): void {
    document.body.dataset.inspect = String(held.size > 0);
  }
  function onKeyDown(event: KeyboardEvent): void {
    if (pinned && !root.contains(pinned)) clearPinned();
    if (document.body.hasAttribute('data-infinite')) return;
    if (event.key === 'Tab' || event.key === 'Alt') {
      held.add(event.key);
      sync();
    }
    const target = event.target instanceof HTMLElement ? event.target : null;
    const card = target?.closest<HTMLElement>('[data-mutation]');
    if (!event.altKey && !event.metaKey && !event.ctrlKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const current = pinned ?? card;
      if (current && root.contains(current) && !target?.closest('.cache-sheet')) {
        event.preventDefault(); event.stopImmediatePropagation();
        compare(current, event.key === 'ArrowRight' ? 1 : -1, true);
        return;
      }
    }
    const cacheKey = Boolean(target && root.contains(target) && !root.querySelector('.handling-fit') && root.querySelector('[data-cache-details]'));
    if ((pinned || card && root.contains(card) || cacheKey) && (event.code === 'KeyI' || event.key.toLowerCase() === 'i')) {
      event.preventDefault();
      if (event.repeat) return;
      if (pinned) clearPinned();
      else pinCard(null);
    } else if (dismissesBoonInspection(event.key, Boolean(root.querySelector('[data-reward-step="cards"] [data-mutation]')), Boolean(pinned || held.size))) {
      clearPinned(); held.clear(); sync();
      event.preventDefault(); event.stopImmediatePropagation();
    } else if ((pinned || held.size && (card && root.contains(card) || root.querySelector('[data-mutation]:hover'))) && !(target?.closest('.cache-sheet, [data-cache-details], [data-compare]') && (event.key === 'Enter' || event.key === ' ')) && (/^[1-3rx]$/i.test(event.key)||/^Digit[1-3]$/.test(event.code)||event.code==='KeyR'||event.code==='KeyX'||event.key==='Enter'||event.key===' ')) {
      event.preventDefault(); event.stopImmediatePropagation();
    } else if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) {
      const inspected = pinned ?? (held.size ? card ?? root.querySelector<HTMLElement>('[data-mutation]:hover') : null);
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
    held.delete(event.key);
    sync();
  }
  function onClick(event: MouseEvent): void {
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
      if (pinned) clearPinned(); else pinCard(null);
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
    if (event.target instanceof Element && event.target.closest('.boon-inspect-detail')) {
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }
  function remember(event: Event): void {
    // Pinning a recipe rebuilds the entire draft. Focus can arrive on the new
    // cards before the next keydown, and must not reopen the discarded sheet.
    if (pinned && !root.contains(pinned)) clearPinned();
    const card = event.target instanceof Element && event.target.closest<HTMLElement>('[data-mutation]');
    if (!card) return;
    if (!pinned) lastCard = card;
    else if (event.type === 'focusin' && pinned !== card) pinCard(card);
  }
  root.addEventListener('pointerover', remember);
  root.addEventListener('focusin', remember);
  function reset(): void { clearPinned(); held.clear(); sync(); }
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('keyup', onKeyUp);
  root.addEventListener('click', onClick, true);
  window.addEventListener('blur', reset);
  return () => {
    reset();
    delete document.body.dataset.inspect;
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('keyup', onKeyUp);
    root.removeEventListener('pointerover', remember);
    root.removeEventListener('focusin', remember);
    root.removeEventListener('click', onClick, true);
    window.removeEventListener('blur', reset);
  };
}

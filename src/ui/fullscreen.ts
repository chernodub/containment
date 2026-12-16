import {icon} from './icons';

type WebkitFullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type WebkitFullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

/** Whether the browser exposes a usable Fullscreen API on the document root. */
export function isFullscreenSupported(
  doc: Document = document,
  target: HTMLElement | null = doc.documentElement,
): boolean {
  if (!target) return false;
  const wkDoc = doc as WebkitFullscreenDocument;
  const wkTarget = target as WebkitFullscreenElement;
  const enabled = typeof doc.fullscreenEnabled === 'boolean'
    ? doc.fullscreenEnabled
    : typeof wkDoc.webkitFullscreenEnabled === 'boolean'
      ? wkDoc.webkitFullscreenEnabled
      : true;
  return enabled && (typeof target.requestFullscreen === 'function' || typeof wkTarget.webkitRequestFullscreen === 'function');
}

/** Whether the document is currently displaying in fullscreen mode. */
export function isFullscreenActive(doc: Document = document): boolean {
  const wkDoc = doc as WebkitFullscreenDocument;
  return Boolean(doc.fullscreenElement ?? wkDoc.webkitFullscreenElement);
}

/** Enter fullscreen on the document root so WebGL, HUD, and overlays stay mounted together. */
export async function enterFullscreen(
  doc: Document = document,
  target: HTMLElement | null = doc.documentElement,
): Promise<boolean> {
  if (!isFullscreenSupported(doc, target) || !target) return false;
  if (isFullscreenActive(doc)) return true;
  const wkTarget = target as WebkitFullscreenElement;
  try {
    if (typeof target.requestFullscreen === 'function') {
      await target.requestFullscreen();
      return true;
    }
    if (typeof wkTarget.webkitRequestFullscreen === 'function') {
      await wkTarget.webkitRequestFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/** Exit fullscreen mode if active. */
export async function exitFullscreen(doc: Document = document): Promise<boolean> {
  if (!isFullscreenActive(doc)) return true;
  const wkDoc = doc as WebkitFullscreenDocument;
  try {
    if (typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
      return true;
    }
    if (typeof wkDoc.webkitExitFullscreen === 'function') {
      await wkDoc.webkitExitFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/** Toggle fullscreen mode safely, swallowing browser gesture/policy rejections. */
export function toggleFullscreen(
  doc: Document = document,
  target: HTMLElement | null = doc.documentElement,
): Promise<boolean> {
  return isFullscreenActive(doc) ? exitFullscreen(doc) : enterFullscreen(doc, target);
}

/** Synchronize every rendered fullscreen button with the live browser state without disturbing focus. */
export function syncFullscreenControls(root: ParentNode = document, doc: Document = document): void {
  const active = isFullscreenActive(doc);
  const supported = isFullscreenSupported(doc);
  const label = active ? 'Exit fullscreen' : 'Fullscreen';
  const action = active ? 'Exit fullscreen' : 'Enter fullscreen';
  const hint = supported ? `${action} (F11 or Alt+Enter)` : 'Fullscreen is unavailable in this browser';
  const mark = active ? 'exit-fullscreen' : 'fullscreen';
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-fullscreen-toggle]')) {
    button.disabled = !supported;
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', action);
    button.title = hint;
    const text = button.querySelector<HTMLElement>('[data-fullscreen-label]');
    if (text) text.textContent = label;
    const currentIcon = button.querySelector<SVGSVGElement>('svg.icon');
    if (currentIcon && currentIcon.dataset.icon !== mark) {
      currentIcon.outerHTML = icon(mark);
    }
  }
}

function isFullscreenShortcut(event: KeyboardEvent): boolean {
  if (event.repeat || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  if (!event.altKey && (event.code === 'F11' || event.key === 'F11')) return true;
  if (event.altKey && (event.code === 'Enter' || event.code === 'NumpadEnter' || event.key === 'Enter')) return true;
  return false;
}

function isTextInput(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) {
    return !['checkbox', 'radio', 'range', 'button', 'submit', 'reset'].includes(target.type);
  }
  return false;
}

export type FullscreenControllerOptions = Readonly<{
  onChange?: (active: boolean) => void;
  onToggle?: (succeeded: boolean) => void;
}>;

/** Wire document fullscreen state, click delegation, and global F11 / Alt+Enter shortcuts. */
export function installFullscreen({onChange, onToggle}: FullscreenControllerOptions = {}): {
  readonly active: boolean;
  readonly supported: boolean;
  sync: (root?: ParentNode) => void;
  toggle: () => Promise<boolean>;
  dispose: () => void;
} {
  let pendingFrame = 0;

  const syncBody = () => {
    const active = isFullscreenActive();
    document.body.toggleAttribute('data-fullscreen', active);
    syncFullscreenControls(document);
    return active;
  };

  const triggerToggle = async (): Promise<boolean> => {
    const ok = await toggleFullscreen();
    syncBody();
    onToggle?.(ok);
    return ok;
  };

  const onFullscreenChange = () => {
    const active = syncBody();
    onChange?.(active);
    cancelAnimationFrame(pendingFrame);
    // Some desktop browsers finish updating innerWidth/innerHeight one frame after fullscreenchange.
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      onChange?.(isFullscreenActive());
    });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!isFullscreenShortcut(event) || isTextInput(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    void triggerToggle();
  };

  const onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>('[data-fullscreen-toggle]');
    if (!button || button.disabled) return;
    void triggerToggle();
  };

  syncBody();
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('click', onClick);

  return {
    get active() { return isFullscreenActive(); },
    get supported() { return isFullscreenSupported(); },
    sync: (root: ParentNode = document) => syncFullscreenControls(root),
    toggle: triggerToggle,
    dispose() {
      cancelAnimationFrame(pendingFrame);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('click', onClick);
    },
  };
}

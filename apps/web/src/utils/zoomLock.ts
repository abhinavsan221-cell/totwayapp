/**
 * Full native-app zoom lock across mobile (iOS Safari, Android Chrome) and
 * desktop/laptop (trackpad pinch, Ctrl/Cmd + Scroll, Ctrl/Cmd + / - / 0).
 * Preserves normal single-finger scrolling, normal clicks/typing, and Ctrl+K search.
 */

interface EventTargetLike {
  addEventListener: (
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions
  ) => void;
  removeEventListener: (
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions
  ) => void;
}

const ZOOM_KEYS = new Set(['+', '=', '-', '_', '0']);
const ZOOM_CODES = new Set([
  'Equal',
  'Minus',
  'Digit0',
  'NumpadAdd',
  'NumpadSubtract',
  'Numpad0',
]);

function isTextEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = (el.tagName || '').toUpperCase();
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    Boolean(el.isContentEditable)
  );
}

export function installZoomLock(
  targetWindow: EventTargetLike = window,
  targetDocument: EventTargetLike = document
): () => void {
  let lastTouchEndTime = 0;

  // 1. Laptop / Desktop trackpad pinch & Ctrl/Cmd + Scroll wheel
  const onWheel: EventListener = (evt) => {
    const e = evt as WheelEvent;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
    }
  };

  // 2. Laptop / Desktop Ctrl/Cmd + (+, =, -, _, 0) keyboard zoom shortcuts
  const onKeyDown: EventListener = (evt) => {
    const e = evt as KeyboardEvent;
    if (!(e.ctrlKey || e.metaKey)) return;
    if (ZOOM_KEYS.has(e.key) || ZOOM_CODES.has(e.code)) {
      e.preventDefault();
    }
  };

  // 3. iOS Safari pinch gestures (iOS 10+ ignores user-scalable=no without this)
  const onGesture: EventListener = (evt) => {
    evt.preventDefault();
  };

  // 4. Multi-touch pinch zoom on touch screens (preserves single-finger scroll)
  const onTouchMove: EventListener = (evt) => {
    const e = evt as TouchEvent;
    if (e.touches && e.touches.length > 1) {
      e.preventDefault();
    }
  };

  // 5. Rapid double-tap zoom guard on mobile browsers
  const onTouchEnd: EventListener = (evt) => {
    const e = evt as TouchEvent;
    const now = Date.now();
    if (e.touches && e.touches.length > 0) return;
    if (!isTextEditableTarget(e.target) && now - lastTouchEndTime > 0 && now - lastTouchEndTime < 300) {
      e.preventDefault();
    }
    lastTouchEndTime = now;
  };

  targetWindow.addEventListener('wheel', onWheel, { passive: false });
  targetWindow.addEventListener('keydown', onKeyDown, { passive: false });
  targetDocument.addEventListener('gesturestart', onGesture, { passive: false });
  targetDocument.addEventListener('gesturechange', onGesture, { passive: false });
  targetDocument.addEventListener('gestureend', onGesture, { passive: false });
  targetDocument.addEventListener('touchmove', onTouchMove, { passive: false });
  targetDocument.addEventListener('touchend', onTouchEnd, { passive: false });

  return () => {
    targetWindow.removeEventListener('wheel', onWheel);
    targetWindow.removeEventListener('keydown', onKeyDown);
    targetDocument.removeEventListener('gesturestart', onGesture);
    targetDocument.removeEventListener('gesturechange', onGesture);
    targetDocument.removeEventListener('gestureend', onGesture);
    targetDocument.removeEventListener('touchmove', onTouchMove);
    targetDocument.removeEventListener('touchend', onTouchEnd);
  };
}

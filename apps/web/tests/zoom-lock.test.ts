import { describe, expect, it, vi } from 'vitest';
import { installZoomLock } from '../src/utils/zoomLock';

class MockTarget {
  private listeners = new Map<string, Set<EventListener>>();

  addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    const fn =
      typeof listener === 'function' ? listener : listener.handleEvent.bind(listener);
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(fn);
  }

  removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    const fn =
      typeof listener === 'function' ? listener : listener.handleEvent.bind(listener);
    this.listeners.get(type)?.delete(fn);
  }

  dispatch(type: string, payload: Record<string, unknown> = {}) {
    const preventDefault = vi.fn();
    const evt = { type, preventDefault, ...payload } as unknown as Event;
    for (const fn of this.listeners.get(type) ?? []) {
      fn(evt);
    }
    return preventDefault;
  }

  listenerCount(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}

describe('installZoomLock', () => {
  it('blocks Ctrl/Cmd + Wheel zoom while allowing normal vertical scrolling', () => {
    const win = new MockTarget();
    const doc = new MockTarget();
    const cleanup = installZoomLock(win, doc);

    expect(win.dispatch('wheel', { ctrlKey: true, deltaY: -100 })).toHaveBeenCalledTimes(1);
    expect(win.dispatch('wheel', { metaKey: true, deltaY: 100 })).toHaveBeenCalledTimes(1);
    expect(win.dispatch('wheel', { ctrlKey: false, metaKey: false, deltaY: 100 })).not.toHaveBeenCalled();

    cleanup();
  });

  it('blocks Ctrl/Cmd + (+, =, -, 0) keyboard zoom while preserving Ctrl+K search and typing', () => {
    const win = new MockTarget();
    const doc = new MockTarget();
    const cleanup = installZoomLock(win, doc);

    for (const key of ['+', '=', '-', '_', '0']) {
      expect(win.dispatch('keydown', { ctrlKey: true, key, code: '' })).toHaveBeenCalledTimes(1);
      expect(win.dispatch('keydown', { metaKey: true, key, code: '' })).toHaveBeenCalledTimes(1);
    }
    expect(win.dispatch('keydown', { ctrlKey: true, key: '', code: 'NumpadAdd' })).toHaveBeenCalledTimes(1);
    expect(win.dispatch('keydown', { ctrlKey: true, key: 'k', code: 'KeyK' })).not.toHaveBeenCalled();
    expect(win.dispatch('keydown', { ctrlKey: false, key: '+', code: 'Equal' })).not.toHaveBeenCalled();

    cleanup();
  });

  it('blocks iOS gesturestart/gesturechange and multi-touch pinch while allowing single-finger scroll', () => {
    const win = new MockTarget();
    const doc = new MockTarget();
    const cleanup = installZoomLock(win, doc);

    expect(doc.dispatch('gesturestart')).toHaveBeenCalledTimes(1);
    expect(doc.dispatch('gesturechange')).toHaveBeenCalledTimes(1);
    expect(doc.dispatch('gestureend')).toHaveBeenCalledTimes(1);

    expect(doc.dispatch('touchmove', { touches: [{}, {}] })).toHaveBeenCalledTimes(1);
    expect(doc.dispatch('touchmove', { touches: [{}] })).not.toHaveBeenCalled();

    cleanup();
  });

  it('blocks rapid double-tap zoom on non-input elements and removes all listeners on cleanup', () => {
    const win = new MockTarget();
    const doc = new MockTarget();
    const cleanup = installZoomLock(win, doc);

    const nowSpy = vi.spyOn(Date, 'now');
    nowSpy.mockReturnValue(1000);
    expect(doc.dispatch('touchend', { touches: [], target: { tagName: 'DIV' } })).not.toHaveBeenCalled();

    nowSpy.mockReturnValue(1180);
    expect(doc.dispatch('touchend', { touches: [], target: { tagName: 'DIV' } })).toHaveBeenCalledTimes(1);

    // Text inputs remain freely tappable without blocking
    nowSpy.mockReturnValue(1250);
    expect(doc.dispatch('touchend', { touches: [], target: { tagName: 'INPUT' } })).not.toHaveBeenCalled();

    nowSpy.mockRestore();
    cleanup();

    expect(win.listenerCount('wheel')).toBe(0);
    expect(win.listenerCount('keydown')).toBe(0);
    expect(doc.listenerCount('gesturestart')).toBe(0);
    expect(doc.listenerCount('touchmove')).toBe(0);
    expect(doc.listenerCount('touchend')).toBe(0);
  });
});

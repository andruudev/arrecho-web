import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installPageMotion } from './page-motion';
test('reduced motion leaves the page untouched and removes preference listeners on cleanup', () => {
  const previous = globalThis.matchMedia;
  let bootListeners = 0;
  const listeners = new Map<string, unknown>();
  globalThis.matchMedia = ((query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    addEventListener: (_type: string, fn: unknown) => listeners.set(query, fn),
    removeEventListener: (_type: string, _fn: unknown) =>
      listeners.delete(query),
  })) as unknown as typeof matchMedia;
  try {
    const root = {
      addEventListener: () => {
        bootListeners++;
      },
      removeEventListener: () => {},
    } as unknown as HTMLElement;
    const stop = installPageMotion(root);
    assert.equal(bootListeners, 0);
    assert.equal(listeners.size, 2);
    stop();
    assert.equal(listeners.size, 0);
  } finally {
    if (previous) globalThis.matchMedia = previous;
    else delete (globalThis as any).matchMedia;
  }
});

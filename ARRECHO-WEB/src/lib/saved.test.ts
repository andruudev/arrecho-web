import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readSavedProducts,
  toggleSavedProduct,
  readSavedDesigns,
  saveDesign,
  removeSavedDesign,
  subscribeSaved,
} from './saved';
import type { Design } from './design';

test('favorites validate stored products, preserve legacy mixes and notify every surface', () => {
  const data = new Map<string, string>(),
    previousStorage = Object.getOwnPropertyDescriptor(
      globalThis,
      'localStorage',
    ),
    previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) || null,
      setItem: (k: string, v: string) => data.set(k, v),
    },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: new EventTarget(),
  });
  try {
    data.set(
      'arrecho-favorites-v1',
      JSON.stringify(['de-ley', 'missing', 'de-ley', null]),
    );
    assert.deepEqual(readSavedProducts(), ['de-ley']);
    let changes = 0;
    const stop = subscribeSaved(() => changes++);
    assert.ok(toggleSavedProduct('pack'));
    assert.deepEqual(readSavedProducts(), ['pack', 'de-ley']);
    assert.ok(toggleSavedProduct('de-ley'));
    assert.deepEqual(readSavedProducts(), ['pack']);
    assert.equal(toggleSavedProduct('missing'), false);
    assert.equal(changes, 2);
    const legacy: Design = {
      tote: 'de-ley',
      variant: 'Crudo natural',
      counts: { sol: 1, flor: 0 },
      points: { 'sol:0': [20, 30], 'flor:0': [10, 10] },
    };
    data.set(
      'arrecho-designs',
      JSON.stringify([legacy, null, { tote: 'missing' }]),
    );
    assert.equal(readSavedDesigns().length, 1);
    assert.deepEqual(readSavedDesigns()[0].points, { 'sol:0': [20, 30] });
    assert.ok(saveDesign({ ...legacy, counts: { flor: 0, sol: 1 } }));
    assert.equal(readSavedDesigns().length, 1);
    for (let i = 0; i < 10; i++)
      assert.ok(saveDesign({ ...legacy, points: { 'sol:0': [i, 30] } }));
    assert.equal(readSavedDesigns().length, 8);
    assert.ok(removeSavedDesign(readSavedDesigns()[0]));
    assert.equal(readSavedDesigns().length, 7);
    stop();
    data.set('arrecho-designs', 'broken');
    assert.deepEqual(readSavedDesigns(), []);
  } finally {
    for (const [key, descriptor] of [
      ['localStorage', previousStorage],
      ['window', previousWindow],
    ] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete (globalThis as any)[key];
    }
  }
});

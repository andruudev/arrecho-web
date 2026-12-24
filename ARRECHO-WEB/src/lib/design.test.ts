import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDesign, designLink } from './design';
test('shared designs preserve individual pin positions and selected fabric', () => {
  const design = {
    tote: 'de-ley',
    variant: 'Crudo natural',
    counts: { sol: 2, flor: 0, estrella: 0 },
    points: { 'sol:0': [15, 28], 'sol:1': [100, 200] },
  };
  const url = new URL(designLink(design as any, 'https://arrecho.test'));
  assert.deepEqual(parseDesign(url.searchParams.get('mix')), design);
});
test('untrusted shared data rejects unknown products, discontinued fabrics and excessive quantities, clamps positions', () => {
  assert.equal(parseDesign('{'), null);
  assert.equal(
    parseDesign(JSON.stringify({ tote: 'bad', variant: 'Crudo natural' })),
    null,
  );
  assert.equal(
    parseDesign(
      JSON.stringify({
        tote: 'de-ley',
        variant: 'Negro',
        counts: {},
        points: {},
      }),
    ),
    null,
  );
  assert.equal(
    parseDesign(
      JSON.stringify({
        tote: 'de-ley',
        variant: 'Crudo natural',
        counts: { sol: 6 },
      }),
    ),
    null,
  );
  assert.deepEqual(
    parseDesign(
      JSON.stringify({
        tote: 'de-ley',
        variant: 'Crudo natural',
        counts: { sol: 1 },
        points: { 'sol:0': [-20, 500] },
      }),
    )?.points['sol:0'],
    [0, 262],
  );
});
test('personalized tote and pin phrases survive a shared link', () => {
  const design = {
    tote: 'tu-frase',
    variant: 'Crudo natural',
    counts: { 'tu-pin': 2 },
    points: { 'tu-pin:0': [20, 30] as [number, number] },
    customText: 'De aquí, con cariño & carácter',
    pinTexts: { 'tu-pin': 'Ñaño bacán' },
  };
  const url = new URL(designLink(design, 'https://arrecho.test'));
  assert.deepEqual(parseDesign(url.searchParams.get('mix')), design);
});
test('personalized tote supports phrase only, image only, or both in shared links', () => {
  const imageOnly = {
    tote: 'tu-frase',
    variant: 'Crudo natural',
    counts: {},
    points: {},
    customImageId: 'IMG-00112233445566778899',
  };
  assert.deepEqual(
    parseDesign(
      new URL(designLink(imageOnly, 'https://arrecho.test')).searchParams.get(
        'mix',
      ),
    ),
    imageOnly,
  );
  const both = {
    ...imageOnly,
    customText: 'Con diseño y frase',
  };
  assert.deepEqual(
    parseDesign(
      new URL(designLink(both, 'https://arrecho.test')).searchParams.get('mix'),
    ),
    both,
  );
});
test('custom art placement survives shared links and stays inside the tote', () => {
  const design = {
    tote: 'tu-frase',
    variant: 'Crudo natural',
    counts: {},
    points: {},
    customImageId: 'IMG-00112233445566778899',
    customArt: { x: 44, y: 244, scale: 2, rotation: -80 },
  };
  const parsed = parseDesign(
    new URL(designLink(design, 'https://arrecho.test')).searchParams.get('mix'),
  );
  assert.deepEqual(parsed?.customArt, {
    x: 60,
    y: 205,
    scale: 1.45,
    rotation: -30,
  });
});
test('shared links reject missing or oversized custom phrases and too many pins', () => {
  const d = {
    tote: 'tu-frase',
    variant: 'Crudo natural',
    counts: {},
    points: {},
  };
  assert.equal(parseDesign(JSON.stringify(d)), null);
  assert.equal(
    parseDesign(JSON.stringify({ ...d, customText: 'a'.repeat(49) })),
    null,
  );
  assert.equal(
    parseDesign(
      JSON.stringify({ ...d, tote: 'de-ley', counts: { 'tu-pin': 1 } }),
    ),
    null,
  );
  assert.equal(
    parseDesign(
      JSON.stringify({
        ...d,
        tote: 'de-ley',
        counts: { sol: 5, flor: 5, estrella: 5 },
      }),
    ),
    null,
  );
});

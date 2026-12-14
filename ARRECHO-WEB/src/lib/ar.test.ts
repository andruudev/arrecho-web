import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  arPlacement,
  externalARLink,
  arDesign,
  arLink,
  coverCrop,
  placement,
  phraseLines,
  initialPlacement,
} from './ar-state';
test('optional WebAR scene preserves configuration and rejects unsafe URL protocols', () => {
  assert.equal(externalARLink('javascript:alert(1)', 'de-ley'), '');
  assert.equal(externalARLink('', 'de-ley'), '');
  const url = new URL(
    externalARLink('https://example.test/scene?stand=1', 'full-corazon'),
  );
  assert.equal(url.searchParams.get('stand'), '1');
  assert.equal(url.searchParams.get('design'), 'full-corazon');
});
import { parseDesign, type Design } from './design';
const design: Design = {
  tote: 'tu-frase',
  variant: 'Crudo natural',
  customText: 'De aquí, con cariño',
  counts: { 'tu-pin': 2 },
  pinTexts: { 'tu-pin': 'De una' },
  points: { 'tu-pin:0': [13, 81] },
};
test('shared try-on recreates framing and bounds untrusted position parameters', () => {
  const pose = { x: 37, y: 66, scale: 0.85, rotation: 22 };
  const url = new URL(arLink(design, 'https://arrecho.test', pose));
  assert.deepEqual(arPlacement(url.search), pose);
  assert.deepEqual(arPlacement(''), initialPlacement());
  assert.deepEqual(arPlacement('?x=900&y=-99&size=oops&turn=100'), {
    x: 88,
    y: 15,
    scale: 1,
    rotation: 45,
  });
});
test('digital try-on keeps custom tote, pin phrases and positions through sharing and customization', () => {
  const url = new URL(arLink(design, 'https://arrecho.test'));
  assert.equal(url.pathname, '/ar');
  assert.deepEqual(arDesign(url.search), design);
  assert.deepEqual(parseDesign(url.searchParams.get('mix')), design);
  assert.equal(arDesign('?design=ya-vuelvo').tote, 'ya-vuelvo');
  assert.equal(arDesign('?mix=broken').tote, 'que-bestia');
});
test('try-on placement is bounded for touch, keyboard and resized views', () => {
  assert.deepEqual(placement({ x: -100, y: 1000, scale: 99, rotation: -999 }), {
    x: 12,
    y: 85,
    scale: 1.6,
    rotation: -45,
  });
  assert.deepEqual(
    placement({ x: NaN, y: NaN, scale: NaN, rotation: NaN }),
    initialPlacement(),
  );
  const lines = phraseLines('De aquí, con cariño y carácter');
  assert.ok(lines.every((l) => l.length <= 12));
  assert.equal(lines.join(' '), 'De aquí, con cariño y carácter');
  assert.ok(phraseLines('a'.repeat(48)).every((l) => l.length <= 12));
});
test('capture crop matches a cover preview in portrait and landscape', () => {
  assert.deepEqual(coverCrop(1600, 900, 800, 1000), {
    x: 440,
    y: 0,
    width: 720,
    height: 900,
  });
  assert.deepEqual(coverCrop(600, 1200, 800, 1000), {
    x: 0,
    y: 225,
    width: 600,
    height: 750,
  });
  assert.throws(() => coverCrop(0, 0, 800, 1000));
});

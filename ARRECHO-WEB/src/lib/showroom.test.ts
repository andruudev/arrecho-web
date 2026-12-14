import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizedPointer, showroomLink } from './showroom-state';
import { parseDesign } from './design';
import { installShowroom } from './showroom';

test('showroom selections open the real customizer with the chosen fabric and no surprise products', () => {
  const url = new URL(
    showroomLink('full-corazon', 'Crudo natural'),
    'https://arrecho.test',
  );
  const design = parseDesign(url.searchParams.get('mix'));
  assert.equal(url.pathname, '/armar-tote');
  assert.equal(design?.tote, 'full-corazon');
  assert.equal(design?.variant, 'Crudo natural');
  assert.deepEqual(design?.counts, {});
});
test('pointer depth is bounded and remains finite during hidden or resized layouts', () => {
  const rect = { left: 10, top: 20, width: 200, height: 100 };
  assert.deepEqual(normalizedPointer(110, 70, rect), { x: 0, y: 0 });
  assert.deepEqual(normalizedPointer(-300, 1000, rect), { x: -0.5, y: 0.5 });
  assert.deepEqual(
    normalizedPointer(NaN, 0, { ...rect, width: 0, height: 0 }),
    { x: 0, y: 0 },
  );
});

class NodeStub extends EventTarget {
  dataset: Record<string, string> = {};
  attrs = new Map<string, string>();
  hidden = true;
  textContent = '';
  href = '';
  children: NodeStub[] = [];
  nodes = new Map<string, NodeStub>();
  groups = new Map<string, NodeStub[]>();
  setAttribute(k: string, v: string) {
    this.attrs.set(k, v);
  }
  removeAttribute(k: string) {
    this.attrs.delete(k);
  }
  querySelector(key: string) {
    return this.nodes.get(key) || null;
  }
  querySelectorAll(key: string) {
    return this.groups.get(key) || [];
  }
  replaceChildren(...children: NodeStub[]) {
    this.children = children;
  }
}
function fixture() {
  const root = new NodeStub(),
    svg = new NodeStub(),
    stage = new NodeStub(),
    tilt = new NodeStub(),
    link = new NodeStub(),
    spin = new NodeStub(),
    selection = new NodeStub();
  root.nodes = new Map([
    ['svg', svg],
    ['.showroom-stage', stage],
    ['.showroom-tilt', tilt],
    ['[data-showroom-link]', link],
    ['[data-spin]', spin],
    ['[data-selection]', selection],
  ]);
  svg.nodes.set('[data-tote-lines]', new NodeStub());
  svg.nodes.set('[data-tote-print]', new NodeStub());
  const first = new NodeStub(),
    second = new NodeStub(),
    beige = new NodeStub();
  first.dataset = {
    design: 'que-bestia',
    name: '¡Qué bestia!',
    color: '#ef5933',
    lines: '["¡QUÉ","BESTIA!"]',
  };
  second.dataset = {
    design: 'de-ley',
    name: 'De ley',
    color: '#6755a0',
    lines: '["DE","LEY."]',
  };
  beige.dataset = { fabric: 'Crudo natural' };
  root.groups.set('[data-design]', [first, second]);
  root.groups.set('[data-fabric]', [beige]);
  root.groups.set('[data-showroom-control]', [spin]);
  return { root, svg, link, spin, first, second, beige, selection };
}
test('reduced motion and a failed animation chunk preserve functional selections and clean listeners', async () => {
  const previous = ['window', 'document', 'matchMedia'].map(
    (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
  );
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    createElementNS: () => new NodeStub(),
  });
  const media: EventTarget[] = [];
  let reduce = true,
    requests = 0;
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: new EventTarget(),
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: doc,
  });
  Object.defineProperty(globalThis, 'matchMedia', {
    configurable: true,
    value: (query: string) => {
      const value = Object.assign(new EventTarget(), {
        matches: query.includes('reduced-motion') ? reduce : true,
      });
      media.push(value);
      return value;
    },
  });
  try {
    const f = fixture(),
      loader = async () => {
        requests++;
        throw Error('offline');
      };
    const stop = installShowroom(f.root as unknown as HTMLElement, loader);
    f.second.dispatchEvent(new Event('click'));
    f.beige.dispatchEvent(new Event('click'));
    assert.equal(requests, 0);
    assert.equal(f.spin.hidden, true);
    assert.equal(
      new URL(f.link.href, 'http://localhost').searchParams.has('mix'),
      true,
    );
    assert.equal(f.selection.textContent, 'De ley · Beige');
    assert.equal(f.second.attrs.get('aria-pressed'), 'true');
    stop();
    f.first.dispatchEvent(new Event('click'));
    assert.equal(f.selection.textContent, 'De ley · Beige');
    reduce = false;
    const g = fixture(),
      cleanup = installShowroom(g.root as unknown as HTMLElement, loader);
    await Promise.resolve();
    assert.equal(requests, 1);
    g.second.dispatchEvent(new Event('click'));
    assert.equal(g.selection.textContent, 'De ley · Beige');
    assert.equal(g.spin.hidden, true);
    cleanup();
  } finally {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});

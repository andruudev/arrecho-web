import { loadGsap } from './motion-loader';
import {
  showroomLink,
  normalizedPointer,
  type ShowroomDesign,
  type ShowroomFabric,
} from './showroom-state';

/** Progressive enhancement: selections work without GSAP; motion never owns order data. */
export function installShowroom(
  root: HTMLElement,
  loadMotion: typeof loadGsap = loadGsap,
) {
  const svgElement = root.querySelector<SVGSVGElement>('svg'),
    tilt = root.querySelector<HTMLElement>('.showroom-tilt'),
    stage = root.querySelector<HTMLElement>('.showroom-stage');
  if (!svgElement || !tilt || !stage) return () => {};
  const svg = svgElement;
  const buttons = Array.from(
    root.querySelectorAll<HTMLButtonElement>('[data-design]'),
  );
  const designs = buttons
    .map((button) => {
      try {
        return {
          id: button.dataset.design!,
          name: button.dataset.name!,
          color: button.dataset.color!,
          lines: JSON.parse(button.dataset.lines || '[]'),
        } as ShowroomDesign;
      } catch {
        return null;
      }
    })
    .filter(
      (design): design is ShowroomDesign =>
        !!design &&
        !!design.id &&
        Array.isArray(design.lines) &&
        design.lines.every((line) => typeof line === 'string'),
    );
  if (!designs.length) return () => {};
  const fabrics = Array.from(
    root.querySelectorAll<HTMLButtonElement>('[data-fabric]'),
  );
  const link = root.querySelector<HTMLAnchorElement>('[data-showroom-link]'),
    selection = root.querySelector<HTMLElement>('[data-selection]'),
    number = root.querySelector('.showroom-number');
  const print = svg.querySelector('[data-tote-print]'),
    text = svg.querySelector('[data-tote-lines]'),
    pins = root.querySelectorAll('.showroom-pin'),
    seal = root.querySelector('.showroom-seal'),
    orbit = root.querySelector('.showroom-orbit'),
    light = root.querySelector('.showroom-light'),
    sparkles = root.querySelectorAll('.showroom-sparkles>span');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'),
    fine = matchMedia('(hover: hover) and (pointer: fine)');
  let selected = designs[0],
    fabric: ShowroomFabric = 'Crudo natural',
    disposed = false,
    visible = true,
    version = 0,
    introduced = false;
  let engine: Awaited<ReturnType<typeof loadGsap>> | undefined,
    context: gsap.Context | undefined,
    idle: gsap.core.Timeline | undefined,
    swap: gsap.core.Timeline | undefined,
    spin: gsap.core.Timeline | undefined;
  let autoTimer: number | undefined, resumeTimer: number | undefined;
  let move: ((x: number, y: number) => void) | undefined;
  const off: (() => void)[] = [];
  function listen(target: EventTarget, type: string, handler: EventListener) {
    target.addEventListener(type, handler, { passive: true });
    off.push(() => target.removeEventListener(type, handler));
  }
  function settle() {
    swap?.revert();
    swap = undefined;
    spin?.revert();
    spin = undefined;
    if (idle?.paused()) idle.restart();
  }
  function startIdleMotion(gsap: Awaited<ReturnType<typeof loadGsap>>) {
    if (
      idle ||
      engine !== gsap ||
      reduced.matches ||
      !visible ||
      document.hidden
    )
      return;
    const radiusX = Math.min(stage!.clientWidth * 0.37, 130),
      radiusY = Math.min(stage!.clientHeight * 0.34, 112);
    idle = gsap
      .timeline({ repeat: -1, yoyo: true })
      .set(
        sparkles,
        {
          x: (i) => Math.cos((i * Math.PI) / 4) * radiusX,
          y: (i) => Math.sin((i * Math.PI) / 4) * radiusY,
          scale: 0.48,
          opacity: 0.16,
        },
        0,
      )
      .to(tilt, { y: -9, duration: 2.5, ease: 'sine.inOut' }, 0)
      .to(orbit, { rotation: '+=6', duration: 2.5, ease: 'sine.inOut' }, 0)
      .to(
        sparkles,
        {
          scale: 1,
          opacity: 0.9,
          duration: 0.72,
          stagger: { each: 0.15, from: 'random' },
          ease: 'sine.inOut',
        },
        0.08,
      );
  }
  function clearAutoCycle() {
    if (autoTimer !== undefined) window.clearTimeout(autoTimer);
    if (resumeTimer !== undefined) window.clearTimeout(resumeTimer);
    autoTimer = undefined;
    resumeTimer = undefined;
  }
  function stopMotion() {
    version++;
    clearAutoCycle();
    settle();
    idle?.revert();
    idle = undefined;
    context?.revert();
    context = undefined;
    engine = undefined;
    move = undefined;
    root.removeAttribute('data-animated');
    const button = root.querySelector<HTMLElement>('[data-spin]');
    if (button) button.hidden = true;
  }
  function render() {
    print?.setAttribute('fill', selected.color);
    if (text) {
      text.replaceChildren(
        ...selected.lines.map((line, i) => {
          const span = document.createElementNS(
            'http://www.w3.org/2000/svg',
            'tspan',
          );
          span.setAttribute('x', '180');
          span.setAttribute('dy', i ? '37' : '0');
          span.textContent = line;
          return span;
        }),
      );
      text.setAttribute(
        'font-size',
        selected.lines.some((line) => line.length > 7) ? '26' : '35',
      );
    }
    svg.setAttribute(
      'aria-label',
      `Vista ilustrativa de tote ${selected.name}, tela beige`,
    );
    svg.querySelector('[data-tote-body]')?.setAttribute('fill', '#eadfc8');
    svg.querySelector('[data-tote-handle]')?.setAttribute('stroke', '#c9b99b');
    svg.querySelector('[data-tote-stitch]')?.setAttribute('stroke', '#c9b99b');
    buttons.forEach((button) =>
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.design === selected.id),
      ),
    );
    fabrics.forEach((button) =>
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.fabric === fabric),
      ),
    );
    if (selection) selection.textContent = `${selected.name} · Beige`;
    if (number)
      number.textContent = `0${designs.indexOf(selected) + 1} / 0${designs.length}`;
    if (link) link.href = showroomLink(selected.id, fabric);
    const button = root.querySelector<HTMLElement>('[data-spin]');
    if (button) button.hidden = !engine || reduced.matches;
  }
  function animateSelection() {
    settle();
    render();
    if (!engine || reduced.matches || !visible) return;
    swap = engine.timeline().fromTo(
      root.querySelector('.showroom-bag'),
      { scale: 0.92, rotation: -14 },
      {
        scale: 1,
        rotation: -9,
        duration: 0.65,
        ease: 'back.out(1.5)',
        clearProps: 'transform',
      },
      0,
    );
  }
  function scheduleAutoCycle(delay = 3000) {
    if (!engine || reduced.matches || !visible || document.hidden) return;
    if (autoTimer !== undefined) window.clearTimeout(autoTimer);
    autoTimer = window.setTimeout(() => {
      autoTimer = undefined;
      const current = designs.indexOf(selected);
      const next = designs[(current + 1) % designs.length];
      if (next && next.id !== selected.id) {
        selected = next;
        animateSelection();
        if (current === designs.length - 1) flourish();
      }
      scheduleAutoCycle();
    }, delay);
  }
  function pauseAutoCycle() {
    if (!engine || reduced.matches || !visible || document.hidden) return;
    if (autoTimer !== undefined) window.clearTimeout(autoTimer);
    if (resumeTimer !== undefined) window.clearTimeout(resumeTimer);
    autoTimer = undefined;
    resumeTimer = window.setTimeout(() => {
      resumeTimer = undefined;
      scheduleAutoCycle();
    }, 9000);
  }
  async function activate() {
    stopMotion();
    if (disposed || reduced.matches || !visible || document.hidden) return;
    const id = version;
    try {
      const gsap = await loadMotion();
      if (
        disposed ||
        id !== version ||
        reduced.matches ||
        !visible ||
        document.hidden
      )
        return;
      engine = gsap;
      root.dataset.animated = 'true';
      const button = root.querySelector<HTMLElement>('[data-spin]');
      if (button) button.hidden = false;
      context = gsap.context(() => {
        if (fine.matches) {
          const x = gsap.quickTo(tilt!, 'rotationY', {
              duration: 0.75,
              ease: 'power3.out',
            }),
            y = gsap.quickTo(tilt!, 'rotationX', {
              duration: 0.75,
              ease: 'power3.out',
            }),
            lx = gsap.quickTo(light, 'x', {
              duration: 0.9,
              ease: 'power3.out',
            }),
            ly = gsap.quickTo(light, 'y', {
              duration: 0.9,
              ease: 'power3.out',
            });
          move = (nx, ny) => {
            x(-12 + nx * 23);
            y(-6 - ny * 14);
            lx(nx * 32);
            ly(ny * 22);
          };
        }
        if (!introduced) {
          introduced = true;
          gsap.fromTo(
            tilt,
            { y: 20, opacity: 0.6 },
            {
              y: 0,
              opacity: 1,
              duration: 1,
              ease: 'power3.out',
              clearProps: 'opacity',
            },
          );
          gsap.fromTo(
            pins,
            { scale: 0.3 },
            { scale: 1, duration: 0.8, stagger: 0.12, ease: 'back.out(1.6)' },
          );
          gsap.delayedCall(1.15, () => startIdleMotion(gsap));
        } else startIdleMotion(gsap);
      }, root);
      scheduleAutoCycle();
    } catch {
      /* Keep the static illustration and all selection controls usable. */
    }
  }
  function flourish() {
    if (!engine || reduced.matches || !visible) return;
    settle();
    idle?.pause();
    const gsap = engine,
      bag = root.querySelector('.showroom-bag');
    spin = gsap
      .timeline({ onComplete: () => idle?.restart() })
      .to(
        bag,
        { rotationY: 360, rotation: -4, duration: 1.15, ease: 'power3.inOut' },
        0,
      )
      .to(
        pins,
        {
          y: -20,
          rotation: '+=45',
          duration: 0.45,
          stagger: 0.07,
          yoyo: true,
          repeat: 1,
          ease: 'power2.inOut',
        },
        0.15,
      )
      .to(
        seal,
        {
          rotation: '+=18',
          duration: 0.5,
          yoyo: true,
          repeat: 1,
          ease: 'power2.inOut',
        },
        0,
      )
      .to(orbit, { rotation: '+=35', duration: 1.1, ease: 'power2.out' }, 0)
      .fromTo(
        sparkles,
        { x: 0, y: 0, scale: 0, opacity: 0 },
        {
          x: (i) => Math.cos((i * Math.PI) / 4) * 145,
          y: (i) => Math.sin((i * Math.PI) / 4) * 135,
          scale: 1,
          opacity: 1,
          duration: 0.45,
          ease: 'power2.out',
        },
        0.3,
      )
      .to(sparkles, { opacity: 0, scale: 0.4, duration: 0.4 }, 0.75);
  }
  buttons.forEach((button) =>
    listen(button, 'click', () => {
      pauseAutoCycle();
      const next = designs.find(
        (design) => design.id === button.dataset.design,
      );
      if (!next || next.id === selected.id) return;
      selected = next;
      animateSelection();
    }),
  );
  fabrics.forEach((button) =>
    listen(button, 'click', () => {
      const next = button.dataset.fabric;
      if (next !== 'Crudo natural' || next === fabric) return;
      fabric = next;
      animateSelection();
    }),
  );
  const spinButton = root.querySelector<HTMLElement>('[data-spin]');
  if (spinButton)
    listen(spinButton, 'click', () => {
      pauseAutoCycle();
      flourish();
    });
  listen(stage, 'pointermove', (event) => {
    const e = event as PointerEvent;
    if (e.pointerType !== 'mouse' || !move) return;
    const point = normalizedPointer(
      e.clientX,
      e.clientY,
      stage!.getBoundingClientRect(),
    );
    move(point.x, point.y);
  });
  listen(stage, 'pointerleave', () => move?.(0, 0));
  listen(document, 'visibilitychange', () => {
    if (document.hidden) stopMotion();
    else if (visible) void activate();
  });
  listen(window, 'pagehide', stopMotion);
  listen(window, 'pageshow', (event) => {
    if ((event as PageTransitionEvent).persisted) void activate();
  });
  const sync = () => {
    if (visible) void activate();
    else stopMotion();
  };
  reduced.addEventListener('change', sync);
  fine.addEventListener('change', sync);
  off.push(() => {
    reduced.removeEventListener('change', sync);
    fine.removeEventListener('change', sync);
  });
  let observer: IntersectionObserver | undefined;
  if ('IntersectionObserver' in window) {
    visible = false;
    observer = new IntersectionObserver(
      (entries) => {
        const next = entries.some((entry) => entry.isIntersecting);
        if (next === visible) return;
        visible = next;
        if (visible) void activate();
        else stopMotion();
      },
      { rootMargin: '60px' },
    );
    observer.observe(root);
  } else void activate();
  root
    .querySelectorAll<HTMLElement>('[data-showroom-control]')
    .forEach((control) => (control.hidden = false));
  render();
  return () => {
    disposed = true;
    observer?.disconnect();
    off.forEach((fn) => fn());
    stopMotion();
  };
}

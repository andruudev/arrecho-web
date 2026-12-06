import { loadGsap } from './motion-loader';

export function installPageMotion(root: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia(
    '(hover: hover) and (pointer: fine) and (min-width: 850px)',
  );
  const seen = new WeakSet<Element>();
  let disposed = false,
    generation = 0,
    cleanupEffects = () => {};
  const stop = () => {
    generation++;
    cleanupEffects();
    cleanupEffects = () => {};
  };
  async function start() {
    stop();
    if (disposed || reduced.matches) return;
    const version = generation;
    try {
      const gsap = await loadGsap();
      if (disposed || reduced.matches || version !== generation) return;
      const off: (() => void)[] = [];
      const context = gsap.context(() => {}, root);
      const run = (fn: () => void) => context.add(fn);
      const listen = (target: Element, type: string, fn: EventListener) => {
        target.addEventListener(type, fn, { passive: true });
        off.push(() => target.removeEventListener(type, fn));
      };
      root.classList.add('gsap-active');
      const reveal = (element: HTMLElement) => {
        if (seen.has(element) || element.closest('[hidden]')) return;
        seen.add(element);
        if (element.contains(document.activeElement)) return;
        run(() => {
          gsap.fromTo(
            element,
            { y: 18, opacity: 0.45 },
            {
              y: 0,
              opacity: 1,
              duration: 0.6,
              ease: 'power2.out',
              clearProps: 'transform,opacity',
              overwrite: 'auto',
            },
          );
        });
      };
      let observer: IntersectionObserver | undefined;
      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries)
              if (entry.isIntersecting) {
                reveal(entry.target as HTMLElement);
                if (seen.has(entry.target)) observer?.unobserve(entry.target);
              }
          },
          { threshold: 0.12 },
        );
        root
          .querySelectorAll<HTMLElement>('[data-reveal]')
          .forEach((element) => observer!.observe(element));
      }
      if (fine.matches) {
        root
          .querySelectorAll<HTMLElement>('[data-motion-card]')
          .forEach((card) => {
            const image = card.querySelector('svg'),
              arrow = card.querySelector('.round-arrow');
            if (!image) return;
            context.add(() => {
              const x = gsap.quickTo(image, 'x', {
                  duration: 0.45,
                  ease: 'power3.out',
                }),
                rotation = gsap.quickTo(image, 'rotation', {
                  duration: 0.45,
                  ease: 'power3.out',
                }),
                scale = gsap.quickTo(image, 'scale', {
                  duration: 0.45,
                  ease: 'power3.out',
                });
              listen(card, 'pointermove', (event) => {
                const e = event as PointerEvent;
                if (e.pointerType !== 'mouse') return;
                const r = card.getBoundingClientRect(),
                  nx = (e.clientX - r.left) / r.width - 0.5;
                x(nx * 9);
                rotation(nx * 5);
                scale(1.035);
              });
              listen(card, 'pointerleave', () => {
                x(0);
                rotation(0);
                scale(1);
              });
              if (arrow) {
                const turn = gsap.quickTo(arrow, 'rotation', {
                  duration: 0.35,
                  ease: 'power2.out',
                });
                listen(card, 'pointerenter', () => turn(45));
                listen(card, 'pointerleave', () => turn(0));
              }
            });
          });
        root
          .querySelectorAll<HTMLElement>('[data-magnetic]')
          .forEach((button) => {
            const arrow = button.querySelector('span:last-child');
            if (!arrow) return;
            context.add(() => {
              const x = gsap.quickTo(arrow, 'x', {
                duration: 0.3,
                ease: 'power2.out',
              });
              listen(button, 'pointerenter', () => x(5));
              listen(button, 'pointerleave', () => x(0));
              listen(button, 'focusin', () => x(5));
              listen(button, 'focusout', () => x(0));
            });
          });
      }
      cleanupEffects = () => {
        observer?.disconnect();
        off.forEach((fn) => fn());
        context.revert();
        root.classList.remove('gsap-active');
      };
    } catch {
      /* Motion is optional; the static page stays fully usable. */
    }
  }
  const sync = () => void start();
  reduced.addEventListener('change', sync);
  fine.addEventListener('change', sync);
  // Delay the library until the browser is idle or the visitor interacts.
  let timer: number | undefined,
    idle: number | undefined,
    started = false;
  const boot = () => {
    if (started || disposed) return;
    started = true;
    removeBoot();
    sync();
  };
  const removeBoot = () => {
    if (timer !== undefined) clearTimeout(timer);
    if (idle !== undefined) window.cancelIdleCallback?.(idle);
    root.removeEventListener('pointerover', boot);
    root.removeEventListener('focusin', boot);
  };
  if (!reduced.matches) {
    root.addEventListener('pointerover', boot, { once: true, passive: true });
    root.addEventListener('focusin', boot, { once: true });
    if (typeof window.requestIdleCallback === 'function')
      idle = window.requestIdleCallback(boot, { timeout: 1800 });
    else timer = window.setTimeout(boot, 1000);
  }
  return () => {
    disposed = true;
    removeBoot();
    reduced.removeEventListener('change', sync);
    fine.removeEventListener('change', sync);
    stop();
  };
}

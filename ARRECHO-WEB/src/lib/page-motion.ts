import { loadMotionSuite } from './motion-loader';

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
      const { gsap, ScrollTrigger, Lenis } = await loadMotionSuite();
      if (disposed || reduced.matches || version !== generation) return;

      const off: (() => void)[] = [];
      const context = gsap.context(() => {}, root);
      const run = (fn: () => void) => context.add(fn);
      const listen = (
        target: EventTarget,
        type: string,
        fn: EventListener,
        options?: AddEventListenerOptions,
      ) => {
        target.addEventListener(type, fn, options ?? { passive: true });
        off.push(() => target.removeEventListener(type, fn));
      };

      root.classList.add('gsap-active');

      // Lenis and its extra animation-frame work are reserved for desktop.
      // Touch devices keep native scrolling, which is smoother and cheaper there.
      let lenis: InstanceType<typeof Lenis> | undefined;
      let onScroll: (() => void) | undefined;
      let tick: ((time: number) => void) | undefined;
      if (fine.matches) {
        lenis = new Lenis({
          duration: 1.15,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          smoothWheel: true,
        });
        onScroll = () => ScrollTrigger.update();
        lenis.on('scroll', onScroll);
        tick = (time: number) => lenis?.raf(time * 1000);
        gsap.ticker.add(tick);
      }

      // Smooth anchor links inside the current page.
      listen(document, 'click', (event) => {
        const target = (event.target as Element | null)?.closest(
          'a[href^="#"]',
        ) as HTMLAnchorElement | null;
        if (!target) return;
        const hash = target.getAttribute('href');
        if (!hash || hash === '#') return;
        const dest = document.querySelector<HTMLElement>(hash);
        if (dest) {
          event.preventDefault();
          if (lenis) lenis.scrollTo(dest, { offset: -88 });
          else dest.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });

      const reveal = (element: HTMLElement, delay = 0) => {
        if (seen.has(element) || element.closest('[hidden]')) return;
        seen.add(element);
        if (element.contains(document.activeElement)) return;
        run(() => {
          gsap.fromTo(
            element,
            { y: 24, opacity: 0.25, scale: 0.985 },
            {
              y: 0,
              opacity: 1,
              scale: 1,
              delay,
              duration: 0.72,
              ease: 'power3.out',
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
            let staggerIndex = 0;
            for (const entry of entries)
              if (entry.isIntersecting) {
                reveal(
                  entry.target as HTMLElement,
                  Math.min(staggerIndex * 0.06, 0.24),
                );
                staggerIndex++;
                if (seen.has(entry.target)) observer?.unobserve(entry.target);
              }
          },
          { threshold: 0.1 },
        );
        root
          .querySelectorAll<HTMLElement>('[data-reveal]')
          .forEach((element) => observer!.observe(element));
      }

      const story = root.querySelector<HTMLElement>('.brand-story');
      if (story) {
        const chapters = Array.from(
          story.querySelectorAll<HTMLElement>('[data-story-chapter]'),
        );
        let activeScene = 0;
        const showScene = (index: number) => {
          if (
            index === activeScene &&
            story.querySelector('.brand-story-tote.is-active')
          )
            return;
          activeScene = index;
          const oldArt = story.querySelector<HTMLElement>(
            '.brand-story-tote.is-active',
          );
          const nextArt = story.querySelector<HTMLElement>(
            `[data-story-art="${index}"]`,
          );
          if (!nextArt || oldArt === nextArt) return;
          oldArt?.classList.remove('is-active');
          nextArt.classList.add('is-active');
          run(() => {
            if (oldArt)
              gsap.to(oldArt, {
                autoAlpha: 0,
                y: -18,
                scale: 0.94,
                duration: 0.45,
                ease: 'power2.inOut',
              });
            gsap.fromTo(
              nextArt,
              { autoAlpha: 0, y: 28, scale: 0.92 },
              {
                autoAlpha: 1,
                y: 0,
                scale: 1,
                duration: 0.75,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              },
            );
          });
          const counter =
            story.querySelector<HTMLElement>('[data-story-index]');
          if (counter) counter.textContent = String(index + 1).padStart(2, '0');
        };
        chapters.forEach((chapter, index) => {
          ScrollTrigger.create({
            trigger: chapter,
            start: 'top 58%',
            end: 'bottom 42%',
            onEnter: () => showScene(index),
            onEnterBack: () => showScene(index),
          });
        });
      }

      if (fine.matches) {
        // Subtle scroll parallax on editorial visual blocks.
        run(() => {
          root
            .querySelectorAll<HTMLElement>('[data-parallax]')
            .forEach((block) => {
              gsap.to(block, {
                yPercent: -6,
                ease: 'none',
                scrollTrigger: {
                  trigger: block,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: true,
                },
              });
            });
        });

        // Layered editorial scrollytelling in the home showroom and impact panel.
        run(() => {
          root
            .querySelectorAll<HTMLElement>('.showroom-stage')
            .forEach((stage) => {
              const layers = [
                ['.showroom-word', -34],
                ['.showroom-orbit', 22],
                ['.showroom-tilt', -12],
                ['.showroom-sparkles', 34],
              ] as const;
              for (const [selector, distance] of layers) {
                const layer = stage.querySelector<HTMLElement>(selector);
                if (!layer) continue;
                gsap.to(layer, {
                  y: distance,
                  rotate: selector === '.showroom-orbit' ? -8 : 0,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: stage,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: 0.8,
                  },
                });
              }
            });
          root
            .querySelectorAll<HTMLElement>('[data-story="circular"] .metrics')
            .forEach((panel) => {
              gsap.fromTo(
                panel,
                { rotate: -1.2, y: 34 },
                {
                  rotate: 0,
                  y: -10,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: panel,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: 1,
                  },
                },
              );
            });
        });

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
                x(nx * 10);
                rotation(nx * 6);
                scale(1.04);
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
            context.add(() => {
              const bx = gsap.quickTo(button, 'x', {
                  duration: 0.35,
                  ease: 'power3.out',
                }),
                by = gsap.quickTo(button, 'y', {
                  duration: 0.35,
                  ease: 'power3.out',
                }),
                ax = arrow
                  ? gsap.quickTo(arrow, 'x', {
                      duration: 0.3,
                      ease: 'power2.out',
                    })
                  : undefined;
              listen(button, 'pointermove', (event) => {
                const e = event as PointerEvent;
                if (e.pointerType !== 'mouse') return;
                const r = button.getBoundingClientRect();
                bx(((e.clientX - r.left) / r.width - 0.5) * 8);
                by(((e.clientY - r.top) / r.height - 0.5) * 6);
              });
              listen(button, 'pointerenter', () => ax?.(5));
              listen(button, 'pointerleave', () => {
                bx(0);
                by(0);
                ax?.(0);
              });
              listen(button, 'focusin', () => ax?.(5));
              listen(button, 'focusout', () => ax?.(0));
            });
          });
      }

      cleanupEffects = () => {
        observer?.disconnect();
        off.forEach((fn) => fn());
        if (tick) gsap.ticker.remove(tick);
        if (lenis && onScroll) lenis.off('scroll', onScroll);
        lenis?.destroy();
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
    if (idle !== undefined && typeof window !== 'undefined')
      window.cancelIdleCallback?.(idle);
    root.removeEventListener('pointerover', boot);
    root.removeEventListener('focusin', boot);
    if (typeof window !== 'undefined') {
      window.removeEventListener('wheel', boot);
      window.removeEventListener('touchstart', boot);
    }
  };
  if (!reduced.matches) {
    root.addEventListener('pointerover', boot, { once: true, passive: true });
    root.addEventListener('focusin', boot, { once: true });
    window.addEventListener('wheel', boot, { once: true, passive: true });
    window.addEventListener('touchstart', boot, { once: true, passive: true });
    if (typeof window.requestIdleCallback === 'function')
      idle = window.requestIdleCallback(boot, { timeout: 900 });
    else timer = window.setTimeout(boot, 500);
  }

  return () => {
    disposed = true;
    removeBoot();
    reduced.removeEventListener('change', sync);
    fine.removeEventListener('change', sync);
    stop();
  };
}

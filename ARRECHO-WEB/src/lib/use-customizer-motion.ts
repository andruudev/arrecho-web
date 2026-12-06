import { useEffect, useRef, useState } from 'preact/hooks';
import { loadGsap } from './motion-loader';
type State = { design: string; variant: string; pins: string; combo: boolean };
export function useCustomizerMotion(state: State) {
  const root = useRef<HTMLDivElement>(null),
    context = useRef<gsap.Context | null>(null),
    engine = useRef<(typeof import('gsap'))['gsap'] | null>(null);
  const last = useRef(state),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let disposed = false,
      version = 0;
    let observer: IntersectionObserver | undefined;
    async function activate() {
      const id = ++version;
      context.current?.revert();
      context.current = null;
      engine.current = null;
      if (reduced.matches || disposed) return;
      try {
        const gsap = await loadGsap();
        if (disposed || reduced.matches || id !== version) return;
        engine.current = gsap;
        context.current = gsap.context(() => {}, element!);
        setRevision((n) => n + 1);
      } catch {}
    }
    const sync = () => void activate();
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer?.disconnect();
            sync();
          }
        },
        { rootMargin: '80px' },
      );
      observer.observe(element);
    } else sync();
    const cancelPin = (event: PointerEvent) => {
      const pin = (event.target as Element).closest('.draggable-pin');
      if (pin && engine.current)
        context.current?.add(() => {
          engine.current!.killTweensOf(pin);
          engine.current!.set(pin, { clearProps: 'transform,opacity' });
        });
    };
    element.addEventListener('pointerdown', cancelPin, {
      capture: true,
      passive: true,
    });
    reduced.addEventListener('change', sync);
    return () => {
      disposed = true;
      version++;
      observer?.disconnect();
      reduced.removeEventListener('change', sync);
      element.removeEventListener('pointerdown', cancelPin, true);
      context.current?.revert();
      context.current = null;
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    const previous = last.current;
    last.current = state;
    const gsap = engine.current,
      ctx = context.current,
      element = root.current;
    if (
      !gsap ||
      !ctx ||
      !element ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    ctx.add(() => {
      const print = element.querySelector('.bag-print'),
        bag = element.querySelector('.bag-shape');
      if (previous.design !== state.design && print)
        gsap.fromTo(
          print,
          { scale: 0.9 },
          {
            scale: 1,
            duration: 0.38,
            ease: 'back.out(1.4)',
            overwrite: true,
            clearProps: 'transform',
          },
        );
      if (previous.variant !== state.variant && bag)
        gsap.fromTo(
          bag,
          { opacity: 0.55 },
          {
            opacity: 1,
            duration: 0.35,
            overwrite: true,
            clearProps: 'opacity',
          },
        );
      const oldPins = new Set(previous.pins.split('|'));
      element.querySelectorAll<HTMLElement>('[data-pin-key]').forEach((pin) => {
        if (!oldPins.has(pin.dataset.pinKey!))
          gsap.fromTo(
            pin,
            { scale: 0.35, opacity: 0.25 },
            {
              scale: 1,
              opacity: 1,
              duration: 0.4,
              ease: 'back.out(1.6)',
              overwrite: true,
              clearProps: 'transform,opacity',
            },
          );
      });
      if (!previous.combo && state.combo) {
        const progress = element.querySelector('.progress');
        if (progress)
          gsap.fromTo(
            progress,
            { scale: 0.98 },
            {
              scale: 1,
              duration: 0.35,
              ease: 'back.out(1.5)',
              clearProps: 'transform',
            },
          );
      }
    });
  }, [state.design, state.variant, state.pins, state.combo, revision]);
  return root;
}

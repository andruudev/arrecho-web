// Shared lazy chunks for GSAP, ScrollTrigger, and Lenis smooth scrolling.
let gsapPromise: Promise<(typeof import('gsap'))['gsap']> | undefined;
let suitePromise:
  | Promise<{
      gsap: (typeof import('gsap'))['gsap'];
      ScrollTrigger: (typeof import('gsap/ScrollTrigger'))['ScrollTrigger'];
      Lenis: (typeof import('lenis'))['default'];
    }>
  | undefined;

export function loadGsap() {
  gsapPromise ??= import('gsap')
    .then((module) => module.gsap)
    .catch((error) => {
      gsapPromise = undefined;
      throw error;
    });
  return gsapPromise;
}

export function loadMotionSuite() {
  suitePromise ??= Promise.all([
    import('gsap'),
    import('gsap/ScrollTrigger'),
    import('lenis'),
  ])
    .then(([gsapMod, stMod, lenisMod]) => {
      gsapMod.gsap.registerPlugin(stMod.ScrollTrigger);
      return {
        gsap: gsapMod.gsap,
        ScrollTrigger: stMod.ScrollTrigger,
        Lenis: lenisMod.default,
      };
    })
    .catch((error) => {
      suitePromise = undefined;
      throw error;
    });
  return suitePromise;
}

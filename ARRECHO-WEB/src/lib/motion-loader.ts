// One lazy GSAP chunk shared by page effects and the existing customizer island.
let promise: Promise<(typeof import('gsap'))['gsap']> | undefined;
export function loadGsap() {
  promise ??= import('gsap')
    .then((module) => module.gsap)
    .catch((error) => {
      promise = undefined;
      throw error;
    });
  return promise;
}

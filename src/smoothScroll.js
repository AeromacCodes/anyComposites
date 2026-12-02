import Lenis from 'lenis';

// Smooth, momentum-style page scrolling for mouse wheels and trackpads, so the scroll-driven
// landing film glides continuously instead of stepping with each wheel notch.
// Touch devices keep their native scrolling (already smooth); reduced-motion visitors are left alone.
export function initSmoothScroll() {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lenis = new Lenis({ lerp: 0.07, wheelMultiplier: 0.8, smoothWheel: true, syncTouch: false });
  const raf = (time) => {
    lenis.raf(time);
    requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);
  window.__lenis = lenis;
}

/**
 * Where the page is in the scroll story, for the HTML around the 3D scene and
 * for the face: the intro frame (smoothed exactly like the 3D animation, so
 * the two stay in step) and the scroll position counted in stops.
 * Call `trackScroll()` once from the page (in an $effect); it returns the
 * cleanup.
 */
import {
  SECTIONS,
  frameAt,
  readScrollProgress,
  smoothTowards,
} from "./sections";

export const scrollState = $state({
  /** The intro frame shown now (fractional while it plays). */
  frame: SECTIONS[0].frame,
  /** Scroll position in stops: 0 = the first, 1.5 = halfway between the
   *  second and the third, ... */
  stop: 0,
});

export function trackScroll() {
  let target = readScrollProgress();
  let current = target;
  let last = performance.now();
  let raf = 0;
  const read = () => (target = readScrollProgress());

  function tick(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    current = smoothTowards(current, target, dt);
    // Only write real changes, so nothing re-renders while the page rests.
    const frame = frameAt(current);
    if (Math.abs(frame - scrollState.frame) > 1e-3) scrollState.frame = frame;
    const stop = current * (SECTIONS.length - 1);
    if (Math.abs(stop - scrollState.stop) > 1e-3) scrollState.stop = stop;
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  window.addEventListener("scroll", read, { passive: true });
  window.addEventListener("resize", read);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("scroll", read);
    window.removeEventListener("resize", read);
  };
}

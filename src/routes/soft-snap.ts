/**
 * Gentle snapping for the landing and the steps (the rest of the page
 * doesn't snap). CSS scroll snapping can't be made weaker (the browser
 * decides how far a snap point pulls: about a third of the screen in
 * Chrome, both ways), so the page has no CSS snap points and this does it
 * instead: when scrolling stops close to a stop it
 * is heading toward, the page glides the rest of the way. Leaving a stop is
 * never pulled back, except from a few pixels away.
 *
 * Mouse wheels and touchpads are scrolled by this too (from the first stop
 * to the last), so the glide to a stop is part of the same motion: waiting
 * for the browser's own smooth scroll to end would stop the page first and
 * glide after. Keys, touch screens and the scrollbar scroll natively and
 * snap once the page has stopped.
 */

/** How close (fraction of the screen height) a stop ahead must be for the
 *  page to glide to it. Higher = stronger snapping, 0 = none. */
export const SNAP_AHEAD = 0.5;
/** The same for a stop just passed (pulls back from a small overshoot).
 *  Keep it under an arrow-key press (40 px), or arrows can't leave a stop. */
export const SNAP_BEHIND = 0.02;
/** How quickly wheel scrolling catches up with the wheel (higher = snappier). */
const WHEEL_SPEED = 10;
/** The wheel counts as stopped after this long without an event (ms); a
 *  touchpad's momentum keeps sending them until it runs out. */
const WHEEL_IDLE_MS = 90;
/** Without the `scrollend` event (older Safari): the page counts as stopped
 *  after this long without scrolling (ms). */
const SETTLE_MS = 150;

/** Soft-snaps to the elements with these ids (their tops, in page order).
 *  Returns the cleanup, so it can run straight from an $effect. */
export function softSnap(ids: string[]) {
  let lastY = window.scrollY;
  /** The direction of the last scroll: 1 = down, -1 = up. */
  let dir = 0;
  let timer = 0;
  /** Where wheel scrolling is heading, or null when it isn't running. */
  let wheelTarget: number | null = null;
  /** Where wheel scrolling has got to, unrounded: the browser rounds the
   *  scroll position (Chrome to whole pixels), so reading it back would
   *  stall the last few small steps short of the target, forever. */
  let wheelY = 0;
  let wheelIdle = 0;
  let raf = 0;
  let lastFrame = 0;

  const topOf = (id: string) => {
    const el = document.getElementById(id);
    return el ? el.getBoundingClientRect().top + window.scrollY : null;
  };

  /** The stop to glide to from `y`, or null. */
  function snapFrom(y: number) {
    const h = window.innerHeight;
    let target: number | null = null;
    let best = Infinity;
    for (const id of ids) {
      const top = topOf(id);
      if (top === null) continue;
      const d = top - y; // > 0: below
      if (Math.abs(d) < 1) return null; // resting on a stop already
      const reach = (d * dir > 0 ? SNAP_AHEAD : SNAP_BEHIND) * h;
      if (Math.abs(d) <= reach && Math.abs(d) < best) {
        best = Math.abs(d);
        target = top;
      }
    }
    return target;
  }

  /** Native scrolling has stopped: glide to a stop nearby. */
  function settle() {
    if (wheelTarget !== null) return; // wheel scrolling snaps by itself
    const target = snapFrom(window.scrollY);
    if (target !== null) window.scrollTo({ top: target, behavior: "smooth" });
  }

  /** Ends wheel scrolling where it is. */
  function stopWheel() {
    if (wheelTarget === null) return;
    wheelTarget = null;
    cancelAnimationFrame(raf);
    clearTimeout(wheelIdle);
  }

  function wheelFrame(now: number) {
    if (wheelTarget === null) return;
    // Something else moved the page (a link, the scrollbar): let it.
    if (Math.abs(window.scrollY - wheelY) > 2) return stopWheel();
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    wheelY += (wheelTarget - wheelY) * (1 - Math.exp(-WHEEL_SPEED * dt));
    const done = Math.abs(wheelTarget - wheelY) < 0.5;
    if (done) wheelY = wheelTarget;
    // Instant: the page has `scroll-behavior: smooth` (layout.css), which
    // would turn every frame into a smooth scroll of its own.
    window.scrollTo({ top: wheelY, behavior: "instant" });
    if (done) stopWheel();
    else raf = requestAnimationFrame(wheelFrame);
  }

  function onWheel(e: WheelEvent) {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // zoom, sideways
    const first = topOf(ids[0]);
    const last = topOf(ids[ids.length - 1]);
    if (first === null || last === null) return;
    const y = wheelTarget ?? window.scrollY;
    // Start only between the stops; once running, keep going until it ends.
    if (wheelTarget === null && (y < first || y > last)) return;
    e.preventDefault();

    const h = window.innerHeight;
    const dy =
      e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? h : 1);
    const max = document.documentElement.scrollHeight - h;
    if (dy !== 0) dir = Math.sign(dy);
    const running = wheelTarget !== null;
    wheelTarget = Math.min(max, Math.max(0, y + dy));
    if (!running) {
      wheelY = window.scrollY;
      lastFrame = performance.now();
      raf = requestAnimationFrame(wheelFrame);
    }

    // When the wheel stops, aim for a stop nearby (still mid-motion).
    clearTimeout(wheelIdle);
    wheelIdle = window.setTimeout(() => {
      if (wheelTarget === null) return;
      const target = snapFrom(wheelTarget);
      if (target !== null) wheelTarget = target;
    }, WHEEL_IDLE_MS);
  }

  const hasScrollEnd = "onscrollend" in window;
  function onScroll() {
    const y = window.scrollY;
    if (y !== lastY) dir = Math.sign(y - lastY);
    lastY = y;
    if (!hasScrollEnd) {
      clearTimeout(timer);
      timer = window.setTimeout(settle, SETTLE_MS);
    }
  }

  window.addEventListener("wheel", onWheel, { passive: false });
  // A click (e.g. a top-bar link), a key or a touch takes over the scrolling.
  for (const type of ["pointerdown", "keydown", "touchstart"])
    window.addEventListener(type, stopWheel, { capture: true, passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  if (hasScrollEnd) window.addEventListener("scrollend", settle);
  return () => {
    clearTimeout(timer);
    stopWheel();
    for (const type of ["pointerdown", "keydown", "touchstart"])
      window.removeEventListener(type, stopWheel, { capture: true });
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("scrollend", settle);
  };
}

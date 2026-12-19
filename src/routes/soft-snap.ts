/**
 * Gentle snapping for the steps. CSS scroll snapping can't be made weaker
 * (the browser decides how far a snap point pulls: about a third of the
 * screen in Chrome, both ways), so the steps have no CSS snap points and
 * this does it instead: when the page stops scrolling close to a step it is
 * heading toward, it glides the rest of the way. Leaving a step is never
 * pulled back, except from a few pixels away.
 */

/** How close (fraction of the screen height) a step ahead must be for the
 *  page to glide to it. Higher = stronger snapping, 0 = none. */
export const SNAP_AHEAD = 0.5;
/** The same for a step just passed (pulls back from a small overshoot).
 *  Keep it under an arrow-key press (40 px), or arrows can't leave a step. */
export const SNAP_BEHIND = 0.02;
/** Without the `scrollend` event (older Safari): the page counts as stopped
 *  after this long without scrolling (ms). */
const SETTLE_MS = 150;

/** Soft-snaps to the elements with these ids (their tops). Returns the
 *  cleanup, so it can run straight from an $effect. */
export function softSnap(ids: string[]) {
  let lastY = window.scrollY;
  /** The direction of the last scroll: 1 = down, -1 = up. */
  let dir = 0;
  let timer = 0;

  function settle() {
    const y = window.scrollY;
    const h = window.innerHeight;
    let target: number | null = null;
    let best = Infinity;
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      const d = el.getBoundingClientRect().top; // > 0: below the top
      if (Math.abs(d) < 1) return; // resting on a step already
      const reach = (d * dir > 0 ? SNAP_AHEAD : SNAP_BEHIND) * h;
      if (Math.abs(d) <= reach && Math.abs(d) < best) {
        best = Math.abs(d);
        target = y + d;
      }
    }
    if (target !== null) window.scrollTo({ top: target, behavior: "smooth" });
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

  window.addEventListener("scroll", onScroll, { passive: true });
  if (hasScrollEnd) window.addEventListener("scrollend", settle);
  return () => {
    clearTimeout(timer);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("scrollend", settle);
  };
}

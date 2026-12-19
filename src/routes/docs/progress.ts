/**
 * Remembers where the reader is on each docs page (in localStorage), and
 * takes them back there when they open the page again. The spot is the
 * heading being read and how far past it the screen was, not a pixel
 * position: the pages' images load lazily and change the layout.
 */

const KEY = "tama-docs-progress";
/** A heading counts as being read once its top is above this line (px from
 *  the top of the screen, under the top bar). Shared with DocsToc. */
export const READ_LINE = 160;
/** For this long after a page opens, images loading above the reader's
 *  spot (which move it) put them back on it, until they scroll (ms). */
const SETTLE_MS = 3000;

type Spot = { id: string; offset: number };

function readAll(): Record<string, Spot> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

/** The heading being read in `article` and the screen's distance past it. */
function currentSpot(article: HTMLElement): Spot | null {
  let spot: Spot | null = null;
  for (const h of article.querySelectorAll<HTMLElement>("[id]:is(h1,h2,h3,h4,h5,h6)")) {
    const top = h.getBoundingClientRect().top;
    if (top > READ_LINE) break;
    spot = { id: h.id, offset: -top };
  }
  return spot;
}

/** Scrolls to the saved spot of page `path`, if there is one. */
export function restoreSpot(path: string, article: HTMLElement) {
  const spot = readAll()[path];
  const go = () => {
    const el = spot && document.getElementById(spot.id);
    if (!spot || !el) return false;
    const top = el.getBoundingClientRect().top + window.scrollY + spot.offset;
    window.scrollTo({ top, behavior: "instant" });
    return true;
  };
  if (!go()) return () => {};

  // Images loading above the spot push it down: go back to it, until the
  // reader takes over.
  const stop = () => {
    clearTimeout(timer);
    article.removeEventListener("load", go, true);
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"])
      window.removeEventListener(type, stop, true);
  };
  const timer = setTimeout(stop, SETTLE_MS);
  article.addEventListener("load", go, true);
  for (const type of ["wheel", "touchstart", "keydown", "pointerdown"])
    window.addEventListener(type, stop, { capture: true, passive: true });
  return stop;
}

/** Saves the spot on page `path` while the reader scrolls. Returns the
 *  cleanup. */
export function trackSpot(path: string, article: HTMLElement) {
  let timer = 0;
  const save = () => {
    clearTimeout(timer);
    const all = readAll();
    const spot = currentSpot(article);
    if (spot) all[path] = spot;
    else delete all[path]; // at the top: nothing to resume
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      // Storage full or blocked: just don't remember.
    }
  };
  const later = () => {
    clearTimeout(timer);
    timer = window.setTimeout(save, 250);
  };
  window.addEventListener("scroll", later, { passive: true });
  window.addEventListener("pagehide", save);
  return () => {
    clearTimeout(timer);
    window.removeEventListener("scroll", later);
    window.removeEventListener("pagehide", save);
  };
}

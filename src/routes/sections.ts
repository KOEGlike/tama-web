/**
 * Scroll story: one stop per key point of the intro animation. Each stop is
 * an element on the page with the stop's `id` (see +page.svelte); while it is
 * at the top of the screen the intro shows the stop's `frame`, and scrolling
 * from one stop to the next plays the frames in between. The Blender camera
 * keeps the model centred, so the website places and sizes it on screen.
 *
 * The page's text lives in content.ts. Edit the frames here, and where the
 * model sits and how big it is at each stop.
 */
export type Section = {
  /** The element (and #anchor) of this stop on the page. */
  id: string;
  /** The intro frame (Blender's frame number) shown at this stop. */
  frame: number;
  /** Keep the model at this stop's spot until this frame, then move it
   *  toward the next stop's spot. */
  holdUntil?: number;
  /** The id of the page element the model sits beside: its centre goes
   *  halfway between that element and the far edge of the screen (measured
   *  every frame, so it follows the layout). Overrides `modelX`. */
  beside?: string;
  /** Where the model's centre sits sideways, as a fraction of the screen
   *  width from the middle: -0.25 = a quarter of the way in from the left,
   *  0.25 = from the right. Used without `beside`, and before the page is
   *  laid out. Ignored on narrow screens (centred there). */
  modelX: number;
  /** Where the model sits vertically, as a fraction of the screen height
   *  from the middle: positive = higher. */
  modelY: number;
  /** How big the model looks: 1 = as framed by the Blender camera, 0.8 =
   *  80 % of that. A zoom: the perspective doesn't change. */
  modelScale: number;
  /** Show only this node of the model (and what's inside it) around this
   *  stop, ± ONLY_MARGIN frames. Lights stay on. */
  only?: string;
  /** The page doesn't snap here, so scrolling flows past: the model goes
   *  through this stop's spot without slowing down (it only eases to a halt
   *  at stops where the page can rest). */
  passThrough?: boolean;
};

const LEFT = -0.25;
const RIGHT = 0.25;

export const SECTIONS: Section[] = [
  // Landing: text on the left, Tama on the right.
  {
    id: "home",
    frame: 1,
    beside: "home-content",
    modelX: RIGHT,
    modelY: 0,
    modelScale: 0.9,
  },
  // Steps (the accordion on the right opens each one at its frame).
  // PCB: only the board shows, so turning it doesn't reveal the other parts.
  {
    id: "pcb",
    frame: 20,
    beside: "steps-panel",
    modelX: LEFT,
    modelY: 0,
    modelScale: 0.9,
    only: "PCB",
  },
  {
    id: "case",
    frame: 30,
    beside: "steps-panel",
    modelX: LEFT,
    modelY: 0,
    modelScale: 0.9,
  },
  {
    id: "firmware",
    frame: 40,
    beside: "steps-panel",
    modelX: LEFT,
    modelY: 0,
    modelScale: 0.9,
  },
  {
    id: "funding",
    frame: 50,
    beside: "steps-panel",
    modelX: LEFT,
    modelY: 0,
    modelScale: 0.9,
  },
  // Gallery: the band of cards runs across Tama. No snap point on the page
  // (+page.svelte), so Tama sweeps through without stopping.
  {
    id: "gallery",
    frame: 60,
    modelX: 0,
    modelY: 0,
    modelScale: 0.9,
    passThrough: true,
  },
  // FAQ on the left, Tama on the right.
  {
    id: "faq",
    frame: 70,
    beside: "faq-content",
    modelX: RIGHT,
    modelY: 0,
    modelScale: 0.9,
  },
];

/** Intro frames (Blender frame numbers, both ends included) where the face
 *  switches rapidly between the moods ... */
export const FACE_CYCLE_FRAMES: [number, number] = [33, 41];
/** ... how long each face shows there (ms) ... */
export const FACE_CYCLE_MS = 150;
/** ... and where the face is the dollar. */
export const DOLLAR_FRAMES: [number, number] = [43, 51];

/** Blender's frame rate for the intro: clip time = frame / FPS. */
export const FPS = 10;

/** How far around a section's frame its `only` applies, in frames. */
export const ONLY_MARGIN = 3;

/** Screens narrower than this (Tailwind's `md`) keep the model centred
 *  sideways (the page's panels go below it) ... */
export const WIDE_SCREEN = 768;
/** ... show it this much smaller than `modelScale` (the camera's fov is
 *  vertical, so on a tall, narrow screen it would fill the width) ... */
export const NARROW_SCALE = 0.6;
/** ... and this much higher (fraction of the screen height, added to
 *  `modelY`), above the panels. */
export const NARROW_LIFT = 0.22;

/** How quickly the camera and animation catch up with the scroll position
 *  (higher = snappier, 0 = follows the scrollbar exactly). */
export const SCROLL_SMOOTHING = 8;

/** Page scroll progress: 0 at the first stop, 1 at the last one (and past
 *  it, e.g. at the footer). Measured from where the stops' elements are, so
 *  a stop may be taller than the screen. */
export function readScrollProgress() {
  const last = SECTIONS.length - 1;
  const y = window.scrollY;
  const tops: number[] = [];
  for (const s of SECTIONS) {
    const el = document.getElementById(s.id);
    // Not on the page yet: assume one screen per stop.
    if (!el) return Math.min(1, Math.max(0, y / window.innerHeight / last));
    tops.push(el.getBoundingClientRect().top + y);
  }
  if (y <= tops[0]) return 0;
  for (let i = 0; i < last; i++)
    if (y < tops[i + 1])
      return (i + (y - tops[i]) / (tops[i + 1] - tops[i])) / last;
  return 1;
}

/** How far (px) the page is scrolled past the last stop, e.g. down to the
 *  footer. The model scrolls up by this much, with the page. */
export function scrollPastEnd() {
  const el = document.getElementById(SECTIONS[SECTIONS.length - 1].id);
  return el ? Math.max(0, -el.getBoundingClientRect().top) : 0;
}

/** The intro frame for a scroll progress: section i sits at progress
 *  i / (SECTIONS.length - 1), and the frames in between play linearly. */
export function frameAt(progress: number) {
  const f = progress * (SECTIONS.length - 1);
  const i = Math.max(0, Math.min(SECTIONS.length - 2, Math.floor(f)));
  const a = SECTIONS[i].frame;
  const b = SECTIONS[i + 1].frame;
  return a + (b - a) * (f - i);
}

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** A stop's sideways spot (see `modelX`): with `beside`, halfway between
 *  that element and the far edge of the screen. */
function modelXOf(s: Section) {
  const el = s.beside ? document.getElementById(s.beside) : null;
  if (!el) return s.modelX;
  const r = el.getBoundingClientRect();
  const w = document.documentElement.clientWidth; // the canvas' width
  const onLeft = r.left + r.width / 2 < w / 2;
  const centre = onLeft ? (r.right + w) / 2 : r.left / 2;
  return centre / w - 0.5;
}

/** Where the model sits and how big it is at an intro frame. It eases out
 *  of each stop where the page can rest (from the end of its hold) and into
 *  the next one; `passThrough` stops in between are passed at speed (the
 *  eased frame runs linearly through their spots).
 *  `shiftX[i]` is added to stop i's sideways spot (screen-width fraction);
 *  `centred` ignores the spots themselves (narrow screens). */
export function modelPlaceAt(
  frame: number,
  shiftX: number[] = [],
  centred = false,
) {
  const xOf = (i: number) =>
    (centred ? 0 : modelXOf(SECTIONS[i])) + (shiftX[i] ?? 0);
  const placeOf = (i: number) => ({
    x: xOf(i),
    y: SECTIONS[i].modelY,
    scale: SECTIONS[i].modelScale,
  });
  // Ease the size in log space, so growing and shrinking look even.
  const between = (i: number, j: number, t: number) => ({
    x: xOf(i) + (xOf(j) - xOf(i)) * t,
    y: SECTIONS[i].modelY + (SECTIONS[j].modelY - SECTIONS[i].modelY) * t,
    scale:
      SECTIONS[i].modelScale *
      (SECTIONS[j].modelScale / SECTIONS[i].modelScale) ** t,
  });

  const last = SECTIONS.length - 1;
  const rests = SECTIONS.flatMap((s, i) =>
    i === 0 || i === last || !s.passThrough ? [i] : [],
  );
  for (let k = 0; k < rests.length - 1; k++) {
    const a = rests[k];
    const b = rests[k + 1];
    const from = Math.max(SECTIONS[a].frame, SECTIONS[a].holdUntil ?? 0);
    const to = SECTIONS[b].frame;
    if (frame <= from) return placeOf(a);
    if (frame >= to) continue;
    // One ease from rest to rest, then straight through the spots between.
    const eased = from + smoothstep((frame - from) / (to - from)) * (to - from);
    let i = a;
    let at = from;
    for (let j = a + 1; j <= b; j++) {
      const next = SECTIONS[j].frame;
      if (eased <= next && next > at)
        return between(i, j, (eased - at) / (next - at));
      i = j;
      at = Math.max(at, next);
    }
    return placeOf(b);
  }
  return placeOf(last);
}

/** Moves `current` toward `target`, frame-rate independent. */
export function smoothTowards(current: number, target: number, delta: number) {
  if (SCROLL_SMOOTHING <= 0) return target;
  return (
    current + (target - current) * (1 - Math.exp(-SCROLL_SMOOTHING * delta))
  );
}

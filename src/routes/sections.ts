/**
 * Scroll story: one screen-tall section per key point of the intro animation.
 * Each section names the intro frame shown while it is on screen; scrolling
 * from one section to the next plays the frames in between. The Blender
 * camera keeps the model centred, so the website places and sizes it on
 * screen.
 *
 * Edit the text here, the frames, and where the model sits and how big it is
 * for each one.
 */
export type Section = {
  title: string;
  body: string;
  /** Where the text goes on wide screens. On narrow (portrait) screens the
   *  text is always below the model. */
  text: "left" | "right" | "bottom";
  /** The intro frame (Blender's frame number) shown at this section. */
  frame: number;
  /** Keep the model at this section's spot until this frame, then move it
   *  toward the next section's spot. */
  holdUntil?: number;
  /** Where the model's centre sits sideways, as a fraction of the screen
   *  width from the middle: -0.25 = a quarter of the way in from the left,
   *  0.25 = from the right. Ignored on narrow screens (text goes below). */
  modelX: number;
  /** Where the model sits vertically, as a fraction of the screen height
   *  from the middle: positive = higher. */
  modelY: number;
  /** How big the model looks: 1 = as framed by the Blender camera, 0.8 =
   *  80 % of that. A zoom: the perspective doesn't change. */
  modelScale: number;
  /** Show only this node of the model (and what's inside it) around this
   *  section, ± ONLY_MARGIN frames. Lights stay on. */
  only?: string;
};

export const SECTIONS: Section[] = [
  {
    title: "Meet Tama",
    body: "Filler text: a tiny handheld companion, built from scratch. Scroll down to take it apart.",
    text: "left",
    frame: 1,
    modelX: 0.25,
    modelY: 0,
    modelScale: 0.8,
  },
  {
    title: "Inside the case",
    body: "Filler text: lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
    text: "right",
    frame: 20,
    holdUntil: 50,
    modelX: -0.25,
    modelY: 0,
    modelScale: 0.8,
  },
  {
    title: "All together",
    body: "Filler text: duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.",
    text: "left",
    frame: 70,
    modelX: 0.25,
    modelY: 0,
    modelScale: 0.8,
  },
];

/** Blender's frame rate for the intro: clip time = frame / FPS. */
export const FPS = 10;

/** How far around a section's frame its `only` applies, in frames. */
export const ONLY_MARGIN = 3;

/** Screens narrower than this (Tailwind's `md`) put the text below the model
 *  and keep the model centred sideways. */
export const WIDE_SCREEN = 768;

/** How quickly the camera and animation catch up with the scroll position
 *  (higher = snappier, 0 = follows the scrollbar exactly). */
export const SCROLL_SMOOTHING = 8;

/** Page scroll progress: 0 at the top, 1 at the bottom. */
export function readScrollProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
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

const placeOf = (s: Section) => ({
  x: s.modelX,
  y: s.modelY,
  scale: s.modelScale,
});

/** Where the model sits and how big it is at an intro frame: eases from one
 *  section's spot and size (or the end of its hold) to the next section's. */
export function modelPlaceAt(frame: number) {
  for (let i = 0; i < SECTIONS.length - 1; i++) {
    const s = SECTIONS[i];
    const next = SECTIONS[i + 1];
    const from = Math.max(s.frame, s.holdUntil ?? s.frame);
    if (frame <= from) return placeOf(s);
    if (frame < next.frame) {
      const t = smoothstep((frame - from) / (next.frame - from));
      // Ease the size in log space, so growing and shrinking look even.
      return {
        x: s.modelX + (next.modelX - s.modelX) * t,
        y: s.modelY + (next.modelY - s.modelY) * t,
        scale: s.modelScale * (next.modelScale / s.modelScale) ** t,
      };
    }
  }
  return placeOf(SECTIONS[SECTIONS.length - 1]);
}

/** Moves `current` toward `target`, frame-rate independent. */
export function smoothTowards(current: number, target: number, delta: number) {
  if (SCROLL_SMOOTHING <= 0) return target;
  return (
    current + (target - current) * (1 - Math.exp(-SCROLL_SMOOTHING * delta))
  );
}

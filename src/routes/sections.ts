/**
 * Scroll story: one section per key point of the intro animation.
 * Section i is centred on screen at scroll progress i / (SECTIONS.length - 1),
 * which is also where the intro clip is at that fraction of its length.
 *
 * Edit the text here, and how the camera frames each one.
 */
export type Section = {
  title: string;
  body: string;
  /** Where the text goes on wide screens. On narrow (portrait) screens the
   *  text is always below the model. */
  text: "left" | "right" | "bottom";
  /** Sideways camera pan as a fraction of the screen width: 0 = the camera
   *  exactly as placed in Scene.svelte, positive = pan right (the model then
   *  appears further left). The model itself never moves. */
  cameraPan: number;
  /** Vertical camera pan as a fraction of the screen height: positive = pan
   *  up (the model appears lower). */
  cameraPanY: number;
  /** true = the camera leaves its Scene.svelte spot and looks straight at
   *  the model's front, with the model in the middle of the screen
   *  (pans still apply on top). Blends smoothly between sections. */
  headOn: boolean;
  /** Show only this node of the model (and what's inside it) around this
   *  section, ± ONLY_MARGIN of the whole scroll. Lights stay on. */
  only?: string;
};

export const SECTIONS: Section[] = [
  {
    title: "Meet Tama",
    body: "Filler text: a tiny handheld companion, built from scratch. Scroll down to take it apart.",
    text: "left",
    cameraPan: 0,
    cameraPanY: 0,
    headOn: false,
  },
  {
    title: "Inside the case",
    body: "Filler text: lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
    text: "right",
    cameraPan: 0.55,
    cameraPanY: -0.009, // centres the PCB vertically
    headOn: false,
    only: "PCB",
  },
  {
    title: "The brains",
    body: "Filler text: ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
    text: "left",
    cameraPan: 0,
    cameraPanY: 0,
    headOn: false,
  },
  {
    title: "All together",
    body: "Filler text: duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.",
    text: "left",
    cameraPan: 0,
    cameraPanY: 0,
    headOn: true,
  },
];

/** How far around a section its `only` applies, as a fraction of the whole
 *  scroll (0.07 = from 7% before the section to 7% after it). */
export const ONLY_MARGIN = 0.09;

/** How quickly the camera and animation catch up with the scroll position
 *  (higher = snappier, 0 = follows the scrollbar exactly). */
export const SCROLL_SMOOTHING = 8;

/** Page scroll progress: 0 at the top, 1 at the bottom. */
export function readScrollProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

/** Moves `current` toward `target`, frame-rate independent. */
export function smoothTowards(current: number, target: number, delta: number) {
  if (SCROLL_SMOOTHING <= 0) return target;
  return (
    current + (target - current) * (1 - Math.exp(-SCROLL_SMOOTHING * delta))
  );
}

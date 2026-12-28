import type { asset } from "$app/paths";

/**
 * The page's text. The scroll stops (frames, where the model sits) are in
 * sections.ts; a step's `id` must match its stop there.
 * Text marked "Filler" is a placeholder.
 */

export const HERO = {
  /** Lines of the heading, in white ... */
  title: ["DESIGN A", "TAMAGOTCHI"],
  /** ... and one more in the accent colour, smaller. */
  titleAccent: "GET FUNDING TO BUILD IT",
  body: "Design the circuit board, case and firmware. Bring your own Tama to life!",
  cta: "See how to build one",
  submit: "Submit",
  /** Faint hint under Tama (wide screens only). */
  hint: "Drag to rotate, click buttons",
};

/** The Google Form the landing page's Submit button opens (new tab).
 *  For now a stand-in until the form exists. Empty: the button shows but
 *  does nothing. */
export const SUBMIT_URL = "https://koeg.dev";

export type Step = { id: string; title: string; body: string };

/** In build order; each one's card shows at its stop (+page.svelte). */
export const STEPS: Step[] = [
  {
    id: "pcb",
    title: "PCB",
    body: "Design the circuit board that holds the screen and the three buttons, then get it made.",
  },
  {
    id: "case",
    title: "Case",
    body: "Model a case that fits around the board and the screen, then 3D print it.",
  },
  {
    id: "firmware",
    title: "Firmware",
    body: "Write the code that draws the faces and reacts to the buttons.",
  },
  {
    id: "funding",
    title: "Get funded",
    body: "Filler text: share what you built and get the parts funded.",
  },
];

export type Build = {
  project: string;
  creator: string;
  /** Left out of the card when unknown. */
  age?: number;
  country?: string;
  /** The project's repository: clicking the card opens it (new tab). */
  repo: string;
  /** A photo in static/ (e.g. "gallery/blobfi.webp": checked, so it
   *  must exist). Without one, the card shows a pixel face. */
  image?: Parameters<typeof asset>[0];
};

/** Built projects from Fallout. Photos (640x480), ages and countries come
 *  from each project's repo. */
export const GALLERY: Build[] = [
  {
    project: "Hanagotchi",
    creator: "Lina",
    age: 14,
    repo: "https://github.com/linalg137/hanagotchi",
    image: "gallery/hanagotchi.webp",
  },
  {
    project: "Blobfi",
    creator: "Anvar",
    repo: "https://github.com/Anvarys/blobfi",
    image: "gallery/blobfi.webp",
  },
  {
    project: "PetPad",
    creator: "Videocraft",
    age: 18,
    country: "USA",
    repo: "https://github.com/Videocraft10/PetPad",
    image: "gallery/petpad.webp",
  },
  {
    project: "Tamagotchi",
    creator: "Raghav",
    age: 17,
    country: "India",
    repo: "https://github.com/Ragh7av/Tamagotchi",
    image: "gallery/tamagotchi-raghav.webp",
  },
  {
    project: "Tamagotchi",
    creator: "Ayush",
    age: 16,
    country: "Australia",
    repo: "https://github.com/Ayush09S/Tamagotchi",
    image: "gallery/tamagotchi-ayush.webp",
  },
  {
    project: "Tamagotchi",
    creator: "Tirthak",
    age: 17,
    country: "India",
    repo: "https://github.com/Tirthak-bot/Tamagotchi",
    image: "gallery/tamagotchi-tirthak.webp",
  },
];

export const FAQ: { question: string; answer: string }[] = [
  {
    question: "Do I need to know electronics?",
    answer: "Filler text: no, each step explains what you need as you go.",
  },
  {
    question: "What does it cost?",
    answer:
      "Filler text: lorem ipsum dolor sit amet, consectetur adipiscing elit.",
  },
  {
    question: "Who can take part?",
    answer:
      "Filler text: sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
  },
  {
    question: "How long does it take?",
    answer:
      "Filler text: duis aute irure dolor in reprehenderit in voluptate velit esse.",
  },
];

/** The top bar's links: each covers the stops (sections.ts ids) it is
 *  highlighted for, and jumps to the first. */
export const NAV = [
  { label: "Home", stops: ["home"] },
  { label: "Steps", stops: ["pcb", "case", "firmware", "funding"] },
  { label: "Gallery", stops: ["gallery"] },
  { label: "FAQ", stops: ["faq"] },
];

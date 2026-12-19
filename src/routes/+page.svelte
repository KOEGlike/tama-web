<script lang="ts">
  import { Canvas } from "@threlte/core";
  import { asset } from "$app/paths";
  import Scene from "./Scene.svelte";
  import GameOfLife from "./GameOfLife.svelte";
  import PixelFace from "./PixelFace.svelte";
  import Footer from "./Footer.svelte";
  import { SECTIONS } from "./sections";
  import { scrollState, trackScroll } from "./scroll-state.svelte";
  import { softSnap } from "./soft-snap";
  import { FAQ, GALLERY, HERO, NAV, STEPS, SUBMIT_URL } from "./content";
  import logo from "#lib/assets/logo.svg";

  $effect(trackScroll);
  // The landing and the steps snap gently (soft-snap.ts); the rest of the
  // page scrolls freely.
  $effect(() => softSnap(["home", ...STEPS.map((s) => s.id)]));

  // How open each step is (0 … 1), following the scroll: at a step's stop
  // it's fully open; between two stops the two share it, e.g. 40 % of the
  // way from one to the next = 60 % / 40 %. Before the first step it is
  // open (so the accordion arrives with PCB open), after the last, the last.
  const stepStop = (i: number) =>
    SECTIONS.findIndex((s) => s.id === STEPS[i].id);
  const openness = $derived.by(() => {
    const first = stepStop(0);
    const at = Math.min(
      STEPS.length - 1,
      Math.max(0, scrollState.stop - first),
    );
    return STEPS.map((_, i) =>
      Math.max(0, 1 - Math.abs(at - (stepStop(i) - first))),
    );
  });

  // The hint under Tama fades out (quickly, see its class) as soon as the
  // page scrolls, and back in at the very top.
  let scrollY = $state(0);
  const showHint = $derived(scrollY < 4);

  // The top-bar link for the stop the page is closest to.
  const activeNav = $derived.by(() => {
    const i = Math.min(SECTIONS.length - 1, Math.round(scrollState.stop));
    return NAV.findIndex((n) => n.stops.includes(SECTIONS[i].id));
  });

  // The gallery band loops: copies of the cards side by side, all sliding
  // left by one copy's width and starting over. Enough copies to cover a
  // screen twice the width of one copy; the extra ones are hidden from
  // screen readers and the keyboard.
  const BAND_COPIES = 3;
  /** Seconds per card, i.e. how slowly the band slides. */
  const BAND_SECONDS_PER_CARD = 7;
</script>

<svelte:window bind:scrollY />

<!-- Background first, so the (transparent) 3D canvas draws on top of it. -->
<GameOfLife />

<!-- Threlte's canvas fills its parent: pin the parent to the whole window. -->
<div class="fixed inset-0">
  <Canvas>
    <Scene />
  </Canvas>
</div>

<!-- Hack Club flag in the top left, the top bar (a link to each main
     section) in the top right. -->
<header>
  <a
    href="https://hackclub.com"
    class="fixed top-4 left-4 z-30 md:top-6 md:left-6"
  >
    <img src={logo} alt="Hack Club" class="w-20 md:w-32" />
  </a>
  <nav
    aria-label="Sections"
    class="glass fixed top-4 right-4 z-30 rounded-full px-4 md:top-6 md:right-6 md:px-5"
  >
    <ul class="flex gap-3 text-xl md:gap-5 md:text-2xl">
      {#each NAV as item, i}
        <li>
          <a
            href="#{item.stops[0]}"
            class="block py-1 transition-colors hover:text-accent {activeNav ===
            i
              ? 'text-accent'
              : 'text-white'}"
            aria-current={activeNav === i ? "location" : undefined}
          >
            {item.label}
          </a>
        </li>
      {/each}
    </ul>
  </nav>
</header>

<!-- The scroll story: an element per stop in sections.ts (matching `id`).
     The scene and background stay fixed; scrolling from stop to stop plays
     the intro and moves the camera. Clicks outside the panels pass through
     to the 3D scene. -->
<main class="pointer-events-none relative z-10 text-white">
  <!-- Landing: text on the left, Tama on the right. -->
  <section
    id="home"
    class="flex h-screen items-end px-6 pb-16 md:items-center md:px-16 md:pb-0"
  >
    <div id="home-content" class="pointer-events-auto">
      <h1 class="leading-none">
        {#each HERO.title as line}
          <span class="block text-7xl md:text-9xl">{line}</span>
        {/each}
        <span class="mt-2 block text-4xl text-accent md:text-6xl">
          {HERO.titleAccent}
        </span>
      </h1>
      <p class="mt-4 max-w-md text-2xl text-neutral-300 md:text-3xl">
        {HERO.body}
      </p>
      <div class="mt-8 flex flex-wrap gap-4">
        <a
          href="#pcb"
          class="glass inline-block rounded-full px-6 py-2 text-2xl transition-colors hover:border-accent hover:text-accent"
        >
          {HERO.cta}
        </a>
        <!-- Filled with the accent: the page's main action. -->
        <a
          href={SUBMIT_URL || undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={SUBMIT_URL ? undefined : "true"}
          class="inline-block rounded-full border-2 border-accent bg-accent px-6 py-2 text-2xl text-white transition-colors hover:border-white"
        >
          {HERO.submit}
        </a>
      </div>
    </div>
    <!-- Hint under Tama. The column spans from the text to the screen's
         edge, so its middle is where Tama is centred (sections.ts
         `beside`). Tama's size follows the screen height, so it ends at
         about 50% + 31vh. Fades out as the page starts scrolling. Not on
         narrow screens: no room above the text. -->
    <div class="relative hidden flex-1 self-stretch md:-mr-16 md:block">
      <p
        class="absolute top-[calc(50%+35vh)] left-1/2 -translate-x-1/2 text-xl whitespace-nowrap text-neutral-500 transition-opacity duration-200
          {showHint ? 'opacity-100' : 'opacity-0'}"
        aria-hidden={showHint ? undefined : "true"}
      >
        {HERO.hint}
      </p>
    </div>
  </section>

  <!-- Steps: a stop per step; the accordion stays on screen through all of
       them and opens the step whose frame the intro has reached. No CSS
       snap points: they snap more gently from a script (soft-snap.ts).
       A stop's height is the scroll from it to the next one: the steps are
       shorter than a screen, except the last, which keeps the (sticky)
       accordion pinned until its stop. -->
  <section id="steps" aria-labelledby="steps-title" class="relative">
    {#each STEPS as step, i}
      <div
        id={step.id}
        class={i === STEPS.length - 1 ? "h-screen" : "h-[60vh]"}
      ></div>
    {/each}
    <div class="absolute inset-0">
      <div
        class="sticky top-0 flex h-screen items-end px-4 pb-6 md:items-center md:justify-end md:px-16 md:pb-0"
      >
        <h2 id="steps-title" class="sr-only">How to build one</h2>
        <ol
          id="steps-panel"
          class="pointer-events-auto flex h-[32vh] w-full gap-2 md:h-[min(45vh,22rem)] md:w-[min(46vw,42rem)] md:gap-3"
        >
          {#each STEPS as step, i}
            <!-- The width it gets beyond its closed width is its share of
                 openness (neighbours' shares add up to 1). The step that is
                 more than half open is the current one. -->
            {@const open = openness[i]}
            {@const current = open > 0.5}
            <li
              class="glass flex min-w-0 shrink-0 basis-12 overflow-hidden rounded-3xl md:basis-16"
              style:flex-grow={open}
              style:border-color={current ? "var(--color-accent)" : undefined}
              aria-current={current ? "step" : undefined}
            >
              <a
                href="#{step.id}"
                class="relative flex h-full w-full flex-col"
                aria-label={current
                  ? undefined
                  : `Step ${i + 1}: ${step.title}`}
              >
                <!-- Fixed width, so the text is clipped, not rewrapped,
                     while the step opens and closes. -->
                <div class="w-44 px-3 pt-3 md:w-80 md:px-5 md:pt-4">
                  <p class="flex items-baseline gap-3">
                    <span
                      class="w-6 shrink-0 text-center text-5xl leading-none md:text-6xl"
                      >{i + 1}</span
                    >
                    <!-- Upright beside the number, fading in as the step
                         opens ... -->
                    <span
                      class="text-3xl whitespace-nowrap md:text-4xl"
                      style:opacity={open}>{step.title}</span
                    >
                  </p>
                  <!-- ... and on its side under it, gone by a quarter
                       open. -->
                  <span
                    class="step-title absolute text-3xl leading-none whitespace-nowrap md:text-4xl"
                    style:opacity={Math.max(0, 1 - 4 * open)}
                    aria-hidden="true">{step.title}</span
                  >
                  <!-- The body text comes in during the second half. -->
                  <p
                    class="mt-3 text-xl text-neutral-300 md:mt-4 md:text-2xl"
                    style:opacity={Math.max(0, 2 * open - 1)}
                  >
                    {step.body}
                  </p>
                </div>
              </a>
            </li>
          {/each}
        </ol>
      </div>
    </div>
  </section>

  <!-- Gallery: a band of builds across the middle, over Tama. The one stop
       the page doesn't snap to: scrolling flows past it. Shorter than a
       screen (the intro has only a few frames left after the steps), so the
       FAQ follows close behind; the scroll margin makes the #gallery link
       stop with the band in the middle of the screen. -->
  <section
    id="gallery"
    aria-labelledby="gallery-title"
    class="relative flex h-[60vh] scroll-mt-[20vh] flex-col justify-center overflow-x-clip"
  >
    <!-- The band and its heading, tilted by 10° together. 1.5 screens wide
         (centred) so the tilted band still reaches both edges; the section
         clips what sticks out. The heading sits on the band's left end, out
         of the flow, so the band is centred on the screen, like Tama. -->
    <div class="relative left-1/2 w-[150vw] -translate-x-1/2 -rotate-10">
      <h2
        id="gallery-title"
        class="absolute bottom-full left-[calc(25vw+1.5rem)] mb-3 text-5xl md:left-[calc(25vw+4rem)] md:text-6xl"
      >
        Gallery
      </h2>
      <!-- Paused while hovered, so a card holds still to be clicked. With
         reduced motion: one still copy that scrolls sideways by hand. -->
      <div
        class="group pointer-events-auto flex overflow-hidden motion-reduce:overflow-x-auto"
        style:--marquee-duration="{GALLERY.length * BAND_SECONDS_PER_CARD}s"
      >
        {#each { length: BAND_COPIES }, copy}
          <ul
            class="flex shrink-0 animate-marquee py-1 group-hover:[animation-play-state:paused] motion-reduce:animate-none
            {copy > 0 ? 'motion-reduce:hidden' : ''}"
            aria-hidden={copy > 0 ? "true" : undefined}
          >
            {#each GALLERY as build}
              <!-- Padding, not a flex gap, so the copies repeat exactly. -->
              <li class="w-60 shrink-0 pl-4 md:w-68">
                <a
                  href={build.repo}
                  target="_blank"
                  rel="noopener noreferrer"
                  tabindex={copy > 0 ? -1 : undefined}
                  class="glass block rounded-2xl p-3 transition-colors hover:border-accent"
                >
                  <div
                    class="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-black/40"
                  >
                    {#if build.image}
                      <img
                        src={asset(build.image)}
                        alt={build.project}
                        class="h-full w-full object-cover"
                      />
                    {:else}
                      <PixelFace class="h-3/4 text-accent" />
                    {/if}
                  </div>
                  <h3 class="mt-3 text-2xl font-bold">{build.project}</h3>
                  <p class="text-xl text-neutral-300">
                    {build.creator}, {build.age}, {build.country}
                  </p>
                </a>
              </li>
            {/each}
          </ul>
        {/each}
      </div>
    </div>
  </section>

  <!-- FAQ on the left, Tama on the right. -->
  <section
    id="faq"
    aria-labelledby="faq-title"
    class="flex min-h-screen items-end px-4 pt-24 pb-6 md:items-center md:px-16 md:pb-0"
  >
    <div
      id="faq-content"
      class="pointer-events-auto w-full md:w-[min(46vw,36rem)]"
    >
      <h2 id="faq-title" class="text-5xl md:text-6xl">FAQ</h2>
      <div class="mt-4 flex flex-col gap-3">
        {#each FAQ as item}
          <details class="glass group rounded-2xl px-5 py-3">
            <summary
              class="flex cursor-pointer list-none items-baseline justify-between gap-4 text-2xl md:text-3xl"
            >
              {item.question}
              <span
                class="text-accent transition-transform group-open:rotate-45"
                aria-hidden="true">+</span
              >
            </summary>
            <p class="mt-2 text-xl text-neutral-300 md:text-2xl">
              {item.answer}
            </p>
          </details>
        {/each}
      </div>
    </div>
  </section>

  <Footer />
</main>

<style>
  /* A closed step's title: turned a quarter to read upward, with its end
     (top-right corner) at (--x, --y): centred in the closed step, under the
     number. -100% is the title's own length. */
  .step-title {
    --x: 9px;
    --y: 72px;
    left: var(--x);
    top: var(--y);
    transform-origin: 100% 0;
    transform: translateX(-100%) rotate(-90deg);
  }
  /* md: bigger number (60 px tall, from 16 px down) and title (36 px), in a
     64 px closed step. */
  @media (width >= 48rem) {
    .step-title {
      --x: 14px;
      --y: 90px;
    }
  }
</style>

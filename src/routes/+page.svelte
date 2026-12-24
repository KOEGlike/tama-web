<script lang="ts">
  import { asset, resolve } from "$app/paths";
  import GameOfLife from "./GameOfLife.svelte";
  import PixelFace from "./PixelFace.svelte";
  import Footer from "./Footer.svelte";
  import TopBar from "./TopBar.svelte";
  import LoadingScreen from "./LoadingScreen.svelte";
  import { loading } from "./loading.svelte";
  import { SECTIONS } from "./sections";
  import { scrollState, trackScroll } from "./scroll-state.svelte";
  import { softSnap } from "./soft-snap";
  import { FAQ, GALLERY, HERO, NAV, STEPS, SUBMIT_URL } from "./content";

  // Coming back from the docs, the model loads (and is placed) again.
  loading.done = false;

  $effect(trackScroll);
  // The landing and the steps snap gently (soft-snap.ts); the rest of the
  // page scrolls freely.
  $effect(() => softSnap(["home", ...STEPS.map((s) => s.id)]));

  // The step cards stay in one spot on the screen. Each is shown at its
  // stop and, scrolling away from it, slides out (up when scrolling down)
  // while fading out, gone halfway to the next stop, where the next card
  // starts coming in the same way. Both ease in and out (smoothstep), and
  // follow the smoothed scroll position, like the 3D animation.
  /** How far a card slides while it fades (vh). */
  const CARD_SLIDE = 12;
  const stopOf = (id: string) => SECTIONS.findIndex((s) => s.id === id);
  function card(i: number) {
    const d = scrollState.stop - stopOf(STEPS[i].id); // > 0: past its stop
    const t = Math.min(1, 2 * Math.abs(d));
    const eased = t * t * (3 - 2 * t);
    return { opacity: 1 - eased, slide: -Math.sign(d) * eased * CARD_SLIDE };
  }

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

<!-- Until the 3D model has loaded: the loading screen over the background,
     and the rest of the page hidden; then it fades in. -->
<LoadingScreen />
<div
  class="transition-opacity duration-700 {loading.done
    ? 'opacity-100'
    : 'opacity-0'}"
>

<!-- Threlte's canvas fills its parent: pin the parent to the whole window.
     Loaded separately (Stage.svelte), so the page starts before three.js
     has downloaded; the loading screen waits for it.
     lvh = the screen height with a phone's address bar hidden: it stays the
     same when the bar comes and goes, so the model doesn't jump in size. -->
<div class="fixed inset-x-0 top-0 h-lvh">
  {#await import("./Stage.svelte") then { default: Stage }}
    <Stage />
  {/await}
</div>

<!-- Hack Club flag in the top left, the top bar in the top right: a link
     to each main section, and the docs in a bubble of their own. -->
<TopBar
  groups={[
    NAV.map((item, i) => ({
      label: item.label,
      href: `#${item.stops[0]}`,
      current: activeNav === i,
    })),
    [{ label: "Docs", href: resolve("docs") }],
  ]}
/>

<!-- The scroll story: an element per stop in sections.ts (matching `id`).
     The scene and background stay fixed; scrolling from stop to stop plays
     the intro and moves the camera. Clicks outside the panels pass through
     to the 3D scene. -->
<main class="pointer-events-none relative z-10 text-white">
  <!-- Landing: text on the left, Tama on the right. -->
  <section
    id="home"
    class="relative flex h-screen items-end px-6 pb-16 md:items-center md:px-16 md:pb-0"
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
        <!-- Opens the hardware guide in the docs. -->
        <a
          href={resolve("docs/guide/hardware")}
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
    <!-- Scroll-down arrow at the bottom of the first screen; fades out with
         the hint once the page scrolls. Jumps to the steps. -->
    <a
      href="#pcb"
      aria-label="Scroll down"
      tabindex={showHint ? undefined : -1}
      class="absolute bottom-3 left-1/2 -translate-x-1/2 p-2 text-white transition-[opacity,color] duration-200 hover:text-accent md:bottom-6
        {showHint ? 'pointer-events-auto opacity-100' : 'opacity-0'}"
    >
      <svg
        viewBox="0 0 24 24"
        class="size-8 md:size-10"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M5 9l7 7 7-7" />
      </svg>
    </a>
  </section>

  <!-- Steps: a stop per step (empty, they make the page scrollable) and a
       card per step. The cards stay in one spot (the middle right of the
       screen, the bottom on narrow screens) and fade and slide in and out
       around their stops (`card()`). They share one grid cell, so all are
       as tall as the longest text needs. No CSS snap points: the stops
       snap gently from a script (soft-snap.ts). A stop's height is the
       scroll from it to the next one; the last is a full screen, so its
       card is gone before the gallery band comes in. -->
  <section id="steps" aria-labelledby="steps-title">
    <h2 id="steps-title" class="sr-only">How to build one</h2>
    {#each STEPS as step, i}
      <div
        id={step.id}
        class={i === STEPS.length - 1 ? "h-screen" : "h-[60vh]"}
      ></div>
    {/each}
    <ol
      class="fixed inset-x-4 bottom-12 grid md:top-1/2 md:right-[8vw] md:bottom-auto md:left-auto md:w-[min(29vw,26rem)] md:-translate-y-1/2"
    >
      {#each STEPS as step, i}
        {const { opacity, slide } = $derived(card(i))}
        <li
          id="{step.id}-card"
          class="glass col-start-1 row-start-1 rounded-3xl p-4 md:px-7 md:py-6
            {opacity > 0.5 ? 'pointer-events-auto' : ''}"
          style:opacity
          style:transform="translateY({slide}vh)"
          style:visibility={opacity > 0 ? undefined : "hidden"}
          style:border-color="var(--color-accent)"
        >
          <h3 class="flex items-baseline gap-3 md:gap-4">
            <span class="shrink-0 text-6xl md:text-7xl">{i + 1}</span>
            <span class="text-4xl md:text-5xl">{step.title}</span>
          </h3>
          <p class="mt-3 text-2xl text-neutral-300 md:mt-4 md:text-3xl">
            {step.body}
          </p>
        </li>
      {/each}
    </ol>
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
</div>

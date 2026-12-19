<!--
  The landing page's loading screen, while the 3D model loads: the Game of
  Life (behind it) darkened, "Loading" with 1 → 2 → 3 dots in the middle,
  and in the bottom right Tama spinning (static/loading.webm, rendered from
  the "Loading" scene in tama.blend) inside a spinning white arc. Fades out
  when the model is ready (loading.svelte.ts); the page fades in under it.
  The page can't scroll meanwhile.
-->
<script lang="ts">
  import { asset } from "$app/paths";
  import { fade } from "svelte/transition";
  import { loading } from "./loading.svelte";

  /** How long each dot count shows (ms). */
  const DOT_MS = 400;
  /** Give up waiting and show the page anyway (no WebGL, failed load). */
  const GIVE_UP_MS = 20_000;
  /** The fade out (ms); the page fades in over the same time. */
  const FADE_MS = 700;

  let dots = $state(1);

  $effect(() => {
    if (loading.done) return;
    const counting = setInterval(() => (dots = (dots % 3) + 1), DOT_MS);
    const giveUp = setTimeout(() => (loading.done = true), GIVE_UP_MS);
    // No scrolling (the story would move on unseen): the browser's own, and
    // soft-snap's wheel scrolling, which listens on the window.
    const html = document.documentElement;
    html.style.overflow = "hidden";
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("wheel", block, { capture: true, passive: false });
    return () => {
      clearInterval(counting);
      clearTimeout(giveUp);
      html.style.overflow = "";
      window.removeEventListener("wheel", block, { capture: true });
    };
  });
</script>

{#if !loading.done}
  <div
    class="fixed inset-0 z-50 bg-black/60 text-white"
    out:fade={{ duration: FADE_MS }}
    role="status"
    aria-label="Loading"
  >
    <!-- The dots that aren't showing still take their space, so the word
         doesn't move. -->
    <p
      class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-5xl md:text-7xl"
      aria-hidden="true"
    >
      Loading{#each { length: 3 }, i}<span class={{ invisible: i >= dots }}
          >.</span
        >{/each}
    </p>

    <div
      class="absolute right-6 bottom-6 size-20 md:right-10 md:bottom-10 md:size-24"
    >
      <!-- Transparent VP9 (Safari shows it on black). -->
      <video
        src={asset("loading.webm")}
        class="absolute inset-0 size-full"
        autoplay
        loop
        muted
        playsinline
        disablepictureinpicture
        aria-hidden="true"
      ></video>
      <!-- A quarter circle, spinning. -->
      <svg
        viewBox="0 0 48 48"
        class="absolute inset-0 size-full animate-spin"
        aria-hidden="true"
      >
        <circle
          cx="24"
          cy="24"
          r="22"
          fill="none"
          stroke="white"
          stroke-width="2.5"
          stroke-linecap="round"
          pathLength="100"
          stroke-dasharray="25 75"
        />
      </svg>
    </div>
  </div>
{/if}

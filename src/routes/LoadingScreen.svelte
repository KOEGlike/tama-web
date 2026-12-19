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

  /** Give up waiting and show the page anyway (no WebGL, failed load). */
  const GIVE_UP_MS = 20_000;
  /** The fade out (ms); the page fades in over the same time. */
  const FADE_MS = 700;

  $effect(() => {
    if (loading.done) return;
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
    <!-- 1 → 2 → 3 dots, in CSS so they move before the page's JavaScript
         has loaded. The hidden dots still take their space, so the word
         doesn't move. -->
    <p
      class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-5xl md:text-7xl"
      aria-hidden="true"
    >
      Loading<span>.</span><span class="dot dot-2">.</span><span
        class="dot dot-3">.</span
      >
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

<style>
  /* Each dot count shows for a third of the cycle (0.4 s). */
  .dot {
    animation: 1.2s step-end infinite;
  }
  .dot-2 {
    animation-name: dot-2;
  }
  .dot-3 {
    animation-name: dot-3;
  }
  @keyframes dot-2 {
    0% {
      visibility: hidden;
    }
    33.333% {
      visibility: visible;
    }
  }
  @keyframes dot-3 {
    0% {
      visibility: hidden;
    }
    66.667% {
      visibility: visible;
    }
  }
</style>

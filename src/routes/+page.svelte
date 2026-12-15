<script lang="ts">
  import { Canvas } from "@threlte/core";
  import Scene from "./Scene.svelte";
  import GameOfLife from "./GameOfLife.svelte";
  import { SECTIONS } from "./sections";

  // Wide screens: text beside / below the model. Narrow screens: always
  // in the bottom part of the screen.
  const PLACE = {
    left: "items-end md:items-center md:justify-start",
    right: "items-end md:items-center md:justify-end",
    bottom: "items-end md:justify-center",
  };
</script>

<!-- Background first, so the (transparent) 3D canvas draws on top of it. -->
<GameOfLife />

<!-- Threlte's canvas fills its parent: pin the parent to the whole window. -->
<div class="fixed inset-0">
  <Canvas>
    <Scene />
  </Canvas>
</div>

<!-- One screen-tall section per key point of the intro (sections.ts). The
     scene and background stay fixed; scrolling through these drives the
     intro and pans the camera. Clicks pass through to the 3D scene. -->
<main class="pointer-events-none relative z-10">
  {#each SECTIONS as section}
    <section
      class="opacity-0 flex h-screen snap-start snap-always px-6 pb-12 md:px-16 md:pb-16 {PLACE[
        section.text
      ]}"
    >
      <div
        class="pointer-events-auto max-w-md text-white
                    {section.text === 'bottom' ? 'md:text-center' : ''}"
      >
        <h2 class="text-5xl md:text-7xl">{section.title}</h2>
        <p class="mt-4 text-xl text-neutral-300 md:text-2xl">
          {section.body}
        </p>
      </div>
    </section>
  {/each}
</main>

<style>
  /* Magnetic scrolling: the page always comes to rest on a section, i.e. on
       one of the intro's key points. `snap-always` on the sections stops a
       fast flick from skipping one. Use `proximity` instead of `mandatory`
       to only snap when the scroll ends close to a section. */
  :global(html) {
    scroll-snap-type: y proximity;
  }
</style>

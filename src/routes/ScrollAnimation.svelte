<!--
  Drives a glTF animation clip from the page's scroll position: each
  section shows its `frame` (sections.ts), the frames in between play as
  the page scrolls from one section to the next.
  Must be inside the Threlte <Canvas> (it uses useTask).
-->
<script lang="ts">
  import { useTask } from "@threlte/core";
  import type { Readable } from "svelte/store";
  import { LoopOnce, type AnimationAction } from "three";
  import { FPS, frameAt, readScrollProgress, smoothTowards } from "./sections";

  let {
    actions,
    clip = "intro",
  }: {
    actions: Readable<Partial<Record<string, AnimationAction>>>;
    clip?: string;
  } = $props();

  // Smoothing is SCROLL_SMOOTHING in sections.ts (shared with the model placement).
  let target = readScrollProgress(); // scroll progress, 0..1
  let current = -1; // shown progress (-1 = not set yet)
  const readScroll = () => (target = readScrollProgress());

  // Hold the clip paused; we set its time ourselves.
  $effect(() => {
    const action = $actions[clip];
    if (!action) return;
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.reset().play();
    action.paused = true;
    current = -1;
    return () => action.stop();
  });

  useTask((delta) => {
    const action = $actions[clip];
    if (!action) return;
    current = current < 0 ? target : smoothTowards(current, target, delta);
    action.time = Math.min(frameAt(current) / FPS, action.getClip().duration);
  });
</script>

<svelte:window onscroll={readScroll} onresize={readScroll} />

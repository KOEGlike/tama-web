<!--
  Drives a glTF animation clip from the page's scroll position:
  top of the page = first frame, bottom = last frame.
  Must be inside the Threlte <Canvas> (it uses useTask).
-->
<script lang="ts">
  import { useTask } from "@threlte/core";
  import type { Readable } from "svelte/store";
  import { LoopOnce, type AnimationAction } from "three";

  let {
    actions,
    clip = "intro",
    smoothing = 8,
  }: {
    actions: Readable<Partial<Record<string, AnimationAction>>>;
    clip?: string;
    /** How quickly the animation catches up with the scroll position
     *  (higher = snappier, 0 = follows the scrollbar exactly). */
    smoothing?: number;
  } = $props();

  let target = 0; // scroll progress, 0..1
  let current = -1; // shown progress (-1 = not set yet)

  function readScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    target = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  }
  readScroll();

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
    if (current < 0 || smoothing <= 0) current = target;
    else current += (target - current) * (1 - Math.exp(-smoothing * delta));
    action.time = current * action.getClip().duration;
  });
</script>

<svelte:window onscroll={readScroll} onresize={readScroll} />

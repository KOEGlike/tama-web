<!--
  Debug helper: Space plays / pauses a glTF animation clip.
  Plays once and holds the last frame; Space after it ends restarts it.
-->
<script lang="ts">
  import type { Readable } from "svelte/store";
  import { LoopOnce, type AnimationAction } from "three";

  let {
    actions,
    clip = "intro",
  }: {
    actions: Readable<Partial<Record<string, AnimationAction>>>;
    clip?: string;
  } = $props();

  function onkeydown(e: KeyboardEvent) {
    if (e.code !== "Space" || e.repeat) return;
    e.preventDefault(); // don't scroll the page

    const action = $actions[clip];
    if (!action) {
      console.warn(`[anim] no clip "${clip}"`, Object.keys($actions));
      return;
    }

    const finished =
      action.time >= action.getClip().duration && !action.isRunning();

    if (!action.isScheduled() || finished) {
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
      action.paused = false;
      action.reset().play();
      console.log(`[anim] ${clip}: play`);
    } else {
      action.paused = !action.paused;
      console.log(
        `[anim] ${clip}: ${action.paused ? "pause" : "resume"} at ${action.time.toFixed(2)}s`,
      );
    }
  }
</script>

<svelte:window {onkeydown} />

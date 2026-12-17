<!--
  Hides everything in the model except one node while the scroll is near a
  section that sets `only` (sections.ts, ± ONLY_MARGIN frames). It hides the
  node's siblings at every level up to the model's root; lights are left
  alone so the lighting doesn't change.
  Must be inside the Threlte <Canvas>.
-->
<script lang="ts">
  import { useTask } from "@threlte/core";
  import type { Light, Object3D } from "three";
  import {
    ONLY_MARGIN,
    SECTIONS,
    frameAt,
    readScrollProgress,
    smoothTowards,
  } from "./sections";

  let { model }: { model: Object3D | undefined } = $props();

  let scrollTarget = readScrollProgress();
  let progress = scrollTarget;
  const readScroll = () => (scrollTarget = readScrollProgress());

  let hidden: Object3D[] = [];
  let shownFor: string | undefined;

  function soloAt(p: number) {
    const frame = frameAt(p);
    return SECTIONS.find(
      (s) =>
        s.only &&
        frame >= s.frame - ONLY_MARGIN &&
        frame <= (s.holdUntil ?? s.frame) + ONLY_MARGIN,
    )?.only;
  }

  function restore() {
    for (const o of hidden) o.visible = true;
    hidden = [];
  }

  function solo(name: string) {
    const keep = model?.getObjectByName(name);
    if (!model || !keep) return;
    for (let o: Object3D = keep; o !== model && o.parent; o = o.parent)
      for (const sibling of o.parent.children)
        if (sibling !== o && !(sibling as Light).isLight && sibling.visible) {
          sibling.visible = false;
          hidden.push(sibling);
        }
  }

  useTask((delta) => {
    // Same smoothing as the animation, so it switches in step with it.
    progress = smoothTowards(progress, scrollTarget, delta);
    const only = model ? soloAt(progress) : undefined;
    if (only === shownFor) return;
    restore();
    if (only) solo(only);
    shownFor = only;
  });

  $effect(() => restore);
</script>

<svelte:window onscroll={readScroll} onresize={readScroll} />

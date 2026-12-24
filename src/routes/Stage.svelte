<!--
  The 3D canvas and scene. The landing page imports this on its own (a
  dynamic import), so three.js and Threlte load as a separate script: the
  rest of the page, the Game of Life and the loading screen start without
  waiting for them.
-->
<script lang="ts">
  import { Canvas } from "@threlte/core";
  import Scene from "./Scene.svelte";
</script>

<!-- dpr: draw at the screen's pixel ratio, but at most 1.5× (a 2× or 3× screen
     has 4 or 9 times the pixels, which lags). Higher = sharper but slower. -->
<Canvas dpr={[1, 1.5]}>
  <Scene />
</Canvas>

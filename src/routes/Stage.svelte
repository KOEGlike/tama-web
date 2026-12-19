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

<Canvas>
  <Scene />
</Canvas>

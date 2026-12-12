<script lang="ts">
    import { Canvas } from "@threlte/core";
    import Scene from "./Scene.svelte";
    import GameOfLife from "./GameOfLife.svelte";

    /** Page height in screen heights: more = the intro plays over a longer scroll. */
    const SCROLL_SCREENS = 4;


</script>

<!-- Background first, so the (transparent) 3D canvas draws on top of it. -->
<GameOfLife />

<!-- Threlte's canvas fills its parent: pin the parent to the whole window. -->
<div class="fixed inset-0">
    <Canvas>
        <Scene/>
    </Canvas>
</div>

<!-- Empty, tall element that makes the page scrollable; the scene and
     background stay fixed while the scroll position drives the intro. -->
<div style:height="{SCROLL_SCREENS * 100}vh" aria-hidden="true"></div>

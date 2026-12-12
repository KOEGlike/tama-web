<script lang="ts">
    import { Canvas } from "@threlte/core";
    import Scene from "./Scene.svelte";
    import GameOfLife from "./GameOfLife.svelte";


</script>

<!-- Background first, so the (transparent) 3D canvas draws on top of it. -->
<GameOfLife />

<!-- Threlte's canvas fills its parent: pin the parent to the whole window. -->
<div class="fixed inset-0">
    <Canvas>
        <Scene/>
    </Canvas>
</div>

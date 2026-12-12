<script lang="ts">
    import { Canvas } from "@threlte/core";
    import Scene from "./Scene.svelte";


</script>

<!-- Threlte's canvas fills its parent: pin the parent to the whole window. -->
<div class="fixed inset-0">
    <Canvas>
        <Scene/>
    </Canvas>
</div>

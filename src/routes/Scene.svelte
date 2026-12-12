<script lang="ts">
  import { T, useTask } from "@threlte/core";
  import { interactivity, OrbitControls } from "@threlte/extras";
  import { Spring } from "svelte/motion";
  import {
    DirectionalLight,
    MeshStandardMaterial,
    PerspectiveCamera,
  } from "three";
  import { color } from "three/tsl";
  import Tama from "./Tama.svelte";
  import { useThrelte } from "@threlte/core";
  import { PMREMGenerator } from "three";
  import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

  // Metallic materials only reflect their surroundings: without an
  // environment map they render black. Use a generated studio-like room.
  const { scene, renderer } = useThrelte();
  const pmrem = new PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envMap;
  $effect(() => () => {
    scene.environment = null;
    envMap.dispose();
    pmrem.dispose();
  });

  interactivity();
  const scale = new Spring(1);

  let rotation = $state(0);
  useTask((delta) => {
    rotation += delta;
  });
</script>

<T.PerspectiveCamera
  makeDefault
  position={[10, 10, 10]}
  oncreate={(ref) => {
    ref.lookAt(0, 1, 0);
  }}><OrbitControls /></T.PerspectiveCamera
>
<T.DirectionalLight position={[0, 10, 10]} />

<Tama />

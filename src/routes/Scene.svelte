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
  import AnimationDebug from "./AnimationDebug.svelte";
  import { useThrelte } from "@threlte/core";
  import { PMREMGenerator } from "three";
  import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

  let tama = $state<ReturnType<typeof Tama>>();
  let face = $state<"happy" | "neutral" | "sad" | "sleep">("happy");
  let buttons = $state<[number, number, number]>([0, 0, 0]);

  // Debug keys: hold 1 / 2 / 3 to press SW1 / SW2 / SW3, F cycles the face.
  const FACES = ["happy", "neutral", "sad", "sleep"] as const;
  function onkeydown(e: KeyboardEvent) {
    if (e.repeat) return;
    if (["1", "2", "3"].includes(e.key)) buttons[Number(e.key) - 1] = 1;
    if (e.key === "f") {
      face = FACES[(FACES.indexOf(face) + 1) % FACES.length];
      console.log(`[debug] face: ${face}`);
    }
  }
  function onkeyup(e: KeyboardEvent) {
    if (["1", "2", "3"].includes(e.key)) buttons[Number(e.key) - 1] = 0;
  }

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

  // Debug: log the camera's rotation (and position) after each orbit drag.
  let camera = $state<PerspectiveCamera>();
  function logCamera() {
    if (!camera) return;
    const { x, y, z } = camera.rotation;
    const deg = (r: number) => ((r * 180) / Math.PI).toFixed(1);
    const fmt = (v: number[]) => v.map((n) => n.toFixed(3)).join(", ");
    console.log(
      `[camera] rotation rad [${fmt([x, y, z])}] deg [${deg(x)}, ${deg(y)}, ${deg(z)}]` +
        ` position [${fmt(camera.position.toArray())}]`,
    );
  }
</script>

<T.PerspectiveCamera
  makeDefault
  position={[0, 15, 3]}
  rotation={[-Math.PI / 2, 0, 0]}
  bind:ref={camera}
  }>/></T.PerspectiveCamera
>
<!-- Shadow camera sized to the model (~10 units across, near the origin).
     Bias values avoid shadow acne on the double-sided materials. -->
<T.DirectionalLight
  position={[0, 10, 10]}
  castShadow
  shadow.mapSize={[2048, 2048]}
  shadow.camera.left={-12}
  shadow.camera.right={12}
  shadow.camera.top={12}
  shadow.camera.bottom={-12}
  shadow.camera.near={0.5}
  shadow.camera.far={50}
  shadow.bias={-0.0005}
  shadow.normalBias={0.02}
/>

<svelte:window {onkeydown} {onkeyup} />

<Tama bind:this={tama} {face} {buttons} />

<!-- Debug: Space plays / pauses the intro animation -->
{#if tama}
  <AnimationDebug actions={tama.actions} clip="intro" />
{/if}

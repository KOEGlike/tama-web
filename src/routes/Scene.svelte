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
  import ScrollAnimation from "./ScrollAnimation.svelte";
  import ScrollCamera from "./ScrollCamera.svelte";
  import ScrollSolo from "./ScrollSolo.svelte";
  import TamaInteraction, { type Turn } from "./TamaInteraction.svelte";
  import { Quaternion, Vector3 } from "three";
  import { useThrelte } from "@threlte/core";
  import { PMREMGenerator } from "three";
  import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

  let tama = $state<ReturnType<typeof Tama>>();
  let tamaRef = $state<import("three").Group>();

  // The camera's spot (ScrollCamera moves it from here for head-on sections).
  const CAMERA_POSITION: [number, number, number] = [-1, 17.5, 3.25];
  const CAMERA_ROTATION: [number, number, number] = [-Math.PI / 2, 0, 0];
  let face = $state<"happy" | "neutral" | "sad" | "sleep">("happy");
  let buttons = $state<[number, number, number]>([0, 0, 0]);
  let lights = $state(true);

  // Debug keys: hold 1 / 2 / 3 to press SW1 / SW2 / SW3, F cycles the face,
  // P toggles the lights exported from Blender.
  const FACES = ["happy", "neutral", "sad", "sleep"] as const;
  function onkeydown(e: KeyboardEvent) {
    if (e.repeat) return;
    if (["1", "2", "3"].includes(e.key)) buttons[Number(e.key) - 1] = 1;
    if (e.key === "f") {
      face = FACES[(FACES.indexOf(face) + 1) % FACES.length];
      console.log(`[debug] face: ${face}`);
    }
    if (e.key === "p") {
      lights = !lights;
      console.log(`[debug] imported lights: ${lights ? "on" : "off"}`);
    }
  }
  function onkeyup(e: KeyboardEvent) {
    if (["1", "2", "3"].includes(e.key)) buttons[Number(e.key) - 1] = 0;
  }

  // Cursor look + drag (TamaInteraction writes it, ScrollCamera applies it).
  const turn: Turn = { rotation: new Quaternion(), pivot: new Vector3() };

  // Clicking a switch presses it, and on release shows a random other face.
  function onpress(i: number, down: boolean) {
    buttons[i] = down ? 1 : 0;
    if (down) return;
    const others = FACES.filter((f) => f !== face);
    face = others[Math.floor(Math.random() * others.length)];
  }

  // Metallic materials only reflect their surroundings: without an
  // environment map they render black. Use a generated studio-like room.
  const { scene, renderer } = useThrelte();
  scene.environmentIntensity = 0.15;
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
  position={CAMERA_POSITION}
  rotation={CAMERA_ROTATION}
  bind:ref={camera}
  }
/>
>
<!-- Shadow camera sized to the model (~10 units across, near the origin).
     Bias values avoid shadow acne on the double-sided materials. -->

<svelte:window {onkeydown} {onkeyup} />

<Tama bind:this={tama} bind:ref={tamaRef} {face} {buttons} {lights} />

<!-- Scrolling the page plays the intro animation and pans the camera
     (text and pan amounts: sections.ts) -->
{#if tama}
  <ScrollAnimation actions={tama.actions} clip="intro" />
{/if}
<ScrollCamera
  position={CAMERA_POSITION}
  rotation={CAMERA_ROTATION}
  model={tamaRef}
  {turn}
/>
<TamaInteraction model={tamaRef} {turn} {onpress} />
<!-- Shows only one part around sections that ask for it (sections.ts `only`) -->
<ScrollSolo model={tamaRef} />

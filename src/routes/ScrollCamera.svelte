<!--
  Renders from the camera placed in Blender (CAMERA_NODE in the .glb: its
  position, rotation and lens, read every frame so it may be animated), and
  moves from there as the page scrolls, easing between sections
  (sections.ts):
  - `cameraPan` / `cameraPanY` shift the view sideways / up-down with a view
    offset (a lens shift), so the perspective doesn't change;
  - `turn` (from TamaInteraction: cursor look + drag) orbits the camera
    around the pivot the opposite way, so the model appears to turn. The
    lights and the environment map go along with the camera, so they appear
    to stay put while the model turns under them.
  The model itself never moves.
  Must be inside the Threlte <Canvas>.
-->
<script lang="ts">
  import { useTask, useThrelte } from "@threlte/core";
  import {
    PerspectiveCamera,
    Quaternion,
    Vector3,
    type Light,
    type Object3D,
  } from "three";
  import { SECTIONS, readScrollProgress, smoothTowards } from "./sections";
  import { CAMERA_NODE } from "./tama-nodes";
  import type { Turn } from "./TamaInteraction.svelte";

  let {
    model,
    turn,
  }: {
    /** The Tama group: holds the Blender camera. */
    model: Object3D | undefined;
    /** How far the model should appear turned, and around which point. */
    turn?: Turn;
  } = $props();

  const { camera, scene, size } = useThrelte();

  let scrollTarget = readScrollProgress();
  let progress = scrollTarget;
  const readScroll = () => (scrollTarget = readScrollProgress());
  const smooth = (t: number) => t * t * (3 - 2 * t);

  type Key = "cameraPan" | "cameraPanY";
  function valueAt(p: number, key: Key) {
    const f = p * (SECTIONS.length - 1);
    const i = Math.min(SECTIONS.length - 2, Math.floor(f));
    const a = SECTIONS[i][key];
    const b = SECTIONS[i + 1][key];
    return a + (b - a) * smooth(f - i);
  }

  const basePos = new Vector3();
  const baseQuat = new Quaternion();
  const baseScale = new Vector3();
  const turnQuat = new Quaternion();
  const orbit = new Quaternion();
  const offset = new Vector3();
  const worldTurn = new Quaternion();

  // The lights from the .glb and where they belong. Their parents are never
  // moved, so local = world.
  let lightsOf: Object3D | undefined;
  let lights: { light: Object3D; position: Vector3; quaternion: Quaternion }[] =
    [];
  function findLights(root: Object3D) {
    lightsOf = root;
    lights = [];
    root.traverse((o) => {
      if (!(o as Light).isLight) return;
      lights.push({
        light: o,
        position: o.position.clone(),
        quaternion: o.quaternion.clone(),
      });
    });
  }

  /** Turns the lights and the environment map by `rotation` around `pivot`,
   *  starting from where they belong. */
  function turnLights(rotation: Quaternion, pivot: Vector3) {
    for (const { light, position, quaternion } of lights) {
      light.position
        .subVectors(position, pivot)
        .applyQuaternion(rotation)
        .add(pivot);
      light.quaternion.multiplyQuaternions(rotation, quaternion);
    }
    scene.environmentRotation.setFromQuaternion(rotation);
  }

  /** Copies the Blender camera's lens, and its spot into basePos / baseQuat. */
  function readBlenderCamera(source: PerspectiveCamera, cam: PerspectiveCamera) {
    source.updateWorldMatrix(true, false);
    source.matrixWorld.decompose(basePos, baseQuat, baseScale);
    if (
      cam.fov !== source.fov ||
      cam.near !== source.near ||
      cam.far !== source.far
    ) {
      cam.fov = source.fov;
      cam.near = source.near;
      cam.far = source.far;
      cam.updateProjectionMatrix();
    }
  }

  useTask((delta) => {
    const cam = camera.current;
    if (!(cam instanceof PerspectiveCamera)) return;
    progress = smoothTowards(progress, scrollTarget, delta);

    // Position: the Blender camera's spot.
    const source = model?.getObjectByName(CAMERA_NODE);
    if (!(source instanceof PerspectiveCamera)) return; // still loading
    if (model && lightsOf !== model) findLights(model);
    readBlenderCamera(source, cam);
    cam.position.copy(basePos);
    cam.quaternion.copy(baseQuat);

    // Turn: the model turning by U (in view space) around the pivot looks
    // the same as the camera orbiting by U⁻¹ around it.
    if (turn && turn.rotation.w < 1 - 1e-9) {
      turnQuat.copy(turn.rotation).invert();
      orbit.copy(cam.quaternion).multiply(turnQuat);
      offset.subVectors(cam.position, turn.pivot).applyQuaternion(cam.quaternion.clone().invert());
      cam.position.copy(turn.pivot).add(offset.applyQuaternion(orbit));
      cam.quaternion.copy(orbit);
      // The same orbit as a rotation in world space.
      worldTurn.copy(baseQuat).invert().premultiply(orbit);
    } else worldTurn.identity();
    if (turn) turnLights(worldTurn, turn.pivot);

    // Lens shift.
    const panX = valueAt(progress, "cameraPan");
    const panY = valueAt(progress, "cameraPanY");
    const { width: w, height: h } = size.current;
    if (panX === 0 && panY === 0) cam.clearViewOffset();
    else cam.setViewOffset(w, h, panX * w, -panY * h, w, h);
  });

  $effect(() => () => {
    const cam = camera.current;
    if (!(cam instanceof PerspectiveCamera)) return;
    cam.clearViewOffset();
  });
</script>

<svelte:window onscroll={readScroll} onresize={readScroll} />

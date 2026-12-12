<!--
  Moves the camera as the page scrolls, easing between sections
  (sections.ts):
  - `cameraPan` / `cameraPanY` shift the view sideways / up-down with a view
    offset (a lens shift), so the perspective doesn't change;
  - `headOn` swings the camera from its Scene.svelte spot to straight in
    front of the model's face, with the model in the middle of the screen;
  - `turn` (from TamaInteraction: cursor look + drag) orbits the camera
    around the pivot the opposite way, so the model appears to turn.
  The model itself never moves.
  Must be inside the Threlte <Canvas>.
-->
<script lang="ts">
  import { useTask, useThrelte } from "@threlte/core";
  import {
    Box3,
    Euler,
    Matrix4,
    PerspectiveCamera,
    Quaternion,
    Vector3,
    type Object3D,
  } from "three";
  import { SECTIONS, readScrollProgress, smoothTowards } from "./sections";
  import type { Turn } from "./TamaInteraction.svelte";

  let {
    position,
    rotation,
    model,
    turn,
  }: {
    /** The camera's normal spot (same values as in Scene.svelte). */
    position: [number, number, number];
    rotation: [number, number, number];
    /** The Tama group; the head-on view looks at its "Tama" node. */
    model: Object3D | undefined;
    /** How far the model should appear turned, and around which point. */
    turn?: Turn;
  } = $props();

  const { camera, size } = useThrelte();

  let scrollTarget = readScrollProgress();
  let progress = scrollTarget;
  const readScroll = () => (scrollTarget = readScrollProgress());
  const smooth = (t: number) => t * t * (3 - 2 * t);

  type Key = "cameraPan" | "cameraPanY" | "headOn";
  function valueAt(p: number, key: Key) {
    const f = p * (SECTIONS.length - 1);
    const i = Math.min(SECTIONS.length - 2, Math.floor(f));
    const a = Number(SECTIONS[i][key]);
    const b = Number(SECTIONS[i + 1][key]);
    return a + (b - a) * smooth(f - i);
  }

  const basePos = new Vector3();
  const baseQuat = new Quaternion();
  const baseEuler = new Euler();
  const headPos = new Vector3();
  const headQuat = new Quaternion();
  const centre = new Vector3();
  const front = new Vector3();
  const up = new Vector3();
  const forward = new Vector3();
  const toCentre = new Vector3();
  const modelQuat = new Quaternion();
  const box = new Box3();
  const look = new Matrix4();
  const turnQuat = new Quaternion();
  const orbit = new Quaternion();
  const offset = new Vector3();

  /** Straight in front of the model's face, at the same depth as the normal
   *  camera, upright the way the model is. Model axes: its face points along
   *  local +Y and its top along local -Z (as seen from the normal camera). */
  function headOnPose(target: Object3D) {
    box.setFromObject(target).getCenter(centre);
    target.getWorldQuaternion(modelQuat);
    front.set(0, 1, 0).applyQuaternion(modelQuat);
    up.set(0, 0, -1).applyQuaternion(modelQuat);
    forward.set(0, 0, -1).applyQuaternion(baseQuat);
    const distance = toCentre.subVectors(centre, basePos).dot(forward);
    headPos.copy(centre).addScaledVector(front, distance);
    look.lookAt(headPos, centre, up);
    headQuat.setFromRotationMatrix(look);
  }

  useTask((delta) => {
    const cam = camera.current;
    if (!(cam instanceof PerspectiveCamera)) return;
    progress = smoothTowards(progress, scrollTarget, delta);

    // Position: the normal spot, blended toward head-on.
    basePos.fromArray(position);
    baseQuat.setFromEuler(baseEuler.set(...rotation));
    const target = model?.getObjectByName("Tama");
    const headOn = target ? valueAt(progress, "headOn") : 0;
    if (headOn > 0 && target) {
      headOnPose(target);
      cam.position.lerpVectors(basePos, headPos, headOn);
      cam.quaternion.slerpQuaternions(baseQuat, headQuat, headOn);
    } else {
      cam.position.copy(basePos);
      cam.quaternion.copy(baseQuat);
    }

    // Turn: the model turning by U (in view space) around the pivot looks
    // the same as the camera orbiting by U⁻¹ around it.
    if (turn && turn.rotation.w < 1 - 1e-9) {
      turnQuat.copy(turn.rotation).invert();
      orbit.copy(cam.quaternion).multiply(turnQuat);
      offset.subVectors(cam.position, turn.pivot).applyQuaternion(cam.quaternion.clone().invert());
      cam.position.copy(turn.pivot).add(offset.applyQuaternion(orbit));
      cam.quaternion.copy(orbit);
    }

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
    cam.position.fromArray(position);
    cam.rotation.set(...rotation);
  });
</script>

<svelte:window onscroll={readScroll} onresize={readScroll} />

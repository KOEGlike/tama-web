<!--
  Pointer interaction with the model:
  - the model turns slightly toward the cursor;
  - hovering it shows a grab cursor, and dragging turns it (at any point of
    the intro); it eases back when let go;
  - hovering a switch shows a pointer, and pressing it calls `onpress`.
  It writes the turn into `turn`; ScrollCamera applies it by orbiting the
  camera around the pivot, so the animation and the model stay untouched.
  Must be inside the Threlte <Canvas>.
-->
<script module lang="ts">
  import type * as THREE from "three";
  /** Shared with ScrollCamera: how the model should appear turned, in view
   *  space (x = screen right, y = screen up, z = toward the viewer), and
   *  the point it turns around. */
  export type Turn = { rotation: THREE.Quaternion; pivot: THREE.Vector3 };
</script>

<script lang="ts">
  import { useTask, useThrelte } from "@threlte/core";
  import {
    Box3,
    Euler,
    Quaternion,
    Raycaster,
    Vector2,
    Vector3,
    type Object3D,
  } from "three";
  import { PIVOT_NODE, SWITCH_NODES } from "./tama-nodes";

  // ---- Tuning ----
  /** How far the model turns toward the cursor (radians, at the most). */
  const LOOK_YAW = 0.25;
  const LOOK_PITCH = 0.15;
  /** Drag speed: radians per CSS pixel. Dragging turns freely, all the way
   *  round in every direction. */
  const DRAG_SPEED = 0.01;
  /** Ease back to the scroll story's view after a drag. */
  const RETURN_AFTER_DRAG = true;
  /** How quickly the turn follows (higher = snappier). */
  const FOLLOW = 6;
  /** Shortest visible press, for quick clicks (ms). */
  const MIN_PRESS_MS = 120;

  let {
    model,
    turn,
    onpress,
  }: {
    model: Object3D | undefined;
    turn: Turn;
    /** A switch went down (`true`) or up (`false`). i = 0..2 for SW1..SW3. */
    onpress: (i: number, down: boolean) => void;
  } = $props();

  const { camera, renderer, size } = useThrelte();
  const canvas = renderer.domElement;
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const box = new Box3();
  const screen = { x: 0, y: 0 };

  // Cursor (CSS px relative to the canvas), null when it left the window.
  let cursor: { x: number; y: number } | null = null;
  let drag: { id: number; x: number; y: number } | null = null;
  const IDENTITY = new Quaternion();
  const dragQuat = new Quaternion(); // accumulated drag turn
  const step = new Quaternion();
  const look = { yaw: 0, pitch: 0 };
  const lookQuat = new Quaternion();
  const lookEuler = new Euler();
  const axis = new Vector3();
  let pressed: { i: number; at: number } | null = null;

  type Hit = { kind: "switch"; i: number } | { kind: "body" } | null;

  /** Visible, and so is every parent (hidden objects still get hit). */
  function shown(o: Object3D | null) {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  function hitTest(x: number, y: number): Hit {
    const cam = camera.current;
    if (!model) return null;
    const { width: w, height: h } = size.current;
    ndc.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
    raycaster.setFromCamera(ndc, cam);
    const hit = raycaster
      .intersectObject(model, true)
      .find((h) => shown(h.object));
    if (!hit) return null;
    for (let o: Object3D | null = hit.object; o; o = o.parent) {
      const i = SWITCH_NODES.indexOf(o.name);
      if (i >= 0) return { kind: "switch", i };
    }
    return { kind: "body" };
  }

  function local(e: PointerEvent | Touch) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function setCursor(hit: Hit) {
    canvas.style.cursor = drag
      ? "grabbing"
      : hit?.kind === "switch"
        ? "pointer"
        : hit
          ? "grab"
          : "";
  }

  function release() {
    if (!pressed) return;
    const { i, at } = pressed;
    pressed = null;
    const wait = Math.max(0, MIN_PRESS_MS - (performance.now() - at));
    setTimeout(() => onpress(i, false), wait);
  }

  function onpointermove(e: PointerEvent) {
    cursor = local(e);
    if (drag && e.pointerId === drag.id) {
      // Trackball: spin around the screen axis perpendicular to the drag.
      const dx = cursor.x - drag.x;
      const dy = cursor.y - drag.y;
      const length = Math.hypot(dx, dy);
      if (length > 0) {
        axis.set(dy / length, dx / length, 0);
        step.setFromAxisAngle(axis, length * DRAG_SPEED);
        dragQuat.premultiply(step);
      }
      drag.x = cursor.x;
      drag.y = cursor.y;
    }
    if (e.target === canvas || drag) setCursor(hitTest(cursor.x, cursor.y));
  }

  function onpointerdown(e: PointerEvent) {
    if (e.button !== 0) return;
    const p = local(e);
    const hit = hitTest(p.x, p.y);
    if (hit?.kind === "switch") {
      pressed = { i: hit.i, at: performance.now() };
      onpress(hit.i, true);
    } else if (hit) {
      drag = { id: e.pointerId, ...p };
      canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
    setCursor(hit);
  }

  function onpointerup(e: PointerEvent) {
    release();
    if (drag && e.pointerId === drag.id) drag = null;
    const p = local(e);
    setCursor(e.target === canvas ? hitTest(p.x, p.y) : null);
  }

  // Touch: a finger on the model turns it instead of scrolling the page.
  function ontouchstart(e: TouchEvent) {
    const p = local(e.touches[0]);
    if (e.touches.length === 1 && hitTest(p.x, p.y)) e.preventDefault();
  }

  $effect(() => {
    canvas.addEventListener("pointerdown", onpointerdown);
    canvas.addEventListener("touchstart", ontouchstart, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", onpointerdown);
      canvas.removeEventListener("touchstart", ontouchstart);
      canvas.style.cursor = "";
    };
  });

  useTask((delta) => {
    const pivotNode = model?.getObjectByName(PIVOT_NODE);
    if (!pivotNode) return;
    box.setFromObject(pivotNode).getCenter(turn.pivot);

    // Where the pivot is on screen (the turn doesn't move it there).
    const p = turn.pivot.clone().project(camera.current);
    const { width: w, height: h } = size.current;
    screen.x = ((p.x + 1) / 2) * w;
    screen.y = ((1 - p.y) / 2) * h;

    // Look toward the cursor, unless dragging.
    let lookYaw = 0;
    let lookPitch = 0;
    if (cursor && !drag) {
      const reach = Math.min(w, h) / 2;
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      lookYaw = clamp((cursor.x - screen.x) / reach) * LOOK_YAW;
      lookPitch = clamp((cursor.y - screen.y) / reach) * LOOK_PITCH;
    }
    if (!drag && RETURN_AFTER_DRAG) {
      dragQuat.slerp(IDENTITY, 1 - Math.exp(-FOLLOW * 0.5 * delta));
    }

    // Look eases; the drag follows the pointer directly.
    const k = 1 - Math.exp(-FOLLOW * delta);
    look.yaw += (lookYaw - look.yaw) * k;
    look.pitch += (lookPitch - look.pitch) * k;
    lookQuat.setFromEuler(lookEuler.set(look.pitch, look.yaw, 0, "YXZ"));
    turn.rotation.multiplyQuaternions(lookQuat, dragQuat);
  });
</script>

<svelte:window
  {onpointermove}
  {onpointerup}
  onpointercancel={onpointerup}
  onblur={() => {
    cursor = null;
    release();
  }}
  onpointerout={(e) => {
    if (!e.relatedTarget) cursor = null; // left the window
  }}
/>

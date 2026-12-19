<!--
  Renders from the camera placed in Blender (CAMERA_NODE in the .glb: its
  position, rotation and lens, read every frame so it may be animated), and
  moves from there as the page scrolls, easing between sections
  (sections.ts):
  - `modelX` / `modelY` place the model on screen by shifting the view with
    a view offset (a lens shift), and `modelScale` sizes it with the
    camera's zoom, so the perspective doesn't change. The model's on-screen
    silhouette at each stop (measured once), not the Blender camera's
    centre, goes to that spot. Past the last stop the
    view shifts with the scroll, so the model scrolls away with the page;
  - `turn` (from TamaInteraction: cursor look + drag) orbits the camera
    around the pivot the opposite way, so the model appears to turn. The
    lights and the environment map go along with the camera, so they appear
    to stay put while the model turns under them.
  The model itself never moves.
  Must be inside the Threlte <Canvas>.
-->
<script lang="ts">
  import { useTask, useThrelte } from "@threlte/core";
  import { get, type Readable } from "svelte/store";
  import {
    AnimationMixer,
    BufferGeometry,
    Matrix4,
    type AnimationAction,
    PerspectiveCamera,
    Quaternion,
    Vector3,
    type Light,
    type Mesh,
    type Object3D,
  } from "three";
  import {
    FPS,
    NARROW_LIFT,
    SECTIONS,
    NARROW_SCALE,
    WIDE_SCREEN,
    frameAt,
    modelPlaceAt,
    readScrollProgress,
    scrollPastEnd,
    smoothTowards,
  } from "./sections";
  import { CAMERA_NODE } from "./tama-nodes";
  import { modelReady } from "./loading.svelte";
  import type { Turn } from "./TamaInteraction.svelte";

  let {
    model,
    turn,
    actions,
    mixer,
  }: {
    /** The Tama group: holds the Blender camera. */
    model: Object3D | undefined;
    /** How far the model should appear turned, and around which point. */
    turn?: Turn;
    /** The model's clips and mixer: the `intro` is posed at each stop once,
     *  to measure the silhouette there. */
    actions?: Readable<Partial<Record<string, AnimationAction>>>;
    mixer?: AnimationMixer;
  } = $props();

  const { camera, scene, size } = useThrelte();

  let scrollTarget = readScrollProgress();
  let progress = scrollTarget;
  const readScroll = () => (scrollTarget = readScrollProgress());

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

  // The Blender camera centres a fixed point of the model, but the eye
  // judges the spacing by the silhouette, which differs per pose (e.g. the
  // side showing on one edge). So, once loaded, pose the intro at each stop,
  // measure the visible model's extent on screen (seen from the camera
  // without the turn) and shift that stop's spot to centre it. Between
  // stops the shift eases like the spot itself. Only measured at the stops:
  // mid-animation, parts flying out would pull the model sideways.
  /** Per stop: the silhouette's middle in view units (x / -z / tan(fov/2),
   *  independent of the screen's aspect ratio). Empty until measured. */
  let silhouettes: number[] = [];
  const one = new Vector3(1, 1, 1);
  const view = new Matrix4();
  const toView = new Matrix4();
  const point = new Vector3();

  // Each mesh's outline, cheaply: the vertex furthest out in each of 26
  // directions (found once per geometry). Bounding-box corners stick out
  // past a rounded shape, more on one side than the other.
  const DIRECTIONS: [number, number, number][] = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++)
        if (x || y || z) DIRECTIONS.push([x, y, z]);
  const outlines = new WeakMap<BufferGeometry, Float32Array>();
  function outlineOf(geometry: BufferGeometry) {
    let points = outlines.get(geometry);
    if (points) return points;
    const position = geometry.getAttribute("position");
    const best = DIRECTIONS.map(() => -Infinity);
    const at = DIRECTIONS.map(() => 0);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      DIRECTIONS.forEach(([dx, dy, dz], d) => {
        const reach = dx * x + dy * y + dz * z;
        if (reach > best[d]) {
          best[d] = reach;
          at[d] = i;
        }
      });
    }
    points = new Float32Array(
      at.flatMap((i) => [position.getX(i), position.getY(i), position.getZ(i)]),
    );
    outlines.set(geometry, points);
    return points;
  }

  /** The middle of the visible model's on-screen extent, sideways, in view
   *  units (see `silhouettes`; 0 = the centre of the view). */
  function silhouetteCentre(root: Object3D, fov: number) {
    view.compose(basePos, baseQuat, one).invert();
    const halfHeight = Math.tan((fov * Math.PI) / 360);
    let lo = Infinity;
    let hi = -Infinity;
    root.traverseVisible((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const points = outlineOf(mesh.geometry);
      toView.multiplyMatrices(view, mesh.matrixWorld);
      for (let i = 0; i < points.length; i += 3) {
        point.fromArray(points, i).applyMatrix4(toView);
        if (point.z > -1e-4) continue; // behind the camera
        const x = point.x / (-point.z * halfHeight);
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
    });
    return lo < hi ? (lo + hi) / 2 : 0;
  }

  /** Poses the intro at each stop's frame and measures the silhouette there
   *  (only the `only` node where a stop sets one), then restores the pose. */
  function measureStops(root: Object3D, intro: AnimationAction, fov: number) {
    const time = intro.time;
    silhouettes = SECTIONS.map((s) => {
      intro.time = s.frame / FPS;
      mixer!.update(0);
      root.updateMatrixWorld(true);
      const part = s.only ? root.getObjectByName(s.only) : root;
      return part ? silhouetteCentre(part, fov) : 0;
    });
    intro.time = time;
    mixer!.update(0);
    root.updateMatrixWorld(true);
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

    // Zoom, then lens shift: moving the view left makes the model appear
    // further right. Both clear/setViewOffset update the projection matrix.
    // Narrow screens: centred sideways, smaller and higher (sections.ts).
    // Past the last stop (the intro has ended) the model scrolls up with
    // the page: unsmoothed, so it moves exactly with the content.
    const { width: w, height: h } = size.current;
    const wide = w >= WIDE_SCREEN;
    const zoomOf = (scale: number) => (wide ? scale : scale * NARROW_SCALE);
    const intro = actions && get(actions).intro;
    if (!silhouettes.length && model && intro && mixer) {
      measureStops(model, intro, cam.fov);
      modelReady(); // the loading screen can go
    }
    // A view unit is half the screen height: as a fraction of the width,
    // scaled by the stop's zoom.
    const shiftX = silhouettes.map(
      (c, i) => (-c * zoomOf(SECTIONS[i].modelScale) * (h / w)) / 2,
    );
    const place = modelPlaceAt(frameAt(progress), shiftX, !wide);
    cam.zoom = zoomOf(place.scale);
    const x = place.x;
    const y =
      (wide ? place.y : place.y + NARROW_LIFT) + scrollPastEnd() / h;
    if (x === 0 && y === 0) cam.clearViewOffset();
    else cam.setViewOffset(w, h, -x * w, y * h, w, h);
  });

  $effect(() => () => {
    const cam = camera.current;
    if (!(cam instanceof PerspectiveCamera)) return;
    cam.zoom = 1;
    cam.clearViewOffset();
  });
</script>

<svelte:window onscroll={readScroll} onresize={readScroll} />

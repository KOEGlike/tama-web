<!--
  Tama's happy face (the firmware's 16 × 16 sprite, as in 3D/tama_faces.py)
  as a crisp SVG. Stands in for a gallery photo that doesn't exist yet.
-->
<script lang="ts">
  let { class: className = "" }: { class?: string } = $props();

  // Rows 1-12 of the sprite (the rest are empty).
  const ROWS = [
    "0001111111111000",
    "0010000000000100",
    "0100000000000010",
    "0100110000110010",
    "0100110000110010",
    "0100000000000010",
    "0100000000000010",
    "0100010000100010",
    "0100001111000010",
    "0100000000000010",
    "0010000000000100",
    "0001111111111000",
  ];
  const pixels = ROWS.flatMap((row, y) =>
    [...row].flatMap((bit, x) => (bit === "1" ? [{ x, y }] : [])),
  );
</script>

<svg
  viewBox="-2 -2 20 16"
  class={className}
  shape-rendering="crispEdges"
  aria-hidden="true"
>
  {#each pixels as { x, y }}
    <rect {x} {y} width="1" height="1" fill="currentColor" />
  {/each}
</svg>

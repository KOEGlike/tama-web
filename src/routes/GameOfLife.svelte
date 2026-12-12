<!--
  Full-screen Conway's Game of Life background: light cells on black, softly
  blurred, with an optional grid (blurred along with the cells). Sizes scale with the screen
  (see constants).
  Put it before the 3D canvas in the page; it sits behind everything and
  ignores the mouse.
-->
<script lang="ts">
  // ---- Tweak me -------------------------------------------------------------
  /** Cell size as a fraction of the screen's SHORTER side.
   *  0.025 → 40 cells across a phone's width or a laptop's height. */
  const CELL_TO_SCREEN_RATIO = 0.025;
  /** Draw grid lines between the cells (blurred together with them). */
  const SHOW_GRID = true;
  /** Grid line thickness as a fraction of the cell size (at least 1 device pixel). */
  const DIVIDER_TO_CELL_RATIO = 0.06;
  /** Blur radius as a fraction of the cell size (0 = sharp). */
  const BLUR_TO_CELL_RATIO = 1.05;
  /** Milliseconds per generation. */
  const STEP_MS = 4000;
  /** Every time a cell changes, it picks a random fade duration in this
   *  range (ms) ... */
  const FADE_MS: [number, number] = [150, 1000];
  /** ... and waits a random delay in this range (ms) before it starts, so
   *  cells don't all change at once. Keep delay + duration ≤ STEP_MS for
   *  each generation to settle; longer gives a dreamier, trailing look. */
  const FADE_DELAY_MS: [number, number] = [0, 250];
  /** Share of cells alive when seeding. */
  const SEED_DENSITY = 0.15;

  /** Hex colours (#rrggbb): cells blend between these while fading. */
  const ALIVE_COLOR = "#858585";
  const DEAD_COLOR = "#000000";
  /** Grid line colour (opaque: lines look the same over live and dead cells). */
  const GRID_COLOR = "#858585";
  // ---------------------------------------------------------------------------

  let canvas: HTMLCanvasElement;
  let gridCanvas = $state<HTMLCanvasElement>();
  let layers: HTMLDivElement; // cells + grid, blurred as one image

  $effect(() => {
    const ctx = canvas.getContext("2d")!;
    const reducedMotion = matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let cols = 0;
    let rows = 0;
    let cell = 0; // device pixels
    let grid = new Uint8Array(0);
    let next = new Uint8Array(0);
    let shade = new Float32Array(0); // 0 = dead colour … 1 = alive colour, eases toward grid
    let goal = new Uint8Array(0); // the state the current fade timing was rolled for
    let wait = new Float32Array(0); // ms left before the fade starts
    let rate = new Float32Array(0); // shade change per ms
    const history: number[] = []; // fingerprints of recent generations
    let stuckSteps = 0;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (w === 0 || h === 0) return;
      canvas.width = w;
      canvas.height = h;

      // Whole device pixels keep every cell and line crisp.
      cell = Math.max(3, Math.round(Math.min(w, h) * CELL_TO_SCREEN_RATIO));
      // CSS blur is in CSS pixels; scale it with the cell so it looks the same everywhere.
      layers.style.filter = `blur(${((cell / dpr) * BLUR_TO_CELL_RATIO).toFixed(2)}px)`;

      const newCols = Math.ceil(w / cell);
      const newRows = Math.ceil(h / cell);
      const old = grid;
      const oldCols = cols;
      const oldRows = rows;
      cols = newCols;
      rows = newRows;
      const oldShade = shade;
      const oldGoal = goal;
      grid = new Uint8Array(cols * rows);
      next = new Uint8Array(cols * rows);
      shade = new Float32Array(cols * rows);
      goal = new Uint8Array(cols * rows);
      wait = new Float32Array(cols * rows);
      rate = new Float32Array(cols * rows).fill(1);

      if (old.length === 0) {
        seed(0, 0, cols, rows);
      } else {
        // Keep what overlaps, seed the newly exposed area.
        for (let y = 0; y < Math.min(rows, oldRows); y++)
          for (let x = 0; x < Math.min(cols, oldCols); x++) {
            grid[y * cols + x] = old[y * oldCols + x];
            shade[y * cols + x] = oldShade[y * oldCols + x];
            goal[y * cols + x] = oldGoal[y * oldCols + x];
          }
        if (cols > oldCols) seed(oldCols, 0, cols, rows);
        if (rows > oldRows) seed(0, oldRows, cols, rows);
      }
      drawAll();
      drawGrid(w, h);
    }

    // Separate canvas above the cells: lines on every cell edge.
    function drawGrid(w: number, h: number) {
      if (!gridCanvas) return;
      gridCanvas.width = w;
      gridCanvas.height = h;
      const g = gridCanvas.getContext("2d")!;
      const line = Math.max(1, Math.round(cell * DIVIDER_TO_CELL_RATIO));
      g.fillStyle = GRID_COLOR;
      for (let x = 0; x <= cols; x++) g.fillRect(x * cell, 0, line, h);
      for (let y = 0; y <= rows; y++) g.fillRect(0, y * cell, w, line);
    }

    function seed(x0: number, y0: number, x1: number, y1: number) {
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++)
          grid[y * cols + x] = Math.random() < SEED_DENSITY ? 1 : 0;
    }

    function step() {
      for (let y = 0; y < rows; y++) {
        const up = ((y - 1 + rows) % rows) * cols;
        const mid = y * cols;
        const down = ((y + 1) % rows) * cols;
        for (let x = 0; x < cols; x++) {
          const l = (x - 1 + cols) % cols;
          const r = (x + 1) % cols;
          const n =
            grid[up + l] +
            grid[up + x] +
            grid[up + r] +
            grid[mid + l] +
            grid[mid + r] +
            grid[down + l] +
            grid[down + x] +
            grid[down + r];
          const alive = grid[mid + x];
          next[mid + x] = n === 3 || (alive && n === 2) ? 1 : 0;
        }
      }
      [grid, next] = [next, grid];
      keepAlive();
    }

    // Life tends to settle into still lifes and blinkers. When the last few
    // generations repeat, drop a random patch somewhere to stir it up.
    function keepAlive() {
      let hash = 0;
      for (let i = 0; i < grid.length; i++)
        if (grid[i]) hash = (hash * 31 + i) | 0;
      stuckSteps = history.includes(hash) ? stuckSteps + 1 : 0;
      history.push(hash);
      if (history.length > 4) history.shift();

      if (stuckSteps > 10) {
        const size = Math.max(6, Math.round(Math.min(cols, rows) / 4));
        const x0 = Math.floor(Math.random() * cols);
        const y0 = Math.floor(Math.random() * rows);
        for (let y = 0; y < size; y++)
          for (let x = 0; x < size; x++)
            grid[((y0 + y) % rows) * cols + ((x0 + x) % cols)] =
              Math.random() < 0.4 ? 1 : 0;
        stuckSteps = 0;
      }
    }

    const hex = (c: string) =>
      [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const dead = hex(DEAD_COLOR);
    const alive = hex(ALIVE_COLOR);
    const smooth = (t: number) => t * t * (3 - 2 * t); // ease in-out

    function drawCell(i: number) {
      const t = smooth(shade[i]);
      const [r, g, b] = dead.map((d, k) => Math.round(d + (alive[k] - d) * t));
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect((i % cols) * cell, Math.floor(i / cols) * cell, cell, cell);
    }

    function drawAll() {
      ctx.fillStyle = DEAD_COLOR;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < grid.length; i++) drawCell(i);
    }

    const random = ([min, max]: [number, number]) =>
      min + Math.random() * (max - min);

    // Move every fading cell a bit toward its target and redraw only those.
    // The canvas keeps everything else from the previous frame.
    function fade(dt: number) {
      for (let i = 0; i < grid.length; i++) {
        const target = grid[i];
        if (goal[i] !== target) {
          // State changed: roll this cell's own delay and speed.
          goal[i] = target;
          wait[i] = random(FADE_DELAY_MS);
          rate[i] = 1 / Math.max(1, random(FADE_MS));
        }
        if (shade[i] === target) continue;
        if (wait[i] > 0) {
          wait[i] -= dt;
          continue;
        }
        const amount = dt * rate[i];
        shade[i] = target
          ? Math.min(1, shade[i] + amount)
          : Math.max(0, shade[i] - amount);
        drawCell(i);
      }
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    let frame = 0;
    let lastStep = performance.now();
    let lastFrame = lastStep;
    function loop(now: number) {
      if (now - lastStep >= STEP_MS) {
        lastStep = now;
        step();
      }
      // Cap dt so a backgrounded tab doesn't jump on return.
      fade(Math.min(now - lastFrame, 100));
      lastFrame = now;
      frame = requestAnimationFrame(loop);
    }
    if (reducedMotion) {
      shade.set(grid); // no fading: show the first generation as-is
      drawAll();
    } else {
      frame = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  });
</script>

<!-- The backdrop stops the blurred edges from fading into the page's white. -->
<div
  class="pointer-events-none fixed inset-0"
  style:background={DEAD_COLOR}
  aria-hidden="true"
>
  <div bind:this={layers} class="absolute inset-0">
    <canvas bind:this={canvas} class="absolute inset-0 h-full w-full"></canvas>
    {#if SHOW_GRID}
      <canvas bind:this={gridCanvas} class="absolute inset-0 h-full w-full"
      ></canvas>
    {/if}
  </div>
</div>

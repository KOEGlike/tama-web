<!--
  Full-screen Conway's Game of Life background: light cells on black, softly
  blurred, seen through a fish-eye lens, with an optional grid. Sizes scale
  with the screen (see constants).
  Put it before the 3D canvas in the page; it sits behind everything and
  doesn't catch the mouse, but the cursor leaves a trail of live cells
  (CURSOR_TRAIL).

  The simulation and fades run on the CPU; a WebGL shader draws the cells and
  grid through the lens, so only two bytes per cell are uploaded per frame.
  The result is blurry, so it's drawn and blurred at a low resolution
  (PIXELS_PER_CELL) and the browser stretches it over the screen. A CSS blur
  looks the same, but has to blur every pixel of the screen: very slow on
  weak devices.
-->
<script lang="ts">
  // ---- Tweak me -------------------------------------------------------------
  /** Cell size as a fraction of the screen's SHORTER side (at the centre).
   *  0.025 → 40 cells across a phone's width or a laptop's height. */
  const CELL_TO_SCREEN_RATIO = 0.025;
  /** Fish-eye lens. Positive stretches the edges (cells grow toward the
   *  corners), negative squeezes them (classic barrel), 0 = flat.
   *  At 0.6 the corners are magnified ~1.6×. */
  const FISHEYE_STRENGTH = 0.4;
  /** Draw grid lines between the cells (blurred and lensed with them). */
  const SHOW_GRID = true;
  /** Grid line thickness as a fraction of the cell size (at least 1 device pixel). */
  const DIVIDER_TO_CELL_RATIO = 0.06;
  /** Blur radius as a fraction of the cell size (0 = sharp). */
  const BLUR_TO_CELL_RATIO = 1.05;
  /** Drawing resolution: canvas pixels per cell (at the centre). The blur hides
   *  the low resolution; use more if you lower BLUR_TO_CELL_RATIO a lot. */
  const PIXELS_PER_CELL = 6;
  /** Milliseconds per generation. */
  const STEP_MS = 3000;
  /** Every time a cell changes, it picks a random fade duration in this
   *  range (ms) ... */
  const FADE_MS: [number, number] = [150, 1000];
  /** ... and waits a random delay in this range (ms) before it starts, so
   *  cells don't all change at once. Keep delay + duration ≤ STEP_MS for
   *  each generation to settle; longer gives a dreamier, trailing look. */
  const FADE_DELAY_MS: [number, number] = [0, 250];
  /** Scrolling speeds the whole simulation up (generations and fades):
   *  extra speed per screen-height scrolled per second ... */
  const SCROLL_SPEEDUP = 6;
  /** ... up to this many times normal speed ... */
  const MAX_SPEEDUP = 12;
  /** ... and back to normal this quickly after scrolling stops (per second;
   *  higher = sooner). */
  const SPEEDUP_DECAY = 3;
  /** Share of cells alive when seeding. */
  const SEED_DENSITY = 0.15;
  /** Moving the cursor brings the cells under it to life (they then follow
   *  the rules like any other cell). */
  const CURSOR_TRAIL = true;
  /** How long (ms) a trail cell takes to light up: short, so it keeps up
   *  with the cursor. */
  const TRAIL_FADE_MS = 120;

  /** Hex colours (#rrggbb): cells blend between these while fading. Each
   *  cell picks one of the two alive colours when it's born.
   *  Blue palette (swap these in to use it):
   *    ALIVE_COLOR = "#324d79", ALIVE_COLOR_2 = "#6a89bd", DEAD_COLOR = "#08254c" */

  // const ALIVE_COLOR = "#324d79";
  // const ALIVE_COLOR_2 = "#6a89bd";
  // /** Share of newborn cells that get ALIVE_COLOR_2 (0 … 1). */
  // const ALIVE_COLOR_2_SHARE = 0.5;
  // const DEAD_COLOR = "#08254c";

  const ALIVE_COLOR = "#262626";
  const ALIVE_COLOR_2 = "#262626";
  /** Share of newborn cells that get ALIVE_COLOR_2 (0 … 1). */
  const ALIVE_COLOR_2_SHARE = 0.5;
  const DEAD_COLOR = "#000000";

  /** Grid line colour (opaque: lines look the same over live and dead cells). */
  const GRID_COLOR = "#858585";
  // ---------------------------------------------------------------------------

  const VERTEX = `#version 300 es
    in vec2 a_pos;
    void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

  const FRAGMENT = `#version 300 es
    precision highp float;
    uniform sampler2D u_shade; // cols × rows: r = shade 0..1, g = 1 for the 2nd colour
    uniform vec2 u_res;        // canvas size, canvas px
    uniform float u_cell;      // cell size at the centre, canvas px
    uniform float u_line;      // grid line width, in cells (0 = no grid)
    uniform float u_strength;  // fish-eye strength
    uniform vec3 u_dead, u_alive, u_alive2, u_grid;
    out vec4 o;

    // How much of a pixel (centre x, width w, in cells) the grid lines cover:
    // they're thinner than a pixel, so testing only its centre would miss them.
    vec2 linesUpTo(vec2 x) { return floor(x) * u_line + min(fract(x), u_line); }
    vec2 covered(vec2 x, vec2 w) {
      return clamp((linesUpTo(x + w * 0.5) - linesUpTo(x - w * 0.5)) / w, 0.0, 1.0);
    }

    void main() {
      vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y); // top-left origin
      vec2 centre = u_res * 0.5;
      vec2 p = px - centre;
      float r = length(p) / length(centre); // 0 at the centre, 1 in the corners
      // Fish-eye: sample closer to the centre the further out we are, which
      // magnifies (stretches) the edges. Negative strength does the opposite.
      vec2 src = centre + p / max(0.05, 1.0 + u_strength * r * r);

      vec2 cellPos = src / u_cell;
      ivec2 size = textureSize(u_shade, 0);
      ivec2 idx = ivec2(mod(floor(cellPos), vec2(size))); // board wraps around
      vec2 cell = texelFetch(u_shade, idx, 0).rg;
      float s = cell.r * cell.r * (3.0 - 2.0 * cell.r); // ease in-out
      vec3 colour = mix(u_dead, mix(u_alive, u_alive2, cell.g), s);

      if (u_line > 0.0) {
        vec2 c = covered(cellPos, max(fwidth(cellPos), vec2(1e-4)));
        colour = mix(colour, u_grid, 1.0 - (1.0 - c.x) * (1.0 - c.y));
      }
      o = vec4(colour, 1.0);
    }`;

  // Gaussian blur in one direction; run once sideways and once up / down.
  // Outside the picture counts as the dead colour, so the edges fade into it.
  const BLUR_FRAGMENT = `#version 300 es
    precision highp float;
    uniform sampler2D u_image;
    uniform vec2 u_dir;    // one pixel along the blur, in texture coordinates
    uniform float u_sigma; // blur radius, canvas px
    uniform vec3 u_dead;
    out vec4 o;

    vec3 at(vec2 uv) {
      vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
      return mix(u_dead, texture(u_image, uv).rgb, inside.x * inside.y);
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / vec2(textureSize(u_image, 0));
      vec3 sum = at(uv);
      float total = 1.0;
      int reach = int(ceil(u_sigma * 3.0));
      for (int i = 1; i <= reach; i++) {
        float w = exp(-0.5 * float(i * i) / (u_sigma * u_sigma));
        sum += w * (at(uv + u_dir * float(i)) + at(uv - u_dir * float(i)));
        total += 2.0 * w;
      }
      o = vec4(sum / total, 1.0);
    }`;

  let canvas: HTMLCanvasElement;

  $effect(() => {
    const gl = canvas.getContext("webgl2", { antialias: false });
    if (!gl) return; // very old browser: plain black background
    const reducedMotion = matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    // ---- WebGL setup ----
    function shader(type: number, src: string) {
      const s = gl!.createShader(type)!;
      gl!.shaderSource(s, src);
      gl!.compileShader(s);
      if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS))
        console.error(gl!.getShaderInfoLog(s));
      return s;
    }
    function link(fragment: string) {
      const p = gl!.createProgram()!;
      gl!.attachShader(p, shader(gl!.VERTEX_SHADER, VERTEX));
      gl!.attachShader(p, shader(gl!.FRAGMENT_SHADER, fragment));
      gl!.bindAttribLocation(p, 0, "a_pos");
      gl!.linkProgram(p);
      return p;
    }
    const program = link(FRAGMENT);
    const blurProgram = link(BLUR_FRAGMENT);

    // One triangle that covers the whole screen.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    function texture() {
      const t = gl!.createTexture();
      gl!.bindTexture(gl!.TEXTURE_2D, t);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.NEAREST);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.NEAREST);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      return t;
    }
    const cells = texture(); // the simulation, a texel per cell
    // Pictures between the passes: sharp, then blurred sideways.
    const passes = [0, 1].map(() => ({
      image: texture(),
      target: gl.createFramebuffer(),
    }));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const blurUniform = (name: string) =>
      gl.getUniformLocation(blurProgram, name);
    const uDir = blurUniform("u_dir");
    const hex = (c: string) =>
      [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    gl.useProgram(blurProgram);
    gl.uniform3fv(blurUniform("u_dead"), hex(DEAD_COLOR));
    gl.uniform1i(blurUniform("u_image"), 0);
    // At least a hair, so 0 (sharp) doesn't divide by zero.
    gl.uniform1f(
      blurUniform("u_sigma"),
      Math.max(0.01, BLUR_TO_CELL_RATIO * PIXELS_PER_CELL),
    );
    gl.useProgram(program);
    gl.uniform3fv(uniform("u_dead"), hex(DEAD_COLOR));
    gl.uniform3fv(uniform("u_alive"), hex(ALIVE_COLOR));
    gl.uniform3fv(uniform("u_alive2"), hex(ALIVE_COLOR_2));
    gl.uniform3fv(uniform("u_grid"), hex(GRID_COLOR));
    gl.uniform1f(uniform("u_strength"), FISHEYE_STRENGTH);
    gl.uniform1i(uniform("u_shade"), 0);

    // ---- Simulation state ----
    let cols = 0;
    let rows = 0;
    const cellPx = PIXELS_PER_CELL; // cell size at the centre, canvas px (as u_cell)
    let grid = new Uint8Array(0);
    let next = new Uint8Array(0);
    let shade = new Float32Array(0); // 0 = dead colour … 1 = alive colour, eases toward grid
    let goal = new Uint8Array(0); // the state the current fade timing was rolled for
    let wait = new Float32Array(0); // ms left before the fade starts
    let rate = new Float32Array(0); // shade change per ms
    let tint = new Uint8Array(0); // 1 = this cell uses ALIVE_COLOR_2 (picked at birth)
    let bytes = new Uint8Array(0); // shade + tint as 0..255 pairs, uploaded to the texture
    const history: number[] = []; // fingerprints of recent generations
    let stuckSteps = 0;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (w === 0 || h === 0) return;

      // Sizes in device pixels: what they look like on the screen.
      const cell = Math.max(
        3,
        Math.round(Math.min(w, h) * CELL_TO_SCREEN_RATIO),
      );
      const line = SHOW_GRID
        ? Math.max(1, Math.round(cell * DIVIDER_TO_CELL_RATIO))
        : 0;

      // The canvas itself is smaller: PIXELS_PER_CELL for each cell.
      canvas.width = Math.max(1, Math.round((w / cell) * cellPx));
      canvas.height = Math.max(1, Math.round((h / cell) * cellPx));
      gl!.viewport(0, 0, canvas.width, canvas.height);
      for (const { image, target } of passes) {
        gl!.bindTexture(gl!.TEXTURE_2D, image);
        gl!.texImage2D(
          gl!.TEXTURE_2D,
          0,
          gl!.RGBA8,
          canvas.width,
          canvas.height,
          0,
          gl!.RGBA,
          gl!.UNSIGNED_BYTE,
          null,
        );
        gl!.bindFramebuffer(gl!.FRAMEBUFFER, target);
        gl!.framebufferTexture2D(
          gl!.FRAMEBUFFER,
          gl!.COLOR_ATTACHMENT0,
          gl!.TEXTURE_2D,
          image,
          0,
        );
      }
      gl!.useProgram(program);
      gl!.uniform2f(uniform("u_res"), canvas.width, canvas.height);
      gl!.uniform1f(uniform("u_cell"), cellPx);
      gl!.uniform1f(uniform("u_line"), line / cell);
      const blur = `${((cell / dpr) * BLUR_TO_CELL_RATIO).toFixed(2)}px`;
      // The page's panels blur what's behind them by the same amount (.glass).
      document.documentElement.style.setProperty("--life-blur", blur);

      const newCols = Math.ceil(w / cell);
      const newRows = Math.ceil(h / cell);
      const old = grid;
      const oldCols = cols;
      const oldRows = rows;
      const oldShade = shade;
      const oldGoal = goal;
      const oldTint = tint;
      cols = newCols;
      rows = newRows;
      grid = new Uint8Array(cols * rows);
      next = new Uint8Array(cols * rows);
      shade = new Float32Array(cols * rows);
      goal = new Uint8Array(cols * rows);
      wait = new Float32Array(cols * rows);
      rate = new Float32Array(cols * rows).fill(1);
      tint = new Uint8Array(cols * rows);
      for (let i = 0; i < tint.length; i++) tint[i] = pickTint();
      bytes = new Uint8Array(cols * rows * 2);

      if (old.length === 0) {
        seed(0, 0, cols, rows);
      } else {
        // Keep what overlaps, seed the newly exposed area.
        for (let y = 0; y < Math.min(rows, oldRows); y++)
          for (let x = 0; x < Math.min(cols, oldCols); x++) {
            grid[y * cols + x] = old[y * oldCols + x];
            shade[y * cols + x] = oldShade[y * oldCols + x];
            goal[y * cols + x] = oldGoal[y * oldCols + x];
            tint[y * cols + x] = oldTint[y * oldCols + x];
          }
        if (cols > oldCols) seed(oldCols, 0, cols, rows);
        if (rows > oldRows) seed(0, oldRows, cols, rows);
      }
      render();
    }

    const pickTint = () => (Math.random() < ALIVE_COLOR_2_SHARE ? 1 : 0);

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

    function render() {
      for (let i = 0; i < shade.length; i++) {
        bytes[i * 2] = Math.round(shade[i] * 255);
        bytes[i * 2 + 1] = tint[i] * 255;
      }
      gl!.bindTexture(gl!.TEXTURE_2D, cells);
      gl!.texImage2D(
        gl!.TEXTURE_2D,
        0,
        gl!.RG8,
        cols,
        rows,
        0,
        gl!.RG,
        gl!.UNSIGNED_BYTE,
        bytes,
      );
      // Cells and grid → blurred sideways → blurred up / down, on the canvas.
      const [sharp, sideways] = passes;
      gl!.useProgram(program);
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, sharp.target);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);

      gl!.useProgram(blurProgram);
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, sideways.target);
      gl!.bindTexture(gl!.TEXTURE_2D, sharp.image);
      gl!.uniform2f(uDir, 1 / canvas.width, 0);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);

      gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
      gl!.bindTexture(gl!.TEXTURE_2D, sideways.image);
      gl!.uniform2f(uDir, 0, 1 / canvas.height);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    }

    const random = ([min, max]: [number, number]) =>
      min + Math.random() * (max - min);

    // Move every fading cell a bit toward its target. Returns whether
    // anything changed, so idle frames skip the upload and draw.
    function fade(dt: number) {
      let changed = false;
      for (let i = 0; i < grid.length; i++) {
        const target = grid[i];
        if (goal[i] !== target) {
          // State changed: roll this cell's own delay and speed.
          goal[i] = target;
          if (target) tint[i] = pickTint(); // newborn: pick its colour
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
        changed = true;
      }
      return changed;
    }

    // ---- Cursor trail ----
    // The cell under a point on the canvas (canvas px), through the same fish-eye
    // as the shader, so the trail lands right under the cursor.
    function cellAt(x: number, y: number) {
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const px = x - cx;
      const py = y - cy;
      const r2 = (px * px + py * py) / (cx * cx + cy * cy);
      const lens = Math.max(0.05, 1 + FISHEYE_STRENGTH * r2);
      const mod = (n: number, m: number) => ((n % m) + m) % m; // board wraps
      const col = mod(Math.floor((cx + px / lens) / cellPx), cols);
      const row = mod(Math.floor((cy + py / lens) / cellPx), rows);
      return row * cols + col;
    }

    function bringToLife(i: number) {
      if (grid[i]) return;
      grid[i] = 1;
      goal[i] = 1; // so fade() doesn't roll its usual delay and duration
      tint[i] = pickTint();
      wait[i] = 0;
      rate[i] = 1 / TRAIL_FADE_MS;
    }

    // Light every cell between the last pointer position and this one, so a
    // fast swipe leaves an unbroken line.
    let last: [number, number] | null = null;
    function onpointermove(e: PointerEvent) {
      if (cols === 0) return;
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      const [x0, y0] = last ?? [x, y];
      const samples = Math.max(
        1,
        Math.ceil(Math.hypot(x - x0, y - y0) / (cellPx / 2)),
      );
      for (let s = 1; s <= samples; s++) {
        const t = s / samples;
        bringToLife(cellAt(x0 + (x - x0) * t, y0 + (y - y0) * t));
      }
      last = [x, y];
    }
    // Left the window: don't draw a line to wherever it comes back in.
    function onpointerout(e: PointerEvent) {
      if (!e.relatedTarget) last = null;
    }
    if (CURSOR_TRAIL && !reducedMotion) {
      window.addEventListener("pointermove", onpointermove);
      document.addEventListener("pointerout", onpointerout);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    let frame = 0;
    let lastFrame = performance.now();
    let simTime = 0; // ms of simulation time: runs faster while scrolling
    let lastStep = 0;
    let speed = 1;
    let lastScroll = window.scrollY;
    function loop(now: number) {
      // Cap dt so a backgrounded tab doesn't jump on return.
      const dt = Math.min(now - lastFrame, 100);
      lastFrame = now;

      // Scroll speed in screen heights per second → target speed-up.
      const scrolled =
        Math.abs(window.scrollY - lastScroll) / window.innerHeight;
      lastScroll = window.scrollY;
      const scrollRate = dt > 0 ? scrolled / (dt / 1000) : 0;
      const target = Math.min(MAX_SPEEDUP, 1 + scrollRate * SCROLL_SPEEDUP);
      // Speed up at once, ease back down.
      speed =
        target > speed
          ? target
          : target + (speed - target) * Math.exp((-SPEEDUP_DECAY * dt) / 1000);

      const simDt = dt * speed;
      simTime += simDt;
      if (simTime - lastStep >= STEP_MS) {
        lastStep = simTime;
        step();
      }
      if (fade(simDt)) render();
      frame = requestAnimationFrame(loop);
    }
    if (reducedMotion) {
      shade.set(grid); // no fading: show the first generation as-is
      render();
    } else {
      frame = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.documentElement.style.removeProperty("--life-blur");
      window.removeEventListener("pointermove", onpointermove);
      document.removeEventListener("pointerout", onpointerout);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  });
</script>

<!-- The backdrop shows until the first frame is drawn (and without WebGL). -->
<div
  class="pointer-events-none fixed inset-0"
  style:background={DEAD_COLOR}
  aria-hidden="true"
>
  <canvas bind:this={canvas} class="h-full w-full"></canvas>
</div>

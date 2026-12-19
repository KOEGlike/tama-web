/**
 * Whether the landing page's 3D model has loaded and been placed. The
 * loading screen (LoadingScreen.svelte) shows, and the page stays hidden,
 * until `done`.
 */
export const loading = $state({ done: false });

/** Called by ScrollCamera once the model is loaded and its stops measured.
 *  Waits two more frames, so the model has been drawn (the first draw
 *  compiles the shaders, which can stall) before the page fades in. */
export function modelReady() {
  if (loading.done) return;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => (loading.done = true)),
  );
}

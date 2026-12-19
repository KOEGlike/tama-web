<!--
  "On this page": the page's headings, following the reading position (as
  in hackxpansion's docs). Headings already read are white, the one being
  read is the accent colour and underlined, the ones still ahead are at 80 %
  opacity.
  A glass box, sticky beside the page (wide screens only).
-->
<script lang="ts">
  import type { Heading } from "./docs";
  import { READ_LINE } from "./progress";

  let { headings }: { headings: Heading[] } = $props();

  const shown = $derived(headings.filter((h) => h.level <= 3));
  const firstLevel = $derived(Math.min(...shown.map((h) => h.level)));
  /** The heading being read (index in `shown`). */
  let active = $state(0);

  let box: HTMLElement | undefined = $state();
  const links: HTMLElement[] = $state([]);

  // Follow the scroll position; at the very bottom, the last heading.
  $effect(() => {
    const elements = shown.map((h) => document.getElementById(h.id));
    function update() {
      const page = document.documentElement;
      if (page.scrollHeight - window.scrollY - window.innerHeight < 2) {
        active = elements.length - 1;
        return;
      }
      let current = 0;
      elements.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top <= READ_LINE) current = i;
      });
      active = current;
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  });

  // Keep the active heading in view when the list is taller than the box.
  $effect(() => {
    const link = links[active];
    if (!box || !link) return;
    const top = link.offsetTop - box.clientHeight / 2;
    box.scrollTo({ top, behavior: "smooth" });
  });
</script>

{#if shown.length > 0}
  <aside
    bind:this={box}
    class="glass sticky top-32 hidden max-h-[calc(100vh-10rem)] self-start overflow-y-auto rounded-3xl p-5 xl:block"
    aria-label="On this page"
  >
    <p class="mb-3 text-xl text-neutral-400">
      On this page {active + 1}/{shown.length}
    </p>
    <ol class="flex flex-col gap-1.5 text-xl leading-tight">
      {#each shown as heading, i (heading.id)}
        <li style:padding-left="{heading.level - firstLevel}rem">
          <a
            bind:this={links[i]}
            href="#{heading.id}"
            class="block transition-colors hover:text-accent {i < active
              ? 'text-white'
              : i === active
                ? 'text-accent underline decoration-accent decoration-2 underline-offset-4'
                : 'text-white/80'}"
            aria-current={i === active ? "location" : undefined}
          >
            {heading.text}
          </a>
        </li>
      {/each}
    </ol>
  </aside>
{/if}

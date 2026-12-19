<!--
  A docs page (ported from hackxpansion's docs): the pages on the left, the
  page itself in the middle, its headings ("On this page") on the right.
  Same background, top bar and glass panels as the landing page. Narrow
  screens get the page list above the page and no heading list.
-->
<script lang="ts">
  import "highlight.js/styles/github-dark.css";
  import { afterNavigate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import GameOfLife from "../../GameOfLife.svelte";
  import TopBar from "../../TopBar.svelte";
  import DocsToc from "../DocsToc.svelte";
  import { DOCS, type DocPage } from "../docs";
  import { restoreSpot, trackSpot } from "../progress";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  let article: HTMLElement | undefined = $state();

  // Remember where the reader is on each page (progress.ts) ...
  $effect(() => {
    if (article) return trackSpot(data.path, article);
  });
  // ... and take them back there when they open it again; not when a link
  // goes to a heading (#...) or Back / Forward restores the position.
  let stopRestoring = () => {};
  afterNavigate((navigation) => {
    stopRestoring();
    if (!article || navigation.type === "popstate" || location.hash) return;
    stopRestoring = restoreSpot(data.path, article);
  });

  const href = (page: DocPage) =>
    page.path ? resolve(`docs/${page.path}`) : resolve("docs");
</script>

<svelte:head>
  <title>{data.title} · Tamagotchi docs</title>
</svelte:head>

{#snippet pageLink(page: DocPage)}
  {const current = $derived(page.path === data.path)}
  <a
    href={href(page)}
    class="block leading-tight underline decoration-accent decoration-2 underline-offset-4 transition-colors hover:text-accent {current
      ? 'text-accent'
      : 'text-white'}"
    aria-current={current ? "page" : undefined}
  >
    {page.title}
  </a>
{/snippet}

<GameOfLife />
<TopBar groups={[[{ label: "Home", href: resolve("/") }]]} />

<div class="relative z-10 text-white">
  <div
    class="mx-auto grid max-w-[100rem] gap-6 px-4 pt-24 pb-16 md:px-6 md:pt-32 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_17rem] xl:gap-10"
  >
    <aside
      class="glass self-start rounded-3xl p-5 lg:sticky lg:top-32 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto"
    >
      <nav aria-label="Docs">
        <ul class="flex flex-col gap-3 text-2xl">
          {#each DOCS as item (item.title)}
            <li>
              {#if "children" in item}
                <span class="block leading-tight text-neutral-400">
                  {item.title}
                </span>
                <ul
                  class="mt-3 ml-1 flex flex-col gap-3 border-l-2 border-white/30 pl-4"
                >
                  {#each item.children as child (child.path)}
                    <li>{@render pageLink(child)}</li>
                  {/each}
                </ul>
              {:else}
                {@render pageLink(item)}
              {/if}
            </li>
          {/each}
        </ul>
      </nav>
    </aside>

    <article
      bind:this={article}
      class="docs prose prose-xl mx-auto w-full max-w-4xl min-w-0 prose-invert md:prose-2xl"
    >
      <!-- The docs' own markdown, rendered at build time (markdown.server.ts). -->
      {@html data.html}
    </article>

    <DocsToc headings={data.headings} />
  </div>
</div>

<style>
  .docs {
    /* Long words (URLs, identifiers) wrap instead of widening the page on
       narrow screens. */
    overflow-wrap: break-word;
    --tw-prose-body: var(--color-neutral-200);
    --tw-prose-links: var(--color-accent);
    --tw-prose-quote-borders: var(--color-accent);
  }
  /* Anchor jumps stop below the top bar. */
  .docs :global(:is(h1, h2, h3, h4, h5, h6)) {
    scroll-margin-top: 8rem;
  }
  .docs :global(a) {
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }
  .docs :global(img) {
    border-radius: 1rem;
  }
  .docs :global(:not(pre) > code) {
    border-radius: 0.375rem;
    background: rgb(255 255 255 / 0.12);
    padding: 0.1em 0.35em;
    font-weight: 400;
    /* e.g. SSD1306_SWITCHCAPVCC: break anywhere rather than overflow. */
    overflow-wrap: anywhere;
  }
  .docs :global(:not(pre) > code)::before,
  .docs :global(:not(pre) > code)::after {
    content: none;
  }
  .docs :global(pre) {
    border: 2px solid white;
    border-radius: 1rem;
    background: rgb(0 0 0 / 0.6);
    font-size: 0.7em;
  }
  .docs :global(pre.highlighted-code > code.hljs) {
    background: transparent;
    padding: 0;
  }
  /* The guides' fold-outs ("What is Arduino IDE?"): glass boxes. */
  .docs :global(details) {
    margin-block: 1em;
    border: 2px solid white;
    border-radius: 1rem;
    background: rgb(0 0 0 / 0.3);
    padding: 0.5em 1em;
  }
  .docs :global(summary) {
    cursor: pointer;
    color: white;
  }
  .docs :global(details[open] summary) {
    color: var(--color-accent);
  }
</style>

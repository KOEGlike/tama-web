<!--
  The page footer (after the FAQ): about Hack Club on the left, link
  columns and the credits on the right; stacked on narrow screens.
-->
<script lang="ts">
  const COLUMNS = [
    {
      title: "community",
      links: [
        ["join our slack", "https://slack.hackclub.com/"],
        ["community events", "https://events.hackclub.com/"],
        ["workshops", "https://workshops.hackclub.com/"],
        ["bounty", "https://forms.hackclub.com/bounty"],
        ["code of conduct", "https://hackclub.com/conduct/"],
      ],
    },
    {
      title: "hack club",
      links: [
        ["philosophy", "https://hackclub.com/philosophy/"],
        ["our team & board", "https://hackclub.com/team/"],
        ["branding", "https://hackclub.com/brand/"],
        ["donate", "https://hackclub.com/philanthropy/"],
        ["privacy and terms", "https://hackclub.com/privacy-and-terms"],
      ],
    },
  ];

  // Links inside the paragraphs: underlined, so they read as links in text.
  const inline =
    "text-white underline decoration-accent decoration-2 underline-offset-4 transition-colors hover:text-accent";
</script>

<footer class="pointer-events-auto snap-end px-4 pb-4 md:px-6 md:pb-6">
  <div
    class="glass grid gap-10 rounded-3xl px-6 py-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-16 md:px-12 md:py-10"
  >
    <div class="max-w-[70ch]">
      <h2 class="text-4xl md:text-5xl">
        a project by <a href="https://hackclub.com/" class={inline}>hack club</a>
      </h2>
      <p class="mt-4 text-xl text-neutral-300 md:text-2xl">
        hack club is a 501(c)(3) nonprofit and network of 100k+ technical high
        schoolers. we believe you learn best by building, so we're creating
        community and providing grants so you can make awesome projects. in the
        past few years, we've
        <a href="https://www.youtube.com/watch?v=ufMUJ9D1fi8" class={inline}
          >sent 30 teen hackers hiking the pacific crest trail</a
        >,
        <a href="https://www.youtube.com/watch?v=8iM1W8kXrQA" class={inline}
          >hosted a hackathon for the worst ideas</a
        >, and
        <a href="https://www.youtube.com/watch?v=kaEFv7e49mo" class={inline}
          >ran the largest teen hardware hackathon at github hq</a
        >.
      </p>
      <p class="mt-4 text-xl text-neutral-300 md:text-2xl">
        read about hack club in
        <a
          href="https://www.wsj.com/articles/teen-hackers-try-to-convince-parents-they-are-up-to-good-11569922200"
          class={inline}>the wall street journal</a
        >,
        <a
          href="https://www.cbsnews.com/sanfrancisco/news/hack-club-hosts-teen-coders-san-francisco/"
          class={inline}>cbs news</a
        >, and
        <a
          href="https://www.nasa.gov/learning-resources/space-out-this-summer-with-variety-of-nasa-stem-activities/"
          class={inline}>nasa.gov</a
        >, or watch us
        <a
          href="https://www.youtube.com/live/UbfAhFxDomE?si=5DiK1_hGqKrB_r50&t=7033"
          class={inline}>on stage with amd ceo lisa su at ces</a
        >.
      </p>
    </div>

    <div class="flex flex-col justify-between gap-10">
      <nav aria-label="Footer" class="grid grid-cols-2 gap-8">
        {#each COLUMNS as column}
          <div>
            <h3 class="text-2xl text-accent md:text-3xl">{column.title}</h3>
            <ul class="mt-3 flex flex-col gap-1 text-xl md:text-2xl">
              {#each column.links as [label, href]}
                <li>
                  <a {href} class="transition-colors hover:text-accent"
                    >{label}</a
                  >
                </li>
              {/each}
            </ul>
          </div>
        {/each}
      </nav>
      <p class="text-xl text-neutral-400 md:text-2xl">
        made with &lt;3 by
        <a href="https://github.com/TaniWanKenobi/" class={inline}>tanishq</a>
        and
        <a href="https://koeg.dev" class={inline}>koeg</a>
      </p>
    </div>
  </div>
</footer>

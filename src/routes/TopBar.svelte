<!--
  The Hack Club flag (top left) and the top bar (top right): a glass pill
  per group of links, side by side.
-->
<script module lang="ts">
  export type NavLink = {
    label: string;
    href: string;
    /** Highlighted in the accent colour. */
    current?: boolean;
  };
</script>

<script lang="ts">
  import logo from "#lib/assets/logo.svg";

  let { groups }: { groups: NavLink[][] } = $props();
</script>

<header>
  <a
    href="https://hackclub.com"
    class="fixed top-4 left-4 z-30 md:top-6 md:left-6"
  >
    <img src={logo} alt="Hack Club" class="w-16 md:w-32" />
  </a>
  <nav
    aria-label="Site"
    class="fixed top-4 right-4 z-30 flex gap-2 md:top-6 md:right-6 md:gap-3"
  >
    {#each groups as links}
      <ul
        class="glass flex gap-3 rounded-full px-4 text-xl md:gap-5 md:px-5 md:text-2xl"
      >
        {#each links as link}
          <li>
            <a
              href={link.href}
              class="block py-1 transition-colors hover:text-accent {link.current
                ? 'text-accent'
                : 'text-white'}"
              aria-current={link.current ? "location" : undefined}
            >
              {link.label}
            </a>
          </li>
        {/each}
      </ul>
    {/each}
  </nav>
</header>

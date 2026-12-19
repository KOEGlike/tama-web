/**
 * Markdown to HTML for the docs (ported from Hack Club's hackxpansion site:
 * marked + highlight.js). Runs only when the site is built (a `.server`
 * module), so neither library ships to the browser. The docs are this
 * repo's own files, so their HTML (e.g. <details>) is kept as written.
 */
import { resolve } from "$app/paths";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import cpp from "highlight.js/lib/languages/cpp";
import ini from "highlight.js/lib/languages/ini";
import json from "highlight.js/lib/languages/json";
import { Marked } from "marked";
import type { Heading } from "./docs";

hljs.registerLanguage("bash", bash);
hljs.registerLanguage("cpp", cpp);
hljs.registerLanguage("ini", ini);
hljs.registerLanguage("json", json);
hljs.registerAliases(["c", "arduino", "ino"], { languageName: "cpp" });
hljs.registerAliases(["sh", "shell"], { languageName: "bash" });

/** A heading's id: its text in lowercase, words joined by dashes (as
 *  GitHub does, so the guides' own "#installing-kicad" links work). */
function headingId(text: string) {
  return (
    text
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "section"
  );
}

/** Plain text of rendered inline HTML. */
function plainText(html: string) {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

const attr = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The page's HTML, its headings (with the ids they got) and its title
 *  (the first top-level heading). */
export function renderMarkdown(text: string) {
  const headings: Heading[] = [];
  const used = new Map<string, number>();

  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const text = plainText(inner) || "Untitled section";
        const base = headingId(text);
        const seen = used.get(base) ?? 0;
        used.set(base, seen + 1);
        const id = seen === 0 ? base : `${base}-${seen + 1}`;
        headings.push({ id, text, level: depth });
        return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
      },
      code({ text, lang }) {
        const language = lang?.trim().split(/\s+/, 1)[0]?.toLowerCase();
        if (!language || !hljs.getLanguage(language)) return false; // plain
        const code = hljs.highlight(text, { language, ignoreIllegals: true });
        return `<pre class="highlighted-code"><code class="hljs language-${language}">${code.value}</code></pre>\n`;
      },
      // Site links ("/docs/...") get the base path (GitHub Pages serves the
      // site from /<repo>); other sites open in a new tab.
      link({ href, title, tokens }) {
        const inner = this.parser.parseInline(tokens);
        const local = href.startsWith("/");
        // (resolve() takes a page's path without the leading slash; these
        // paths come from the markdown, so they aren't type-checked.)
        const url = local
          ? (resolve as (path: string) => string)(href.slice(1))
          : href;
        const extra = /^https?:/.test(href)
          ? ' target="_blank" rel="noopener noreferrer"'
          : "";
        const tip = title ? ` title="${attr(title)}"` : "";
        return `<a href="${attr(url)}"${tip}${extra}>${inner}</a>`;
      },
      image({ href, title, text }) {
        const tip = title ? ` title="${attr(title)}"` : "";
        return `<img src="${attr(href)}" alt="${attr(text)}"${tip} loading="lazy">`;
      },
    },
  });

  const html = marked.parse(text, { async: false });
  const title = headings.find((h) => h.level === 1)?.text ?? "Docs";
  return { html, headings, title };
}

import { error } from "@sveltejs/kit";
import { DOC_PAGES } from "../docs";
import { renderMarkdown } from "../markdown.server";
import type { EntryGenerator, PageServerLoad } from "./$types";

/** The markdown files, as text. */
const FILES = import.meta.glob("/src/lib/docs/**/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;

/** Every docs page is built to static HTML. */
export const entries: EntryGenerator = () =>
  DOC_PAGES.map((page) => ({ path: page.path }));

export const load: PageServerLoad = ({ params }) => {
  const path = params.path ?? "";
  const text = DOC_PAGES.some((page) => page.path === path)
    ? FILES[`/src/lib/docs/${path || "index"}.md`]
    : undefined;
  if (text === undefined) error(404, "No such docs page");
  return { path, ...renderMarkdown(text) };
};

/**
 * The docs' pages and the sidebar's order. A page's `path` is its URL under
 * /docs ("" = /docs itself) and its markdown file in src/lib/docs/ (the ""
 * page is index.md). A group without a path is only a label.
 */
export type DocPage = { title: string; path: string };
export type DocGroup = { title: string; children: DocPage[] };

export const DOCS: (DocPage | DocGroup)[] = [
  { title: "START HERE!!", path: "" },
  { title: "On Journaling", path: "journaling" },
  { title: "Submission Guidelines", path: "submission-guidelines" },
  { title: "Project Funding", path: "funding" },
  {
    title: "Guide",
    children: [
      { title: "Hardware Guide", path: "guide/hardware" },
      { title: "Firmware Guide", path: "guide/firmware" },
    ],
  },
];

/** Every page, in sidebar order. */
export const DOC_PAGES: DocPage[] = DOCS.flatMap((item) =>
  "children" in item ? item.children : [item],
);

/** A heading of a page, for the "On this page" list. */
export type Heading = { id: string; text: string; level: number };

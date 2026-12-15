/** Papers: longer working papers on the Desirable Properties, open for comment in Canopi. */

export type PaperMeta = {
  slug: string;
  /** Short series label, e.g. "Working paper 01". */
  number: string;
  title: string;
  subtitle: string;
  deck: string;
  /** Human-readable status line, e.g. "Draft for comment · December 12, 2026". */
  status: string;
  seoTitle: string;
  seoDescription: string;
  /** DP ids this paper engages most (for the index and header chips). */
  dps: string[];
  /** Optional companion PDF under /public. */
  pdfPath?: string;
  /** Paper body as Markdown (headings, paragraphs, lists, tables, links). */
  bodyMarkdown: string;
};

export const PAPERS_PATH = '/papers';

export function paperPath(slug: string): string {
  return `${PAPERS_PATH}/${slug}`;
}

/** Link that opens the paper with Canopi Discuss open, for inviting comments. */
export function paperDiscussHref(slug: string): string {
  return `${paperPath(slug)}?discuss=1`;
}

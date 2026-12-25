import submissionIndex from '@/data/submission-index.json';
import submissionCanopi from '@/data/submission-canopi.json';

/** What the on-chain pages may send to the browser about a submission: nothing else from the row goes out. */
export type PublicSubmission = {
  source_file: string;
  file_number: number;
  title: string;
  author: string;
  dp_count: number;
  canopi: CanopiLink | null;
};

export type CanopiLink = { handle: string; url: string };

/** The handles are from the live Canopi, so staging links there too. */
const CANOPI_PROFILE_BASE = 'https://app.canopi.live/p';

const HANDLES = submissionCanopi.by_source_file as Record<string, string>;

/** The submitter's public Canopi profile, when they have one and did not submit anonymously. */
export function submitterCanopi(
  sourceFile: string | null | undefined,
  author: string | null | undefined,
): CanopiLink | null {
  const handle = sourceFile ? HANDLES[sourceFile] : undefined;
  if (!handle || !author || /^anon(ymous)?$/i.test(author.trim())) return null;
  return { handle, url: `${CANOPI_PROFILE_BASE}/${encodeURIComponent(handle)}` };
}

export function publicSubmissions(): PublicSubmission[] {
  return submissionIndex.submissions.map((row) => ({
    source_file: row.source_file,
    file_number: row.file_number,
    title: row.title,
    author: row.author,
    dp_count: row.dp_count,
    canopi: submitterCanopi(row.source_file, row.author),
  }));
}

import fs from 'fs';
import path from 'path';
import {
  archiveSubmissionUrl,
  inscriptionUrl,
  submissionLink as submissionLinkFromMap,
} from '@/lib/ordinalLinks';
import { chapterPdfLink, earlierChapterPdfs, type PdfLink } from '@/lib/edition-pdfs';
import { getEditionPdfs } from '@/lib/edition-pdfs.server';

export { inscriptionUrl, archiveSubmissionUrl };

export type DpProvenanceMeta = {
  dp_number: number;
  dp: string;
  total_alignments: number;
  total_clarifications: number;
  total_extensions: number;
};

export type DpAlignment = {
  summary: string;
  submission_title: string;
  submission_overview?: string;
  submitter_name: string;
  source_file: string;
};

export type DpClarification = {
  title: string;
  clarification: string;
  why_it_matters: string;
  submission_title: string;
  submitter_name: string;
  source_file: string;
};

export type DpExtension = {
  title: string;
  extension: string;
  why_it_matters: string;
  submission_title: string;
  submitter_name: string;
  source_file: string;
};

export type DpProvenance = {
  meta: DpProvenanceMeta;
  alignments: DpAlignment[];
  clarifications: DpClarification[];
  extensions: DpExtension[];
};

type SubmissionInscriptions = {
  by_source_file: Record<string, string>;
};

type DpInscriptions = {
  by_dp_id: Record<string, string>;
  draft_only?: Record<
    string,
    {
      ml_number?: string;
      govhub_url?: string;
      local_override?: string;
      status?: string;
    }
  >;
};

const inscriptionData = loadJson<SubmissionInscriptions>('submission-inscriptions.json');
const dpInscriptionData = loadJson<DpInscriptions>('dp-inscriptions.json');

function loadJson<T>(filename: string): T | null {
  try {
    const filePath = path.join(process.cwd(), 'src/data', filename);
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

const PUBLIC_ROW_FIELDS = new Set([
  'title',
  'summary',
  'clarification',
  'extension',
  'why_it_matters',
  'submission_title',
  'submission_overview',
  'submitter_name',
  'source_file',
]);

/** Keep only the fields the pages show. */
function publicRows<T extends object>(rows: T[] | undefined): T[] {
  return (rows ?? []).map(
    (row) => Object.fromEntries(Object.entries(row).filter(([key]) => PUBLIC_ROW_FIELDS.has(key))) as T,
  );
}

export function loadDpProvenance(dpId: string): DpProvenance | null {
  const num = dpId.replace(/^DP/i, '');
  if (!/^\d+$/.test(num)) return null;
  const data = loadJson<DpProvenance>(`dp${num}.json`);
  if (!data) return null;
  return {
    ...data,
    alignments: publicRows(data.alignments),
    clarifications: publicRows(data.clarifications),
    extensions: publicRows(data.extensions),
  };
}

export function submissionInscriptionId(sourceFile: string | null | undefined): string | null {
  if (!sourceFile) return null;
  return inscriptionData?.by_source_file?.[sourceFile] ?? null;
}

export function submissionInscriptionUrl(sourceFile: string | null | undefined): string | null {
  return inscriptionUrl(submissionInscriptionId(sourceFile));
}

export function dpInscriptionUrl(dpId: string | null | undefined): string | null {
  if (!dpId) return null;
  const normalized = dpId.toUpperCase().startsWith('DP') ? dpId.toUpperCase() : `DP${dpId}`;
  const id = dpInscriptionData?.by_dp_id?.[normalized];
  return inscriptionUrl(id);
}

/** Gov Hub ML-Draft URL when a DP is draft-only (not yet inscribed). */
export function dpGovHubDraftUrl(dpId: string | null | undefined): string | null {
  if (!dpId) return null;
  const normalized = dpId.toUpperCase().startsWith('DP') ? dpId.toUpperCase() : `DP${dpId}`;
  return dpInscriptionData?.draft_only?.[normalized]?.govhub_url ?? null;
}

function dpNumberOf(dpId: string | null | undefined): number | null {
  if (!dpId) return null;
  const m = /^(?:DP)?(\d+)$/i.exec(dpId.trim());
  return m ? Number(m[1]) : null;
}

/** The chapter's PDF download: the latest published edition's file, as Gov Hub records it (docs/EDITIONS.md). */
export async function dpPdfDownload(dpId: string | null | undefined): Promise<(PdfLink & { earlier: PdfLink[] }) | null> {
  const n = dpNumberOf(dpId);
  if (n == null) return null;
  const rail = `dp${String(n).padStart(2, '0')}`;
  const state = await getEditionPdfs();
  return { ...chapterPdfLink(state, rail), earlier: earlierChapterPdfs(state, rail) };
}

export function loadAllDpInscriptions(): Record<string, string> {
  return dpInscriptionData?.by_dp_id ?? {};
}

export function submissionLink(
  sourceFile: string | null | undefined,
): { href: string; label: string; kind: 'inscription' | 'archive' } | null {
  return submissionLinkFromMap(sourceFile, inscriptionData?.by_source_file ?? {});
}

export type PciDpLink = {
  pci_id: string;
  title: string;
  relationship: 'informed' | 'aligned' | 'context';
  summary: string;
  confidence: 'high' | 'medium' | 'low';
};

export function loadPciProvenanceForDp(dpId: string): PciDpLink[] {
  const data = loadJson<{ by_dp_id: Record<string, PciDpLink[]> }>('pci-dp-provenance.json');
  if (!data?.by_dp_id) return [];
  const normalized = dpId.toUpperCase().startsWith('DP') ? dpId.toUpperCase() : `DP${dpId}`;
  return data.by_dp_id[normalized] ?? [];
}

export function loadAllDpProvenanceSummaries(): Map<string, DpProvenanceMeta> {
  const map = new Map<string, DpProvenanceMeta>();
  const dataDir = path.join(process.cwd(), 'src/data');
  let files: string[] = [];
  try {
    files = fs.readdirSync(dataDir).filter((f) => /^dp\d+\.json$/.test(f));
  } catch {
    return map;
  }

  for (const file of files) {
    const provenance = loadJson<DpProvenance>(file);
    if (!provenance?.meta) continue;
    const id = `DP${provenance.meta.dp_number}`;
    map.set(id, provenance.meta);
  }
  return map;
}

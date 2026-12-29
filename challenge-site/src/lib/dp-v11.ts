/**
 * Version 1.0 leftovers in Version 1.1 (owner, 20 Nov 2026: "Yes, co-editors decide").
 *
 * The steering sweep closed its 34 deferrals as `considered` with a note starting "Carried to Version 1.1".
 * On 20 Nov they were reopened (status `pending`, note starting "Reopened for Version 1.1") so co-editors
 * decide them through the normal flow. Gov Hub sends `version_marker`; older Gov Hub builds do not, so the
 * marker is also read from the status and the review note. Client-safe.
 *
 * A deferral made while Version 1.1 is in progress waits for Version 1.2 (`carried_v12`), and a steering member can hold
 * a proposal for any later version (owner, 29 Dec 2026), so the marker carries whatever version it names.
 */
export type VersionMarker = 'reopened_v11' | `carried_v${string}`;

export const VERSION_MARKER_LABEL = {
  reopened_v11: 'Reopened for Version 1.1',
  carried_v11: 'Carried to Version 1.1',
  carried_v12: 'Carried to Version 1.2',
} as const;

const CARRIED = /^carried_v(\d+)(\d)$/;

/** 'carried_v20' reads 'Carried to Version 2.0'. */
export function versionMarkerLabel(marker: VersionMarker): string {
  if (marker === 'reopened_v11') return VERSION_MARKER_LABEL.reopened_v11;
  const m = CARRIED.exec(marker);
  return m ? `Carried to Version ${m[1]}.${m[2]}` : 'Carried to a later version';
}

export function versionMarkerOf(p: {
  status?: string | null;
  review_note?: string | null;
  version_marker?: string | null;
}): VersionMarker | null {
  const given = String(p.version_marker || '');
  if (given === 'reopened_v11' || CARRIED.test(given)) return given as VersionMarker;
  const status = String(p.status || '').toLowerCase();
  const note = String(p.review_note || '').trimStart();
  if (status === 'pending' && note.startsWith('Reopened for Version 1.1')) return 'reopened_v11';
  const carried = status === 'considered' ? /^Carried to Version (\d+)\.(\d)(?!\d)/.exec(note) : null;
  return carried ? `carried_v${carried[1]}${carried[2]}` : null;
}

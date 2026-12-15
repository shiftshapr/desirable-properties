import SETTINGS_JSON from '@/data/process-settings.json';
import type { BallotDefinition } from '@/lib/ballots/ballot-core';
import { currentValue, quorumVotes, valueAt, type SettingId, type SettingValues, type SettingsDoc } from '@/lib/process-settings-core';

/**
 * The series' process settings (src/data/process-settings.json), read through process-settings-core. Code never types a
 * setting's value: it reads it here, so a ballot that changes a setting changes the code's behaviour (7 Dec 2026).
 */
export const PROCESS_SETTINGS = SETTINGS_JSON as unknown as SettingsDoc;

export function setting<K extends SettingId>(id: K, at?: string | Date): SettingValues[K] {
  return at == null ? currentValue(PROCESS_SETTINGS, id) : valueAt(PROCESS_SETTINGS, id, at);
}

/**
 * The rule fields of a new ballot that opens at `opensAt`, frozen from the settings in force then: its close
 * (opensAt + votingPeriodHours), approval rule and quorum for a voting body of `votingBody` people. Spread into the
 * BallotDefinition, so a later settings change never rewrites a ballot already under way.
 */
export function ballotRules(opensAt: string, votingBody: number): Pick<BallotDefinition, 'closesAt' | 'approval' | 'twoTier' | 'quorum'> {
  const hours = setting('votingPeriodHours', opensAt);
  const closesAt = new Date(Date.parse(opensAt) + hours * 3_600_000).toISOString();
  const rule = setting('approvalRule', opensAt);
  const votes = quorumVotes(setting('quorum', opensAt), votingBody);
  return {
    closesAt,
    ...(rule.rule === 'two_tier'
      ? { approval: 'two_tier' as const, twoTier: { passPercent: rule.passPercent, openPercent: rule.openPercent } }
      : { approval: 'plurality' as const }),
    ...(votes != null ? { quorum: { votes, votingBody } } : {}),
  };
}

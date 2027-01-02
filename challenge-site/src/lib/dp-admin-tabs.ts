export const DP_ADMIN_TAB_LABELS = {
  blueberries: 'Blueberries',
  'participant-edits': 'Participant edits',
  introductions: 'Introductions',
  'builder-projects': 'Builder projects',
  'north-star': 'North Star interest',
  support: 'Support',
  broadcast: 'Broadcast',
  messages: 'Site messages',
  'invite-content': 'Invite content',
  'email-invites': 'Email invites',
  'long-gap-send': 'Long-gap send',
  'event-series': 'Event series',
  sessions: 'Session phases',
  'session-plan': 'Session plan',
  site: 'Site admin',
  'loop-book': 'DP → BRC333 → Book',
  'loop-reqs': 'DP → REQ → ADR → Code',
  'style-checks': 'AI style checks',
  'anchor-check': 'Anchor check (Claude)',
} as const;

export type DpAdminTabKey = keyof typeof DP_ADMIN_TAB_LABELS;

export const DP_ADMIN_GROUPS = [
  {
    key: 'community',
    label: 'Community',
    tabs: ['blueberries', 'participant-edits', 'introductions', 'builder-projects', 'north-star'] as const satisfies readonly DpAdminTabKey[],
  },
  {
    key: 'outreach',
    label: 'Outreach',
    tabs: ['broadcast', 'messages', 'invite-content', 'email-invites', 'long-gap-send'] as const satisfies readonly DpAdminTabKey[],
  },
  {
    key: 'events',
    label: 'Events',
    tabs: ['session-plan', 'sessions', 'event-series'] as const satisfies readonly DpAdminTabKey[],
  },
  {
    key: 'loop',
    label: 'DP loop',
    tabs: ['loop-book', 'loop-reqs', 'style-checks', 'anchor-check'] as const satisfies readonly DpAdminTabKey[],
  },
  {
    key: 'ops',
    label: 'Ops',
    tabs: ['support', 'site'] as const satisfies readonly DpAdminTabKey[],
  },
] as const;

export type DpAdminGroupKey = (typeof DP_ADMIN_GROUPS)[number]['key'];

/** @deprecated Use DP_ADMIN_TAB_LABELS — kept for callers expecting { key, label }[] */
export const DP_ADMIN_TABS = (Object.entries(DP_ADMIN_TAB_LABELS) as [DpAdminTabKey, string][]).map(
  ([key, label]) => ({ key, label }),
);

export function normalizeDpAdminTab(tab: string | null | undefined): DpAdminTabKey {
  if (tab && tab in DP_ADMIN_TAB_LABELS) {
    return tab as DpAdminTabKey;
  }
  return 'support';
}

export function dpAdminTabGroup(tab: DpAdminTabKey): DpAdminGroupKey {
  for (const group of DP_ADMIN_GROUPS) {
    if ((group.tabs as readonly string[]).includes(tab)) return group.key;
  }
  return 'ops';
}

export function defaultTabForDpAdminGroup(group: DpAdminGroupKey): DpAdminTabKey {
  const cfg = DP_ADMIN_GROUPS.find((g) => g.key === group);
  return cfg?.tabs[0] ?? 'support';
}

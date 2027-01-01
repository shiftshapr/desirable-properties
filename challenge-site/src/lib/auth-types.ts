export interface AuthUser {
  id: string;
  username: string;
  displayName: string | null;
  verifierId: string;
  profileImage?: string | null;
  /** Their Canopi account id: what their own share links carry (attribution/personal-link.ts). */
  canopiUserId?: string | null;
}

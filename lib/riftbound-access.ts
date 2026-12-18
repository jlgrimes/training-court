export const RIFTBOUND = 'riftbound';
export const PAGE_SIZE = 10;

export type ReleaseMode = 'off' | 'invited' | 'all';
export type AccessPage = { mode: ReleaseMode; userIds: string[]; hasMore: boolean };
export type AccessChange =
  | { action: 'mode'; mode: ReleaseMode }
  | { action: 'grant' | 'revoke'; userId: string };

export function isMode(value: unknown): value is ReleaseMode {
  return value === 'off' || value === 'invited' || value === 'all';
}

export function isUserId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
}

export function isChange(value: unknown): value is AccessChange {
  if (!value || typeof value !== 'object' || !('action' in value)) return false;
  if (value.action === 'mode') return 'mode' in value && isMode(value.mode);
  return (value.action === 'grant' || value.action === 'revoke') &&
    'userId' in value && isUserId(value.userId);
}

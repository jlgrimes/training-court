import { isUserAnAdmin } from "../admin/admin.utils";

export { bunnyUserId } from '@/packages/core/src/avatars';

export function isPremiumUser(userId: string | null | undefined) {
  return isUserAnAdmin(userId);
}
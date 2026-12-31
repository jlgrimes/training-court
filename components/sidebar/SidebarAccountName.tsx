'use client';

import { T } from 'gt-react';
import { useUserData } from '@/hooks/user-data/useUserData';

/**
 * The name on the sidebar account button. It is on screen all the time, and
 * players stream and share screenshots, so it shows the PTCG Live screen name
 * and never the sign-in email (feedback 907, 1043). The email is one tap away,
 * inside the button's menu, for players checking which account they are in.
 */
export function SidebarAccountName({ userId }: { userId: string }) {
  const { data: userData, isLoading } = useUserData(userId);
  const name = userData?.live_screen_name?.trim();

  return (
    <span className="truncate" data-testid="sidebar-account-name">
      {/* Blank while loading, so the fallback doesn't flash. */}
      {name || (isLoading ? null : <T id="sidebar.account">My account</T>)}
    </span>
  );
}

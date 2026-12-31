'use client';

import { getAnalyticsUser, trackEvent } from '@/lib/analytics';
import { track } from '@vercel/analytics';
import { createClient } from "@/utils/supabase/client";
import { DropdownMenuItem } from '../ui/dropdown-menu';
import { T } from 'gt-react';

export const LogOutButton = () => {
  const handleLogOutClick =  async () => {
    track('Log out clicked');

    const userId = getAnalyticsUser();
    const supabase = createClient();
    try {
      localStorage.removeItem('darkMode');
    } catch {
      // Browser storage restrictions must not prevent sign-out.
    }
    const { error } = await supabase.auth.signOut();
    if (!error) {
      trackEvent('sign_out_completed', { userId });
      window.location.href = '/'
    }
  };

  return (
    <DropdownMenuItem onClick={handleLogOutClick}>
      <T id="auth.logOut">Log out</T>
    </DropdownMenuItem> 
  )
};

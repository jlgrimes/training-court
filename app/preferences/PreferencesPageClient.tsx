'use client';

import Link from 'next/link';
import { T } from 'gt-react';
import { LanguagePreferences } from '@/components/preferences/LanguagePreferences';
import { AvatarSelector } from '@/components/avatar/AvatarSelector';
import { DeleteAccountSection } from '@/components/preferences/DeleteAccountSection';
import { ChangeEmailSection } from '@/components/preferences/ChangeEmailSection';
import { ScreenNameEditable } from '@/components/screen-name/ScreenNameEditable';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/ui/header';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GamePreferences } from '@/components/preferences/GamePreferences';
import { useAuthGuard } from '@/hooks/useAuthGuard';
import { usePreferredGames } from '@/hooks/useGameGuard';

export function PreferencesPageClient({ avatarImages }: { avatarImages: string[] }) {
  const { user, loading } = useAuthGuard();
  const { preferredGames, loading: prefsLoading } = usePreferredGames();

  if (loading || !user || prefsLoading) return null;

  return (
    <>
      <Header><T id="preferences.header">Preferences</T></Header>
      <Tabs
        defaultValue='account'
        orientation='vertical'
        className='flex flex-col md:flex-row gap-4 md:gap-8 h-full'
      >
        <TabsList className='md:flex-col w-full md:w-[200px] h-full gap-2 md:p-2'>
          <TabsTrigger value='account' className='w-full'>
            <T id="preferences.tabs.account">Account</T>
          </TabsTrigger>
          <TabsTrigger value='appearance' className='w-full'>
            <T id="preferences.tabs.appearance">Appearance</T>
          </TabsTrigger>
        </TabsList>
        <TabsContent value='account' className='w-full'>
          <div className='flex-col'>
            <ChangeEmailSection user={user} />
            <Separator className='my-4' />
            <div className='flex justify-between items-center'>
              <Label><T id="preferences.account.avatar">Avatar</T></Label>
              <AvatarSelector userId={user.id} avatarImages={avatarImages} />
            </div>
            <Separator className='my-4' />
            <div className='flex justify-between items-center'>
              <Label><T id="preferences.account.screenName">PTCG Live screen name</T></Label>
              <ScreenNameEditable userId={user.id} />
            </div>
            <Separator className='my-4' />
            <div className='flex justify-between items-center'>
              <Label><T id="auth.password">Password</T></Label>
              <Button asChild variant='outline' size='sm'>
                <Link href='/forgot-password'><T id="auth.resetPassword">Reset Password</T></Link>
              </Button>
            </div>
            <Separator className='my-4' />
            <DeleteAccountSection />
          </div>
        </TabsContent>
        <TabsContent value='appearance' className='w-full'>
          <div className='flex flex-col gap-6'>
            <LanguagePreferences userId={user.id} />
            <Separator />
            <GamePreferences
              userId={user.id}
              initialPreferredGames={preferredGames}
            />
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}

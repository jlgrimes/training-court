'use client';

import { useRef, useState } from 'react';
import { T, useGT } from 'gt-react';
import { useSetRecoilState } from 'recoil';
import { userDataAtom } from '@/app/recoil/atoms/user';
import { useUserData } from '@/hooks/user-data/useUserData';
import { appLanguages, cardCatalogs, languageNames } from '@/lib/language-preferences';
import { createClient } from '@/utils/supabase/client';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';

export function LanguagePreferences({ userId }: { userId: string }) {
  const { data } = useUserData(userId);
  const setData = useSetRecoilState(userDataAtom);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const gt = useGT();

  async function save(field: 'app_language' | 'card_language', value: string) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      const preference = value === 'system' ? null : value;
      const { data: saved, error } = await createClient().from('user data')
        .upsert({ id: userId, [field]: preference }).select('*').single();
      if (error) throw error;
      if (field === 'app_language' && !preference) {
        document.cookie = 'generaltranslation.locale=; Max-Age=0; Path=/';
      }
      setData(previous => previous?.id === userId ? { ...previous, [field]: preference } : saved);
    } catch {
      toast({ title: gt('Could not save preferences', { $id: 'gamePreferences.toast.errorTitle' }), variant: 'destructive' });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="language-preferences-heading">
      <h3 id="language-preferences-heading" className="text-lg font-semibold"><T id="preferences.languages.title">Languages</T></h3>
      <div className="space-y-2">
        <Label htmlFor="app-language"><T id="preferences.languages.app">App language</T></Label>
        <Select value={data?.app_language ?? 'system'} disabled={busy} onValueChange={value => save('app_language', value)}>
          <SelectTrigger id="app-language"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="system"><T id="preferences.languages.system">System</T></SelectItem>
            {appLanguages.map(code => <SelectItem key={code} value={code}><span lang={code}>{languageNames[code]}</span></SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="card-language"><T id="preferences.languages.cards">Card language</T></Label>
        <Select value={data?.card_language ?? 'system'} disabled={busy} onValueChange={value => save('card_language', value)}>
          <SelectTrigger id="card-language" aria-describedby="card-language-help"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="system"><T id="preferences.languages.system">System</T></SelectItem>
            <SelectItem value="app"><T id="preferences.languages.match">Match app language</T></SelectItem>
            {['en', ...Object.keys(cardCatalogs)].map(code => <SelectItem key={code} value={code}><span lang={code}>{languageNames[code]}</span></SelectItem>)}
          </SelectContent>
        </Select>
        <p id="card-language-help" className="text-sm text-muted-foreground">
          <T id="preferences.languages.fallback">Cards without a matching image use English.</T>{' '}
          <a href="https://github.com/cardcorpus/pokemon-card-dataset" className="underline">CardCorpus</a>
        </p>
      </div>
    </section>
  );
}

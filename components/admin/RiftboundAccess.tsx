'use client';

import { useEffect, useRef, useState } from 'react';
import { useSWRConfig } from 'swr';
import { useRecoilValue } from 'recoil';
import { userAtom } from '@/app/recoil/atoms/user';
import { accessKey } from '@/hooks/useRiftboundAccess';
import { T } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { isMode, isUserId, type AccessChange, type AccessPage, type ReleaseMode } from '@/lib/riftbound-access';

const endpoint = '/api/admin/riftbound-access';

export function RiftboundAccess() {
  const user = useRecoilValue(userAtom);
  const { mutate } = useSWRConfig();
  const justSaved = useRef(false);
  const [data, setData] = useState<AccessPage>();
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [mode, setMode] = useState<ReleaseMode>('off');
  const [userId, setUserId] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error' | 'missing' | 'saved'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    fetch(endpoint + '?page=' + page, { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const result: AccessPage = await response.json();
        if (controller.signal.aborted) return;
        setData(result);
        setMode(result.mode);
        setStatus(justSaved.current ? 'saved' : 'ready');
        justSaved.current = false;
      })
      .catch(() => { if (!controller.signal.aborted) { justSaved.current = false; setStatus('error'); } });
    return () => controller.abort();
  }, [page, revision]);

  const busy = saving || status === 'loading';
  async function change(payload: AccessChange) {
    if (busy) return;
    setSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (response.status === 404) {
        setStatus('missing');
        return;
      }
      if (!response.ok) throw new Error();
      if (payload.action === 'grant') setUserId('');
      if (user && (payload.action === 'mode' || payload.userId === user.id)) {
        void mutate(accessKey(user.id));
      }
      justSaved.current = true;
      setStatus('loading');
      setPage(0);
      setRevision(value => value + 1);
    } catch {
      setStatus('error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle><T id="admin.rift.title">Riftbound access</T></CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div role="status" className="text-sm text-muted-foreground">
          {status === 'loading' && <T id="admin.rift.loading">Loading…</T>}
          {status === 'missing' && <T id="admin.rift.missing">User ID not found.</T>}
          {status === 'saved' && <T id="admin.rift.saved">Changes saved.</T>}
          {status === 'error' && (
            <div className="flex flex-wrap items-center gap-2">
              <T id="admin.rift.error">Unable to verify access settings.</T>
              <Button variant="outline" size="sm" onClick={() => setRevision(value => value + 1)}>
                <T id="admin.rift.retry">Reload</T>
              </Button>
            </div>
          )}
        </div>
        {data && status !== 'error' && (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <label className="grid gap-1 text-sm">
                <T id="admin.rift.mode">Access mode</T>
                <select value={mode} disabled={busy}
                  className="h-10 rounded-md border bg-background px-3"
                  onChange={event => { if (isMode(event.target.value)) setMode(event.target.value); setStatus('ready'); }}>
                  <option value="off"><T id="admin.rift.off">Off</T></option>
                  <option value="invited"><T id="admin.rift.invited">Invited users only</T></option>
                  <option value="all"><T id="admin.rift.all">All signed-in users</T></option>
                </select>
              </label>
              <Button disabled={busy || mode === data.mode} onClick={() => change({ action: 'mode', mode })}>
                <T id="admin.rift.save">Save mode</T>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              <T id="admin.rift.hint">The list only controls access in invite-only mode.</T>
            </p>
            <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
              event.preventDefault();
              if (isUserId(userId.trim())) void change({ action: 'grant', userId: userId.trim() });
            }}>
              <label className="grid min-w-0 flex-1 gap-1 text-sm basis-72">
                <T id="admin.rift.id">Supabase user ID</T>
                <Input autoComplete="off" value={userId} disabled={busy || mode !== data.mode}
                  onChange={event => { setUserId(event.target.value); setStatus('ready'); }} />
              </label>
              <Button type="submit" disabled={busy || mode !== data.mode || !isUserId(userId.trim())}>
                <T id="admin.rift.add">Add user</T>
              </Button>
            </form>
            <ul className="divide-y">
              {data.userIds.map(id => (
                <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <code className="break-all text-xs">{id}</code>
                  <Button size="sm" variant="outline" disabled={busy || mode !== data.mode}
                    onClick={() => change({ action: 'revoke', userId: id })}>
                    <T id="admin.rift.remove">Remove</T>
                  </Button>
                </li>
              ))}
            </ul>
            {(page > 0 || data.hasMore) && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={busy || !page || mode !== data.mode} onClick={() => setPage(page - 1)}>
                  <T id="admin.rift.previous">Previous</T>
                </Button>
                <Button variant="outline" disabled={busy || !data.hasMore || mode !== data.mode} onClick={() => setPage(page + 1)}>
                  <T id="admin.rift.next">Next</T>
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

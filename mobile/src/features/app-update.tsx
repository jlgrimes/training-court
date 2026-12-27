import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { t } from '@/i18n';
import { forgetUpdateRestart, rememberUpdateRestart } from '@/lib/update-restart';
import { ListRow } from '@/ui';

/** Least time between foreground update checks, so returning to the app doesn't hit the server every time. */
const FOREGROUND_CHECK_INTERVAL = 10 * 60_000;

/**
 * Mounted once at the root; shows nothing. Store builds check the update server on launch (app.json updates.checkAutomatically ON_LOAD) and
 * download in the background. This also checks when the app comes back to the foreground, so a
 * long-running session can find an update without a relaunch. Only runs in release builds.
 */
export function UpdateChecker() {
  const last = useRef(0);
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    // The launch itself just checked (ON_LOAD), so the first foreground check waits a full interval.
    last.current = Date.now();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || Date.now() - last.current < FOREGROUND_CHECK_INTERVAL) return;
      last.current = Date.now();
      void (async () => {
        try {
          const check = await Updates.checkForUpdateAsync();
          if (check.isAvailable) await Updates.fetchUpdateAsync();
        } catch {
          // Offline or the server is down: the next launch checks again.
        }
      })();
    });
    return () => sub.remove();
  }, []);
  return null;
}

/**
 * "Update now" row in Profile, only there once an over-the-air update has downloaded. Nothing else
 * announces an update: it applies on the next launch by itself.
 */
export function UpdateNowRow() {
  const { isUpdatePending, isRestarting } = Updates.useUpdates();
  const [restarting, setRestarting] = useState(false);
  if (!isUpdatePending) return null;

  const restart = async () => {
    setRestarting(true);
    try {
      await rememberUpdateRestart();
      await Updates.reloadAsync();
    } catch {
      void forgetUpdateRestart();
      setRestarting(false);
    }
  };

  return <ListRow action label={t('mobile.update.now', 'Update now')} detail={t('mobile.update.detail', 'Restarts the app')} onPress={restarting || isRestarting ? undefined : () => void restart()} />;
}

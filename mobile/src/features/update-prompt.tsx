import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/i18n';
import { forgetUpdateRestart, rememberUpdateRestart } from '@/lib/update-restart';
import { GlassSurface, haptics, hairline, hitSlop, Icon, opacity, pressScale, radius, size, space, Text, useTheme } from '@/ui';

/** Least time between foreground update checks, so returning to the app doesn't hit the server every time. */
const FOREGROUND_CHECK_INTERVAL = 10 * 60_000;

/**
 * Store builds check the update server on launch (app.json updates.checkAutomatically ON_LOAD) and
 * download in the background. This also checks when the app comes back to the foreground, so a
 * long-running session can find an update without a relaunch. Only runs in release builds.
 */
function useForegroundUpdateCheck() {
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
}

const updateKey = (u: Updates.UseUpdatesReturnType['downloadedUpdate']) => (u ? (u.updateId ?? 'rollback-' + u.createdAt.getTime()) : 'pending');

/**
 * "Update ready" banner: once an over-the-air update has downloaded, offer to restart into it right
 * away. Later hides it for this update; the update still applies on the next launch either way.
 */
export function UpdatePrompt() {
  useForegroundUpdateCheck();
  const { isUpdatePending, downloadedUpdate, isRestarting } = Updates.useUpdates();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [restarting, setRestarting] = useState(false);
  const key = updateKey(downloadedUpdate);
  const visible = isUpdatePending && dismissed !== key;
  const [anim] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }));

  useEffect(() => {
    if (visible) Animated.spring(anim, { toValue: 1, useNativeDriver: true, damping: 18, stiffness: 180 }).start();
    else anim.setValue(0);
  }, [visible, anim]);

  if (!visible) return null;

  const restart = async () => {
    haptics.tap();
    setRestarting(true);
    try {
      await rememberUpdateRestart();
      await Updates.reloadAsync();
    } catch {
      void forgetUpdateRestart();
      setRestarting(false);
    }
  };
  const busy = restarting || isRestarting;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.overlay,
        { top: insets.top + space.sm, left: insets.left + space.lg, right: insets.right + space.lg },
        { opacity: anim, transform: [{ translateY }] },
      ]}>
      <GlassSurface testID="update-prompt" style={[styles.card, { borderColor: colors.border }]}>
        <View style={[styles.tile, { backgroundColor: colors.accentSoft }]}>
          <Icon name="circle-arrow-down" size={size.icon.md} color={colors.accent} />
        </View>
        <View style={styles.copy} accessible accessibilityRole="text">
          <Text variant="headline" numberOfLines={1}>
            {t('mobile.update.ready', 'Update ready')}
          </Text>
          <Text variant="footnote" tone="secondary" numberOfLines={2}>
            {t('mobile.update.message', 'Restart to get the latest version.')}
          </Text>
        </View>
        <Pressable
          testID="update-restart"
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={restart}
          style={({ pressed }) => [styles.restart, { backgroundColor: colors.buttonPrimary, opacity: busy ? opacity.disabled : pressed ? opacity.pressed : 1, transform: [{ scale: pressed ? pressScale.button : 1 }] }]}>
          <Text variant="subhead" weight="semibold" style={{ color: colors.onButtonPrimary }}>
            {t('mobile.update.restart', 'Restart')}
          </Text>
        </Pressable>
        <Pressable
          testID="update-later"
          accessibilityRole="button"
          accessibilityLabel={t('mobile.update.later', 'Later')}
          hitSlop={hitSlop.md}
          onPress={() => {
            haptics.tap();
            setDismissed(key);
          }}
          style={({ pressed }) => [styles.close, { opacity: pressed ? opacity.pressed : 1 }]}>
          <Icon name="x" size={size.icon.sm} color={colors.textSecondary} />
        </Pressable>
      </GlassSurface>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', alignItems: 'center', zIndex: 1000 },
  card: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingLeft: space.md,
    paddingRight: space.sm,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    borderWidth: hairline,
    overflow: 'hidden',
  },
  tile: { width: size.control.sm, height: size.control.sm, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  restart: { height: size.control.sm, paddingHorizontal: space.lg, borderRadius: radius.pill, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  close: { width: size.control.sm, height: size.control.sm, alignItems: 'center', justifyContent: 'center' },
});

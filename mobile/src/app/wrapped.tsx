import { useCallback } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-provider';
import { useFlag, useName, useWrapped } from '@/data/queries';
import { wrappedYear } from '@/features/wrapped/wrapped-banner';
import { BANDS } from '@/features/wrapped/wrapped-parts';
import { WrappedStory, type Frame, type WrappedEvent } from '@/features/wrapped/wrapped-story';
import { t } from '@/i18n';
import { track } from '@/lib/analytics';
import { firstName } from '@/lib/first-name';
import { EmptyState, ErrorState, Icon, size, space, useTheme } from '@/ui';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function WrappedScreen() {
  const { still, qa, from, frame } = useLocalSearchParams<{ still?: string; qa?: string; from?: string; frame?: string }>();
  const window = useWindowDimensions();
  const flag = useFlag('tc-wrapped');
  const q = useWrapped(wrappedYear() ?? new Date().getFullYear(), flag.on);
  const saved = useName(flag.on);
  // Without a name it's "Your 2026", never the screen name.
  const name = firstName(saved.data);
  const { colors } = useTheme();
  const { userId, isDemo } = useAuth();
  const onEvent = useCallback((event: WrappedEvent) => track([isDemo ? 'demo' : 'live', userId], event), [isDemo, userId]);

  if (__DEV__ && qa) {
    // Required here so the made-up players never ship in a release bundle.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { WrappedQa } = require('@/features/wrapped/wrapped-qa') as typeof import('@/features/wrapped/wrapped-qa');
    return <WrappedQa only={qa} from={from} onClose={close} />;
  }
  if (!flag.on && !flag.isPending) return <Redirect href="/" />;
  // A saved copy can be days old: wait for the new numbers, and use the saved ones only when offline.
  const loading = q.isPending || q.isFetching || saved.isPending;
  if (__DEV__ && frame && q.data) {
    // frame=width,height,top,right,bottom,left
    const [width, height, top, right, bottom, left] = frame.split(',').map(Number);
    const box: Frame = { width, height, insets: { top, right, bottom, left } };
    return (
      <View style={{ width, height, transformOrigin: 'top left', transform: [{ scale: Math.min(window.width / width, window.height / height) }] }}>
        <WrappedStory data={q.data} name={name} onClose={close} still={Number(still ?? 0)} frame={box} />
      </View>
    );
  }
  if (!loading && q.data && q.data.games > 0) return <WrappedStory data={q.data} name={name} onClose={close} still={__DEV__ && still ? Number(still) : undefined} onEvent={onEvent} />;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: loading ? BANDS.indigo.fill : colors.background }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.close', 'Close')} onPress={close} style={styles.close}>
        <Icon name="x" size={size.icon.lg} color={loading ? BANDS.indigo.text : colors.text} />
      </Pressable>
      <View style={styles.body}>
        {loading ? (
          <ActivityIndicator size="large" color={BANDS.indigo.text} />
        ) : q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
        ) : (
          <EmptyState name="trophy" title={t('mobile.wrapped.empty', 'Nothing to wrap yet')} message={t('mobile.wrapped.emptyBody', 'Import a battle log or add a tournament, then come back.')} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: space.lg },
  close: { alignSelf: 'flex-end', width: size.control.md, height: size.control.md, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, justifyContent: 'center' },
});

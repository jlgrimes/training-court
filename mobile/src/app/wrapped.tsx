import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFlag, useUserData, useWrapped } from '@/data/queries';
import { wrappedYear } from '@/features/wrapped/wrapped-banner';
import { BANDS } from '@/features/wrapped/wrapped-parts';
import { WrappedStory } from '@/features/wrapped/wrapped-story';
import { t } from '@/i18n';
import { EmptyState, ErrorState, Icon, size, space, useTheme } from '@/ui';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function WrappedScreen() {
  const { still, qa, from } = useLocalSearchParams<{ still?: string; qa?: string; from?: string }>();
  const flag = useFlag('tc-wrapped');
  const q = useWrapped(wrappedYear() ?? new Date().getFullYear(), flag.on);
  const user = useUserData();
  const { colors } = useTheme();

  if (__DEV__ && qa) {
    // Required here so the made-up players never ship in a release bundle.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { WrappedQa } = require('@/features/wrapped/wrapped-qa') as typeof import('@/features/wrapped/wrapped-qa');
    return <WrappedQa only={qa} from={from} onClose={close} />;
  }
  if (!flag.on && !flag.isPending) return <Redirect href="/" />;
  if (q.data && q.data.games > 0) return <WrappedStory data={q.data} name={user.data?.live_screen_name ?? null} onClose={close} still={__DEV__ && still ? Number(still) : undefined} />;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: q.isPending ? BANDS.indigo.fill : colors.background }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.close', 'Close')} onPress={close} style={styles.close}>
        <Icon name="x" size={size.icon.lg} color={q.isPending ? BANDS.indigo.text : colors.text} />
      </Pressable>
      <View style={styles.body}>
        {q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
        ) : q.isPending ? (
          <ActivityIndicator size="large" color={BANDS.indigo.text} />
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

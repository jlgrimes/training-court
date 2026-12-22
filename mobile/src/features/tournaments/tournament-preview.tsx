import { Asset } from 'expo-media-library';
import { requestPermissionsAsync, saveToLibraryAsync } from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, Animated, Easing, Image, Linking, Modal, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { t } from '@/i18n';
import { fonts, Icon, opacity, palette, radius, space } from '@/ui';

const colors = palette.dark;

type Props = { uri: string; title: string; onClose: () => void; onSaved?: () => void; /** iOS: only when it was really sent. Android can't tell, so whenever the share sheet was used. */ onShared?: () => void };

export function TournamentPreview({ uri, title, onClose, onSaved, onShared }: Props) {
  const reduced = useReducedMotion();
  const [motion] = useState(() => ({
    card: new Animated.Value(reduced ? 1 : 0),
    controls: new Animated.Value(reduced ? 1 : 0),
    flash: new Animated.Value(0),
  }));
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [aspect, setAspect] = useState(0);
  const width = Math.min(stage.width, stage.height * aspect);
  const ready = width > 0;
  // Start at reading width, anchored near the top, even for a tall event.
  const scale = ready ? Math.min(2, (stage.width + 2 * space.xl) / width) : 1;
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!ready || reduced) return;
    const glide = Easing.bezier(0.16, 0.78, 0.24, 1);
    const animation = Animated.parallel([
      Animated.sequence([
        Animated.timing(motion.flash, { toValue: 0.8, duration: 65, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(motion.flash, { toValue: 0, duration: 245, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]),
      Animated.timing(motion.card, { toValue: 1, delay: 55, duration: 720, easing: glide, useNativeDriver: true }),
      Animated.timing(motion.controls, { toValue: 1, delay: 420, duration: 380, easing: glide, useNativeDriver: true }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [ready, motion, reduced]);

  async function save() {
    setBusy(true);
    try {
      if (Platform.OS === 'ios') {
        // Asset.create reads the new asset back. The write-only API never needs library access.
        const permission = await requestPermissionsAsync(true);
        if (!permission.granted) {
          Alert.alert(t('mobile.tournaments.photosAccess', 'Allow Training Court to add photos in Settings.'), undefined, [
            { text: t('common.cancel', 'Cancel'), style: 'cancel' },
            { text: t('mobile.tournaments.settings', 'Settings'), onPress: () => void Linking.openSettings() },
          ]);
          return;
        }
        await saveToLibraryAsync(uri);
      } else {
        await Asset.create(uri);
      }
      setSaved(true);
      onSaved?.();
    } catch {
      Alert.alert(t('mobile.tournaments.saveError', "Couldn't save the image"));
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    setBusy(true);
    try {
      if (Platform.OS === 'android') await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: title });
      else if ((await Share.share({ url: uri }))?.action !== Share.sharedAction) return;
      onShared?.();
    } catch {
      Alert.alert(t('mobile.tournaments.shareError', "Couldn't share the image"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal transparent animationType="none" onRequestClose={busy ? undefined : onClose}>
      <StatusBar style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: motion.card.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0, 1, 1] }) }]} />
      <SafeAreaView style={styles.screen}>
        <Animated.View style={{ opacity: motion.controls }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close', 'Close')} disabled={busy} onPress={onClose} style={styles.close}>
            <Icon name="x" size={20} color={colors.text} />
          </Pressable>
        </Animated.View>
        <View style={styles.stage} onLayout={({ nativeEvent: { layout } }) => setStage(layout)}>
          <Animated.View style={{
            width: ready ? width : '100%', height: ready ? width / aspect : '100%',
            opacity: motion.card.interpolate({ inputRange: [0, 0.24, 1], outputRange: [0, 1, 1] }),
            transform: [
              { translateY: motion.card.interpolate({ inputRange: [0, 1], outputRange: [ready ? (scale - 1) * width / aspect / 2 : 0, 0] }) },
              { scale: motion.card.interpolate({ inputRange: [0, 1], outputRange: [scale, 1] }) },
            ],
          }}>
            <Image accessible accessibilityLabel={title} source={{ uri }} resizeMode="contain" style={styles.image}
              onLoad={({ nativeEvent: { source } }) => setAspect(source.width / source.height)}
              onError={() => { onClose(); Alert.alert(t('mobile.tournaments.shareFailed', "Couldn't create the image")); }} />
          </Animated.View>
        </View>
        <Animated.View style={[styles.actions, {
          opacity: motion.controls,
          transform: [{ translateY: motion.controls.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
        }]}>
          <Pressable disabled={busy || saved} accessibilityRole="button" onPress={save} style={({ pressed }) => [styles.button, { flex: 1.35, backgroundColor: colors.surfaceMuted, opacity: pressed ? opacity.pressed : 1 }]}>
            <Icon name={saved ? 'circle-check-big' : 'circle-arrow-down'} size={20} color={colors.text} />
            <Text accessibilityLiveRegion="polite" style={[styles.label, { color: colors.text }]}>{saved ? t('mobile.tournaments.saved', 'Saved') : t('mobile.tournaments.savePhoto', 'Save to Photos')}</Text>
          </Pressable>
          <Pressable disabled={busy} accessibilityRole="button" onPress={share} style={({ pressed }) => [styles.button, { backgroundColor: colors.text, opacity: pressed ? opacity.pressed : 1 }]}>
            <Icon name="share" size={20} color={colors.background} />
            <Text style={[styles.label, { color: colors.background }]}>{t('mobile.tournaments.shareAction', 'Share')}</Text>
          </Pressable>
        </Animated.View>
      </SafeAreaView>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: palette.light.background, opacity: motion.flash }]} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, marginHorizontal: space.xl },
  close: { width: 44, height: 44, alignSelf: 'flex-end', borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', marginVertical: space.lg },
  image: { width: '100%', height: '100%', borderRadius: radius.sm },
  actions: { flexDirection: 'row', gap: space.md, paddingBottom: space.md },
  button: { flex: 1, minHeight: 54, padding: space.sm, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm, borderRadius: radius.pill },
  label: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 16, textAlign: 'center' },
});

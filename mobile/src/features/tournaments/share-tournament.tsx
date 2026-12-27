import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Alert, PixelRatio, Platform, StyleSheet, View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';

import type { Round, Tournament } from '@/data/types';
import { t } from '@/i18n';
import { archetypeParts, spriteUrl } from '@/ui';

import { SHARE_CARD_WIDTH, TournamentShareCard } from './share-card';
import { TournamentPreview } from './tournament-preview';

/** Output width of the shared PNG, in pixels, on every device. */
export const SHARE_IMAGE_WIDTH = 1080;

type Listener = (id: string) => void;
const listeners = new Set<Listener>();

/** Header buttons live in the stack layout, outside the detail screen, so the share request goes through this tiny bus. */
export function requestTournamentShare(id: string) {
  listeners.forEach((l) => l(id));
}

function subscribe(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const spriteUris = (tournament: Tournament, rounds: Round[]) =>
  [...new Set([tournament.deck, ...rounds.map((r) => r.deck)].flatMap((d) => archetypeParts(d)).map(spriteUrl))];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Mounted by the tournament detail screen. On a share request it renders the share card off-screen at the
 * fixed 360 pt width, waits for layout and sprites, captures it as a 1080 px wide PNG and previews that exact file.
 */
type ShareProps = { id: string; tournament: Tournament; rounds: Round[] };

export function TournamentShareHost(props: ShareProps) {
  // Deep links can stack multiple copies of the same tournament. Unmount the
  // listener and cancel any in-flight capture as soon as this route loses focus.
  const focused = useIsFocused();
  return focused ? <FocusedCapture key={props.id} {...props} /> : null;
}

function FocusedCapture({ id, tournament, rounds }: ShareProps) {
  const [active, setActive] = useState(false);
  const [capture, setCapture] = useState<string | null>(null);
  useEffect(() => () => { if (capture) releaseCapture(capture); }, [capture]);
  const busy = useRef(false);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const laidOut = useRef<{ height: number } | null>(null);

  useEffect(
    () =>
      subscribe((requested) => {
        if (requested !== id || busy.current || capture) return;
        busy.current = true;
        laidOut.current = null;
        setActive(true);
      }),
    [id, capture],
  );

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    (async () => {
      try {
        // Sprites come from the network (cached after first load); give them time to arrive and finish their fade-in.
        await Promise.race([Image.prefetch(spriteUris(tournament, rounds), 'memory-disk').catch(() => false), wait(6000)]);
        const started = Date.now();
        while (!laidOut.current && Date.now() - started < 5000) await wait(50);
        const layout = laidOut.current as { height: number } | null;
        if (!layout) throw new Error('share card did not lay out');
        await wait(450);
        if (cancelled || !cardRef.current) return;
        const height = Math.round((SHARE_IMAGE_WIDTH * layout.height) / SHARE_CARD_WIDTH);
        // view-shot's width/height are output pixels on Android but points on iOS (the iOS renderer
        // multiplies by the screen scale), so iOS gets pixels divided by its scale.
        const unit = Platform.OS === 'ios' ? PixelRatio.get() : 1;
        const uri = await captureRef(cardRef, {
          format: 'png',
          result: 'tmpfile',
          width: SHARE_IMAGE_WIDTH / unit,
          height: height / unit,
        });
        if (cancelled) releaseCapture(uri);
        else setCapture(uri);
      } catch (e) {
        if (!cancelled) Alert.alert(t('mobile.tournaments.shareFailed', "Couldn't create the image"), String((e as Error)?.message ?? e));
      } finally {
        if (!cancelled) {
          busy.current = false;
          setActive(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  if (capture) {
    const uri = capture.startsWith('file://') ? capture : 'file://' + capture;
    return <TournamentPreview uri={uri} title={tournament.name} onClose={() => setCapture(null)} />;
  }
  if (!active) return null;
  return (
    <View pointerEvents="none" style={styles.offscreen} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View
        ref={cardRef}
        collapsable={false}
        onLayout={(e) => {
          laidOut.current = { height: e.nativeEvent.layout.height };
        }}>
        <TournamentShareCard tournament={tournament} rounds={rounds} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Off-screen but fully laid out and drawn, so the capture has the whole card at full height.
  offscreen: { position: 'absolute', left: -(SHARE_CARD_WIDTH + 100), top: 0, width: SHARE_CARD_WIDTH },
});

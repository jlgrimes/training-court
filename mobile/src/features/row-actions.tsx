import { useRef, type ReactNode } from 'react';
import { Alert, Pressable, StyleSheet } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { haptics, Icon, radius, size, space, Text, useTheme } from '@/ui';

/** Native destructive confirmation (UIAlertController on iOS, Material dialog on Android). */
export function confirmDelete(title: string, message: string, onConfirm: () => void) {
  haptics.tap();
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * Row with trailing swipe actions (Edit, Delete), like a SwiftUI List row's .swipeActions.
 * Delete always asks for confirmation first.
 */
export function SwipeRow({ children, onEdit, onDelete, deleteTitle, deleteMessage }: { children: ReactNode; onEdit?: () => void; onDelete?: () => void; deleteTitle: string; deleteMessage: string }) {
  const { colors } = useTheme();
  const ref = useRef<SwipeableMethods>(null);
  const close = () => ref.current?.close();
  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={1.5}
      rightThreshold={40}
      overshootRight={false}
      containerStyle={styles.container}
      onSwipeableWillOpen={() => haptics.tap()}
      renderRightActions={(progress) => (
        <RevealOnSwipe progress={progress}>
          {onEdit ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Edit" onPress={() => { close(); onEdit(); }} style={[styles.action, { backgroundColor: colors.accent }]}>
              <Icon sf="pencil" md="edit" size={size.icon.md} color="#FFFFFF" />
              <Text variant="caption" weight="semibold" style={styles.label}>Edit</Text>
            </Pressable>
          ) : null}
          {onDelete ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Delete" onPress={() => { close(); confirmDelete(deleteTitle, deleteMessage, onDelete); }} style={[styles.action, { backgroundColor: colors.loss }]}>
              <Icon sf="trash" md="delete" size={size.icon.md} color="#FFFFFF" />
              <Text variant="caption" weight="semibold" style={styles.label}>Delete</Text>
            </Pressable>
          ) : null}
        </RevealOnSwipe>
      )}>
      {children}
    </ReanimatedSwipeable>
  );
}

/**
 * The action buttons sit underneath the row. Antialiased rounded edges (and sub-pixel offsets) let
 * their blue / red fills bleed past a closed row on Android, so they are fully transparent until
 * the row actually moves.
 */
function RevealOnSwipe({ progress, children }: { progress: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: progress.value > 0.001 ? 1 : 0 }));
  return <Animated.View style={[styles.actions, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch', borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' },
  actions: { flexDirection: 'row', marginLeft: space.sm, gap: space.xs },
  action: { width: 76, alignItems: 'center', justifyContent: 'center', gap: space.xxs, borderRadius: radius.lg, borderCurve: 'continuous' },
  label: { color: '#FFFFFF' },
});

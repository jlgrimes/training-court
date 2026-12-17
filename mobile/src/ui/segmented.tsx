import { Pressable, StyleSheet } from 'react-native';

import { GlassSurface } from './glass-surface';
import { haptics } from './haptics';
import { Text } from './text';
import { radius, space, useTheme } from './theme';

/** Android/web segmented control (iOS uses the native SwiftUI picker). */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const { colors } = useTheme();
  return (
    <GlassSurface style={styles.track}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) haptics.tap();
              onChange(o.value);
            }}
            style={[styles.option, selected && { backgroundColor: colors.surface }]}>
            <Text variant="subhead" weight={selected ? 'semibold' : 'medium'} tone={selected ? 'primary' : 'secondary'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: radius.pill, padding: space.xxs },
  option: { flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.pill },
});

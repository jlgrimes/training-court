import { Pressable, StyleSheet, View } from 'react-native';

import { GlassSurface } from './glass-surface';
import { haptics } from './haptics';
import { Text } from './text';
import { space, useTheme } from './theme';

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
            <Text variant="subhead" weight={selected ? '700' : '500'} tone={selected ? 'primary' : 'secondary'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 999, padding: 3 },
  option: { flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: 999 },
});

export const SegmentedSpacer = () => <View style={{ height: space.md }} />;

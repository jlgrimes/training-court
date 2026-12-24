import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { ChoicePickerProps } from './choice-picker.types';
import { haptics } from './haptics';
import { Text } from './text';
import { radius, space, useTheme } from './theme';

/** Android + web: a row of chips (tap the selected chip again to clear). iOS uses a native menu. */
export function ChoicePicker({ label, options, value, onChange, placeholder }: ChoicePickerProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <Text variant="overline" tone="secondary">
        {label}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                haptics.tap();
                if (!selected) onChange(o.value);
                else if (placeholder) onChange(null);
              }}
              style={[styles.chip, { backgroundColor: selected ? colors.accent : colors.surfaceMuted }]}>
              <Text variant="footnote" weight="semibold" tone={selected ? 'onAccent' : 'primary'}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  chips: { gap: space.xs },
  chip: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill },
});

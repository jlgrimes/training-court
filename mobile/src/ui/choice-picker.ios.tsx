import { Host, Picker, Text } from '@expo/ui/swift-ui';
import { pickerStyle, tag, tint } from '@expo/ui/swift-ui/modifiers';
import { StyleSheet, View } from 'react-native';

import type { ChoicePickerProps } from './choice-picker.types';
import { haptics } from './haptics';
import { Text as RNText } from './text';
import { size, space, useTheme } from './theme';

const NONE = '__none__';

/** iOS: label on the left, native SwiftUI menu Picker on the right (like Settings). */
export function ChoicePicker({ label, options, value, onChange, placeholder }: ChoicePickerProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <RNText variant="body" style={styles.label}>
        {label}
      </RNText>
      <Host matchContents>
        <Picker<string>
          modifiers={[pickerStyle('menu'), tint(colors.accent as string)]}
          label={label}
          selection={value ?? NONE}
          onSelectionChange={(next) => {
            haptics.tap();
            onChange(next === NONE ? null : next);
          }}>
          {placeholder ? <Text modifiers={[tag(NONE)]}>{placeholder}</Text> : null}
          {options.map((o) => (
            <Text key={o.value} modifiers={[tag(o.value)]}>
              {o.label}
            </Text>
          ))}
        </Picker>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.formRowMinHeight },
  label: { flex: 1 },
});

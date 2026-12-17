import { DatePicker, Host } from '@expo/ui/swift-ui';
import { StyleSheet, View } from 'react-native';

import type { DateFieldProps } from './date-field.types';
import { Text } from './text';
import { size, space } from './theme';

/** iOS: compact SwiftUI DatePicker (tap opens the native calendar popover). */
export function DateField({ label, value, onChange, minimum }: DateFieldProps) {
  return (
    <View style={styles.row}>
      <Text variant="body" style={styles.label}>
        {label}
      </Text>
      <Host matchContents>
        <DatePicker selection={value} displayedComponents={['date']} range={minimum ? { start: minimum } : undefined} onDateChange={onChange} />
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.formRowMinHeight },
  label: { flex: 1 },
});

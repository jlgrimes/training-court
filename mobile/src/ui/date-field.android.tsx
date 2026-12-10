import { DatePickerDialog, Host } from '@expo/ui/jetpack-compose';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDay, type DateFieldProps } from './date-field.types';
import { haptics } from './haptics';
import { Text } from './text';
import { radius, space, useTheme } from './theme';

/** Android: tappable field that opens the Material 3 date picker dialog. */
export function DateField({ label, value, onChange, minimum }: DateFieldProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.row}>
      <Text variant="body" style={styles.label}>
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          haptics.tap();
          setOpen(true);
        }}
        style={[styles.value, { backgroundColor: colors.surfaceMuted }]}>
        <Text variant="subhead" weight="600">
          {formatDay(value)}
        </Text>
      </Pressable>
      {open ? (
        <Host matchContents>
          <DatePickerDialog
            initialDate={value.toISOString()}
            selectableDates={minimum ? { start: minimum } : undefined}
            onDateSelected={(d) => {
              setOpen(false);
              onChange(d);
            }}
            onDismissRequest={() => setOpen(false)}
          />
        </Host>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 36 },
  label: { flex: 1 },
  value: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm },
});

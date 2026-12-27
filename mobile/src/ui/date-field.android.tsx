import { DatePickerDialog, Host } from '@expo/ui/jetpack-compose';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDay, type DateFieldProps } from './date-field.types';
import { haptics } from './haptics';
import { Text } from './text';
import { radius, size, space, useTheme } from './theme';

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
        <Text variant="subhead" weight="semibold">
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
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.formRowMinHeight },
  label: { flex: 1 },
  value: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.sm },
});

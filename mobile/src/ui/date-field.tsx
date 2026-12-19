import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { DateFieldProps } from './date-field.types';
import { Text } from './text';
import { TextField } from './text-field';
import { size, space } from './theme';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Web/desktop: YYYY-MM-DD text input. */
export function DateField({ label, value, onChange }: DateFieldProps) {
  const date = iso(value);
  const [draft, setDraft] = useState({ date, text: date });
  if (draft.date !== date) setDraft({ date, text: date });
  return (
    <View style={styles.row}>
      <Text variant="body" style={styles.label}>
        {label}
      </Text>
      <View style={styles.input}>
        <TextField
          value={draft.text}
          onChangeText={(v) => {
            setDraft({ date, text: v });
            const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
            if (m) onChange(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
          }}
          placeholder="YYYY-MM-DD"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  label: { flex: 1 },
  input: { width: size.dateInputWidth },
});

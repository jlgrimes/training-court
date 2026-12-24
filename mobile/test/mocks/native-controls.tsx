/**
 * Test doubles for the SwiftUI-backed controls (@expo/ui). They keep the exact props contract of the
 * real components (see src/ui/*.types.ts and src/features/native-list.types.ts) but render plain
 * React Native elements that Testing Library can press. Screen logic stays 100% real.
 */
import { Pressable, Text, TextInput, View } from 'react-native';

import type { ChoicePickerProps } from '@/ui/choice-picker.types';
import type { DateFieldProps } from '@/ui/date-field.types';
import type { NativeSegmentedProps } from '@/ui/native-segmented.types';
import type { NativeListProps } from '@/features/native-list.types';

const ymd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

export function ChoicePicker({ label, options, value, onChange, placeholder }: ChoicePickerProps) {
  return (
    <View testID={'picker-' + label}>
      <Text>{label + ': ' + (options.find((o) => o.value === value)?.label ?? placeholder)}</Text>
      {placeholder ? <Pressable accessibilityRole="button" accessibilityLabel={label + ' -> ' + placeholder} onPress={() => onChange(null)} /> : null}
      {options.map((o) => (
        <Pressable key={o.value} accessibilityRole="button" accessibilityLabel={label + ' -> ' + o.label} accessibilityState={{ selected: o.value === value }} onPress={() => onChange(o.value)} />
      ))}
    </View>
  );
}

/** Type a YYYY-MM-DD day into testID "date-<label>". */
export function DateField({ label, value, onChange, minimum }: DateFieldProps) {
  return (
    <View>
      <Text>{label + ': ' + ymd(value)}</Text>
      <TextInput
        testID={'date-' + label}
        defaultValue={ymd(value)}
        onChangeText={(t) => {
          const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
          if (!m) return;
          const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
          onChange(minimum && d < minimum ? minimum : d);
        }}
      />
    </View>
  );
}

export function NativeSegmented<T extends string>({ options, value, onChange }: NativeSegmentedProps<T>) {
  return (
    <View>
      {options.map((o) => (
        <Pressable key={o.value} accessibilityRole="button" accessibilityLabel={'segment ' + o.label} accessibilityState={{ selected: o.value === value }} onPress={() => onChange(o.value)}>
          <Text>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Rows are buttons labelled with labelOf(item); each row has "Edit: <label>" and "Delete: <label>" actions (delete = confirmed). */
export function NativeList<T>(p: NativeListProps<T>) {
  return (
    <View testID="native-list">
      {p.header}
      {p.sections.map((s) => (
        <View key={s.key} testID={'section-' + s.key}>
          {s.title ? <Text>{s.title.toUpperCase() + (s.trailing ? ' · ' + s.trailing : '')}</Text> : null}
          {s.data.map((item) => {
            const label = p.labelOf(item);
            return (
              <View key={p.keyOf(item)} testID={'row-' + p.keyOf(item)}>
                <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => p.onPress(item)}>
                  {p.renderRow(item)}
                </Pressable>
                {p.onEdit ? <Pressable accessibilityRole="button" accessibilityLabel={'Edit: ' + label} onPress={() => p.onEdit?.(item)} /> : null}
                {p.onDelete ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={'Delete: ' + label} accessibilityHint={p.deleteTitle(item) + ' ' + p.deleteMessage(item)} onPress={() => p.onDelete?.(item)} />
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
      {p.loadingMore ? <Text>Loading more</Text> : null}
      {p.onEndReached ? <Pressable accessibilityRole="button" accessibilityLabel="End of list" onPress={() => p.onEndReached?.()} /> : null}
      {p.footer}
    </View>
  );
}

import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Text } from './text';
import { radius, space, useTheme } from './theme';

export type TextFieldHandle = ComponentRef<typeof TextInput>;
export type TextFieldProps = Omit<TextInputProps, 'ref'> & { label?: string; hint?: string; ref?: Ref<TextFieldHandle> };

export function TextField({ label, hint, style, multiline, ref, ...rest }: TextFieldProps) {
  const { colors, fonts } = useTheme();
  return (
    <View style={styles.wrap}>
      {label ? (
        <Text variant="overline" tone="secondary">
          {label}
        </Text>
      ) : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textTertiary}
        multiline={multiline}
        {...rest}
        style={[
          styles.input,
          { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border },
          multiline && { minHeight: 140, textAlignVertical: 'top', fontFamily: fonts.mono, fontSize: 13 },
          style,
        ]}
      />
      {hint ? (
        <Text variant="footnote" tone="tertiary">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs + 2 },
  input: {
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    fontSize: 17,
    minHeight: 48,
  },
});

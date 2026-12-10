import { StyleSheet, View } from 'react-native';

import { Text, type TextTone } from './text';
import { space } from './theme';

export function StatTile({ label, value, caption, tone = 'primary' }: { label: string; value: string; caption?: string; tone?: TextTone }) {
  return (
    <View style={styles.tile}>
      <Text variant="overline" tone="secondary">
        {label}
      </Text>
      <Text variant="stat" tone={tone} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {caption ? (
        <Text variant="footnote" tone="tertiary" numberOfLines={1}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, gap: space.xxs },
});

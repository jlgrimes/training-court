import { StyleSheet, View } from 'react-native';

import { Text, type TextTone } from './text';
import { space } from './theme';

/** Label over a big rounded number. 'sm' for secondary stats in the same card. */
export function StatTile({ label, value, tone = 'primary', small }: { label: string; value: string; tone?: TextTone; small?: boolean }) {
  return (
    <View style={styles.tile}>
      <Text variant="overline" tone="secondary" numberOfLines={1}>
        {label}
      </Text>
      <Text variant={small ? 'statSmall' : 'stat'} tone={tone} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, gap: space.xxs },
});

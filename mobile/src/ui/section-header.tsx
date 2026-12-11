import { StyleSheet, View } from 'react-native';

import { Text } from './text';
import { space } from './theme';

export function SectionHeader({ title, trailing }: { title: string; trailing?: string }) {
  return (
    <View style={styles.row}>
      <Text variant="overline" tone="secondary">
        {title}
      </Text>
      {trailing ? (
        <Text variant="footnote" tone="tertiary" rounded>
          {trailing}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: space.xs, paddingTop: space.xxl, paddingBottom: space.xs },
});

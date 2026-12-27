import { Host, SegmentedButton, SingleChoiceSegmentedButtonRow, Text } from '@expo/ui/jetpack-compose';

import { haptics } from './haptics';
import type { NativeSegmentedProps } from './native-segmented.types';

/** Material 3 single-choice segmented buttons. */
export function NativeSegmented<T extends string>({ options, value, onChange }: NativeSegmentedProps<T>) {
  return (
    <Host matchContents={{ vertical: true }} style={{ width: '100%' }}>
      <SingleChoiceSegmentedButtonRow>
        {options.map((o) => (
          <SegmentedButton
            key={o.value}
            selected={o.value === value}
            onClick={() => {
              if (o.value !== value) {
                haptics.tap();
                onChange(o.value);
              }
            }}>
            <SegmentedButton.Label>
              <Text>{o.label}</Text>
            </SegmentedButton.Label>
          </SegmentedButton>
        ))}
      </SingleChoiceSegmentedButtonRow>
    </Host>
  );
}

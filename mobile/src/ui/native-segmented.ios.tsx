import { Host, Picker, Text } from '@expo/ui/swift-ui';
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';

import { haptics } from './haptics';
import { size } from './theme';
import type { NativeSegmentedProps } from './native-segmented.types';

/** SwiftUI segmented Picker (Liquid Glass on iOS 26+). */
export function NativeSegmented<T extends string>({ options, value, onChange }: NativeSegmentedProps<T>) {
  return (
    // React Native has already laid this out; without ignoreSafeArea a sheet on iPhone Duo insets it twice.
    <Host matchContents={{ vertical: true }} ignoreSafeArea="container" style={{ width: '100%', minHeight: size.control.sm }}>
      <Picker<string>
        modifiers={[pickerStyle('segmented')]}
        selection={value ?? ''}
        onSelectionChange={(next) => {
          if (next && next !== value) {
            haptics.tap();
            onChange(next as T);
          }
        }}>
        {options.map((o) => (
          <Text key={o.value} modifiers={[tag(o.value)]}>
            {o.label}
          </Text>
        ))}
      </Picker>
    </Host>
  );
}

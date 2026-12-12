import { Segmented } from './segmented';
import type { NativeSegmentedProps } from './native-segmented.types';

/** Web/desktop: the app's own glass segmented control. iOS and Android use the platform control. */
export function NativeSegmented<T extends string>({ options, value, onChange }: NativeSegmentedProps<T>) {
  return <Segmented<T> options={options} value={(value ?? '') as T} onChange={onChange} />;
}

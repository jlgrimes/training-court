import type { ColorValue, ViewProps } from 'react-native';

export type GlassSurfaceProps = ViewProps & {
  /** 'regular' is frosted; 'clear' lets more of the content behind show through. */
  variant?: 'regular' | 'clear';
  /** Reacts to touches (iOS 26 Liquid Glass only). */
  interactive?: boolean;
  tint?: ColorValue;
};

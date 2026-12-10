import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

import { useTheme } from './theme';

export type IconProps = {
  /** SF Symbol on Apple platforms. */
  sf: SFSymbol;
  /** Material Symbol on Android and web/desktop. */
  md: AndroidSymbol;
  size?: number;
  color?: ColorValue;
  style?: StyleProp<ViewStyle>;
};

export function Icon({ sf, md, size = 20, color, style }: IconProps) {
  const { colors } = useTheme();
  return <SymbolView name={{ ios: sf, android: md, web: md }} size={size} tintColor={color ?? colors.text} style={[{ width: size, height: size }, style]} />;
}

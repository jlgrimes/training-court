import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { Card, type CardProps } from './card';
import { haptics } from './haptics';
import { opacity, pressScale } from './theme';

export function PressableCard({ children, style, onPress, result, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; result?: CardProps['result'] }) {
  return (
    <Pressable
      {...rest}
      onPress={(e) => {
        haptics.tap();
        onPress?.(e);
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : 1, transform: [{ scale: pressed ? pressScale.card : 1 }] })}>
      {(state) => <Card result={result} style={style}>{typeof children === 'function' ? children(state) : children}</Card>}
    </Pressable>
  );
}

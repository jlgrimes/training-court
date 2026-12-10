import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { Card } from './card';
import { haptics } from './haptics';

export function PressableCard({ children, style, onPress, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      {...rest}
      onPress={(e) => {
        haptics.tap();
        onPress?.(e);
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      {(state) => <Card style={style}>{typeof children === 'function' ? children(state) : children}</Card>}
    </Pressable>
  );
}

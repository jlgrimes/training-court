/* Minimal Reanimated stand-in: layout animations are visual only, so Animated.View renders a View. */
import { View } from 'react-native';

const chain: any = new Proxy(function () {}, { get: () => () => chain, apply: () => chain });
const Animated = { View, Text: View, ScrollView: View, createAnimatedComponent: (c: any) => c };
export default Animated;
export const FadeIn = chain;
export const FadeInDown = chain;
export const FadeInUp = chain;
export const FadeOut = chain;
export const FadeOutUp = chain;
export const ZoomIn = chain;
export const LinearTransition = chain;
export const useSharedValue = (v: any) => ({ value: v });
export const useAnimatedStyle = (f: () => any) => f();
export const useReducedMotion = () => true;
export const withTiming = (v: any) => v;
export const withSpring = (v: any) => v;

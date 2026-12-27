import { Image } from 'react-native';

/** Pixel size of a remote image. iOS has its own version (measure-image.ios.ts). */
export function measureImage(uri: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => Image.getSize(uri, (w, h) => resolve({ w, h }), reject));
}

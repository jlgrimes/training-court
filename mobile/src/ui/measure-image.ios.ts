import { Image } from 'expo-image';

/**
 * Pixel size of a remote image, through expo-image. Never Image.getSize on iOS: that shares React Native's
 * 4-slot image queue with the native tab bar icons, which are files outside the app bundle after an
 * over-the-air update. Sprites on a slow connection then kept the tab bar without icons for seconds.
 */
export async function measureImage(uri: string): Promise<{ w: number; h: number }> {
  const image = await Image.loadAsync({ uri });
  const size = { w: image.width * image.scale, h: image.height * image.scale };
  image.release();
  return size;
}

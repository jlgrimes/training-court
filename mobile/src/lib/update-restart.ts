import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'tc.update-restart.v1';
/** Reloading takes seconds. Anything older is a player opening the app. */
const RELOAD_MS = 60_000;

/** Call right before the app reloads itself into an update. */
export const rememberUpdateRestart = () => AsyncStorage.setItem(KEY, String(Date.now())).catch(() => undefined);
export const forgetUpdateRestart = () => AsyncStorage.removeItem(KEY).catch(() => undefined);

/** True once, when this launch is that reload and not a player opening the app. */
export async function takeUpdateRestart() {
  const at = await AsyncStorage.getItem(KEY).catch(() => null);
  if (at === null) return false;
  await forgetUpdateRestart();
  return Date.now() - Number(at) < RELOAD_MS;
}

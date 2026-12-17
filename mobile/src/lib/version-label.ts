import Constants from 'expo-constants';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

import { t } from '@/i18n';

/**
 * The app config baked into the installed binary (expo-constants' native "manifest").
 * Unlike Constants.expoConfig, it does not change when an over-the-air update is running,
 * so it still describes the store build. expo-application would give the same values, but
 * adding that native module would change the fingerprint runtime version and cut off the
 * 1.0.1 builds already in review, so the label reads the modules those builds already ship.
 */
let embeddedOverride: Record<string, any> | null | undefined;

/** Tests only: stand in for the config baked into the binary. */
export function setEmbeddedConfigForTests(cfg: Record<string, any> | null | undefined) {
  embeddedOverride = cfg;
}

export function embeddedConfig(): Record<string, any> | null {
  if (embeddedOverride !== undefined) return embeddedOverride;
  try {
    const raw = requireOptionalNativeModule<{ manifest?: unknown }>('ExponentConstants')?.manifest;
    const cfg = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return cfg && typeof cfg === 'object' ? (cfg as Record<string, any>) : null;
  } catch {
    return null;
  }
}

export type VersionInfo = {
  /** Marketing version of the installed store build, e.g. "1.0.1". */
  version: string;
  /** Native build number of the installed store build (iOS CFBundleVersion, Android versionCode). */
  build: string;
  /** OTA update number, when running a downloaded update that was published with one. */
  update: number | null;
};

export function versionInfo(): VersionInfo {
  const embedded = embeddedConfig();
  const config = embedded ?? (Constants.expoConfig as Record<string, any> | null) ?? {};
  const version = String(config.version ?? (Constants.expoConfig as Record<string, any> | null)?.version ?? '');

  // iOS: the build number lives in Info.plist and can differ from app.json (build 13 shipped with
  // app.json still saying 11), so prefer the native value expo-constants exposes on iOS.
  // Android: expo-constants exposes no native versionCode, so use the embedded config's.
  const iosNative = Platform.OS === 'ios' ? Constants.platform?.ios?.buildNumber : undefined;
  const buildRaw = iosNative ?? (Platform.OS === 'android' ? config.android?.versionCode : config.ios?.buildNumber);
  const build = buildRaw === undefined || buildRaw === null ? '' : String(buildRaw);

  let update: number | null = null;
  try {
    if (Updates.isEnabled && !Updates.isEmbeddedLaunch) {
      const tc = (Updates.manifest as { extra?: { tc?: { update?: unknown } } } | undefined)?.extra?.tc;
      const n = typeof tc?.update === 'string' ? Number(tc.update) : tc?.update;
      if (typeof n === 'number' && Number.isInteger(n) && n > 0) update = n;
    }
  } catch {
    update = null;
  }
  return { version, build, update };
}

/** "Training Court 1.0.1 (13)" on the store bundle, "Training Court 1.0.1 (update 2)" on OTA update 2. */
export function versionLabel(info: VersionInfo = versionInfo()): string {
  if (info.update !== null) {
    return t('mobile.profile.versionUpdate', 'Training Court {version} (update {update})', { version: info.version, update: info.update });
  }
  if (!info.build) return 'Training Court ' + info.version;
  return t('mobile.profile.versionBuild', 'Training Court {version} ({build})', { version: info.version, build: info.build });
}

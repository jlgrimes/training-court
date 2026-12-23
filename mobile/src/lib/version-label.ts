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

/**
 * OTA update number published with `--update <n>`. Our update server stores it in the manifest's
 * extra.tc.update (verified in the live production manifest for update 2); metadata.update is
 * accepted too in case it is ever moved there.
 */
function readUpdateNumber(manifest: unknown): number | null {
  const m = manifest as { extra?: { tc?: { update?: unknown } }; metadata?: { update?: unknown } } | null | undefined;
  for (const raw of [m?.extra?.tc?.update, m?.metadata?.update]) {
    const n = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
    if (typeof n === 'number' && Number.isInteger(n) && n > 0) return n;
  }
  return null;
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

  // Native build number of the installed binary. expo-application's nativeBuildVersion is not in the
  // 1.0.1 binaries, and expo-constants has no top-level nativeBuildVersion.
  // iOS: expo-constants fills platform.ios.buildNumber from Info.plist CFBundleVersion (build 13 shipped
  // with app.json still saying 11).
  // Android: expo-constants exposes no versionCode, so use the config baked into the binary, which is
  // written at build time and matches the installed versionCode (11).
  const native = (Constants as unknown as { nativeBuildVersion?: unknown }).nativeBuildVersion;
  const iosNative = Platform.OS === 'ios' ? Constants.platform?.ios?.buildNumber : undefined;
  const buildRaw =
    native ??
    iosNative ??
    (Platform.OS === 'android' ? embedded?.android?.versionCode ?? config.android?.versionCode : embedded?.ios?.buildNumber);
  const build = buildRaw === undefined || buildRaw === null ? '' : String(buildRaw);

  let update: number | null = null;
  try {
    if (Updates.isEnabled && !Updates.isEmbeddedLaunch) {
      update = readUpdateNumber(Updates.manifest) ?? readUpdateNumber((Constants as unknown as { manifest2?: unknown }).manifest2);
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

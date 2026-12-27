#!/usr/bin/env node
// Version bumps for the Training Court mobile app. See mobile/RELEASING.md.
//
//   node scripts/bump-version.mjs build ios        # next iOS store build: ios.buildNumber 13 -> 14
//   node scripts/bump-version.mjs build android    # next Android store build: android.versionCode 11 -> 12
//   node scripts/bump-version.mjs build both       # each platform's own number + 1 (iOS 14, Android 12)
//   node scripts/bump-version.mjs version [ios|android|both]          # fix release: 1.0.1 -> 1.0.2, plus build +1
//   node scripts/bump-version.mjs version minor [ios|android|both]    # feature release: 1.0.1 -> 1.1.0, plus build +1
//   node scripts/bump-version.mjs version 1.2.0 [ios|android|both]    # explicit version, plus build +1
//   Add --dry-run to print the result without writing app.json.
//
// The marketing version (expo.version) is shared by iOS and Android. Build numbers are NOT shared:
// ios.buildNumber and android.versionCode each only go up on their own, and may differ.
// For "version", the platform defaults to both. Over-the-air updates never change these numbers.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_JSON = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'app.json');
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const PLATFORMS = ['ios', 'android', 'both'];

function currentBuild(value, name) {
  const n = Number(value ?? 0);
  if (!Number.isInteger(n)) throw new Error(name + ' must be an integer');
  return n;
}

export function nextVersion(current, arg) {
  const m = SEMVER.exec(current);
  if (!m) throw new Error('expo.version is not semver: ' + current);
  const [major, minor, patch] = m.slice(1).map(Number);
  if (!arg || arg === 'patch') return major + '.' + minor + '.' + (patch + 1);
  if (arg === 'minor') return major + '.' + (minor + 1) + '.0';
  if (arg === 'major') return (major + 1) + '.0.0';
  if (SEMVER.test(arg)) return arg;
  throw new Error('Expected patch, minor, major or an explicit x.y.z version, got "' + arg + '"');
}

/** Bumps each selected platform's own build number by 1, and optionally the shared version. */
export function bump(appJson, { platform = 'both', version = null } = {}) {
  if (!PLATFORMS.includes(platform)) throw new Error('Platform must be ios, android or both (got "' + platform + '")');
  const expo = appJson.expo;
  const snapshot = () => ({ version: expo.version, ios: expo.ios?.buildNumber, android: expo.android?.versionCode });
  const before = snapshot();
  if (version !== null) expo.version = nextVersion(expo.version, version);
  if (platform === 'ios' || platform === 'both') {
    expo.ios = { ...expo.ios, buildNumber: String(currentBuild(expo.ios?.buildNumber, 'ios.buildNumber') + 1) };
  }
  if (platform === 'android' || platform === 'both') {
    expo.android = { ...expo.android, versionCode: currentBuild(expo.android?.versionCode, 'android.versionCode') + 1 };
  }
  return { before, after: snapshot() };
}

const USAGE = 'Usage: bump-version.mjs build <ios|android|both> [--dry-run]\n       bump-version.mjs version [patch|minor|major|x.y.z] [ios|android|both] [--dry-run]';

export function parseArgs(argv) {
  const dryRun = argv.includes('--dry-run');
  const args = argv.filter((a) => a !== '--dry-run');
  const mode = args.shift();
  if (mode === 'build') {
    if (args.length !== 1 || !PLATFORMS.includes(args[0])) throw new Error('build needs a platform: ios, android or both.\n' + USAGE);
    return { mode, platform: args[0], version: null, dryRun };
  }
  if (mode === 'version') {
    let platform = 'both';
    if (args.length && PLATFORMS.includes(args[args.length - 1])) platform = args.pop();
    if (args.length > 1) throw new Error('Too many arguments.\n' + USAGE);
    return { mode, platform, version: args[0] ?? 'patch', dryRun };
  }
  throw new Error(USAGE);
}

function main(argv) {
  const opts = parseArgs(argv);
  const appJson = JSON.parse(fs.readFileSync(APP_JSON, 'utf8'));
  const { before, after } = bump(appJson, { platform: opts.platform, version: opts.version });
  const fmt = (v) => v.version + ' (iOS build ' + v.ios + ', Android versionCode ' + v.android + ')';
  console.log('before: ' + fmt(before));
  console.log('after:  ' + fmt(after) + (opts.dryRun ? '  (dry run, app.json not written)' : ''));
  if (!opts.dryRun) fs.writeFileSync(APP_JSON, JSON.stringify(appJson, null, 2) + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error('bump-version: ' + err.message);
    process.exit(1);
  }
}

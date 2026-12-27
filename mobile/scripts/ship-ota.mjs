#!/usr/bin/env node
// Ships an over-the-air update to 1.0.1 users in one command (see RELEASING.md).
//
//   node scripts/ship-ota.mjs --message "Compact lists" [--platform ios|android|all] [--check]
//   node scripts/ship-ota.mjs --message "Compact lists" --yes                 # preview -> verify -> production -> verify
//   node scripts/ship-ota.mjs --export-only --out <dir> [--platform ...]      # on the Mac: bundle only, nothing uploaded
//   node scripts/ship-ota.mjs --message "..." --export-dir <dir> --yes        # on the box: sign + upload that export
//
// Checks (always run first, also with --check):
//   - on main (or a mobile/release-* hotfix branch), clean working tree
//   - mobile/.env.local exists (its EXPO_PUBLIC_* values are baked into the JS)
//   - production fingerprint runtime equals the target runtime for each platform; refuses otherwise
// The signing key (/workspace/tc-updates/keys/private-key.pem) and Blob token stay on the machine that publishes.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MOBILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Production runtime versions of the shipped store builds, per store version.
const TARGETS = {
  '1.0.1': {
    ios: 'd5dd9eb302ceacbab7d10ecaf3d8c6d26bafcde2',
    android: '5d228821ff160b960dd99e313e09640ad1f8bb68',
  },
  // Read from the shipped binaries: iOS build 14 (EXUpdates.bundle/fingerprint), Android vc12 (assets/fingerprint).
  '1.0.2': {
    ios: '577fb3365313314f4e27e3c975d3cbe2c9424f72',
    android: '6d5f61d9e8ada2da073efd038a13db08ec0677de',
  },
};

/** @param {string} cmd @param {string[]} args @param {{ capture?: boolean, env?: Record<string,string> }} [opts] */
function run(cmd, args, { capture = false, env } = {}) {
  const res = spawnSync(cmd, args, { cwd: MOBILE, env: { ...process.env, ...env }, encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit', maxBuffer: 64 * 1024 * 1024 });
  if (res.status !== 0) throw new Error(cmd + ' ' + args.join(' ') + ' failed' + (capture ? ': ' + (res.stderr || '').slice(-2000) : ''));
  return res.stdout ?? '';
}

/** @typedef {{ platform: string, yes: boolean, check: boolean, exportOnly: boolean, message?: string, out?: string, exportDir?: string, update?: string, help?: boolean, platforms: string[] }} Opts */
/** @param {string[]} argv @returns {Opts} */
function parseArgs(argv) {
  const o = /** @type {Opts} */ ({ platform: 'all', yes: false, check: false, exportOnly: false });
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) throw new Error(a + ' needs a value'); return v; };
    if (a === '--message' || a === '-m') o.message = next();
    else if (a === '--platform') o.platform = next();
    else if (a === '--yes') o.yes = true;
    else if (a === '--check') o.check = true;
    else if (a === '--export-only') o.exportOnly = true;
    else if (a === '--out') o.out = next();
    else if (a === '--export-dir') o.exportDir = next();
    else if (a === '--update') o.update = next();
    else if (a === '--help' || a === '-h') o.help = true;
    else throw new Error('Unknown argument: ' + a);
  }
  if (!['ios', 'android', 'all'].includes(o.platform)) throw new Error('--platform must be ios, android or all');
  if (o.exportOnly && !o.out) throw new Error('--export-only needs --out <dir>');
  if (o.exportOnly && o.exportDir) throw new Error('Use either --export-only or --export-dir');
  if (!o.help && !o.exportOnly && !o.message) throw new Error('--message "..." is required');
  o.platforms = /** @type {string[]} */ (o.platform === 'all' ? ['ios', 'android'] : [o.platform]);
  return o;
}

/** @param {string} platform */
function resolveRuntime(platform) {
  const out = run('npx', ['expo-updates', 'runtimeversion:resolve', '--platform', platform], { capture: true, env: { TC_UPDATES_CHANNEL: 'production' } });
  return JSON.parse(out.slice(out.indexOf('{'))).runtimeVersion;
}

/** @param {Opts} o */
function checks(o) {
  const problems = [];
  const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { capture: true }).trim();
  if (branch !== 'main' && !/^mobile\/release-/.test(branch)) problems.push('not on main (or a mobile/release-* hotfix branch): on "' + branch + '"');
  // An untracked node_modules symlink is local setup, not source; the node_modules/ ignore rule only matches directories.
  const dirty = run('git', ['status', '--porcelain'], { capture: true }).split('\n').filter((l) => {
    if (!l) return false;
    if (/^\?\? (mobile\/)?node_modules$/.test(l)) {
      const st = fs.lstatSync(path.join(MOBILE, 'node_modules'), { throwIfNoEntry: false });
      return !(st && st.isSymbolicLink());
    }
    return true;
  }).join('\n').trim();
  if (dirty) problems.push('working tree is not clean:\n' + dirty);
  if (!o.exportOnly && !fs.existsSync(path.join(MOBILE, '.env.local'))) problems.push('mobile/.env.local is missing');
  const version = JSON.parse(fs.readFileSync(path.join(MOBILE, 'app.json'), 'utf8')).expo.version;
  const target = /** @type {Record<string, Record<string,string>>} */ (TARGETS)[version];
  if (!target) problems.push('no target runtime recorded for store version ' + version);
  else {
    for (const p of o.platforms) {
      const rv = resolveRuntime(p);
      if (rv !== target[p]) problems.push(p + ' fingerprint ' + rv + ' != shipped runtime ' + target[p] + ' (native change? needs a store build)');
      else console.log('ok  ' + p + ' runtime ' + rv);
    }
  }
  if (o.exportDir) {
    const dir = path.resolve(o.exportDir);
    if (!fs.existsSync(path.join(dir, 'metadata.json'))) problems.push('--export-dir ' + dir + ' has no metadata.json (not an expo export)');
    else {
      const meta = JSON.parse(fs.readFileSync(path.join(dir, 'metadata.json'), 'utf8'));
      for (const p of o.platforms) if (!meta.fileMetadata?.[p]) problems.push('--export-dir ' + dir + ' has no ' + p + ' bundle');
    }
  }
  if (!problems.length) console.log('ok  branch ' + branch + ', clean tree, version ' + version);
  return problems;
}

/** @param {Opts} o @param {string} channel @param {string[]} [extra] */
function publishArgs(o, channel, extra = []) {
  const a = ['scripts/publish-update.mjs', '--channel', channel, '--platform', o.platform, '--message', /** @type {string} */ (o.message)];
  if (o.update) a.push('--update', o.update);
  if (o.exportDir) a.push('--export-dir', o.exportDir);
  return a.concat(extra);
}

/** @param {Opts} o */
function currentProductionIds(o) {
  const out = run('node', ['scripts/publish-update.mjs', '--channel', 'production', '--platform', o.platform, '--list'], { capture: true });
  const ids = /** @type {Record<string,string>} */ ({});
  for (const line of out.split('\n')) {
    const m = /^(ios|android) \(production.*current = (\S+)/.exec(line);
    if (m) ids[m[1]] = m[2];
  }
  return ids;
}

function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 15).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    return;
  }
  const problems = checks(o);
  if (problems.length) {
    console.error('Refusing to ship:\n- ' + problems.join('\n- '));
    process.exit(1);
  }
  if (o.check) { console.log('Checks passed (nothing published).'); return; }

  if (o.exportOnly) {
    const out = path.resolve(/** @type {string} */ (o.out));
    fs.rmSync(out, { recursive: true, force: true });
    run('npx', ['expo', 'export', ...o.platforms.flatMap((p) => ['--platform', p ?? '']), '--output-dir', out], { env: { TC_UPDATES_CHANNEL: 'production' } });
    console.log('Export written to ' + out + '. Copy it to the box and run ship-ota with --export-dir ' + out);
    return;
  }

  if (!o.yes) {
    console.log('Checks passed. Re-run with --yes to publish preview -> verify -> production.');
    return;
  }

  const before = currentProductionIds(o);

  console.log('\n== preview');
  run('node', publishArgs(o, 'preview'));
  run('node', ['scripts/verify-update.mjs', '--channel', 'preview', '--platform', /** @type {string} */ (o.platform)]);

  console.log('\n== production');
  run('node', publishArgs(o, 'production', ['--yes']));
  run('node', ['scripts/verify-update.mjs', '--channel', 'production', '--platform', /** @type {string} */ (o.platform)]);

  console.log('\nShipped. Rollback to the previous production update:');
  for (const p of o.platforms) {
    const id = before[p];
    if (id && /^[0-9a-f-]{36}$/.test(id)) console.log('  node scripts/publish-update.mjs --channel production --yes --platform ' + p + ' --rollback-to ' + id);
    else console.log('  node scripts/publish-update.mjs --channel production --yes --platform ' + p + ' --rollback-embedded   # nothing was published before');
  }
  console.log('Then tag locally: git tag -a mobile-v<version>-ota<n> -m "..."');
}

try { main(); } catch (err) { console.error('ship-ota: ' + (err instanceof Error ? err.message : String(err))); process.exit(1); }

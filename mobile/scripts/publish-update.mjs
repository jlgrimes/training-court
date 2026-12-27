#!/usr/bin/env node
// Publishes an over-the-air update to the self-hosted Expo Updates server (updates.trainingcourt.app).
//
//   node scripts/publish-update.mjs --channel preview [--platform ios|android|all] [--message "..."]
//   node scripts/publish-update.mjs --channel production --yes [--message "..."]
//   node scripts/publish-update.mjs --channel production --yes --rollback-to <updateId>   # republish an older update as the newest
//   node scripts/publish-update.mjs --channel production --yes --rollback-embedded        # send everyone back to the store build's JS
//   node scripts/publish-update.mjs --channel production --list
//   node scripts/publish-update.mjs --channel preview --dry-run --out /tmp/tc-ota [--asset-base-url http://localhost:8787]
//   node scripts/publish-update.mjs --channel preview --export-dir <dir>   # sign + upload an export made on another machine
//   node scripts/publish-update.mjs --channel production --yes --update 2   # label shown in Settings: "1.0.1 (update 2)"
//
// Update numbers: each OTA update gets a number within its store version (see RELEASING.md). Pass --update <n>,
// or leave it out and the script uses one more than the highest number already published for this channel,
// runtime and platform (counting from 1). The number is stored in the manifest's extra.tc.update, which the
// app shows at the bottom of Settings, and in the archived record.
//
// What it does (normal publish): checks .env.local exists (EXPO_PUBLIC_* values are baked into the JS),
// resolves each platform's fingerprint runtime version, runs "expo export", builds one manifest per
// platform, signs it on this machine with the private key, uploads assets (content-addressed, so
// unchanged files are skipped), then an archived record, and the channel pointer LAST. The server only
// ever reads the pointer, so a half-finished publish is never visible to the app.
//
// Secrets (never printed, never committed):
//   TC_UPDATES_PRIVATE_KEY   path to the signing key   (default /workspace/tc-updates/keys/private-key.pem)
//   BLOB_READ_WRITE_TOKEN    Vercel Blob token, or a file at TC_UPDATES_BLOB_TOKEN_FILE
//                            (default /workspace/tc-updates/keys/blob-token)
import { spawnSync } from 'node:child_process';
import { randomUUID, createVerify, X509Certificate } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { updatePointer, rollbackPointer, signRSASHA256, sha256, md5Hex, base64url } from '../../updates-server/lib/signing.js';
import { pointerPath, recordPath, assetPath } from '../../updates-server/lib/storage.js';

const MOBILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHANNELS = ['production', 'preview'];
const ALL_PLATFORMS = ['ios', 'android'];
const DEFAULT_KEY = '/workspace/tc-updates/keys/private-key.pem';
const DEFAULT_TOKEN_FILE = '/workspace/tc-updates/keys/blob-token';

const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp',
  svg: 'image/svg+xml', ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2',
  json: 'application/json', xml: 'application/xml', js: 'application/javascript', hbc: 'application/javascript', html: 'text/html',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', mp4: 'video/mp4', lottie: 'application/json',
};

export function parseArgs(argv) {
  const opts = { platform: 'all', dryRun: false, yes: false, list: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(a + ' needs a value');
      return v;
    };
    if (a === '--channel') opts.channel = next();
    else if (a === '--platform') opts.platform = next();
    else if (a === '--message') opts.message = next();
    else if (a === '--update') opts.update = next();
    else if (a === '--rollback-to') opts.rollbackTo = next().toLowerCase();
    else if (a === '--rollback-embedded') opts.rollbackEmbedded = true;
    else if (a === '--runtime-version') opts.runtimeVersion = next();
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--export-dir') opts.exportDir = next();
    else if (a === '--out') opts.out = next();
    else if (a === '--asset-base-url') opts.assetBaseUrl = next().replace(/\/+$/, '');
    else if (a === '--list') opts.list = true;
    else if (a === '--yes') opts.yes = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else throw new Error('Unknown argument: ' + a);
  }
  if (opts.help) return opts;
  if (!CHANNELS.includes(opts.channel)) throw new Error('--channel must be one of ' + CHANNELS.join(', '));
  if (![...ALL_PLATFORMS, 'all'].includes(opts.platform)) throw new Error('--platform must be ios, android or all');
  if (opts.update !== undefined && !/^[1-9][0-9]*$/.test(opts.update)) throw new Error('--update expects a positive whole number');
  if (opts.update !== undefined) opts.update = Number(opts.update);
  if (opts.update !== undefined && (opts.rollbackTo || opts.rollbackEmbedded)) throw new Error('--update cannot be combined with a rollback');
  if (opts.rollbackTo && opts.rollbackEmbedded) throw new Error('Use either --rollback-to or --rollback-embedded, not both');
  if (opts.rollbackTo && !/^[0-9a-f-]{36}$/.test(opts.rollbackTo)) throw new Error('--rollback-to expects an update id (UUID)');
  if (opts.dryRun && !opts.out) throw new Error('--dry-run needs --out <dir>');
  if (opts.channel === 'production' && !opts.dryRun && !opts.list && !opts.yes) {
    throw new Error('Publishing to production reaches every user. Re-run with --yes once preview looks right.');
  }
  opts.platforms = opts.platform === 'all' ? ALL_PLATFORMS : [opts.platform];
  return opts;
}

function run(cmd, args, { env, capture = false } = {}) {
  const res = spawnSync(cmd, args, {
    cwd: MOBILE,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (res.status !== 0) {
    throw new Error(cmd + ' ' + args.join(' ') + ' failed' + (capture ? ': ' + (res.stderr || '').slice(-2000) : ''));
  }
  return res.stdout;
}

export function resolveRuntimeVersion(platform, channel) {
  const out = run('npx', ['expo-updates', 'runtimeversion:resolve', '--platform', platform], { env: { TC_UPDATES_CHANNEL: channel }, capture: true });
  const rv = JSON.parse(out.slice(out.indexOf('{'))).runtimeVersion;
  if (!rv || typeof rv !== 'string') throw new Error('Could not resolve runtime version for ' + platform);
  return rv;
}

function loadPrivateKey() {
  const keyPath = process.env.TC_UPDATES_PRIVATE_KEY || DEFAULT_KEY;
  if (!fs.existsSync(keyPath)) throw new Error('Signing key not found at ' + keyPath + ' (set TC_UPDATES_PRIVATE_KEY)');
  const pem = fs.readFileSync(keyPath, 'utf8');
  // Refuse to publish with a key the shipped certificate can't verify: the app would reject every update.
  const cert = new X509Certificate(fs.readFileSync(path.join(MOBILE, 'certs/certificate.pem')));
  const probe = 'training-court-key-check';
  const v = createVerify('RSA-SHA256');
  v.update(probe, 'utf8');
  if (!v.verify(cert.publicKey, signRSASHA256(probe, pem), 'base64')) {
    throw new Error('Private key does not match mobile/certs/certificate.pem');
  }
  if (new Date(cert.validTo) < new Date()) throw new Error('Code signing certificate expired on ' + cert.validTo);
  return pem;
}

function blobToken() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN.trim();
  const file = process.env.TC_UPDATES_BLOB_TOKEN_FILE || DEFAULT_TOKEN_FILE;
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  throw new Error('No Vercel Blob token: set BLOB_READ_WRITE_TOKEN or put it in ' + file);
}

/** Storage backend: Vercel Blob for real publishes, a local folder for --dry-run. */
async function makeStore(opts) {
  if (opts.dryRun) {
    const out = path.resolve(opts.out);
    const base = opts.assetBaseUrl || 'http://localhost:8787';
    const file = (p) => path.join(out, p);
    return {
      describe: 'local folder ' + out,
      async exists(p) { return fs.existsSync(file(p)) ? base + '/' + p : null; },
      async put(p, body) {
        fs.mkdirSync(path.dirname(file(p)), { recursive: true });
        fs.writeFileSync(file(p), body);
        return base + '/' + p;
      },
      async get(p) { return fs.existsSync(file(p)) ? JSON.parse(fs.readFileSync(file(p), 'utf8')) : null; },
      async list(prefix) {
        const dir = file(prefix);
        return fs.existsSync(dir) ? fs.readdirSync(dir).map((n) => ({ pathname: prefix + n, uploadedAt: fs.statSync(path.join(dir, n)).mtime })) : [];
      },
    };
  }
  const { put, head, list, BlobNotFoundError } = await import('@vercel/blob');
  const token = blobToken();
  const headOrNull = async (p) => {
    try {
      return await head(p, { token });
    } catch (err) {
      if (err instanceof BlobNotFoundError) return null;
      throw err;
    }
  };
  return {
    describe: 'Vercel Blob',
    async exists(p) { return (await headOrNull(p))?.url ?? null; },
    async put(p, body, { contentType, maxAge, overwrite }) {
      const res = await put(p, body, { access: 'public', token, contentType, addRandomSuffix: false, allowOverwrite: overwrite, cacheControlMaxAge: maxAge });
      return res.url;
    },
    async get(p) {
      const h = await headOrNull(p);
      if (!h) return null;
      const res = await fetch(h.url + '?v=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('fetch ' + p + ' failed: ' + res.status);
      return res.json();
    },
    async list(prefix) {
      const out = [];
      let cursor;
      do {
        const page = await list({ prefix, cursor, token });
        out.push(...page.blobs);
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return out;
    },
  };
}

/** Describes one exported file as a manifest asset and uploads it (once) under its content hash. */
async function uploadAsset(store, absPath, ext, isLaunch) {
  const buf = fs.readFileSync(absPath);
  const digest = sha256(buf);
  const p = assetPath(digest.toString('hex'));
  const contentType = isLaunch ? 'application/javascript' : MIME[(ext || '').toLowerCase()] || 'application/octet-stream';
  let url = await store.exists(p);
  let uploaded = false;
  if (!url) {
    url = await store.put(p, buf, { contentType, maxAge: 31536000, overwrite: true });
    uploaded = true;
  }
  const asset = { hash: base64url(digest), key: md5Hex(buf), contentType, url };
  if (!isLaunch && ext) asset.fileExtension = '.' + ext;
  return { asset, uploaded, bytes: buf.length };
}

function gitCommit() {
  try {
    const sha = run('git', ['rev-parse', '--short', 'HEAD'], { capture: true }).trim();
    const dirty = run('git', ['status', '--porcelain', '--', '.', '../packages'], { capture: true }).trim() !== '';
    return sha + (dirty ? '-dirty' : '');
  } catch {
    return 'unknown';
  }
}

/** Highest update number recorded for this channel/runtime/platform, or 0 if none has one. */
async function highestUpdateNumber(store, { channel, runtimeVersion, platform }) {
  const blobs = await store.list('updates/' + channel + '/' + runtimeVersion + '/' + platform + '/');
  let max = 0;
  for (const b of blobs) {
    const rec = await store.get(b.pathname);
    const n = Number(rec?.update ?? 0);
    if (Number.isInteger(n) && n > max) max = n;
  }
  return max;
}

async function writeUpdate(store, { channel, runtimeVersion, platform, manifest, privateKeyPem, message, commit, update }) {
  const pointer = updatePointer({ channel, runtimeVersion, platform, manifest, privateKeyPem });
  const record = { ...pointer.current, publishedAt: pointer.publishedAt, message: message ?? null, commit, update: update ?? manifest.extra?.tc?.update ?? null };
  await store.put(recordPath({ channel, runtimeVersion, platform, id: manifest.id }), JSON.stringify(record, null, 2), { contentType: 'application/json', maxAge: 31536000, overwrite: false });
  await store.put(pointerPath({ channel, runtimeVersion, platform }), JSON.stringify(pointer), { contentType: 'application/json', maxAge: 60, overwrite: true });
}

async function publish(opts, store, privateKeyPem, runtimeVersions) {
  if (!fs.existsSync(path.join(MOBILE, '.env.local'))) {
    throw new Error('mobile/.env.local is missing; the bundle would ship without its Supabase settings.');
  }
  const env = { TC_UPDATES_CHANNEL: opts.channel };
  // --export-dir: publish an export made elsewhere (e.g. "expo export" on the Mac), so this machine only signs and uploads.
  const prebuilt = Boolean(opts.exportDir);
  const outDir = prebuilt ? path.resolve(opts.exportDir) : fs.mkdtempSync(path.join(os.tmpdir(), 'tc-ota-export-'));
  if (prebuilt) {
    if (!fs.existsSync(path.join(outDir, 'metadata.json'))) throw new Error('--export-dir ' + outDir + ' has no metadata.json (not an expo export)');
    console.log('Using prebuilt export ' + outDir);
  } else {
    console.log('Exporting JS bundles (' + opts.platforms.join(', ') + ')...');
    run('npx', ['expo', 'export', ...opts.platforms.flatMap((p) => ['--platform', p]), '--output-dir', outDir], { env });
  }
  const expoClient = JSON.parse(run('npx', ['expo', 'config', '--type', 'public', '--json'], { env, capture: true }));
  const metadata = JSON.parse(fs.readFileSync(path.join(outDir, 'metadata.json'), 'utf8'));

  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const commit = gitCommit();
  // One update number for every platform in this publish.
  let update = opts.update;
  if (update === undefined) {
    let max = 0;
    for (const platform of opts.platforms) {
      max = Math.max(max, await highestUpdateNumber(store, { channel: opts.channel, runtimeVersion: runtimeVersions[platform], platform }));
    }
    update = max + 1;
  }
  console.log('Update number: ' + update);
  for (const platform of opts.platforms) {
    const fm = metadata.fileMetadata?.[platform];
    if (!fm) throw new Error('expo export produced no ' + platform + ' bundle');
    let uploaded = 0;
    let bytes = 0;
    const launch = await uploadAsset(store, path.join(outDir, fm.bundle), null, true);
    uploaded += launch.uploaded ? 1 : 0;
    bytes += launch.uploaded ? launch.bytes : 0;
    const assets = [];
    for (const a of fm.assets) {
      const r = await uploadAsset(store, path.join(outDir, a.path), a.ext, false);
      assets.push(r.asset);
      uploaded += r.uploaded ? 1 : 0;
      bytes += r.uploaded ? r.bytes : 0;
    }
    const manifest = {
      id,
      createdAt,
      runtimeVersion: runtimeVersions[platform],
      launchAsset: launch.asset,
      assets,
      metadata: {},
      extra: { expoClient, tc: { channel: opts.channel, commit, message: opts.message ?? null, update } },
    };
    await writeUpdate(store, { channel: opts.channel, runtimeVersion: runtimeVersions[platform], platform, manifest, privateKeyPem, message: opts.message, commit, update });
    console.log('  ' + platform + ': ' + (assets.length + 1) + ' files, ' + uploaded + ' new (' + (bytes / 1e6).toFixed(1) + ' MB uploaded)');
  }
  if (!prebuilt) fs.rmSync(outDir, { recursive: true, force: true });
  return id;
}

async function republish(opts, store, privateKeyPem, runtimeVersions) {
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  for (const platform of opts.platforms) {
    const runtimeVersion = runtimeVersions[platform];
    const rec = await store.get(recordPath({ channel: opts.channel, runtimeVersion, platform, id: opts.rollbackTo }));
    if (!rec) throw new Error('No ' + platform + ' update ' + opts.rollbackTo + ' on ' + opts.channel + ' for runtime ' + runtimeVersion);
    const old = JSON.parse(rec.manifest);
    // Clients only move to a manifest that's newer than what they run, so the old update goes out
    // again under a fresh id and timestamp, pointing at the same (immutable) assets.
    const manifest = { ...old, id, createdAt, extra: { ...old.extra, tc: { ...(old.extra?.tc ?? {}), republishedFrom: opts.rollbackTo } } };
    await writeUpdate(store, { channel: opts.channel, runtimeVersion, platform, manifest, privateKeyPem, message: 'republish of ' + opts.rollbackTo, commit: old.extra?.tc?.commit ?? 'unknown' });
    console.log('  ' + platform + ': republished ' + opts.rollbackTo + ' as ' + id);
  }
  return id;
}

async function rollbackToEmbedded(opts, store, privateKeyPem, runtimeVersions) {
  for (const platform of opts.platforms) {
    const runtimeVersion = runtimeVersions[platform];
    const pointer = rollbackPointer({ channel: opts.channel, runtimeVersion, platform, privateKeyPem });
    await store.put(pointerPath({ channel: opts.channel, runtimeVersion, platform }), JSON.stringify(pointer), { contentType: 'application/json', maxAge: 60, overwrite: true });
    console.log('  ' + platform + ': clients on runtime ' + runtimeVersion + ' will go back to the JS in their store build');
  }
}

async function listUpdates(opts, store, runtimeVersions) {
  for (const platform of opts.platforms) {
    const runtimeVersion = runtimeVersions[platform];
    const pointer = await store.get(pointerPath({ channel: opts.channel, runtimeVersion, platform }));
    const current = pointer?.current?.type === 'update' ? pointer.current.id : pointer?.current?.type ?? 'nothing published';
    console.log(platform + ' (' + opts.channel + ', runtime ' + runtimeVersion + '): current = ' + current);
    const blobs = await store.list('updates/' + opts.channel + '/' + runtimeVersion + '/' + platform + '/');
    for (const b of blobs.sort((x, y) => new Date(y.uploadedAt) - new Date(x.uploadedAt))) {
      console.log('  ' + path.basename(b.pathname, '.json') + '  ' + new Date(b.uploadedAt).toISOString());
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 26).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    return;
  }
  const runtimeVersions = {};
  for (const p of opts.platforms) runtimeVersions[p] = opts.runtimeVersion || resolveRuntimeVersion(p, opts.channel);
  for (const p of opts.platforms) console.log('runtime ' + p + ': ' + runtimeVersions[p]);

  const store = await makeStore(opts);
  if (opts.list) return listUpdates(opts, store, runtimeVersions);

  const privateKeyPem = loadPrivateKey();
  console.log('Publishing to ' + opts.channel + ' via ' + store.describe);
  if (opts.rollbackEmbedded) return rollbackToEmbedded(opts, store, privateKeyPem, runtimeVersions);
  const id = opts.rollbackTo ? await republish(opts, store, privateKeyPem, runtimeVersions) : await publish(opts, store, privateKeyPem, runtimeVersions);
  console.log('Published update ' + id + ' to ' + opts.channel + '. Apps pick it up on their next launch and run it on the one after.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('publish-update: ' + err.message);
    process.exit(1);
  });
}

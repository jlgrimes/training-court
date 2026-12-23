#!/usr/bin/env node
// Checks a published update end to end, the way the app would:
//   node scripts/verify-update.mjs --channel preview [--platform ios|android|all] [--url https://updates.trainingcourt.app/manifest]
// Asks the server for the manifest with the app's headers, verifies the signature against
// certs/certificate.pem, then downloads every asset and checks its SHA-256 against the manifest.
import { createVerify, createHash, X509Certificate } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveRuntimeVersion } from './publish-update.mjs';

const MOBILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const url = opt('--url', 'https://updates.trainingcourt.app/manifest');
const channel = opt('--channel', 'production');
const platforms = opt('--platform', 'all') === 'all' ? ['ios', 'android'] : [opt('--platform')];
const cert = new X509Certificate(fs.readFileSync(path.join(MOBILE, 'certs/certificate.pem')));

function parseMultipart(contentType, text) {
  const boundary = /boundary=(.+)$/.exec(contentType)[1];
  const parts = {};
  for (const chunk of text.split('--' + boundary)) {
    if (!chunk.trim() || chunk.trim() === '--') continue;
    const [head, ...rest] = chunk.replace(/^\r\n/, '').split('\r\n\r\n');
    const headers = Object.fromEntries(head.split('\r\n').map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).toLowerCase(), l.slice(i + 1).trim()]; }));
    parts[/name="([^"]+)"/.exec(headers['content-disposition'])[1]] = { headers, body: rest.join('\r\n\r\n').replace(/\r\n$/, '') };
  }
  return parts;
}

function verifySignature(body, sfv) {
  const sig = /sig="([^"]+)"/.exec(sfv ?? '')?.[1];
  if (!sig) return false;
  const v = createVerify('RSA-SHA256');
  v.update(body, 'utf8');
  return v.verify(cert.publicKey, sig, 'base64');
}

let failed = false;
for (const platform of platforms) {
  const runtimeVersion = opt('--runtime-version') || resolveRuntimeVersion(platform, channel);
  const res = await fetch(url, {
    headers: {
      'expo-protocol-version': '1',
      'expo-platform': platform,
      'expo-runtime-version': runtimeVersion,
      'expo-channel-name': channel,
      'expo-expect-signature': 'sig, keyid="main", alg="rsa-v1_5-sha256"',
      accept: 'application/expo+json;q=0.9, application/json;q=0.8, multipart/mixed',
    },
  });
  const tag = platform + ' ' + channel + ' ' + runtimeVersion.slice(0, 10);
  if (res.status === 204) { console.log(tag + ': no update published'); continue; }
  if (res.status !== 200) { console.log(tag + ': HTTP ' + res.status + ' ' + (await res.text())); failed = true; continue; }
  const parts = parseMultipart(res.headers.get('content-type'), await res.text());
  const part = parts.manifest ?? parts.directive;
  if (!verifySignature(part.body, part.headers['expo-signature'])) { console.log(tag + ': SIGNATURE DOES NOT VERIFY'); failed = true; continue; }
  if (parts.directive) { console.log(tag + ': signed directive ' + part.body); continue; }
  const manifest = JSON.parse(part.body);
  let bad = 0;
  for (const asset of [manifest.launchAsset, ...manifest.assets]) {
    const r = await fetch(asset.url);
    const buf = Buffer.from(await r.arrayBuffer());
    const hash = createHash('sha256').update(buf).digest('base64url');
    if (!r.ok || hash !== asset.hash) { bad++; console.log('  bad asset ' + asset.key + ' (' + r.status + ')'); }
  }
  if (bad) failed = true;
  console.log(tag + ': update ' + manifest.id + ', signature OK, ' + (manifest.assets.length + 1 - bad) + '/' + (manifest.assets.length + 1) + ' assets match their hashes');
}
process.exit(failed ? 1 : 0);

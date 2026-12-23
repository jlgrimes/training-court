import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';

import { handleManifest, parseManifestRequest, decide, buildMultipart } from '../lib/protocol.js';
import { pointerPath, recordPath, blobBaseUrl, fetchPointer } from '../lib/storage.js';
import { updatePointer, rollbackPointer, signatureHeader } from '../lib/signing.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const RT = 'd5dd9eb302ceacbab7d10ecaf3d8c6d26bafcde2';
const UPDATE_ID = '0b4c2f5e-8d7a-4b8e-9a54-6f1f0c3c2b11';
const EMBEDDED_ID = '11111111-2222-4333-8444-555555555555';

const manifest = {
  id: UPDATE_ID,
  createdAt: '2026-12-15T15:00:00.000Z',
  runtimeVersion: RT,
  launchAsset: { hash: 'abc', key: 'k1', contentType: 'application/javascript', fileExtension: '.bundle', url: 'https://blob.example/assets/1' },
  assets: [],
  metadata: {},
  extra: { expoClient: { name: 'Training Court' } },
};

const baseHeaders = {
  'expo-protocol-version': '1',
  'expo-platform': 'ios',
  'expo-runtime-version': RT,
  accept: 'application/expo+json;q=0.9, application/json;q=0.8, multipart/mixed',
  'expo-expect-signature': 'sig, keyid="main", alg="rsa-v1_5-sha256"',
};

function req(headers = {}, method = 'GET') {
  const h = { ...baseHeaders, ...headers };
  for (const k of Object.keys(h)) if (h[k] === undefined) delete h[k];
  return new Request('https://updates.trainingcourt.app/manifest', { method, headers: h });
}

function store(pointers) {
  const calls = [];
  return {
    calls,
    loadPointer: async (key) => {
      calls.push(key);
      return pointers[pointerPath(key)] ?? null;
    },
  };
}

/** Minimal multipart/mixed parser for assertions. */
async function parseMultipart(res) {
  const ct = res.headers.get('content-type');
  const boundary = /boundary=(.+)$/.exec(ct)[1];
  const text = await res.text();
  const parts = {};
  for (const chunk of text.split('--' + boundary)) {
    if (!chunk.trim() || chunk.trim() === '--') continue;
    const [head, ...rest] = chunk.replace(/^\r\n/, '').split('\r\n\r\n');
    const body = rest.join('\r\n\r\n').replace(/\r\n$/, '');
    const headers = Object.fromEntries(head.split('\r\n').map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).toLowerCase(), l.slice(i + 1).trim()]; }));
    const name = /name="([^"]+)"/.exec(headers['content-disposition'])[1];
    parts[name] = { headers, body };
  }
  return parts;
}

function verifySig(body, sfv) {
  const sig = /sig="([^"]+)"/.exec(sfv)[1];
  assert.match(sfv, /keyid="main"/);
  const v = createVerify('RSA-SHA256');
  v.update(body, 'utf8');
  return v.verify(publicKey, sig, 'base64');
}

function assertCommonHeaders(res) {
  assert.equal(res.headers.get('expo-protocol-version'), '1');
  assert.equal(res.headers.get('expo-sfv-version'), '0');
  assert.equal(res.headers.get('cache-control'), 'private, max-age=0');
}

const key = { channel: 'production', runtimeVersion: RT, platform: 'ios' };
const updatePtr = updatePointer({ ...key, manifest, privateKeyPem: privateKey });

test('rejects bad requests with 400', async () => {
  const s = store({});
  for (const h of [
    { 'expo-platform': 'web' },
    { 'expo-platform': undefined },
    { 'expo-runtime-version': undefined },
    { 'expo-runtime-version': '../../etc' },
    { 'expo-channel-name': 'prod/../x' },
    { 'expo-protocol-version': '0' },
  ]) {
    const res = await handleManifest(req(h), s);
    assert.equal(res.status, 400, JSON.stringify(h));
  }
  assert.equal(s.calls.length, 0);
});

test('rejects non-GET with 405', async () => {
  const res = await handleManifest(new Request('https://x/manifest', { method: 'POST', headers: baseHeaders }), store({}));
  assert.equal(res.status, 405);
});

test('204 with protocol headers when nothing is published for the runtime', async () => {
  const res = await handleManifest(req(), store({}));
  assert.equal(res.status, 204);
  assertCommonHeaders(res);
  assert.equal(await res.text(), '');
});

test('defaults to the production channel and honors expo-channel-name', async () => {
  const s = store({});
  await handleManifest(req(), s);
  await handleManifest(req({ 'expo-channel-name': 'preview', 'expo-platform': 'android' }), s);
  assert.deepEqual(s.calls, [key, { channel: 'preview', runtimeVersion: RT, platform: 'android' }]);
});

test('serves the signed manifest plus extensions as multipart/mixed', async () => {
  const res = await handleManifest(req(), store({ [pointerPath(key)]: updatePtr }));
  assert.equal(res.status, 200);
  assertCommonHeaders(res);
  assert.match(res.headers.get('content-type'), /^multipart\/mixed; boundary=/);
  const parts = await parseMultipart(res);
  assert.deepEqual(JSON.parse(parts.manifest.body), manifest);
  assert.match(parts.manifest.headers['content-type'], /^application\/json/);
  assert.ok(verifySig(parts.manifest.body, parts.manifest.headers['expo-signature']), 'manifest signature verifies');
  assert.deepEqual(JSON.parse(parts.extensions.body), { assetRequestHeaders: {} });
});

test('sends a signed noUpdateAvailable directive when the client already runs the latest update', async () => {
  const res = await handleManifest(req({ 'expo-current-update-id': UPDATE_ID.toUpperCase() }), store({ [pointerPath(key)]: updatePtr }));
  assert.equal(res.status, 200);
  const parts = await parseMultipart(res);
  assert.equal(parts.manifest, undefined);
  assert.deepEqual(JSON.parse(parts.directive.body), { type: 'noUpdateAvailable' });
  assert.ok(verifySig(parts.directive.body, parts.directive.headers['expo-signature']));
});

test('rollBackToEmbedded directive, and no-op once the client is back on the embedded update', async () => {
  const ptr = rollbackPointer({ ...key, privateKeyPem: privateKey, commitTime: '2026-12-15T16:00:00.000Z' });
  const s = store({ [pointerPath(key)]: ptr });
  const res = await handleManifest(req({ 'expo-current-update-id': UPDATE_ID, 'expo-embedded-update-id': EMBEDDED_ID }), s);
  const parts = await parseMultipart(res);
  assert.deepEqual(JSON.parse(parts.directive.body), { type: 'rollBackToEmbedded', parameters: { commitTime: '2026-12-15T16:00:00.000Z' } });
  assert.ok(verifySig(parts.directive.body, parts.directive.headers['expo-signature']));

  const res2 = await handleManifest(req({ 'expo-current-update-id': EMBEDDED_ID, 'expo-embedded-update-id': EMBEDDED_ID }), s);
  const parts2 = await parseMultipart(res2);
  assert.deepEqual(JSON.parse(parts2.directive.body), { type: 'noUpdateAvailable' });
});

test('refuses to send an unsigned update to a client that expects a signature', async () => {
  const unsigned = { ...updatePtr, current: { ...updatePtr.current, signature: undefined } };
  const res = await handleManifest(req(), store({ [pointerPath(key)]: unsigned }));
  assert.equal(res.status, 500);
  const ok = await handleManifest(req({ 'expo-expect-signature': undefined }), store({ [pointerPath(key)]: unsigned }));
  assert.equal(ok.status, 200);
});

test('JSON-only clients get the bare manifest; directives need multipart (406)', async () => {
  const res = await handleManifest(req({ accept: 'application/expo+json' }), store({ [pointerPath(key)]: updatePtr }));
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^application\/json/);
  const body = await res.text();
  assert.deepEqual(JSON.parse(body), manifest);
  assert.ok(verifySig(body, res.headers.get('expo-signature')));

  const ptr = rollbackPointer({ ...key, privateKeyPem: privateKey });
  const res2 = await handleManifest(req({ accept: 'application/json' }), store({ [pointerPath(key)]: ptr }));
  assert.equal(res2.status, 406);
});

test('storage errors become 502, not a broken update', async () => {
  const res = await handleManifest(req(), { loadPointer: async () => { throw new Error('boom'); } });
  assert.equal(res.status, 502);
});

test('decide ignores unknown pointer types', () => {
  assert.deepEqual(decide({ current: { type: 'mystery' } }, parseManifestRequest(new Headers(baseHeaders))), { kind: 'none' });
});

test('buildMultipart terminates with the closing boundary', () => {
  const body = buildMultipart([{ name: 'a', body: '{}' }], 'B');
  assert.equal(body, '--B\r\ncontent-disposition: form-data; name="a"\r\n\r\n{}\r\n--B--\r\n');
});

test('signatureHeader is an Expo SFV dictionary', () => {
  assert.match(signatureHeader('x', privateKey), /^sig="[A-Za-z0-9+/=]+", keyid="main", alg="rsa-v1_5-sha256"$/);
});

test('storage paths and Blob base URL', async () => {
  assert.equal(pointerPath(key), 'channels/production/' + RT + '/ios.json');
  assert.throws(() => pointerPath({ ...key, channel: '..' + '/x' }));
  assert.equal(recordPath({ ...key, id: UPDATE_ID }), 'updates/production/' + RT + '/ios/' + UPDATE_ID + '.json');
  assert.equal(blobBaseUrl({ UPDATES_BLOB_BASE_URL: 'https://abc.public.blob.vercel-storage.com/' }), 'https://abc.public.blob.vercel-storage.com');
  assert.equal(blobBaseUrl({ BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_AbC123_secret' }), 'https://abc123.public.blob.vercel-storage.com');
  assert.equal(blobBaseUrl({}), null);

  const seen = [];
  const fake = async (url) => { seen.push(url); return new Response('not found', { status: 404 }); };
  assert.equal(await fetchPointer('https://b', key, fake), null);
  assert.equal(seen[0], 'https://b/channels/production/' + RT + '/ios.json');
  const fake2 = async () => Response.json(updatePtr);
  assert.equal((await fetchPointer('https://b', key, fake2)).current.id, UPDATE_ID);
  await assert.rejects(fetchPointer('https://b', key, async () => new Response('', { status: 500 })));
});

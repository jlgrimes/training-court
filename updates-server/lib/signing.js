// Signing helpers for the publish script (runs on the box only; the server never imports this).
import { createHash, createSign } from 'node:crypto';

export const KEY_ID = 'main';
export const ALG = 'rsa-v1_5-sha256';

export function signRSASHA256(data, privateKeyPem) {
  const signer = createSign('RSA-SHA256');
  signer.update(data, 'utf8');
  signer.end();
  return signer.sign(privateKeyPem, 'base64');
}

/** Expo SFV dictionary for the expo-signature header. */
export function signatureHeader(data, privateKeyPem) {
  return 'sig="' + signRSASHA256(data, privateKeyPem) + '", keyid="' + KEY_ID + '", alg="' + ALG + '"';
}

export function base64url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function sha256(buf) {
  return createHash('sha256').update(buf).digest();
}

export function md5Hex(buf) {
  return createHash('md5').update(buf).digest('hex');
}

/** Builds a signed pointer for a normal update. manifest is an object; it's serialized exactly once. */
export function updatePointer({ channel, runtimeVersion, platform, manifest, privateKeyPem }) {
  const manifestString = JSON.stringify(manifest);
  return {
    schema: 1,
    channel,
    runtimeVersion,
    platform,
    publishedAt: new Date().toISOString(),
    current: { type: 'update', id: manifest.id, manifest: manifestString, signature: signatureHeader(manifestString, privateKeyPem) },
    noUpdate: noUpdateEntry(privateKeyPem),
  };
}

/** Builds a signed pointer that sends every client back to the update embedded in its store build. */
export function rollbackPointer({ channel, runtimeVersion, platform, privateKeyPem, commitTime = new Date().toISOString() }) {
  const directive = JSON.stringify({ type: 'rollBackToEmbedded', parameters: { commitTime } });
  return {
    schema: 1,
    channel,
    runtimeVersion,
    platform,
    publishedAt: new Date().toISOString(),
    current: { type: 'rollBackToEmbedded', directive, signature: signatureHeader(directive, privateKeyPem) },
    noUpdate: noUpdateEntry(privateKeyPem),
  };
}

function noUpdateEntry(privateKeyPem) {
  const directive = JSON.stringify({ type: 'noUpdateAvailable' });
  return { directive, signature: signatureHeader(directive, privateKeyPem) };
}

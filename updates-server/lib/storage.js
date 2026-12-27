// Where update pointers live in the public Vercel Blob store.
import { SAFE_SEGMENT } from './protocol.js';

/** channels/<channel>/<runtimeVersion>/<platform>.json, the one file the manifest route reads. */
export function pointerPath({ channel, runtimeVersion, platform }) {
  for (const s of [channel, runtimeVersion, platform]) {
    if (!SAFE_SEGMENT.test(s)) throw new Error('unsafe path segment: ' + s);
  }
  return 'channels/' + channel + '/' + runtimeVersion + '/' + platform + '.json';
}

/** Archived copy of every published update, used for --rollback-to. */
export function recordPath({ channel, runtimeVersion, platform, id }) {
  return 'updates/' + channel + '/' + runtimeVersion + '/' + platform + '/' + id + '.json';
}

/** Content-addressed assets, shared by every update so unchanged files upload and download once. */
export function assetPath(sha256Hex) {
  return 'assets/' + sha256Hex;
}

/**
 * Public base URL of the Blob store, e.g. https://abc123.public.blob.vercel-storage.com.
 * UPDATES_BLOB_BASE_URL wins; otherwise it's derived from the store id inside BLOB_READ_WRITE_TOKEN,
 * which Vercel sets when the store is connected to the project.
 */
export function blobBaseUrl(env) {
  if (env.UPDATES_BLOB_BASE_URL) return env.UPDATES_BLOB_BASE_URL.replace(/\/+$/, '');
  const m = /^vercel_blob_rw_([A-Za-z0-9]+)_/.exec(env.BLOB_READ_WRITE_TOKEN ?? '');
  if (m) return 'https://' + m[1].toLowerCase() + '.public.blob.vercel-storage.com';
  return null;
}

/** Fetches a pointer; null on 404 (nothing published for that channel/runtime/platform). */
export async function fetchPointer(baseUrl, key, fetchImpl = fetch) {
  const res = await fetchImpl(baseUrl + '/' + pointerPath(key), { cache: 'no-store' });
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error('pointer fetch failed: ' + res.status);
  return res.json();
}

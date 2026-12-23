// GET /manifest (rewritten from /manifest in vercel.json). Expo Updates protocol v1.
import { handleManifest } from '../lib/protocol.js';
import { blobBaseUrl, fetchPointer } from '../lib/storage.js';

export async function GET(request) {
  const base = blobBaseUrl(process.env);
  if (!base) {
    return new Response(JSON.stringify({ error: 'Blob store not configured.' }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
  return handleManifest(request, { loadPointer: (key) => fetchPointer(base, key) });
}

export const HEAD = GET;

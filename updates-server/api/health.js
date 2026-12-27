// GET /health, a cheap check that the deployment is up and can see the Blob store.
import { blobBaseUrl } from '../lib/storage.js';

export function GET() {
  return Response.json({ ok: true, blobConfigured: Boolean(blobBaseUrl(process.env)) }, { headers: { 'cache-control': 'no-store' } });
}

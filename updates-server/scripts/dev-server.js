// Local stand-in for the Vercel deployment, for testing a publish made with --dry-run:
//   node scripts/dev-server.js --static /tmp/tc-ota --port 8787
// Serves /manifest exactly like api/manifest.js and the dry-run folder as if it were the Blob store.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

import { handleManifest } from '../lib/protocol.js';
import { fetchPointer } from '../lib/storage.js';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const staticDir = path.resolve(opt('--static', '.'));
const port = Number(opt('--port', '8787'));
const base = 'http://127.0.0.1:' + port;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, base);
  if (url.pathname === '/manifest') {
    const request = new Request(url, { method: req.method, headers: req.headers });
    const response = await handleManifest(request, { loadPointer: (key) => fetchPointer(base, key) });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
    return;
  }
  const file = path.join(staticDir, path.normalize(url.pathname));
  if (!file.startsWith(staticDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200).end(fs.readFileSync(file));
});
server.listen(port, '127.0.0.1', () => console.log('dev server on ' + base + ' serving ' + staticDir));

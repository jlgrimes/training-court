// Expo Updates protocol v1, server side: https://docs.expo.dev/technical-specs/expo-updates-1/
//
// The server never signs anything. The publish script (mobile/scripts/publish-update.mjs) signs every
// manifest and directive on the box with the private key and stores the finished strings plus their
// signatures in a small "pointer" JSON file in Vercel Blob. This module only picks which precomputed
// body to send for a request and wraps it in the protocol's multipart response. No private key ever
// reaches Vercel.

export const SAFE_SEGMENT = /^[A-Za-z0-9._-]{1,128}$/;
export const DEFAULT_CHANNEL = 'production';
export const PLATFORMS = ['ios', 'android'];

const COMMON_HEADERS = {
  'expo-protocol-version': '1',
  'expo-sfv-version': '0',
  'cache-control': 'private, max-age=0',
};

function header(headers, name) {
  const v = headers.get(name);
  return v == null ? null : v.trim();
}

/** Parses and validates the request headers. Returns { error, status } or the request fields. */
export function parseManifestRequest(headers, url) {
  const query = url ? new URL(url).searchParams : new URLSearchParams();
  const protocolVersion = header(headers, 'expo-protocol-version') ?? '0';
  if (protocolVersion !== '1') {
    return { status: 400, error: 'Unsupported expo-protocol-version. This server speaks version 1.' };
  }
  const platform = header(headers, 'expo-platform') ?? query.get('platform');
  if (!PLATFORMS.includes(platform)) {
    return { status: 400, error: 'Unsupported platform. Expected ios or android.' };
  }
  const runtimeVersion = header(headers, 'expo-runtime-version') ?? query.get('runtime-version');
  if (!runtimeVersion || !SAFE_SEGMENT.test(runtimeVersion)) {
    return { status: 400, error: 'Missing or invalid expo-runtime-version.' };
  }
  const channel = header(headers, 'expo-channel-name') ?? query.get('channel') ?? DEFAULT_CHANNEL;
  if (!SAFE_SEGMENT.test(channel)) {
    return { status: 400, error: 'Invalid expo-channel-name.' };
  }
  const accept = (header(headers, 'accept') ?? '').toLowerCase();
  const acceptsAny = accept === '' || accept.includes('*/*');
  return {
    platform,
    runtimeVersion,
    channel,
    currentUpdateId: header(headers, 'expo-current-update-id')?.toLowerCase() ?? null,
    embeddedUpdateId: header(headers, 'expo-embedded-update-id')?.toLowerCase() ?? null,
    expectsSignature: headers.has('expo-expect-signature'),
    acceptsMultipart: acceptsAny || accept.includes('multipart/mixed'),
    acceptsJson: acceptsAny || accept.includes('application/expo+json') || accept.includes('application/json'),
  };
}

/**
 * Decides what to send for a parsed request given the pointer for its channel/runtime/platform.
 * Returns { kind: 'none' } | { kind: 'manifest', body, signature } | { kind: 'directive', body, signature }.
 */
export function decide(pointer, req) {
  if (!pointer || !pointer.current) return { kind: 'none' };
  const { current } = pointer;
  const noUpdate = pointer.noUpdate
    ? { kind: 'directive', body: pointer.noUpdate.directive, signature: pointer.noUpdate.signature ?? null }
    : { kind: 'none' };

  if (current.type === 'update') {
    if (req.currentUpdateId && req.currentUpdateId === String(current.id).toLowerCase()) return noUpdate;
    return { kind: 'manifest', body: current.manifest, signature: current.signature ?? null };
  }
  if (current.type === 'rollBackToEmbedded') {
    // Already running the update baked into the store build: nothing to do.
    if (req.currentUpdateId && req.embeddedUpdateId && req.currentUpdateId === req.embeddedUpdateId) return noUpdate;
    return { kind: 'directive', body: current.directive, signature: current.signature ?? null };
  }
  return { kind: 'none' };
}

/** Builds a multipart/mixed body (RFC 2046) from parts of { name, body, headers }. */
export function buildMultipart(parts, boundary) {
  const lines = [];
  for (const part of parts) {
    lines.push('--' + boundary);
    lines.push('content-disposition: form-data; name="' + part.name + '"');
    for (const [k, v] of Object.entries(part.headers ?? {})) lines.push(k + ': ' + v);
    lines.push('');
    lines.push(part.body);
  }
  lines.push('--' + boundary + '--');
  lines.push('');
  return lines.join('\r\n');
}

function json(status, obj, extra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...COMMON_HEADERS, 'content-type': 'application/json; charset=utf-8', ...extra },
  });
}

function randomBoundary() {
  return 'tc-updates-' + crypto.randomUUID().replace(/-/g, '');
}

/**
 * Handles GET /manifest. deps.loadPointer({ channel, runtimeVersion, platform }) resolves to the
 * pointer object or null when nothing has been published for that combination.
 */
export async function handleManifest(request, deps) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json(405, { error: 'Expected GET.' }, { allow: 'GET' });
  }
  const req = parseManifestRequest(request.headers, request.url);
  if (req.error) return json(req.status, { error: req.error });

  let pointer;
  try {
    pointer = await deps.loadPointer({ channel: req.channel, runtimeVersion: req.runtimeVersion, platform: req.platform });
  } catch (err) {
    console.error('loadPointer failed', err);
    return json(502, { error: 'Update storage unavailable.' });
  }

  const d = decide(pointer, req);
  if (d.kind === 'none') return new Response(null, { status: 204, headers: COMMON_HEADERS });

  if (req.expectsSignature && !d.signature) {
    // Never send an unsigned body to a client that verifies signatures; it would reject it anyway.
    console.error('unsigned ' + d.kind + ' for ' + req.channel + '/' + req.runtimeVersion + '/' + req.platform);
    return json(500, { error: 'Update is not signed.' });
  }
  const sigHeaders = d.signature ? { 'expo-signature': d.signature } : {};

  if (!req.acceptsMultipart) {
    // Plain JSON responses can only carry a manifest (spec: directives need multipart).
    if (d.kind === 'manifest' && req.acceptsJson) {
      return new Response(d.body, {
        status: 200,
        headers: { ...COMMON_HEADERS, 'content-type': 'application/json; charset=utf-8', ...sigHeaders },
      });
    }
    if (d.kind === 'directive' && pointer?.current?.type === 'update') {
      return new Response(null, { status: 204, headers: COMMON_HEADERS }); // "no update" needs no parts
    }
    return json(406, { error: 'This response needs multipart/mixed.' });
  }

  const boundary = randomBoundary();
  const parts = [
    {
      name: d.kind,
      headers: { 'content-type': 'application/json; charset=utf-8', ...sigHeaders },
      body: d.body,
    },
  ];
  if (d.kind === 'manifest') {
    parts.push({ name: 'extensions', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ assetRequestHeaders: {} }) });
  }
  return new Response(request.method === 'HEAD' ? null : buildMultipart(parts, boundary), {
    status: 200,
    headers: { ...COMMON_HEADERS, 'content-type': 'multipart/mixed; boundary=' + boundary },
  });
}

const { createServer } = require('node:http');

const accounts = {
  invited: 'e808c8b9-3fc9-424e-a387-46b621136a79',
  revoked: 'd8b5ca90-451e-4f9c-8af0-0df8a02502aa',
  regular: '9bc05cc0-5f6b-497c-96a9-ad9958661422',
  admin: '01a36333-aa26-47e1-bec6-bbdd596a7020',
};

const preferences = new Map();

async function readJson(request) {
  let body = '';
  for await (const chunk of request) body += chunk;
  return JSON.parse(body);
}

function sessionFor(role) {
  const id = accounts[role];
  if (!id) return null;
  const user = {
    id,
    aud: 'authenticated',
    email: `${role}@example.test`,
    created_at: new Date().toISOString(),
    app_metadata: {},
    user_metadata: {},
  };
  const claims = Buffer.from(JSON.stringify({ sub: id })).toString('base64url');
  return { user, access_token: `e30.${claims}.local`, refresh_token: role, expires_in: 3600, token_type: 'bearer' };
}

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1');
  const pathname = decodeURIComponent(url.pathname);
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS, POST',
    'Access-Control-Expose-Headers': 'Content-Range',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
  };
  const send = (body, status = 200) => response.writeHead(status, headers).end(JSON.stringify(body));

  if (request.method === 'OPTIONS') return send(null, 204);
  if (pathname === '/') return send({ ready: true });
  if (pathname === '/auth/v1/token' && request.method === 'POST') {
    const input = await readJson(request);
    const session = sessionFor(input.email?.split('@')[0] ?? input.refresh_token);
    return session ? send(session) : send({ message: 'Unknown fixture account' }, 401);
  }

  const token = request.headers.authorization?.match(/^Bearer e30\.([^.]*)\.local$/)?.[1];
  const userId = token && JSON.parse(Buffer.from(token, 'base64url').toString()).sub;
  const role = Object.keys(accounts).find((key) => accounts[key] === userId);
  if (!role) return send({ message: 'Fixture session required' }, 401);

  if (pathname === '/auth/v1/user') return send(sessionFor(role).user);
  if (request.method === 'HEAD') {
    headers['Content-Range'] = '0-0/1';
    return send(null);
  }

  const today = new Date().toISOString();
  switch (pathname) {
    case '/rest/v1/rpc/has_feature_access': {
      const { feature_key } = await readJson(request);
      return send(feature_key === 'riftbound' && role === 'invited');
    }
    case '/rest/v1/user data': {
      const writing = request.method === 'POST';
      if (writing) {
        const { id, app_language, card_language, preferred_games } = await readJson(request);
        if (id !== userId) return send({ message: 'Fixture may only update its own profile' }, 403);
        preferences.set(userId, {
          ...preferences.get(userId),
          ...(preferred_games !== undefined && { preferred_games }),
          ...(app_language !== undefined && { app_language }),
          ...(card_language !== undefined && { card_language }),
        });
      }
      const profile = {
        id: userId, live_screen_name: 'Refresh Player',
        preferred_games: role === 'revoked' ? ['riftbound'] : ['pokemon-tcg'],
        ...preferences.get(userId),
      };
      return send(request.headers.accept?.includes('application/vnd.pgrst.object+json') ? profile : [profile], writing ? 201 : 200);
    }
    case '/rest/v1/logs':
      return send([{
        id: 'fixture-log', user: userId, created_at: today, archetype: 'dragapult',
        opp_archetype: 'charizard', result: 'W', format: 'Standard',
      }]);
    case '/rest/v1/tournaments':
      return send([{
        id: 'fixture-tournament', user: userId, name: 'Refresh League Cup', created_at: today,
        date_from: '2026-01-01', date_to: '2026-01-01', format: 'Standard', category: 'League Cup',
      }]);
    case '/rest/v1/feedback':
      return role === 'admin'
        ? send([{ id: 'fixture-feedback', created_at: today, description: 'Feedback survives refresh', is_fixed: false }])
        : send({ message: 'Fixture admin required' }, 403);
    default:
      return send([]);
  }
}).listen(3199, '127.0.0.1');

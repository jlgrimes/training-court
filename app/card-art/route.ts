import { isArtworkLanguage } from '@/lib/language-preferences';
import { localizedCardArt } from '@/lib/server/localized-card-art';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const language = params.get('lang') ?? '';
  const set = params.get('set') ?? '';
  const number = params.get('number') ?? '';
  const name = params.get('name') ?? '';
  if (!isArtworkLanguage(language) || !/^[A-Z0-9-]{1,12}$/.test(set)
      || !/^[a-z0-9-]{1,16}$/i.test(number) || !name || name.length > 200) {
    return new Response(null, { status: 400 });
  }
  try {
    const url = await localizedCardArt(set, number, name, language);
    const headers = { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' };
    return url ? new Response(null, { status: 302, headers: { ...headers, Location: url } })
      : new Response(null, { status: 404, headers });
  } catch {
    return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

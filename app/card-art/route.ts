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
    const result = await localizedCardArt(set, number, name, language);
    const headers = { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' };
    if ('url' in result) {
      return new Response(null, { status: 302, headers: { ...headers, Location: result.url } });
    }
    if (result.reason !== 'missing-counterpart') {
      console.info('[card-art] English fallback', { set, number, language, reason: result.reason });
    }
    return new Response(null, { status: 404, headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300', 'X-Card-Art-Reason': result.reason } });
  } catch (error) {
    console.warn('[card-art] Lookup failed', { set, number, language,
      reason: error instanceof Error ? error.message : 'upstream-error' });
    return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

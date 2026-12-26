/** @jest-environment node */
jest.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
import { GET } from '@/app/card-art/route';
import { localizedImageUrl, resolveSystemCardLanguage } from '@/lib/language-preferences';

const source = { name: 'Charizard ex', metadata: { setCode: 'OBF', number: '125' } };
const image = 'a'.repeat(32);
const originalFetch = global.fetch;

afterEach(() => { global.fetch = originalFetch; jest.restoreAllMocks(); });

function mockCorpus(language = 'ja', borrowed = false) {
  const target = { set: 'japanese/ruler-of-the-black-flame', id: '066' };
  const print = { ...target, language, picture: { front: { image, of: {
    set: borrowed ? 'english/obsidian-flames' : target.set, card: target.id,
  } } } };
  const pages: Record<string, unknown> = {
    'sets/english': { sets: [{ id: 'english/obsidian-flames', code: 'OBF', language: 'en' }] },
    'sets/english/obsidian-flames': { cards: [{
      id: '125', name: source.name, number: { short: '125' }, language: 'en', painting: { id: 'art' },
    }] },
    'paintings/art': { prints: {
      'english/obsidian-flames': { '125': { links: { counterparts: { japanese: target } } } },
      [target.set]: { '066': print },
    } },
  };
  global.fetch = jest.fn(async (url) => Response.json(pages[String(url).replace('https://pokemon.cardcorpus.com/v1/', '').replace('.json', '')]));
}
const request = (name = source.name) => new Request('https://example.com' + localizedImageUrl({ ...source, name }, 'ja'));

it('uses original URLs for English and for older entries without printing metadata', () => {
  expect(localizedImageUrl(source, 'en')).toBeUndefined();
  expect(localizedImageUrl({ name: source.name }, 'ja')).toBeUndefined();
});

it('resolves a Japanese printing with a different set and collector number', async () => {
  mockCorpus();
  const response = await GET(request());
  expect(response.status).toBe(302);
  expect(response.headers.get('Location')).toBe(`https://img.cardcorpus.com/s1/960/${image}.avif`);
});

it('falls back for an incorrect English identity, borrowed art, or a wrong-language scan', async () => {
  mockCorpus();
  expect((await GET(request('Different card'))).status).toBe(404);
  mockCorpus('ja', true);
  expect((await GET(request())).status).toBe(404);
  mockCorpus('en');
  expect((await GET(request())).status).toBe(404);
});

it('uses supported browser languages in order and falls back to Dillonzer for English or unsupported languages', () => {
  expect(resolveSystemCardLanguage(['pl-PL', 'fr-CA'])).toBe('fr');
  expect(resolveSystemCardLanguage(['en-GB', 'ja-JP'])).toBe('en');
  expect(resolveSystemCardLanguage(['zh-CN'])).toBe('zh-Hans');
  expect(resolveSystemCardLanguage(['zh-TW', 'nl-NL'])).toBe('zh-Hant');
  expect(resolveSystemCardLanguage(['zh-HK'])).toBe('zh-Hant');
  expect(resolveSystemCardLanguage(['zh-Hant-CN'])).toBe('zh-Hant');
  expect(resolveSystemCardLanguage([])).toBe('en');
});

it.each([
  ['ja', 'japanese', 'MEE', '008'],
  ['zh-Hant', 'zh-hant', 'MEE', '008'],
  ['zh-Hans', 'zh-hans', 'SVE', '008'],
  ['ko', 'korean', 'SVE', '016'],
])('matches MEG 998 by verified Basic Metal Energy identity in %s', async (lang, catalog, code, id) => {
  const name = 'Basic Metal Energy';
  const pages = [
    { sets: [{ id: 'energy', code, language: 'en' }] },
    { cards: [{ id, name, number: { short: id }, language: 'en', painting: { id: 'metal' } }] },
    { prints: {
      energy: { [id]: { links: { counterparts: { [catalog]: { set: 'target', id: 'met' } } } } },
      target: { met: { language: lang, picture: { front: { image } } } },
    } },
  ];
  global.fetch = jest.fn(async () => Response.json(pages.shift()));
  const url = localizedImageUrl({ name, metadata: { setCode: 'MEG', number: '998' } }, lang);
  expect(url).toContain('&v=2');
  const response = await GET(new Request('https://example.com' + url));
  expect(response.status).toBe(302);
});

it('distinguishes an unmatched printing from missing language coverage', async () => {
  const info = jest.spyOn(console, 'info').mockImplementation(() => {});
  mockCorpus();
  expect((await GET(request('Wrong name'))).headers.get('X-Card-Art-Reason')).toBe('printing-mismatch');
  expect(info).toHaveBeenCalledTimes(1);
  info.mockClear();
  const missing = await GET(new Request(request().url.replace('lang=ja', 'lang=zh-Hant')));
  expect(missing.status).toBe(404);
  expect(missing.headers.get('X-Card-Art-Reason')).toBe('missing-counterpart');
  expect(info).not.toHaveBeenCalled();
});

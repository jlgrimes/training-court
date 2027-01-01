import { withDeadline } from '@/lib/with-deadline';
import gtConfig from '../../gt.config.json';

export default async function loadTranslations(locale: string) {
  const normalizedLocale = locale.toLowerCase();
  const supportedLocales = [gtConfig.defaultLocale, ...gtConfig.locales];
  const localesToTry = [
    normalizedLocale,
    normalizedLocale.split('-')[0],
    'en',
  ]
    .map((candidate) => supportedLocales.find((supported) => supported.toLowerCase() === candidate) ?? candidate)
    .filter((value, index, self) => self.indexOf(value) === index);

  for (const localeToTry of localesToTry) {
    try {
      return await withDeadline(3500, async signal => {
        const response = await fetch(`/_gt/${localeToTry}.json`, { signal });
        if (!response.ok) throw new Error('Missing translation bundle');
        return response.json();
      });
    } catch {
      // Try the next fallback locale.
    }
  }

  return {};
}

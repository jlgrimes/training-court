import config from '@/gt.config.json';

export const appLanguages = [config.defaultLocale, ...config.locales];

export const languageNames: Record<string, string> = {
  en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', ja: '日本語',
  ko: '한국어', pt: 'Português', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文', it: 'Italiano',
  id: 'Bahasa Indonesia', th: 'ไทย',
};

export const cardCatalogs = {
  fr: 'french', es: 'spanish', de: 'german', ja: 'japanese', ko: 'korean',
  pt: 'portuguese', 'zh-Hans': 'zh-hans', 'zh-Hant': 'zh-hant', it: 'italian', id: 'indonesian', th: 'thai',
} as const;

export type ArtworkLanguage = keyof typeof cardCatalogs;
export function isArtworkLanguage(value: string): value is ArtworkLanguage {
  return Object.prototype.hasOwnProperty.call(cardCatalogs, value);
}

export function resolveSystemCardLanguage(locales: readonly string[]): ArtworkLanguage | 'en' {
  for (const tag of locales) {
    const [language] = tag.toLowerCase().split('-');
    if (language === 'en' || isArtworkLanguage(language)) return language;
    if (language === 'zh') {
      try {
        const script = new Intl.Locale(tag).maximize().script;
        if (script === 'Hans') return 'zh-Hans';
        if (script === 'Hant') return 'zh-Hant';
      } catch {
        // Skip invalid locale tags.
      }
    }
  }
  return 'en';
}

export type ArtworkCard = { name: string; metadata?: { setCode?: string; number?: string } };

export function localizedImageUrl(card: ArtworkCard | null | undefined, language: string) {
  const { setCode, number } = card?.metadata ?? {};
  if (!card || !isArtworkLanguage(language) || !setCode || !number) return undefined;
  const set = setCode.toUpperCase();
  const params = new URLSearchParams({ lang: language, set, number, name: card.name });
  // Previous releases cached misses for Dillonzer's synthetic Energy numbers.
  if (set === 'MEG' && /^99[1-8]$/.test(number)) params.set('v', '2');
  return '/card-art?' + params;
}

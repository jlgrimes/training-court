import { getLocales } from 'expo-localization';

import { TRANSLATIONS as TABLES } from './tables';

/** Same locales as the web app (gt.config.json). */
export const SUPPORTED_LOCALES = ['en', ...Object.keys(TABLES)] as const;

export function resolveLocale(locales: { languageCode: string | null; languageScriptCode?: string | null; regionCode?: string | null }[]): string {
  for (const l of locales) {
    const code = l.languageCode?.toLowerCase();
    if (!code) continue;
    if (code === 'en') return 'en';
    if (code === 'zh') {
      const traditional = l.languageScriptCode === 'Hant' || ['TW', 'HK', 'MO'].includes(l.regionCode ?? '');
      if (!traditional) return 'zh-Hans';
      continue;
    }
    if (code === 'in') return 'id'; // legacy Android code for Indonesian
    if (TABLES[code]) return code;
  }
  return 'en';
}

let current = 'en';
try {
  current = resolveLocale(getLocales());
} catch {
  current = 'en';
}

export const locale = () => current;

/** Tests only: switch the active locale. */
export function setLocaleForTests(next: string) {
  current = next;
}

/**
 * Translate by the website's message id, falling back to the English source string.
 * Variables use the same {name} placeholders as gt-react.
 */
export function t(id: string, english: string, vars?: Record<string, string | number>): string {
  const table = TABLES[current];
  let s = (table && table[id]) || english;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split('{' + k + '}').join(String(v));
  return s;
}

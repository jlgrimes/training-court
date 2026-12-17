import { getLocales } from 'expo-localization';

// The website's gt-react translations (public/_gt/<locale>.json: flat id -> string maps).
// English is the source language, so it lives inline at each call site as the fallback.
import de from '../../../public/_gt/de.json';
import es from '../../../public/_gt/es.json';
import fr from '../../../public/_gt/fr.json';
import id from '../../../public/_gt/id.json';
import it from '../../../public/_gt/it.json';
import ja from '../../../public/_gt/ja.json';
import ko from '../../../public/_gt/ko.json';
import pt from '../../../public/_gt/pt.json';
import th from '../../../public/_gt/th.json';
import zhHans from '../../../public/_gt/zh-Hans.json';

type Table = Record<string, string>;

const TABLES: Record<string, Table> = { de, es, fr, id, it, ja, ko, pt, th, 'zh-Hans': zhHans };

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

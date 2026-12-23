/**
 * Localization coverage: every t() id the app uses has a translation in every supported locale,
 * placeholders survive translation, locale resolution follows the device, and no user-facing
 * English is left outside t() in JSX text or common text props.
 */
import fs from 'fs';
import path from 'path';
import ts from 'typescript';

import { render, screen } from '@testing-library/react-native';

import { categoryLabel, matchEndLabel, placementLabel } from '@/features/tournaments/labels';
import { resolveLocale, setLocaleForTests, SUPPORTED_LOCALES, t } from '@/i18n';
import { ErrorState } from '@/ui';
import { TRANSLATIONS } from '@/i18n/tables';

const SRC = path.join(__dirname, '..', 'src');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    return /\.(ts|tsx)$/.test(e.name) && !/\.d\.ts$/.test(e.name) ? [p] : [];
  });
}

type Call = { id: string; english: string; file: string };
const calls: Call[] = [];
const raw: string[] = [];

// Text that is a brand, a dev-only hint, or data rather than UI copy.
const ALLOWED_TEXT = new Set(['Training Court', 'VS', 'W', 'L', 'T', 'Explore demo data', 'you@example.com', 'YYYY-MM-DD', 'trainingcourt.app']);
const TEXT_PROPS = new Set(['title', 'label', 'message', 'placeholder', 'accessibilityLabel', 'accessibilityHint', 'actionLabel', 'cancelLabel', 'editLabel', 'subtitle']);
const DEV_ONLY = /Supabase isn't configured/;

const isEnglishCopy = (s: string) => /[A-Za-z]{2,}/.test(s) && !ALLOWED_TEXT.has(s.trim()) && !DEV_ONLY.test(s);

for (const file of sourceFiles(SRC)) {
  if (/data\/demo-/.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const rel = path.relative(SRC, file);
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 't' && node.arguments.length >= 2) {
      const [id, en] = node.arguments;
      if (ts.isStringLiteralLike(id) && ts.isStringLiteralLike(en)) calls.push({ id: id.text, english: en.text, file: rel });
    }
    if (ts.isJsxText(node) && isEnglishCopy(node.text.trim())) raw.push(rel + ': ' + node.text.trim());
    if (ts.isJsxAttribute(node) && TEXT_PROPS.has(node.name.getText()) && node.initializer && ts.isStringLiteral(node.initializer) && isEnglishCopy(node.initializer.text)) {
      raw.push(rel + ': ' + node.name.getText() + '="' + node.initializer.text + '"');
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n', () => {
  it('finds the app strings', () => {
    expect(calls.length).toBeGreaterThan(150);
  });

  it('uses one English string per id', () => {
    const seen = new Map<string, string>();
    const conflicts: string[] = [];
    for (const c of calls) {
      const prev = seen.get(c.id);
      if (prev !== undefined && prev !== c.english) conflicts.push(c.id + ': "' + prev + '" vs "' + c.english + '" (' + c.file + ')');
      seen.set(c.id, c.english);
    }
    expect(conflicts).toEqual([]);
  });

  it.each(SUPPORTED_LOCALES.filter((l) => l !== 'en'))('translates every id into %s', (loc) => {
    const table = TRANSLATIONS[loc];
    const missing = [...new Set(calls.map((c) => c.id))].filter((id) => !table[id]);
    expect(missing).toEqual([]);
  });

  it.each(SUPPORTED_LOCALES.filter((l) => l !== 'en'))('keeps {placeholders} in %s', (loc) => {
    const table = TRANSLATIONS[loc];
    const broken = calls.filter((c) => table[c.id] && placeholders(table[c.id]).join() !== placeholders(c.english).join()).map((c) => c.id);
    expect([...new Set(broken)]).toEqual([]);
  });

  it('has no hardcoded English in JSX', () => {
    expect(raw).toEqual([]);
  });

  it('follows the device language with English fallback', () => {
    expect(resolveLocale([{ languageCode: 'de' }])).toBe('de');
    expect(resolveLocale([{ languageCode: 'ru' }, { languageCode: 'fr' }])).toBe('fr');
    expect(resolveLocale([{ languageCode: 'ru' }])).toBe('en');
    expect(resolveLocale([{ languageCode: 'zh', languageScriptCode: 'Hans', regionCode: 'CN' }])).toBe('zh-Hans');
    expect(resolveLocale([{ languageCode: 'zh', regionCode: 'TW' }])).toBe('en');
    expect(resolveLocale([{ languageCode: 'in' }])).toBe('id');
    expect(resolveLocale([{ languageCode: 'pt', regionCode: 'BR' }])).toBe('pt');
    expect(resolveLocale([])).toBe('en');
  });

  describe('in German', () => {
    beforeEach(() => setLocaleForTests('de'));
    afterEach(() => setLocaleForTests('en'));

    it('uses mobile and website translations, falling back to English for unknown ids', () => {
      expect(t('mobile.error.retry', 'Try again')).toBe('Erneut versuchen');
      expect(t('common.cancel', 'Cancel')).toBe(TRANSLATIONS.de['common.cancel']);
      expect(t('mobile.logs.games', '{count} games', { count: 3 })).toBe('3 Spiele');
      expect(t('mobile.not.a.real.id', 'Fallback')).toBe('Fallback');
    });

    it('labels tournament categories, placements and match end reasons', () => {
      expect(categoryLabel('regional')).toBe('Regionals');
      expect(placementLabel('t8')).toBe('Top 8');
      expect(placementLabel('dropped')).toBe('Ausgestiegen');
      expect(matchEndLabel('No show')).toBe('Nicht erschienen');
    });

    it('renders translated UI', async () => {
      await render(<ErrorState message="x" onRetry={() => {}} />);
      expect(screen.getByText('Etwas ist schiefgelaufen')).toBeTruthy();
      expect(screen.getByText('Erneut versuchen')).toBeTruthy();
    });
  });

  it('switches back to English', () => {
    setLocaleForTests('en');
    expect(t('mobile.error.retry', 'Try again')).toBe('Try again');
  });
});

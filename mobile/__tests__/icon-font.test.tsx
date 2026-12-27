import { render } from '@testing-library/react-native';
import fs from 'node:fs';
import path from 'node:path';
import { StyleSheet } from 'react-native';

import { fontAssets, fonts, Icon } from '@/ui';
import { iconGlyphs } from '@/ui/icon-glyphs.generated';

const mobile = path.resolve(__dirname, '..');

/** Code points mapped by a TrueType font's format 4 cmap table. */
function fontCodePoints(file: string) {
  const b = fs.readFileSync(file);
  const tables = b.readUInt16BE(4);
  let cmap = 0;
  for (let i = 0; i < tables; i++) if (b.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') cmap = b.readUInt32BE(12 + i * 16 + 8);
  const sub = cmap + b.readUInt32BE(cmap + 8);
  expect(b.readUInt16BE(sub)).toBe(4);
  const segs = b.readUInt16BE(sub + 6) / 2;
  const points = new Set<number>();
  for (let i = 0; i < segs; i++) {
    const end = b.readUInt16BE(sub + 14 + i * 2);
    const start = b.readUInt16BE(sub + 16 + segs * 2 + i * 2);
    for (let c = start; c <= end && c !== 0xffff; c++) points.add(c);
  }
  return points;
}

// Image icons load one by one after an over-the-air update, so they show up later than the screen.
describe('icon font', () => {
  it('is loaded at startup with the text fonts', () => {
    expect(Object.keys(fontAssets)).toContain(fonts.icons);
  });

  it('has a glyph for every icon name', () => {
    const points = fontCodePoints(path.join(mobile, 'assets/fonts/TCIcons.ttf'));
    for (const glyph of Object.values(iconGlyphs)) expect(points.has(glyph.charCodeAt(0))).toBe(true);
  });

  it('covers the names in scripts/gen-icons.mjs', () => {
    const table = /const ICONS = \{([\s\S]*?)\n\};/.exec(fs.readFileSync(path.join(mobile, 'scripts/gen-icons.mjs'), 'utf8'))![1];
    const names = [...table.matchAll(/^ {2}'?([a-z0-9-]+)'?:/gm)].map((m) => m[1]).sort();
    expect(Object.keys(iconGlyphs)).toEqual(names);
  });

  it('draws icons as text in the icon font, hidden from screen readers', async () => {
    const view = await render(<Icon name="plus" size={20} color="red" />);
    const node = view.getByText(iconGlyphs.plus, { includeHiddenElements: true });
    expect(StyleSheet.flatten(node.props.style)).toMatchObject({ fontFamily: fonts.icons, fontSize: 20, width: 20, height: 20, color: 'red' });
    expect(node.props.accessibilityElementsHidden).toBe(true);
    expect(node.props.allowFontScaling).toBe(false);
  });

  // react-native-screens loads image icons asynchronously: buttons flash their label, menu items stay blank.
  it.each(['(logs)', 'tournaments'])('uses system symbols, never images, in the %s header', (tab) => {
    const src = fs.readFileSync(path.join(mobile, 'src/app/(tabs)', tab, '_layout.tsx'), 'utf8');
    expect(src).not.toMatch(/type: 'image'|iconSource/);
    expect(src).toContain("icon: symbol('plus')");
  });
});

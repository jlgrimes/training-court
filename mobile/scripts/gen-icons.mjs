#!/usr/bin/env node
// Generates the Training Court mobile icon set from Lucide 0.427.0 (the icon set trainingcourt.app uses).
// Each icon is rendered as a black template PNG (only alpha matters; the app tints it) at 1x/2x/3x for
// every display size the app uses. Stroke width stays Lucide's default of 2 on the 24-unit grid, so the
// stroke scales with the icon exactly as it does on the website.
//
//   node scripts/gen-icons.mjs [--lucide <dir>] [--resvg <module>]
//
// Lucide sources: mobile/node_modules/lucide-react if installed, else ../node_modules of the web app.
// Rasterizer: @resvg/resvg-js, resolved from this repo or from RESVG_MODULE (kept out of package.json so
// the runtime fingerprint does not change). Output: assets/icons/<name>-<size>.png (+ @2x, @3x) and
// src/ui/icons.generated.ts.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const mobile = path.resolve(here, '..');
const arg = (flag) => { const i = process.argv.indexOf(flag); return i > 0 ? process.argv[i + 1] : undefined; };

function findLucide() {
  const candidates = [arg('--lucide'), path.join(mobile, 'node_modules/lucide-react'), path.resolve(mobile, '../node_modules/lucide-react')].filter(Boolean);
  for (const c of candidates) if (fs.existsSync(path.join(c, 'dist/esm/icons'))) return c;
  throw new Error('lucide-react not found; pass --lucide <dir>');
}
function loadResvg() {
  for (const m of [arg('--resvg'), process.env.RESVG_MODULE, '@resvg/resvg-js'].filter(Boolean)) {
    try { return require(m); } catch { /* try next */ }
  }
  throw new Error('@resvg/resvg-js not found; pass --resvg <module path> or set RESVG_MODULE');
}

// Lucide name -> used for. Keep in sync with src/ui icon usage.
const ICONS = {
  'scroll-text': 'Logs tab',
  trophy: 'Tournaments tab, empty tournaments',
  'chart-bar-decreasing': 'Stats tab, empty stats',
  'circle-user-round': 'Profile tab',
  plus: 'Add / import header button, empty deck slot in picker',
  'circle-plus': 'Empty deck slot in edit sheets',
  ellipsis: 'More menu button',
  pencil: 'Edit',
  'notepad-text': 'Notes menu item',
  'square-pen': 'Notes card',
  trash: 'Delete swipe action',
  'chevron-right': 'Row chevron',
  'chevron-left': 'Back (if used)',
  'chevron-up': 'Collapse, stats trend',
  'chevron-down': 'Expand, stats trend',
  'chevrons-up': 'Stats strong favourable trend',
  'chevrons-down': 'Stats strong unfavourable trend',
  'clipboard-paste': 'Import',
  'circle-check-big': 'Saved / success',
  'circle-arrow-down': 'Update available',
  x: 'Close / remove',
  'skip-back': 'Replay to start',
  'skip-forward': 'Replay to end',
  'step-back': 'Replay previous step',
  'step-forward': 'Replay next step',
  play: 'Replay play',
  pause: 'Replay pause',
  'maximize-2': 'Replay expand',
  'triangle-alert': 'Error / warning',
  sparkles: 'Clipboard ready',
  'circle-help': 'Unknown deck',
  'list-ordered': 'No rounds yet',
  'folder-x': 'Log not found',
  share: 'Share (share image feature)',
};

// Display sizes in points: size.icon tokens (xs 12, sm 16, md 20, lg 24, xl 28, hero 32) plus the
// replay transport's sm + 2 = 18, plus 25 for the native tab bar.
const SIZES = [12, 16, 18, 20, 24, 25, 28, 32];
const SCALES = [1, 2, 3];

function iconNode(lucideDir, name) {
  const file = path.join(lucideDir, 'dist/esm/icons', `${name}.js`);
  const src = fs.readFileSync(file, 'utf8');
  const m = src.match(/createLucideIcon\("[^"]+",\s*(\[[\s\S]*\])\s*\);/);
  if (!m) throw new Error('Cannot parse ' + file);
  // The node list is plain JS data (arrays, string keys).
  return new Function(`return ${m[1]}`)();
}

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
function svgFor(node, px) {
  const body = node.map(([tag, attrs]) => {
    const a = Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${esc(v)}"`).join(' ');
    return `<${tag} ${a}/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

const lucideDir = findLucide();
const version = JSON.parse(fs.readFileSync(path.join(lucideDir, 'package.json'), 'utf8')).version;
if (version !== '0.427.0') console.warn(`warning: lucide-react ${version}, expected 0.427.0 (the website's version)`);
const { Resvg } = loadResvg();
const outDir = path.join(mobile, 'assets/icons');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

let count = 0;
for (const name of Object.keys(ICONS)) {
  const node = iconNode(lucideDir, name);
  for (const size of SIZES) {
    for (const scale of SCALES) {
      const png = new Resvg(svgFor(node, size * scale), { fitTo: { mode: 'width', value: size * scale } }).render().asPng();
      const suffix = scale === 1 ? '' : `@${scale}x`;
      fs.writeFileSync(path.join(outDir, `${name}-${size}${suffix}.png`), png);
      count++;
    }
  }
}

const names = Object.keys(ICONS).sort();
const lines = [];
lines.push('// GENERATED by scripts/gen-icons.mjs from Lucide ' + version + '. Do not edit by hand.');
lines.push("import type { ImageSourcePropType } from 'react-native';");
lines.push('');
lines.push('export const ICON_SIZES = [' + SIZES.join(', ') + '] as const;');
lines.push('');
lines.push('export const icons = {');
for (const n of names) {
  lines.push(`  '${n}': {`);
  for (const s of SIZES) lines.push(`    ${s}: require('../../assets/icons/${n}-${s}.png'),`);
  lines.push('  },');
}
lines.push('} as const satisfies Record<string, Record<(typeof ICON_SIZES)[number], ImageSourcePropType>>;');
lines.push('');
lines.push('export type IconName = keyof typeof icons;');
lines.push('');
fs.writeFileSync(path.join(mobile, 'src/ui/icons.generated.ts'), lines.join('\n'));
console.log(`wrote ${count} PNGs for ${names.length} icons (Lucide ${version})`);

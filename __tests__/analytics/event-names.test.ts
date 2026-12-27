import fs from 'fs';
import path from 'path';
import { ANALYTICS_EVENTS } from '../../packages/core/src/analytics/events';

const root = path.resolve(__dirname, '../..');
const read = (dir: string): string => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).map((entry) => {
  const file = path.join(dir, entry.name);
  if (entry.isDirectory()) return read(file);
  return /\.tsx?$/.test(entry.name) ? fs.readFileSync(path.join(root, file), 'utf8') : '';
}).join('\n');

const website = ['app', 'components', 'hooks', 'lib'].map(read).join('\n');
const app = read('mobile/src');
const sentBy = (source: string) => ANALYTICS_EVENTS.filter((event) => source.includes(`'${event}'`));

it('names are unique and follow feature_action', () => {
  expect(new Set(ANALYTICS_EVENTS).size).toBe(ANALYTICS_EVENTS.length);
  ANALYTICS_EVENTS.forEach((event) => expect(event).toMatch(/^[a-z]+(_[a-z]+)+$/));
});

it('every name is really sent by the website or the app', () => {
  const sent = new Set([...sentBy(website), ...sentBy(app)]);
  expect(ANALYTICS_EVENTS.filter((event) => !sent.has(event))).toEqual([]);
});

it('the website sends every action the app does, except Wrapped and replay settings (app only) and screen views (Vercel counts those)', () => {
  const web = new Set(sentBy(website));
  expect(sentBy(app).filter((event) => !web.has(event) && !event.startsWith('wrapped_') && event !== 'replay_settings_changed' && !event.endsWith('_viewed'))).toEqual([]);
});

import { locale, t } from '@/i18n';

const DAY = 24 * 60 * 60 * 1000;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Today", "Yesterday", "Tuesday", or "Mar 4, 2026". */
export function dayLabel(iso: string, now = new Date()) {
  const d = new Date(iso);
  const diff = Math.round((startOfDay(now) - startOfDay(d)) / DAY);
  if (diff === 0) return t('mobile.date.today', 'Today');
  if (diff === 1) return t('mobile.date.yesterday', 'Yesterday');
  if (diff > 1 && diff < 7) return d.toLocaleDateString(locale(), { weekday: 'long' });
  return d.toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });

/** Dates in tournaments are plain YYYY-MM-DD; parse them as local days, not UTC midnight. */
const parseDay = (value: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
};

/** "Mar 4–5, 2026", like the website's tournament date range. */
export function dateRangeLabel(from: string, to: string) {
  const a = parseDay(from);
  const b = parseDay(to);
  const md = (d: Date) => d.toLocaleDateString(locale(), { month: 'short', day: 'numeric' });
  if (a.toDateString() === b.toDateString()) return a.toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' });
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${md(a)}–${b.getDate()}, ${b.getFullYear()}`;
  return `${md(a)} – ${md(b)}, ${b.getFullYear()}`;
}

export function groupByDay<T>(items: T[], getDate: (item: T) => string) {
  const groups: { title: string; data: T[] }[] = [];
  for (const item of items) {
    const title = dayLabel(getDate(item));
    const last = groups[groups.length - 1];
    if (last && last.title === title) last.data.push(item);
    else groups.push({ title, data: [item] });
  }
  return groups;
}

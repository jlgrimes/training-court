import { buildBreadcrumbs } from '../components/app-bar/breadcrumbs';

describe('header breadcrumbs', () => {
  it('links to the log list only once on both list and detail pages', () => {
    const list = [
      { path: '/home', label: 'Home' },
      { path: '/ptcg/logs', label: 'Logs' },
    ];
    expect(buildBreadcrumbs('/ptcg/logs')).toEqual(list);
    expect(buildBreadcrumbs('/ptcg/logs/123/')).toEqual([
      ...list,
      { path: '/ptcg/logs/123', label: '123' },
    ]);
  });

  it.each([
    ['/', ''],
    ['/home', 'Home'],
    ['/login', 'Home/Login'],
    ['/preferences', 'Home'],
    ['/ptcg/logs/', 'Home/Logs'],
    ['/ptcg/logs/logs', 'Home/Logs'],
    ['/ptcg/logs/pocket', 'Home/Logs/pocket'],
    ['/ptcg/tournaments/123', 'Home/PTCG/Tournaments/123'],
    ['/ptcg/stats', 'Home/PTCG/Stats'],
    ['/ptcg/deckbuilder', 'Home/PTCG/Deckbuilder'],
    ['/ptcg/deckbuilder/new', 'Home/PTCG/Deckbuilder/New'],
    ['/ptcg/deckbuilder/123', 'Home/PTCG/Deckbuilder/123'],
    ['/pocket', 'Home/Pocket'],
    ['/pocket/tournaments/', 'Home/Pocket/Tournaments'],
    ['/pocket/tournaments/123', 'Home/Pocket/Tournaments/123'],
    ['/logs/123', 'Home/Logs/123'],
    ['/tournaments/123', 'Home/Tournaments/123'],
    ['/stats', 'Home/Stats'],
    ['/friend-request/login', 'Home'],
  ])('builds a unique trail for %s', (pathname, expected) => {
    const crumbs = buildBreadcrumbs(pathname);
    expect(crumbs.map(c => c.label).join('/')).toBe(expected);
    expect(new Set(crumbs.map(c => c.path)).size).toBe(crumbs.length);
    expect(new Set(crumbs.map(c => c.label.toLowerCase())).size).toBe(crumbs.length);
  });
});

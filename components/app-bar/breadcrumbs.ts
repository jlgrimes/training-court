type Crumb = { path: string; label: string };

export function buildBreadcrumbs(pathname: string): Crumb[] {
  const parts = pathname.split('/').filter(Boolean);
  const [root, section] = parts;
  if (!root) return [];

  const crumbs: Crumb[] = [{ path: '/home', label: 'Home' }];
  const addSection = (path: string, label: string, id?: string) => {
    crumbs.push({ path, label });
    if (!id) return;

    const detail = label === 'Deckbuilder' && id === 'new' ? 'New' : id;
    if (!crumbs.some(crumb => crumb.label.toLowerCase() === detail.toLowerCase())) {
      crumbs.push({ path: `${path}/${id}`, label: detail });
    }
  };

  if (root === 'pocket') {
    addSection('/pocket', 'Pocket');
    if (section === 'tournaments') {
      addSection('/pocket/tournaments', 'Tournaments', parts[2]);
    }
  } else if (root === 'login') {
    addSection('/login', 'Login');
  } else {
    const isPtcg = root === 'ptcg';
    const page = isPtcg ? section : root;
    const prefix = isPtcg ? '/ptcg' : '';
    const id = parts[isPtcg ? 2 : 1];

    // PTCG has no landing page of its own. Its shortcut points to Logs.
    if (isPtcg && page !== 'logs') addSection('/ptcg/logs', 'PTCG');

    switch (page) {
      case 'logs':
        addSection(`${prefix}/logs`, 'Logs', id);
        break;
      case 'tournaments':
        addSection(`${prefix}/tournaments`, 'Tournaments', id);
        break;
      case 'stats':
        addSection(`${prefix}/stats`, 'Stats');
        break;
      case 'deckbuilder':
        if (isPtcg) addSection('/ptcg/deckbuilder', 'Deckbuilder', id);
        break;
    }
  }

  return crumbs;
}

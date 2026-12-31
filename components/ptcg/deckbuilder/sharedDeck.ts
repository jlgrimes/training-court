// The optional ID locates the owner's original. It never grants access.
const deckIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const prefix = '#v1=';
const sections = ['Pokemon', 'Trainer', 'Energy'];

export function parseSharedDeck(hash: string) {
  if (!hash.startsWith(prefix) || hash.length > 32000) return null;
  const [snapshot, id] = hash.slice(prefix.length).split('&deck=');
  const deckId = id && deckIdPattern.test(id) ? id : undefined;
  let text: string;
  try {
    text = decodeURIComponent(snapshot);
  } catch {
    return null;
  }
  const lines = text.split('\n').filter(Boolean);
  const result: { title: string; cards: { quantity: number; name: string }[] }[] = [];
  let index = 0;
  for (const section of sections) {
    const header = lines[index++] ?? '';
    if (!header.startsWith(section + ': ')) return null;
    let count = 0;
    const cards = [];
    while (index < lines.length && /^\d/.test(lines[index])) {
      const match = /^([1-9]\d?) (.{1,160})$/.exec(lines[index++]);
      if (!match) return null;
      count += Number(match[1]);
      cards.push({ quantity: Number(match[1]), name: match[2] });
    }
    if (header !== section + ': ' + count) return null;
    result.push({ title: header, cards });
  }
  return index === lines.length && result.some(group => group.cards.length) ? { text, groups: result, deckId } : null;
}

export function sharedDeckLink(text: string, deckId: string) {
  const hash = prefix + encodeURIComponent(text) + '&deck=' + encodeURIComponent(deckId);
  if (!parseSharedDeck(hash)) throw new Error('Invalid decklist');
  return window.location.origin + '/shared-deck' + hash;
}

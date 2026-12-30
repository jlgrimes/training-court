// Only the PTCG Live export crosses the sharing boundary. Never serialize a
// saved deck, the current URL, or the user's folder state.
const prefix = '#v1=';
const sections = ['Pokemon', 'Trainer', 'Energy'];

export function parseSharedDeck(hash: string) {
  if (!hash.startsWith(prefix) || hash.length > 32000) return null;
  let text: string;
  try {
    text = decodeURIComponent(hash.slice(prefix.length));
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
  return index === lines.length && result.some(group => group.cards.length) ? { text, groups: result } : null;
}

export function sharedDeckLink(text: string) {
  const hash = prefix + encodeURIComponent(text);
  if (!parseSharedDeck(hash)) throw new Error('Invalid decklist');
  return window.location.origin + '/shared-deck' + hash;
}

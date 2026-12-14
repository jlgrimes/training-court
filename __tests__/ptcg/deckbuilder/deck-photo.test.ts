import { matchPhotoRows } from '../../../lib/ptcg/deck-photo';
import type { DeckbuilderCatalogCard } from '../../../lib/server/ptcg-card-catalog';

const catalog: DeckbuilderCatalogCard[] = [
  ['Pikachu', 'SVI', '1'],
  ['Charizard ex', 'MEW', '6'],
  ['Charizard ex', 'OBF', '125'],
  ['Basic Fire Energy', 'SVE', '2'],
].map(([name, setCode, number]) => ({
  name, id: setCode + '-' + number, localId: number, category: 'Pokemon',
  metadata: { setCode, number, cardText: [], weakness: [], resistance: [], retreatCost: [], rulebox: [] },
}));

describe('Deck photo matching', () => {
  it('matches a named printing, normalizing full-width text and collector numbers', () => {
    const [row] = matchPhotoRows([{
      printedName: 'Charizard ex', setCode: 'ＯＢＦ', number: '１２５/１９７', qty: 2, uncertain: false,
    }], catalog);
    expect(row.card?.id).toBe('OBF-125');
    expect(row.needsReview).toBe(false);
    expect(row.qty).toBe(2);
  });

  it.each(['リザードンex', '리자몽 ex', 'Dracaufeu-ex', 'Glurak-ex', '喷火龙ex'])(
    'keeps %s and requires review of its proposed English counterpart', printedName => {
      const [row] = matchPhotoRows([{
        printedName, englishName: 'Charizard ex', setCode: 'SVI', number: '001', qty: 3, uncertain: false,
      }], catalog);
      expect(row.card?.name).toBe('Charizard ex');
      expect(row.needsReview).toBe(true);
      expect(row.source).toContain(printedName);
    }
  );

  it('retains unknown cards and unreadable counts and flags ambiguous printings', () => {
    const rows = matchPhotoRows([
      { printedName: '？', qty: 0, setCode: 'SVI', number: '1' },
      { printedName: 'Charizard ex', qty: 4, uncertain: false },
      { printedName: 'Pikachu', qty: 1, setCode: 'SVI', number: '1', uncertain: true },
      { printedName: '基本炎エネルギー', englishName: 'Fire Energy', qty: 12 },
    ], catalog);
    expect(rows).toHaveLength(4);
    expect(rows[0].card).toBeNull();
    expect(rows[0].qty).toBeNull();
    expect(rows.every(row => row.needsReview)).toBe(true);
    expect(rows[3].card?.id).toBe('SVE-2');
    expect(rows[3].qty).toBe(12);
  });
});

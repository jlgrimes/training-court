/** @jest-environment node */
jest.mock('../../../lib/server/ptcg-card-catalog', () => ({ getAllDeckbuilderCards: jest.fn() }));
import { getAllDeckbuilderCards } from '../../../lib/server/ptcg-card-catalog';
import { POST } from '../../../app/api/ptcg/cards/replay/route';
const request = (cards: unknown) => new Request('http://localhost/api/ptcg/cards/replay', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cards }),
});
beforeEach(() => {
  jest.clearAllMocks();
  (getAllDeckbuilderCards as jest.Mock).mockResolvedValue([
    { id: 'PRE-072', name: 'Drakloak', localId: '072', imageUrl: '/drakloak.png', metadata: { setId: 'sv9', setCode: 'PRE', number: '072' } },
    { id: 'SUM-162', name: 'Psychic Energy', localId: '162', imageUrl: '/psychic.png', metadata: { setId: 'sm1', number: '162' } },
  ]);
});
it('resolves a whole batch in one catalog read and never substitutes an unknown identifier', async () => {
  const response = await POST(request([
    { name: 'Drakloak', identifier: 'sv8-5_72_ph' },
    { name: 'Basic Psychic Energy', identifier: 'sm1_162' },
    { name: 'Drakloak', identifier: 'missing_72' },
    { name: 'Drakloak' },
  ]));
  expect(response.status).toBe(200);
  const { cardsByKey } = await response.json();
  expect(cardsByKey['id:sv8-5_72_ph']).toMatchObject({ id: 'PRE-072', imageUrl: '/drakloak.png' });
  expect(cardsByKey['id:sm1_162']).toMatchObject({ id: 'SUM-162' });
  expect(cardsByKey['id:missing_72']).toBeNull();
  expect(cardsByKey['name:drakloak']).toMatchObject({ id: 'PRE-072' });
  expect(getAllDeckbuilderCards).toHaveBeenCalledTimes(1);
});
it('serves batches of local artwork without calling the catalog', async () => {
  const response = await POST(request([{ name: 'Basic Psychic Energy', identifier: 'sve_21_ph' }]));
  expect((await response.json()).cardsByKey['id:sve_21_ph'].imageUrl).toBe('/images/replay/sve-021.png');
  expect(getAllDeckbuilderCards).not.toHaveBeenCalled();
});
it('rejects oversized and invalid batches', async () => {
  expect((await POST(request(Array(513).fill({ name: 'Drakloak' })))).status).toBe(400);
  expect((await POST(request([{ identifier: 'missing' }]))).status).toBe(400);
});


it('resolves mee_4 Lightning Energy by its exact identifier without the incomplete catalog', async () => {
  const response = await POST(request([{ name: 'Basic Lightning Energy', identifier: 'mee_4' }]));
  expect((await response.json()).cardsByKey['id:mee_4']).toMatchObject({
    id: 'mee_4', imageUrl: '/images/replay/mee-004.webp',
  });
  expect(getAllDeckbuilderCards).not.toHaveBeenCalled();
});

it('resolves all eight MEE Basic Energy printings locally, including Darkness and finish suffixes', async () => {
  const types = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal'];
  const cards = types.map((type, index) => ({ name: `Basic ${type} Energy`, identifier: `mee_${index + 1}` }));
  cards.push({ name: 'Basic Darkness Energy', identifier: 'mee_007_ph' });
  const response = await POST(request(cards));
  expect(response.status).toBe(200);
  const { cardsByKey } = await response.json();
  types.forEach((type, index) => expect(cardsByKey[`id:mee_${index + 1}`]).toMatchObject({
    name: `Basic ${type} Energy`, imageUrl: `/images/replay/mee-${String(index + 1).padStart(3, '0')}.webp`,
  }));
  expect(cardsByKey['id:mee_007_ph'].imageUrl).toBe('/images/replay/mee-007.webp');
  expect(getAllDeckbuilderCards).not.toHaveBeenCalled();
});

describe('name-only printings', () => {
  const chiYu = (id: string, setCode: string, setReleaseDate: string, regulationMark: string, move: string, damage: number) => ({
    id, name: 'Chi-Yu', localId: id.slice(-3), imageUrl: `/${id}.png`,
    metadata: { setCode, setReleaseDate, regulationMark, hp: setCode === 'PBL' ? '90' : '110', number: id.slice(-3), moves: [{ name: move, damage }] },
  });
  beforeEach(() => (getAllDeckbuilderCards as jest.Mock).mockResolvedValue([
    chiYu('Paradox Rift-029', 'PAR', '2023-11-03', 'G', 'Megafire of Envy', 50),
    chiYu('Mega Evolution-031', 'MEG', '2025-09-26', 'I', 'Scorching Earth', 40),
    chiYu('Pitch Black-059', 'PBL', '2026-05-22', 'J', 'Whirling Envy', 20),
  ]));
  const resolve = async (body: Record<string, unknown>) => {
    const response = await POST(new Request('http://localhost/api/ptcg/cards/replay', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }));
    expect(response.status).toBe(200);
    return (await response.json()).cardsByKey['name:chi-yu'];
  };

  it('resolves the printing whose attack the log shows (feedback #1085)', async () => {
    expect(await resolve({
      cards: [{ name: 'Chi-Yu', evidence: { moves: [{ name: 'Scorching Earth', baseDamage: 40 }] } }],
      format: 'Standard', playedAt: '2026-12-15T06:24:23Z',
    })).toMatchObject({ id: 'Mega Evolution-031', metadata: { setCode: 'MEG', number: '031' } });
  });

  it('falls back to the newest printing legal when and where the game was played', async () => {
    expect(await resolve({ cards: [{ name: 'Chi-Yu' }], format: 'Standard', playedAt: '2026-12-15' })).toMatchObject({ id: 'Pitch Black-059' });
    expect(await resolve({ cards: [{ name: 'Chi-Yu' }], format: 'Standard', playedAt: '2026-01-10' })).toMatchObject({ id: 'Mega Evolution-031' });
    expect(await resolve({ cards: [{ name: 'Chi-Yu' }] })).toMatchObject({ id: 'Pitch Black-059' });
  });

  it('rejects malformed evidence and context', async () => {
    const status = async (body: Record<string, unknown>) => (await POST(new Request('http://localhost/api/ptcg/cards/replay', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }))).status;
    expect(await status({ cards: [{ name: 'Chi-Yu', evidence: { moves: 'Scorching Earth' } }] })).toBe(400);
    expect(await status({ cards: [{ name: 'Chi-Yu', evidence: { minHp: -10 } }] })).toBe(400);
    expect(await status({ cards: [{ name: 'Chi-Yu', evidence: { moves: Array(33).fill({ name: 'Punch' }) } }] })).toBe(400);
    expect(await status({ cards: [{ name: 'Chi-Yu' }], format: 7 })).toBe(400);
  });
});

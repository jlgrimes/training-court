import { decodeIndex, findCards, identifyCard } from '../../../lib/ptcg/deck-photo';

function mat() {
  const width = 500;
  const height = 350;
  const data = new Uint8ClampedArray(width * height * 4);
  return { width, height, data };
}

function placeCard(photo: ReturnType<typeof mat>, offset: number, turn: boolean) {
  for (let y = 0; y < 280; y++) {
    for (let x = 0; x < 200; x++) {
      const px = offset + (turn ? 199 - x : x);
      const py = 30 + (turn ? 279 - y : y);
      const color = y < 81 ? [210, 60, 100] : [55, 200, 120];
      photo.data.set(color, (py * photo.width + px) * 4);
    }
  }
}

describe('Deck photo artwork', () => {
  it('finds both copies, including a rotated card, on a plain background', () => {
    const photo = mat();
    placeCard(photo, 25, false);
    placeCard(photo, 265, true);
    const art = String.fromCharCode(210, 60, 100).repeat(35) + String.fromCharCode(55, 200, 120).repeat(35);
    const index = decodeIndex({ match: btoa(art), other: btoa('a'.repeat(210)) });
    const areas = findCards(photo);
    expect(areas).toHaveLength(2);
    for (const area of areas) {
      expect(identifyCard(photo, area, index).id).toBe('match');
      expect(identifyCard(photo, area, index.slice(1)).id).toBeNull();
    }
  });

  it('ignores an empty table', () => {
    expect(findCards(mat())).toHaveLength(0);
  });
});

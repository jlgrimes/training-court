import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { LocalizedCardImage } from '@/components/ptcg/LocalizedCardImage';
import { CardLanguageContext } from '@/components/ptcg/card-language-context';

const card = { name: 'Charizard ex', metadata: { setCode: 'OBF', number: '125' } };
const original = 'https://example.com/english-card.png';

it('loads Dillonzer artwork after the localized image fails', () => {
  render(
    <CardLanguageContext.Provider value="ja">
      <LocalizedCardImage card={card} src={original} alt={card.name} />
    </CardLanguageContext.Provider>
  );
  const image = screen.getByRole('img');
  expect(image.getAttribute('src')).toContain('/card-art?lang=ja&set=OBF&number=125');
  fireEvent.error(image);
  expect(image.getAttribute('src')).toBe(original);
});

/**
 * Replay card art follows the device language (feedback 1093: "the card language might not follow the
 * system setting"). Like the website's default, the app shows the same printing in the device's language
 * from the website's /card-art route and falls back to the English art when that printing doesn't exist.
 */
import { act, render, screen } from '@testing-library/react-native';

import { localizedCardImageUrl, resolveCardLanguage, setCardLanguageForTests, type CardsByKey } from '@/features/replay/card-images';
import { CardFace } from '@/features/replay/replay-board';

jest.mock('expo-image', () => {
  const { createElement } = require('react');
  const { View } = require('react-native');
  return { Image: (props: { source: { uri: string }; onError?: () => void }) => createElement(View, { testID: 'card-art', source: props.source, onError: props.onError }) };
});

const dragapult = { id: 'sv6-130', name: 'Dragapult ex', imageUrl: 'https://cdn.example/sv6-130.png', metadata: { setCode: 'TWM', number: '130' } };

afterEach(() => setCardLanguageForTests(undefined));

test('the card language is the first device language that has card art', () => {
  expect(resolveCardLanguage([{ languageCode: 'fr', regionCode: 'CA' }])).toBe('fr');
  expect(resolveCardLanguage([{ languageCode: 'nl' }, { languageCode: 'de' }])).toBe('de');
  expect(resolveCardLanguage([{ languageCode: 'en' }, { languageCode: 'ja' }])).toBe('en');
  expect(resolveCardLanguage([{ languageCode: 'zh', languageScriptCode: 'Hant' }])).toBe('zh-Hant');
  expect(resolveCardLanguage([{ languageCode: 'zh', regionCode: 'TW' }])).toBe('zh-Hant');
  expect(resolveCardLanguage([{ languageCode: 'zh', regionCode: 'CN' }])).toBe('zh-Hans');
  expect(resolveCardLanguage([{ languageCode: 'pt', regionCode: 'BR' }])).toBe('pt');
  expect(resolveCardLanguage([{ languageCode: 'nl' }])).toBe('en');
  expect(resolveCardLanguage([])).toBe('en');
});

test("the localized URL is the website's /card-art route for the same printing", () => {
  expect(localizedCardImageUrl(dragapult, 'ja')).toBe('https://www.trainingcourt.app/card-art?lang=ja&set=TWM&number=130&name=Dragapult%20ex');
  expect(localizedCardImageUrl({ ...dragapult, metadata: { setCode: 'meg', number: '991' } }, 'fr')).toContain('set=MEG&number=991&name=Dragapult%20ex&v=2');
  expect(localizedCardImageUrl(dragapult, 'en')).toBeUndefined();
  expect(localizedCardImageUrl({ ...dragapult, metadata: undefined }, 'ja')).toBeUndefined();
  expect(localizedCardImageUrl(null, 'ja')).toBeUndefined();
});

test('a card shows the device-language art, then the English art, then its name', async () => {
  setCardLanguageForTests('ja');
  const cards: CardsByKey = { 'name:dragapult ex': dragapult };
  await render(<CardFace card={{ id: 'c1', name: 'Dragapult ex', known: true }} width={80} cards={cards} />);

  expect(screen.getByTestId('card-art').props.source.uri).toBe('https://www.trainingcourt.app/card-art?lang=ja&set=TWM&number=130&name=Dragapult%20ex');
  await act(async () => screen.getByTestId('card-art').props.onError());
  expect(screen.getByTestId('card-art').props.source.uri).toBe('https://cdn.example/sv6-130.png');
  await act(async () => screen.getByTestId('card-art').props.onError());
  expect(screen.queryByTestId('card-art')).toBeNull();
  expect(screen.getByText('Dragapult ex')).toBeTruthy();
});

test('an English device keeps the English art', async () => {
  setCardLanguageForTests('en');
  await render(<CardFace card={{ id: 'c1', name: 'Dragapult ex', known: true }} width={80} cards={{ 'name:dragapult ex': dragapult }} />);
  expect(screen.getByTestId('card-art').props.source.uri).toBe('https://cdn.example/sv6-130.png');
});

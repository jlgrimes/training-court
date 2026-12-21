import { render, screen } from '@testing-library/react-native';
import { Image as ExpoImage } from 'expo-image';
import { Image, Platform } from 'react-native';

import { DeckSprites, spriteFallbackUrl, spriteUrl } from '@/ui';

const R2 = 'https://r2.limitlesstcg.net/pokemon/gen9/';

// Sprite URLs that "404" in this suite. The stand-in sprite reports them through onError, the way the
// native sprite does when its source can't be measured.
const mockMissing = new Set<string>();
jest.mock('@/ui/pixel-sprite-native', () => {
  const { useEffect } = require('react');
  const { View } = require('react-native');
  const actual = jest.requireActual('@/ui/pixel-sprite-native');
  return {
    ...actual,
    RealPixelSprite: actual.PixelSprite,
    PixelSprite: ({ uri, size, onError }: { uri: string; size: number; onError?: () => void }) => {
      useEffect(() => {
        if (mockMissing.has(uri)) onError?.();
      }, [uri, onError]);
      return <View testID={`sprite:${uri}`} style={{ width: size, height: size }} />;
    },
  };
});

beforeEach(() => mockMissing.clear());

// Every Mega form the Limitless Pokédex lists (so the deck picker offers it) whose sprite 404'd on
// r2.limitlesstcg.net when checked on Dec 19 2026. Their base forms all load.
it.each([
  ['zeraora-mega', 'zeraora'],
  ['golurk-mega', 'golurk'],
  ['absol-mega-z', 'absol'],
  ['garchomp-mega-z', 'garchomp'],
  ['raichu-mega-x', 'raichu'],
  ['raichu-mega-y', 'raichu'],
  ['heatran-mega', 'heatran'],
  ['staraptor-mega', 'staraptor'],
  ['glimmora-mega', 'glimmora'],
  ['crabominable-mega', 'crabominable'],
  ['chimecho-mega', 'chimecho'],
  ['meowstic-mega', 'meowstic'],
  ['magearna-mega', 'magearna'],
  ['scovillain-mega', 'scovillain'],
  ['tatsugiri-mega', 'tatsugiri'],
  ['baxcalibur-mega', 'baxcalibur'],
])('falls back from %s to the %s sprite', (mega, base) => {
  expect(spriteFallbackUrl(spriteUrl(mega))).toBe(`${R2}${base}.png`);
});

it.each(['dragapult', 'water-pride', 'meganium', 'yanmega', 'crushing-hammer'])('has nothing to fall back to for %s', (name) => {
  expect(spriteFallbackUrl(spriteUrl(name))).toBeUndefined();
});

it('shows the base form when a Mega sprite is missing', async () => {
  mockMissing.add(`${R2}zeraora-mega.png`);
  await render(<DeckSprites archetype="zeraora-mega,toxtricity" size={44} />);
  expect(screen.getByTestId(`sprite:${R2}zeraora.png`)).toBeOnTheScreen();
  expect(screen.getByTestId(`sprite:${R2}toxtricity.png`)).toBeOnTheScreen();
  expect(screen.queryByTestId(`sprite:${R2}zeraora-mega.png`)).toBeNull();
});

it('shows the ? dot, not an empty gap, when nothing loads', async () => {
  mockMissing.add(`${R2}water-pride.png`);
  await render(<DeckSprites archetype="water-pride" size={44} />);
  expect(screen.getByText('?')).toBeOnTheScreen();
  expect(screen.queryByTestId(`sprite:${R2}water-pride.png`)).toBeNull();
});

it('keeps a sprite that loads', async () => {
  await render(<DeckSprites archetype="darkrai-mega" size={44} />);
  expect(screen.getByTestId(`sprite:${R2}darkrai-mega.png`)).toBeOnTheScreen();
});

describe('native PixelSprite', () => {
  const { RealPixelSprite } = jest.requireMock('@/ui/pixel-sprite-native') as { RealPixelSprite: (p: { uri: string; size: number; onError?: () => void }) => React.ReactElement };
  afterEach(() => jest.restoreAllMocks());

  it('reports a source that cannot be loaded, and remembers it for the next row', async () => {
    const getSize = jest.spyOn(Image, 'getSize').mockImplementation((_uri, _ok, fail) => fail?.(new Error('404')));
    const loadAsync = jest.fn(async () => Promise.reject(new Error('404')));
    ExpoImage.loadAsync = loadAsync as never;
    const uri = `${R2}golurk-mega.png`;
    const onError = jest.fn();
    const first = await render(<RealPixelSprite uri={uri} size={44} onError={onError} />);
    expect(onError).toHaveBeenCalledTimes(1);
    await first.unmount();

    const again = jest.fn();
    await render(<RealPixelSprite uri={uri} size={44} onError={again} />);
    expect(again).toHaveBeenCalledTimes(1);
    // iOS must never measure through React Native's image queue: the tab bar icons wait in it.
    expect(getSize).toHaveBeenCalledTimes(Platform.OS === 'ios' ? 0 : 1);
    expect(loadAsync).toHaveBeenCalledTimes(Platform.OS === 'ios' ? 1 : 0);
  });

  it('measures each source once, in pixels', async () => {
    jest.spyOn(Image, 'getSize').mockImplementation((_uri, ok) => ok(68, 56));
    const release = jest.fn();
    ExpoImage.loadAsync = jest.fn(async () => ({ width: 34, height: 28, scale: 2, release })) as never;
    const { measureImage } = jest.requireActual('@/ui/measure-image');
    await expect(measureImage(`${R2}gardevoir.png`)).resolves.toEqual({ w: 68, h: 56 });
    expect(release).toHaveBeenCalledTimes(Platform.OS === 'ios' ? 1 : 0);
  });
});

import Cookies from 'js-cookie';
import { act, renderHook } from '@testing-library/react';
import { useArchetypeLock } from '@/components/battle-logs/BattleLogInput/useArchetypeLock';

const key = 'ptcg-log-archetype-one';
afterEach(() => {
  Cookies.remove(key);
  jest.useRealTimers();
});

it('renews the account cookie across imports and persists edits until explicitly unlocked', () => {
  jest.useFakeTimers({ now: Date.now() - 48 * 3600000 });
  const { result, rerender } = renderHook(({ id, log }) => useArchetypeLock(id, log),
    { initialProps: { id: 'one', log: { archetype: 'dragapult' } } });
  act(() => result.current.setDecklistId('list-1'));
  act(() => result.current.toggle());
  expect(JSON.parse(Cookies.get(key)!)).toEqual({ archetype: 'dragapult', decklistId: 'list-1' });
  act(() => jest.advanceTimersByTime(48 * 3600000));
  const log = { archetype: 'gardevoir' };
  rerender({ id: 'two', log });
  expect(result.current.locked).toBe(false);
  expect(result.current.decklistId).toBeNull();
  expect(result.current.archetype).toBe('gardevoir');
  rerender({ id: 'one', log });
  expect(result.current.archetype).toBe('dragapult');
  act(() => result.current.setArchetype(''));
  expect(result.current.locked).toBe(true);
  act(() => result.current.setArchetype('lucario,solrock'));
  expect(result.current.decklistId).toBe('list-1');
  act(() => result.current.setDecklistId('list-2'));
  rerender({ id: 'one', log: { archetype: 'pikachu' } });
  expect(result.current.decklistId).toBe('list-2');
  expect(result.current.archetype).toBe('lucario,solrock');
  act(() => result.current.toggle());
  expect(Cookies.get(key)).toBeUndefined();
  expect(result.current.decklistId).toBe('list-2');
  expect(result.current.archetype).toBe('lucario,solrock');
  act(() => result.current.setArchetype('charizard'));
  expect(result.current.archetype).toBe('charizard');
  expect(Cookies.get(key)).toBeUndefined();
  rerender({ id: 'one', log });
  expect(result.current.decklistId).toBeNull();
  expect(result.current.archetype).toBe('gardevoir');
});

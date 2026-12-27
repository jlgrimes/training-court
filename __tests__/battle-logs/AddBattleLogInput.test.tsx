/**
 * Tests for AddBattleLogInput format defaults and cookie handling
 *
 * The component should (same rule as the mobile app, feedback #1090):
 * 1. Default to the current format (newest log format) when no cookie exists
 * 2. Keep a remembered 'Expanded' pick; roll any other cookie (stale rotation, legacy 'Standard') forward
 * 3. Never save the 'Standard' placeholder, and remember the saved format in the cookie
 */

import Cookies from 'js-cookie';
import {
  getLastBattleLogDecklistStorageKey,
  getStoredBattleLogDecklistId,
  storeBattleLogDecklistId,
} from '@/components/battle-logs/BattleLogInput/BattleLogDecklistStorage';
import { currentLogFormat, defaultLogFormat, logFormats } from '@/components/tournaments/Format/tournament-format.types';

// Mock js-cookie before any imports
jest.mock('js-cookie', () => ({
  get: jest.fn(),
  set: jest.fn(),
}));

describe('AddBattleLogInput format default', () => {
  const mockCookiesGet = Cookies.get as unknown as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // Simulates the component's initializer: useState(() => defaultLogFormat(Cookies.get("format")))
  const initialFormat = () => defaultLogFormat(Cookies.get('format'));

  it('is the newest log format', () => {
    expect(currentLogFormat).toBe(logFormats[0]);
  });

  it('defaults to the current format when no format cookie exists', () => {
    mockCookiesGet.mockReturnValue(undefined);
    expect(initialFormat()).toBe(currentLogFormat);
  });

  it('keeps a remembered Expanded pick', () => {
    mockCookiesGet.mockReturnValue('Expanded');
    expect(initialFormat()).toBe('Expanded');
  });

  it('rolls a pick from an older rotation forward to the current format', () => {
    mockCookiesGet.mockReturnValue(logFormats[1]);
    expect(initialFormat()).toBe(currentLogFormat);
  });

  it('never yields the legacy Standard placeholder or an empty format', () => {
    for (const cookie of ['Standard', 'standard', '', undefined]) {
      mockCookiesGet.mockReturnValue(cookie);
      expect(logFormats).toContain(initialFormat());
    }
  });
});

describe('battle log decklist local storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('stores the last selected battle-log decklist by user', () => {
    storeBattleLogDecklistId('user-1', 'decklist-1');

    expect(window.localStorage.getItem(getLastBattleLogDecklistStorageKey('user-1'))).toBe('decklist-1');
    expect(getStoredBattleLogDecklistId('user-1')).toBe('decklist-1');
    expect(getStoredBattleLogDecklistId('user-2')).toBeNull();
  });

  it('removes the stored battle-log decklist when no decklist is selected', () => {
    storeBattleLogDecklistId('user-1', 'decklist-1');
    storeBattleLogDecklistId('user-1', null);

    expect(getStoredBattleLogDecklistId('user-1')).toBeNull();
  });
});

import { act, renderHook } from '@testing-library/react';
import { useArchetypeLock } from '@/components/battle-logs/BattleLogInput/useArchetypeLock';

it('keeps edited sprites for one account until the original 24-hour deadline', () => {
  jest.useFakeTimers();
  try {
    const review = { archetype: 'dragapult' };
    const { result, rerender } = renderHook(({ id, log }) => useArchetypeLock(id, log),
      { initialProps: { id: 'one', log: review } });
    act(() => result.current.toggle());
    act(() => jest.advanceTimersByTime(3600000));
    act(() => result.current.setArchetype('dragapult,dusknoir'));
    const log = { archetype: 'gardevoir' };
    rerender({ id: 'two', log });
    expect(result.current.archetype).toBe('gardevoir');
    rerender({ id: 'one', log });
    expect(result.current.archetype).toBe('dragapult,dusknoir');
    act(() => jest.advanceTimersByTime(23 * 3600000));
    expect(result.current.locked).toBe(false);
    expect(result.current.archetype).toBe('gardevoir');
    act(() => result.current.setArchetype('pikachu'));
    act(() => result.current.toggle());
    act(() => result.current.toggle());
    expect(result.current.archetype).toBe('gardevoir');
  } finally {
    jest.useRealTimers();
  }
});

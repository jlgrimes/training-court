import { randomUUID } from 'node:crypto';
import React from 'react';
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';

const mockTrack = jest.fn();
const mockToast = jest.fn();
jest.mock('@/lib/analytics', () => ({ trackEvent: (event: string) => mockTrack(event) }));
jest.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast: mockToast }) }));
jest.mock('gt-react', () => ({ useGT: () => (value: string) => value }));

const { DeckFolders, fileNewDeck } = jest.requireActual<typeof import('@/components/ptcg/deckbuilder/DeckFolders')>('@/components/ptcg/deckbuilder/DeckFolders');

const share = jest.fn();
const copy = jest.fn();
const clone = jest.fn(async () => '3');
const remove = jest.fn();

function drop(value: string, target: HTMLElement) {
  const id = value.replace('folder:', '');
  const source = document.querySelector('[data-item="' + id + '"][draggable]')!;
  const dataTransfer = { setData: jest.fn(), getData: () => value, types: ['application/x-trainingcourt-deck'] };
  fireEvent.dragStart(source, { dataTransfer });
  fireEvent.dragOver(target, { dataTransfer });
  fireEvent.drop(target, { dataTransfer });
}

function action(name: string, label: string) {
  fireEvent.click(screen.getByLabelText('More actions · ' + name));
  fireEvent.click(screen.getByRole('button', { name: label }));
}

function library(user = 'player') {
  return render(<DeckFolders user={user} busy={false} onShare={share} onCopy={copy} onDuplicate={clone} onDelete={remove} decks={[{ id: '1', name: 'Alpha' }, { id: '2', name: 'Beta' }]}
    newDeck={jest.fn()} onImport={jest.fn()}
    renderDeck={(deck, move) => <section>{deck.name}{move}</section>} />);
}

beforeEach(() => {
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: randomUUID });
  mockTrack.mockClear();
  mockToast.mockClear();
});

it('limits depth, files new decks, and records only completed changes', () => {
  localStorage.clear();
  const click = (text: string) => fireEvent.click(screen.getByText(text));
  const submit = (name: string) => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: name } });
    click('Save');
  };
  const first = library();
  for (const [name, parent] of [['A', undefined], ['B', 'A'], ['C', 'B']] as const) {
    click('Create');
    click('Create New Folder');
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('p')?.textContent).toBe(parent);
    submit(name);
    fireEvent.click(within(screen.getByRole('list')).getByText(name));
  }
  click('Create');
  click('Create New Folder');
  expect(mockToast).toHaveBeenCalledWith({ title: expect.stringContaining('deeper') });
  const folder = new URLSearchParams(location.search).get('folder');
  fireEvent.click(screen.getByText('My decks'));
  const root = within(screen.getByRole('list'));
  expect(root.queryByText('B')).toBeNull();
  drop('2', root.getByText('A'));
  expect(screen.queryByText('Beta')).toBeNull();
  drop('1', root.getByText('A'));
  click('A');
  drop('1', screen.getByText('B'));
  click('B');
  drop('1', screen.getByText('C'));
  click('C');
  action('C', 'Rename folder');
  submit('Final');
  first.unmount();
  history.replaceState({}, '', '?folder=' + folder);
  fileNewDeck('player', '2');
  history.replaceState({}, '', '/');
  const other = library('other');
  expect(screen.queryByText('Final')).toBeNull();
  other.unmount();
  library();
  click('A');
  click('B');
  click('Final');
  action('Final', 'Delete folder');
  screen.getByText(/Delete this folder/);
  click('Cancel');
  for (const [id, name] of [['1', 'Alpha'], ['2', 'Beta']]) {
    screen.getByText(name);
    drop(id, screen.getByText('My decks'));
  }
  action('Final', 'Delete folder');
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete folder' }));
  expect(screen.queryByText('Final')).toBeNull();
  expect(mockTrack.mock.calls.flat()).toEqual([
    'deck_folder_created', 'deck_folder_created', 'deck_folder_created',
    'decklist_moved', 'decklist_moved', 'decklist_moved', 'decklist_moved', 'deck_folder_renamed', 'decklist_moved', 'decklist_moved', 'deck_folder_deleted',
  ]);
});

it('restores nested navigation and preserves contents after reordering and deleting', async () => {
  history.replaceState({}, '', '/ptcg/deckbuilder');
  const key = 'ptcg-folders-v1:player';
  localStorage.setItem(key, JSON.stringify({
    folders: [
      { id: 'a', name: 'A', parent: '' }, { id: 'b', name: 'B', parent: '' },
      { id: 'c', name: 'C', parent: 'a' },
    ],
    locations: { '1': 'a', '2': 'a' },
  }));
  const view = library();
  const tile = (name: string) => within(screen.getByRole('list')).getByText(name);
  drop('folder:b', tile('A'));
  expect(screen.getAllByRole('listitem')[0].textContent).toBe('B');
  fireEvent.click(tile('A'));
  drop('2', screen.getByText('Alpha'));
  expect(view.container.querySelector('section')?.textContent).toBe('Beta');
  fireEvent.click(tile('C'));
  expect(location.search).toBe('?folder=c');
  history.back();
  await waitFor(() => expect(screen.getByText('Beta')).toBeTruthy());
  expect(location.search).toBe('?folder=a');
  history.forward();
  await waitFor(() => expect(screen.queryByText('Beta')).toBeNull());
  fireEvent.click(screen.getByText('My decks'));
  const a = tile('A').closest('li')!;
  jest.spyOn(a, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 100 } as DOMRect);
  const transfer = { setData: jest.fn(), getData: () => 'folder:b', types: ['application/x-trainingcourt-deck'] };
  fireEvent.dragStart(tile('B'), { dataTransfer: transfer });
  fireEvent.drop(a, { dataTransfer: transfer });
  action('A', 'Delete folder');
  screen.getByText(/Delete this folder/);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete folder' }));
  view.unmount();
  const restored = library();
  expect(restored.container.querySelector('section')?.textContent).toBe('Beta');
  screen.getByText('Alpha');
  tile('B');
  tile('C');
  expect(screen.queryByText('A')).toBeNull();
  expect(mockTrack.mock.calls.filter(([event]) => event === 'deck_folder_moved')).toHaveLength(2);
});

it('offers deck actions only in the overflow menu', () => {
  localStorage.clear();
  history.replaceState({}, '', '/ptcg/deckbuilder');
  library();
  expect(screen.queryByText('Library')).toBeNull();
  expect(screen.queryByLabelText(/Drag to move or reorder/)).toBeNull();
  expect(screen.queryByText('Delete')).toBeNull();
  expect(screen.queryByLabelText(/Move to/)).toBeNull();
  action('Alpha', 'Copy share link');
  action('Alpha', 'Copy to clipboard');
  action('Alpha', 'Make a copy');
  action('Alpha', 'Delete');
  for (const callback of [share, copy, clone, remove]) {
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith({ name: 'Alpha', id: '1' });
  }
});

it('opens nested destinations during a drag and undoes the move without navigating', async () => {
  history.replaceState({}, '', '/ptcg/deckbuilder');
  const key = 'ptcg-folders-v1:player';
  localStorage.setItem(key, JSON.stringify({
    folders: [{ id: 'a', name: 'A', parent: '' }, { id: 'b', name: 'B', parent: 'a' }],
    locations: {},
  }));
  library();
  expect(screen.queryByRole('complementary')).toBeNull();
  const dataTransfer = { setData: jest.fn(), getData: () => '1', types: ['application/x-trainingcourt-deck'] };
  fireEvent.dragStart(screen.getByText('Alpha'), { dataTransfer });
  fireEvent.dragOver(screen.getByText('A'), { dataTransfer });
  fireEvent.dragOver(await screen.findByText('B'), { dataTransfer });
  fireEvent.drop(await screen.findByText('Drop here · B'), { dataTransfer });
  expect(location.search).toBe('');
  expect(JSON.parse(localStorage.getItem(key)!).locations['1']).toBe('b');
  fireEvent.click(screen.getByText('Undo'));
  screen.getByText('Alpha');
  expect(JSON.parse(localStorage.getItem(key)!).locations).toEqual({});
});

it('allows 100 direct folders per location and protects a full parent during moves and deletion', () => {
  history.replaceState({}, '', '/ptcg/deckbuilder');
  const key = 'ptcg-folders-v1:player';
  const siblings = (parent: string) => Array.from({ length: 99 }, (_, index) => ({
    id: parent + 'f' + index, name: parent + 'Folder ' + index, parent,
  }));
  localStorage.setItem(key, JSON.stringify({ folders: [...siblings(''), ...siblings('f0')], locations: {} }));
  library();
  const create = () => {
    fireEvent.click(screen.getByText('Create'));
    fireEvent.click(screen.getByText('Create New Folder'));
  };
  const saved = () => JSON.parse(localStorage.getItem(key)!);
  const addLast = (name: string) => {
    create();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: name } });
    fireEvent.click(screen.getByText('Save'));
    screen.getByText(name);
    create();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(mockToast).toHaveBeenLastCalledWith({ title: expect.stringContaining('100 folders') });
  };
  addLast('Last root');
  drop('1', screen.getByText('Folder 0'));
  expect(saved().locations['1']).toBe('f0');
  fireEvent.click(screen.getByText('Folder 0'));
  addLast('Last child');
  expect(saved().folders).toHaveLength(200);
  mockToast.mockClear();
  drop('folder:f0f1', screen.getByText('My decks'));
  expect(saved().folders).toHaveLength(200);
  expect(mockToast).toHaveBeenCalledWith({ title: expect.stringContaining('100 folders') });
  screen.getByText('f0Folder 1');
  drop('1', screen.getByText('f0Folder 1'));
  expect(saved().locations['1']).toBe('f0f1');
  mockToast.mockClear();
  action('Folder 0', 'Delete folder');
  expect(mockToast).toHaveBeenCalledWith({ title: expect.stringContaining('100 folders') });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(saved().folders).toHaveLength(200);
}, 15000);

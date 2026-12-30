import { randomUUID } from 'node:crypto';
import React from 'react';
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';

const mockTrack = jest.fn();
const mockToast = jest.fn();
jest.mock('@/lib/analytics', () => ({ trackEvent: (event: string) => mockTrack(event) }));
jest.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast: mockToast }) }));
jest.mock('gt-react', () => ({ useGT: () => (value: string) => value }));

const { DeckFolders, fileNewDeck } = jest.requireActual<typeof import('@/components/ptcg/deckbuilder/DeckFolders')>('@/components/ptcg/deckbuilder/DeckFolders');

function library(user = 'player') {
  return render(<DeckFolders user={user} decks={[{ id: '1', name: 'Alpha' }, { id: '2', name: 'Beta' }]}
    newDeck={id => <button data-folder={id}>New Deck</button>}
    renderDeck={(deck, move) => <section>{deck.name}{move}</section>} />);
}

it('limits depth, files new decks, and records only completed changes', () => {
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: randomUUID });
  localStorage.clear();
  const click = (text: string) => fireEvent.click(screen.getByText(text));
  const submit = (name: string) => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: name } });
    click('Save');
  };
  const first = library();
  for (const name of ['A', 'B', 'C']) {
    click('New folder');
    submit(name);
    fireEvent.click(within(screen.getByRole('list')).getByText(name));
  }
  click('New folder');
  expect(mockToast).toHaveBeenCalledWith({ title: expect.stringContaining('deeper') });
  const folder = screen.getByText('New Deck').dataset.folder;
  fireEvent.click(screen.getAllByText('Library')[0]);
  const root = within(screen.getByRole('list'));
  expect(root.queryByText('B')).toBeNull();
  fireEvent.drop(root.getByText('A'), { dataTransfer: { getData: () => '2' } });
  expect(screen.queryByText('Beta')).toBeNull();
  fireEvent.click(screen.getByLabelText('Move to · Alpha'));
  fireEvent.click(within(screen.getByRole('dialog')).getByText('C'));
  click('C');
  fireEvent.click(screen.getByLabelText('Rename folder'));
  submit('Final');
  first.unmount();
  history.replaceState({}, '', '?folder=' + folder);
  fileNewDeck('player', '2');
  history.replaceState({}, '', '/');
  const other = library('other');
  expect(screen.queryByText('Final')).toBeNull();
  other.unmount();
  library();
  click('Final');
  fireEvent.click(screen.getByLabelText('Delete folder'));
  screen.getByText(/Delete this folder/);
  click('Cancel');
  for (const [id, name] of [['1', 'Alpha'], ['2', 'Beta']]) {
    screen.getByText(name);
    fireEvent.drop(screen.getAllByText('Library')[0], { dataTransfer: { getData: () => id } });
  }
  fireEvent.click(screen.getByLabelText('Delete folder'));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete folder' }));
  expect(screen.queryByText('Final')).toBeNull();
  expect(mockTrack.mock.calls.flat()).toEqual([
    'deck_folder_created', 'deck_folder_created', 'deck_folder_created',
    'decklist_moved', 'decklist_moved', 'deck_folder_renamed', 'decklist_moved', 'decklist_moved', 'deck_folder_deleted',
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
  const drop = (value: string, target: HTMLElement) =>
    fireEvent.drop(target, { dataTransfer: { getData: () => value } });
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
  fireEvent.click(screen.getAllByText('Library')[1]);
  fireEvent.click(screen.getByLabelText('Move to · B'));
  fireEvent.click(within(screen.getByRole('dialog')).getByText('A'));
  fireEvent.click(screen.getByLabelText('Delete folder · A'));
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

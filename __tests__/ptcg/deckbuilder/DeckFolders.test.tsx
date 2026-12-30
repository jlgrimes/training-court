import { randomUUID } from 'node:crypto';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';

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
  click('Top level');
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
  expect(mockToast).toHaveBeenCalledWith({ title: expect.stringContaining('first') });
  for (const [id, name] of [['1', 'Alpha'], ['2', 'Beta']]) {
    screen.getByText(name);
    fireEvent.drop(screen.getByText('Top level'), { dataTransfer: { getData: () => id } });
  }
  fireEvent.click(screen.getByLabelText('Delete folder'));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete folder' }));
  expect(screen.queryByText('Final')).toBeNull();
  expect(mockTrack.mock.calls.flat()).toEqual([
    'deck_folder_created', 'deck_folder_created', 'deck_folder_created',
    'decklist_moved', 'decklist_moved', 'deck_folder_renamed', 'decklist_moved', 'decklist_moved', 'deck_folder_deleted',
  ]);
});

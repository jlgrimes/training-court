import { randomUUID } from 'node:crypto';
import React from 'react';
import { act, fireEvent, render, screen, within, waitFor } from '@testing-library/react';

const mockTrack = jest.fn();
const mockToast = jest.fn();
jest.mock('../../../lib/analytics', () => ({ trackEvent: (event: string) => mockTrack(event) }));
jest.mock('../../../components/ui/use-toast', () => ({ useToast: () => ({ toast: mockToast }) }));
jest.mock('gt-react', () => ({ useGT: () => (value: string) => value }));

type Layout = { folders: unknown[]; locations: Record<string, string>; order?: string[] };
const layouts = new Map<string, Layout>();
const mockRpc = jest.fn(async (_method: string, args: { p_user: string; p_layout?: Layout }) => {
  if (args.p_layout) layouts.set(args.p_user, args.p_layout);
  return { data: layouts.get(args.p_user) ?? { folders: [], locations: {}, order: [] }, error: null as Error | null };
});
jest.mock('../../../utils/supabase/client', () => ({
  createClient: () => ({ rpc: mockRpc }),
}));

async function settled() {
  await act(async () => {});
}

const { DeckFolders } = jest.requireActual<typeof import('../../../components/ptcg/deckbuilder/DeckFolders')>('../../../components/ptcg/deckbuilder/DeckFolders');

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

async function library(user = 'player') {
  const view = render(<DeckFolders user={user} busy={false} onShare={share} onCopy={copy} onDuplicate={clone} onDelete={remove} decks={[{ id: '1', name: 'Alpha' }, { id: '2', name: 'Beta' }]}
    newDeck={jest.fn()} onImport={jest.fn()}
    renderDeck={(deck, move) => <section>{deck.name}{move}</section>} />);
  await settled();
  return view;
}

beforeEach(() => {
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: randomUUID });
  layouts.clear();
  localStorage.clear();
  mockTrack.mockClear();
  mockToast.mockClear();
});

it('limits depth and records only completed changes', async () => {
  localStorage.clear();
  const click = (text: string) => fireEvent.click(screen.getByText(text));
  const submit = (name: string) => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: name } });
    click('Save');
  };
  const first = await library();
  for (const [name, parent] of [['A', undefined], ['B', 'A'], ['C', 'B']] as const) {
    click('Create');
    click('Create New Folder');
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('p')?.textContent).toBe(parent);
    submit(name);
    await settled();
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
  await settled();
  expect(screen.queryByText('Beta')).toBeNull();
  drop('1', root.getByText('A'));
  await settled();
  click('A');
  drop('1', screen.getByText('B'));
  await settled();
  click('B');
  drop('1', screen.getByText('C'));
  await settled();
  click('C');
  action('C', 'Rename folder');
  submit('Final');
  await settled();
  first.unmount();
  history.replaceState({}, '', '?folder=' + folder);
  layouts.get('player')!.locations['2'] = folder!;
  history.replaceState({}, '', '/');
  const other = await library('other');
  expect(screen.queryByText('Final')).toBeNull();
  other.unmount();
  await library();
  click('A');
  click('B');
  click('Final');
  action('Final', 'Delete folder');
  screen.getByText(/Delete this folder/);
  click('Cancel');
  for (const [id, name] of [['1', 'Alpha'], ['2', 'Beta']]) {
    screen.getByText(name);
    drop(id, screen.getByText('My decks'));
    await settled();
  }
  action('Final', 'Delete folder');
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete folder' }));
  await settled();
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
  const view = await library();
  expect(localStorage.getItem(key)).toBeNull();
  const tile = (name: string) => within(screen.getByRole('list')).getByText(name);
  drop('folder:b', tile('A'));
  await settled();
  expect(screen.getAllByRole('listitem')[0].textContent).toBe('B');
  fireEvent.click(tile('A'));
  drop('2', screen.getByText('Alpha'));
  await settled();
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
  await settled();
  action('A', 'Delete folder');
  screen.getByText(/Delete this folder/);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete folder' }));
  await settled();
  view.unmount();
  const restored = await library();
  expect(restored.container.querySelector('section')?.textContent).toBe('Beta');
  screen.getByText('Alpha');
  tile('B');
  tile('C');
  expect(screen.queryByText('A')).toBeNull();
  expect(mockTrack.mock.calls.filter(([event]) => event === 'deck_folder_moved')).toHaveLength(2);
});

it('offers deck actions only in the overflow menu', async () => {
  localStorage.clear();
  history.replaceState({}, '', '/ptcg/deckbuilder');
  await library();
  expect(screen.queryByText('Library')).toBeNull();
  expect(screen.queryByLabelText(/Drag to move or reorder/)).toBeNull();
  expect(screen.queryByText('Delete')).toBeNull();
  expect(screen.queryByLabelText(/Move to/)).toBeNull();
  action('Alpha', 'Copy share link');
  action('Alpha', 'Copy to clipboard');
  action('Alpha', 'Make a copy');
  action('Alpha', 'Delete');
  expect(clone).toHaveBeenCalledWith({ name: 'Alpha', id: '1' }, '');
  for (const callback of [share, copy, remove]) {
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
  await library();
  expect(screen.queryByRole('complementary')).toBeNull();
  const dataTransfer = { setData: jest.fn(), getData: () => '1', types: ['application/x-trainingcourt-deck'] };
  fireEvent.dragStart(screen.getByText('Alpha'), { dataTransfer });
  fireEvent.dragOver(screen.getByText('A'), { dataTransfer });
  fireEvent.dragOver(await screen.findByText('B'), { dataTransfer });
  fireEvent.drop(await screen.findByText('Drop here · B'), { dataTransfer });
  await settled();
  expect(location.search).toBe('');
  expect(layouts.get('player')!.locations['1']).toBe('b');
  fireEvent.click(screen.getByText('Undo'));
  await settled();
  screen.getByText('Alpha');
  expect(layouts.get('player')!.locations).toEqual({});
});

it('allows 100 direct folders per location and protects a full parent during moves and deletion', async () => {
  history.replaceState({}, '', '/ptcg/deckbuilder');
  const key = 'ptcg-folders-v1:player';
  const siblings = (parent: string) => Array.from({ length: 99 }, (_, index) => ({
    id: parent + 'f' + index, name: parent + 'Folder ' + index, parent,
  }));
  localStorage.setItem(key, JSON.stringify({ folders: [...siblings(''), ...siblings('f0')], locations: {} }));
  await library();
  const create = () => {
    fireEvent.click(screen.getByText('Create'));
    fireEvent.click(screen.getByText('Create New Folder'));
  };
  const saved = () => layouts.get('player')!;
  const addLast = async (name: string) => {
    create();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: name } });
    fireEvent.click(screen.getByText('Save'));
    await settled();
    screen.getByText(name);
    create();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(mockToast).toHaveBeenLastCalledWith({ title: expect.stringContaining('100 folders') });
  };
  await addLast('Last root');
  drop('1', screen.getByText('Folder 0'));
  await settled();
  expect(saved().locations['1']).toBe('f0');
  fireEvent.click(screen.getByText('Folder 0'));
  await addLast('Last child');
  expect(saved().folders).toHaveLength(200);
  mockToast.mockClear();
  drop('folder:f0f1', screen.getByText('My decks'));
  await settled();
  expect(saved().folders).toHaveLength(200);
  expect(mockToast).toHaveBeenCalledWith({ title: expect.stringContaining('100 folders') });
  screen.getByText('f0Folder 1');
  drop('1', screen.getByText('f0Folder 1'));
  await settled();
  expect(saved().locations['1']).toBe('f0f1');
  mockToast.mockClear();
  action('Folder 0', 'Delete folder');
  expect(mockToast).toHaveBeenCalledWith({ title: expect.stringContaining('100 folders') });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(saved().folders).toHaveLength(200);
}, 15000);

it('reloads the database layout after a rejected edit without recording a success', async () => {
  history.replaceState({}, '', '/ptcg/deckbuilder');
  await library();
  fireEvent.click(screen.getByText('Create'));
  fireEvent.click(screen.getByText('Create New Folder'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Unsaved' } });
  layouts.set('player', { folders: [{ id: 'a', name: 'Other tab', parent: '' }], locations: {} });
  mockRpc.mockResolvedValueOnce({ data: layouts.get('player')!, error: new Error('Layout changed') });
  fireEvent.click(screen.getByText('Save'));
  await screen.findByText('Other tab');
  expect(screen.queryByText('Unsaved')).toBeNull();
  expect(mockTrack).not.toHaveBeenCalled();
  expect(mockToast).toHaveBeenCalled();
});

it('uses the remote layout on a new device and never overwrites it with a stale browser copy', async () => {
  history.replaceState({}, '', '/ptcg/deckbuilder');
  const server = { folders: [{ id: 'a', name: 'Remote', parent: '' }], locations: { '1': 'a' }, order: [] };
  layouts.set('player', server);
  const first = await library();
  expect(screen.queryByText('Alpha')).toBeNull();
  fireEvent.click(screen.getByText('Remote'));
  screen.getByText('Alpha');
  first.unmount();
  history.replaceState({}, '', '/ptcg/deckbuilder');
  localStorage.setItem('ptcg-folders-v1:player', JSON.stringify({ folders: [], locations: {} }));
  await library();
  screen.getByText('Remote');
  expect(layouts.get('player')).toEqual(server);
});

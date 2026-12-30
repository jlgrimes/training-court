'use client';

import { useEffect, useState, type DragEvent, type ReactNode } from 'react';
import { Library as LibraryIcon, ChevronRight, Folder, FolderOpen, FolderPlus, FolderInput, Pencil, Trash2 } from 'lucide-react';
import { useGT } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { trackEvent } from '@/lib/analytics';

type FolderRow = { id: string; name: string; parent: string };
type Library = { folders: FolderRow[]; locations: Record<string, string> };
const storageKey = (user: string) => 'ptcg-folders-v1:' + user;
const empty = (): Library => ({ folders: [], locations: {} });

function read(user: string): Library {
  const raw = localStorage.getItem(storageKey(user));
  if (!raw) return empty();
  const data: Library = JSON.parse(raw);
  if (!Array.isArray(data.folders) || !data.locations ||
    !data.folders.every(f => f.id && typeof f.name === 'string' && typeof f.parent === 'string')) {
    throw new Error('Invalid folder data');
  }
  return data;
}

export function fileNewDeck(user: string, id: string) {
  const folder = new URLSearchParams(window.location.search).get('folder');
  if (!folder) return;
  const data = read(user);
  if (data.folders.some(f => f.id === folder)) {
    data.locations[id] = folder;
    localStorage.setItem(storageKey(user), JSON.stringify(data));
  }
}

type Item = { id: string; name: string };
type Action = 'create' | 'rename' | 'remove' | 'move';
const dragType = 'application/x-trainingcourt-deck';

export function DeckFolders<D extends Item>({ user, decks, newDeck, renderDeck }: {
  user: string;
  decks: D[];
  newDeck: (folder: string) => ReactNode;
  renderDeck: (deck: D, move: ReactNode) => ReactNode;
}) {
  const gt = useGT();
  const { toast } = useToast();
  const labels = {
    root: gt('Top level', { $id: 'deckbuilder.folders.root' }),
    create: gt('New folder', { $id: 'deckbuilder.folders.create' }),
    rename: gt('Rename folder', { $id: 'deckbuilder.folders.rename' }),
    remove: gt('Delete folder', { $id: 'deckbuilder.folders.remove' }),
    move: gt('Move to', { $id: 'deckbuilder.folders.move' }),
    limit: gt('You can’t nest folders any deeper.', { $id: 'deckbuilder.folders.limit' }),
    duplicate: gt('A folder with this name already exists here.', { $id: 'deckbuilder.folders.duplicate' }),
    error: gt('Couldn’t save folders in this browser.', { $id: 'deckbuilder.folders.error' }),
    empty: gt('Move decks and subfolders out first.', { $id: 'deckbuilder.folders.empty' }),
    name: gt('Folder name', { $id: 'deckbuilder.folders.name' }),
    save: gt('Save', { $id: 'deckbuilder.folders.save' }),
    local: gt('Folders are saved in this browser.', { $id: 'deckbuilder.folders.local' }),
  };
  const [data, setData] = useState<Library>(empty);
  const [current, select] = useState('');
  const [closed, collapse] = useState<string[]>([]);
  const [target, highlight] = useState<string | null>(null);
  const [action, show] = useState<Action | null>(null);
  const [moving, setMoving] = useState<Item | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    function reload() {
      try {
        setData(read(user));
      } catch {
        toast({ title: labels.error, variant: 'destructive' });
      }
    }
    function sync(event: StorageEvent) {
      if (!event.key || event.key === storageKey(user)) {
        reload();
        show(null);
      }
    }
    reload();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [user, toast, labels.error]);

  const { folders, locations } = data;
  const byId = new Map(folders.map(f => [f.id, f]));
  const active = byId.get(current);
  const parent = active?.id ?? '';
  const children = (id: string) => folders.filter(f => f.parent === id);
  const contents = (id: string) => decks.filter(d => (byId.get(locations[d.id])?.id ?? '') === id);
  const visible = contents(parent);
  const depth = (id: string): number => id ? 1 + depth(byId.get(id)?.parent ?? '') : 0;

  function commit(next: Library, event: 'deck_folder_created' | 'decklist_moved' | 'deck_folder_renamed' | 'deck_folder_deleted') {
    try {
      localStorage.setItem(storageKey(user), JSON.stringify(next));
    } catch {
      toast({ title: labels.error, variant: 'destructive' });
      return false;
    }
    setData(next);
    show(null);
    trackEvent(event);
    return true;
  }

  function contains(id: string, child: string): boolean {
    const row = byId.get(child);
    return !!row && (row.parent === id || contains(id, row.parent));
  }

  function open(id: string) {
    select(id);
    collapse(prev => prev.filter(key => key !== id && !contains(key, id)));
  }

  function move(deck: string, to: string) {
    highlight(null);
    const source = visible.find(d => d.id === deck);
    if (to === parent || !source) return;
    if (commit({ folders, locations: { ...locations, [deck]: to } }, 'decklist_moved')) {
      toast({ title: (byId.get(to)?.name ?? labels.root) + ' ← ' + source.name });
    }
  }

  function begin(mode: Action) {
    if (mode === 'create' && depth(parent) >= 3) return toast({ title: labels.limit });
    if (mode === 'remove' && (visible.length || children(parent).length)) return toast({ title: labels.empty });
    setError('');
    setName(mode === 'rename' ? active?.name ?? '' : '');
    show(mode);
  }

  function save() {
    if (!name.trim()) return;
    const editing = action === 'rename';
    const container = editing ? active?.parent ?? '' : parent;
    if (children(container).some(f => (!editing || f.id !== parent) &&
      f.name.toLowerCase() === name.trim().toLowerCase())) return setError(labels.duplicate);
    if (editing) {
      commit({ locations, folders: folders.map(f => f.id === parent ? { ...f, name: name.trim() } : f) }, 'deck_folder_renamed');
    } else {
      const folder = { id: crypto.randomUUID(), parent, name: name.trim() };
      if (commit({ locations, folders: [...folders, folder] }, 'deck_folder_created')) {
        collapse(prev => prev.filter(id => id !== parent));
      }
    }
  }

  function dropTarget(id: string) {
    return {
      onDragOver(e: DragEvent<HTMLElement>) {
        if (e.dataTransfer.types.includes(dragType)) {
          e.preventDefault();
          highlight(id);
        }
      },
      onDragLeave: () => highlight(null),
      onDrop(e: DragEvent<HTMLElement>) {
        e.preventDefault();
        move(e.dataTransfer.getData(dragType), id);
      },
    };
  }

  function tree(id: string, choosing = false): ReactNode {
    const sub = children(id);
    const expanded = !closed.includes(id);
    const label = byId.get(id)?.name ?? labels.root;
    const Icon = !id ? LibraryIcon : parent === id ? FolderOpen : Folder;
    return (
      <div key={id}>
        <div className={`flex items-center rounded-md text-sm hover:bg-muted ${target === id ? 'ring-2 ring-primary' : ''} ${parent === id ? 'bg-muted font-semibold' : ''}`}
          {...dropTarget(id)}>
          {!choosing && id && sub.length > 0 && (
            <button type="button" aria-label={label} aria-expanded={expanded} className="p-1"
              onClick={() => {
                if (expanded && parent !== id && contains(id, parent)) select(id);
                collapse(expanded ? [...closed, id] : closed.filter(key => key !== id));
              }}>
              <ChevronRight className={`size-4 ${expanded ? 'rotate-90' : ''}`} />
            </button>
          )}
          <button type="button" disabled={choosing && parent === id} aria-current={parent === id ? 'true' : undefined}
            className={`flex min-w-0 flex-1 items-center gap-2 py-2 pr-2 text-left disabled:opacity-50 ${choosing || !id ? 'pl-2' : sub.length ? '' : 'pl-6'}`}
            onClick={() => choosing && moving ? move(moving.id, id) : open(id)}>
            <Icon className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate" title={label}>{label}</span>
            <span className="ml-auto text-xs tabular-nums text-muted-foreground">{contents(id).length}</span>
          </button>
        </div>
        {(choosing || expanded) && sub.length > 0 && (
          <div className={id ? 'ml-3 border-l pl-1' : 'mt-1 border-t pt-1'}>{sub.map(f => tree(f.id, choosing))}</div>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-4 pt-4 md:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="min-w-0 space-y-2 md:border-r md:pr-3">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" className="min-w-0 flex-1 gap-2" onClick={() => begin('create')}>
            <FolderPlus className="size-4 shrink-0" /><span className="truncate">{labels.create}</span>
          </Button>
          {active && <>
            <Button size="icon" variant="ghost" aria-label={labels.rename} onClick={() => begin('rename')}><Pencil className="size-4" /></Button>
            <Button size="icon" variant="ghost" aria-label={labels.remove} onClick={() => begin('remove')}><Trash2 className="size-4" /></Button>
          </>}
        </div>
        <nav className="max-h-60 overflow-auto p-1 md:max-h-[65vh]">{tree('')}</nav>
        <p className="px-1 text-xs text-muted-foreground">{labels.local}</p>
      </aside>
      <div className="grid content-start gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {children(parent).length > 0 && (
          <ul className="col-span-full grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {children(parent).map(folder => (
              <li key={folder.id} className="min-w-0">
                <button type="button" onClick={() => open(folder.id)} {...dropTarget(folder.id)}
                  className={`flex w-full items-center gap-3 rounded-lg border bg-muted/30 px-4 py-3 text-left text-sm font-medium hover:bg-muted ${target === folder.id ? 'ring-2 ring-primary' : ''}`}>
                  <Folder className="size-5 shrink-0 fill-primary/10 text-primary" />
                  <span className="truncate" title={folder.name}>{folder.name}</span>
                  <ChevronRight className="ml-auto size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {newDeck(parent)}
        {visible.map(deck => (
          <div key={deck.id} draggable onDragStart={e => {
            e.dataTransfer.setData(dragType, deck.id);
            e.dataTransfer.effectAllowed = 'move';
          }} onDragEnd={() => highlight(null)} className="min-w-0 [&_img]:pointer-events-none">
            {renderDeck(deck, (
              <button type="button" aria-label={labels.move + ' · ' + deck.name} title={labels.move}
                className="ml-auto shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => { setMoving(deck); begin('move'); }}>
                <FolderInput className="size-4" />
              </button>
            ))}
          </div>
        ))}
      </div>
      <Dialog open={!!action} onOpenChange={value => { if (!value) show(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{action && labels[action]}</DialogTitle>
            <DialogDescription className="break-words">{action === 'move' ? moving?.name : active?.name ?? labels.root}</DialogDescription>
          </DialogHeader>
          {action === 'move' ? <div className="max-h-[55vh] overflow-auto">{tree('', true)}</div>
            : action === 'remove' && active ? (
              <Button variant="destructive" onClick={() => {
                if (commit({ locations, folders: folders.filter(f => f.id !== parent) }, 'deck_folder_deleted')) open(active.parent);
              }}>{labels.remove}</Button>
            ) : (
              <form className="space-y-3" onSubmit={e => { e.preventDefault(); save(); }}>
                <Input autoFocus aria-label={labels.name} placeholder={labels.name} maxLength={80} value={name}
                  onChange={e => { setName(e.target.value); setError(''); }} />
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button disabled={!name.trim()} type="submit">{labels.save}</Button>
              </form>
            )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

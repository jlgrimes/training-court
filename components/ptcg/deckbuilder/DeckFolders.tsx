'use client';

import { useEffect, useState, type DragEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Library as LibraryIcon, ChevronRight, Folder, FolderOpen, FolderPlus, FolderInput, Pencil, Trash2 } from 'lucide-react';
import { useGT } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { trackEvent } from '@/lib/analytics';

type FolderRow = { id: string; name: string; parent: string };
type Library = { order?: string[]; folders: FolderRow[]; locations: Record<string, string> };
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
    root: gt('Library', { $id: 'deckbuilder.folders.root' }),
    create: gt('New folder', { $id: 'deckbuilder.folders.create' }),
    rename: gt('Rename folder', { $id: 'deckbuilder.folders.rename' }),
    remove: gt('Delete folder', { $id: 'deckbuilder.folders.remove' }),
    move: gt('Move to', { $id: 'deckbuilder.folders.move' }),
    limit: gt('You can’t nest folders any deeper.', { $id: 'deckbuilder.folders.limit' }),
    duplicate: gt('A folder with this name already exists here.', { $id: 'deckbuilder.folders.duplicate' }),
    error: gt('Couldn’t save folders in this browser.', { $id: 'deckbuilder.folders.error' }),
    confirm: gt('Delete this folder? Its decks and subfolders will move to the parent level.', { $id: 'deckbuilder.folders.confirm' }),
    cancel: gt('Cancel', { $id: 'deckbuilder.folders.cancel' }),
    earlier: gt('Move earlier', { $id: 'deckbuilder.folders.earlier' }),
    later: gt('Move later', { $id: 'deckbuilder.folders.later' }),
    name: gt('Folder name', { $id: 'deckbuilder.folders.name' }),
    save: gt('Save', { $id: 'deckbuilder.folders.save' }),
    local: gt('Folders are saved in this browser.', { $id: 'deckbuilder.folders.local' }),
  };
  const [data, setData] = useState<Library>(empty);
  const [current, select] = useState('');
  const [closed, collapse] = useState<string[]>([]);
  const [target, highlight] = useState<string | null>(null);
  const [action, show] = useState<Action | null>(null);
  const [moving, setMoving] = useState<(Item & { folder: boolean }) | null>(null);
  const [removing, setRemoving] = useState<FolderRow | null>(null);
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
    function restore() {
      select(new URLSearchParams(window.location.search).get('folder') ?? '');
      collapse([]);
      show(null);
    }
    reload();
    restore();
    window.addEventListener('popstate', restore);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('popstate', restore);
    };
  }, [user, toast, labels.error]);

  const { folders, locations } = data;
  const byId = new Map(folders.map(f => [f.id, f]));
  const active = byId.get(current);
  const parent = active?.id ?? '';
  const children = (id: string) => folders.filter(f => f.parent === id);
  const contents = (id: string) => decks.filter(d => (byId.get(locations[d.id])?.id ?? '') === id);
  const rank = new Map(data.order?.map((id, index) => [id, index]));
  const visible = contents(parent).sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity));
  const path: FolderRow[] = [];
  for (let f = active; f; f = byId.get(f.parent)) path.unshift(f);
  const depth = (id: string): number => id ? 1 + depth(byId.get(id)?.parent ?? '') : 0;

  function commit(next: Library, event: 'deck_folder_moved' | 'deck_folder_created' | 'decklist_moved' | 'deck_folder_renamed' | 'deck_folder_deleted') {
    next = { ...data, ...next };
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

  function open(id: string, replace = false) {
    if (id !== current) {
      const url = new URL(window.location.href);
      if (id) url.searchParams.set('folder', id);
      else url.searchParams.delete('folder');
      if (replace) window.history.replaceState(null, '', url);
      else window.history.pushState(null, '', url);
    }
    select(id);
    collapse(prev => prev.filter(key => key !== id && !contains(key, id)));
  }

  function remove(folder: FolderRow) {
    const names = new Set(children(folder.parent).filter(f => f.id !== folder.id).map(f => f.name.toLowerCase()));
    const remaining = folders.filter(f => f.id !== folder.id).map(f => {
      if (f.parent !== folder.id) return f;
      let name = f.name;
      for (let i = 2; names.has(name.toLowerCase()); i++) name = f.name + ' (' + i + ')';
      names.add(name.toLowerCase());
      return { ...f, name, parent: folder.parent };
    });
    const next = { ...locations };
    for (const id of Object.keys(next)) {
      if (next[id] === folder.id) next[id] = folder.parent;
    }
    if (commit({ folders: remaining, locations: next }, 'deck_folder_deleted') && folder.id === parent) {
      open(folder.parent, true);
    }
  }

  function moveFolder(id: string, to: string) {
    highlight(null);
    const folder = byId.get(id);
    if (!folder || folder.parent === to || id === to || contains(id, to)) return;
    const height = (key: string): number => 1 + Math.max(0, ...children(key).map(f => height(f.id)));
    if (depth(to) + height(id) > 3) return toast({ title: labels.limit });
    if (children(to).some(f => f.name.toLowerCase() === folder.name.toLowerCase())) {
      return toast({ title: labels.duplicate });
    }
    commit({ folders: folders.map(f => f.id === id ? { ...f, parent: to } : f), locations }, 'deck_folder_moved');
  }

  function reorder(folder: boolean, id: string, destination: string) {
    highlight(null);
    const ids = (folder ? children(parent) : visible).map(item => item.id);
    const from = ids.indexOf(id);
    const to = ids.indexOf(destination);
    if (from < 0 || to < 0 || from === to) return;
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    if (folder) {
      let index = 0;
      commit({ locations, folders: folders.map(f => f.parent === parent ? byId.get(ids[index++])! : f) }, 'deck_folder_moved');
    } else {
      const other = (data.order ?? []).filter(key => !ids.includes(key));
      commit({ folders, locations, order: [...other, ...ids] }, 'decklist_moved');
    }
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

  function draggable(id: string, folder: boolean) {
    return {
      draggable: true,
      onDragStart(e: DragEvent<HTMLElement>) {
        e.dataTransfer.setData(dragType, folder ? 'folder:' + id : id);
        e.dataTransfer.effectAllowed = 'move';
      },
      onDragEnd: () => highlight(null),
    };
  }

  function dropTarget(id: string, kind: 'tree' | 'folder' | 'deck' = 'tree') {
    return {
      onDragOver(e: DragEvent<HTMLElement>) {
        if (e.dataTransfer.types.includes(dragType)) {
          e.preventDefault();
          highlight(kind + id);
        }
      },
      onDragLeave: () => highlight(null),
      onDrop(e: DragEvent<HTMLElement>) {
        e.preventDefault();
        highlight(null);
        const value = e.dataTransfer.getData(dragType);
        const folder = value.startsWith('folder:');
        const source = folder ? value.slice(7) : value;
        if (kind === 'deck') {
          if (!folder) reorder(false, source, id);
        } else if (!folder) move(source, id);
        else if (kind === 'folder') reorder(true, source, id);
        else moveFolder(source, id);
      },
    };
  }

  function moveButton(item: Item, folder: boolean) {
    return (
      <button type="button" aria-label={labels.move + ' · ' + item.name} title={labels.move}
        className="ml-auto shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        onClick={() => { setMoving({ ...item, folder }); begin('move'); }}>
        <FolderInput className="size-4" />
      </button>
    );
  }

  const siblings = moving?.folder ? children(parent) : visible;
  const position = siblings.findIndex(item => item.id === moving?.id);

  function tree(id: string, choosing = false): ReactNode {
    const sub = children(id);
    const expanded = !closed.includes(id);
    const label = byId.get(id)?.name ?? labels.root;
    const Icon = !id ? LibraryIcon : parent === id ? FolderOpen : Folder;
    return (
      <div key={id}>
        <div className={`flex items-center rounded-md text-sm hover:bg-muted ${target === 'tree' + id ? 'ring-2 ring-primary' : ''} ${parent === id ? 'bg-muted font-semibold' : ''}`}
          {...dropTarget(id)}>
          {!choosing && id && sub.length > 0 && (
            <button type="button" aria-label={label} aria-expanded={expanded} className="p-1"
              onClick={() => {
                if (expanded && parent !== id && contains(id, parent)) open(id);
                collapse(expanded ? [...closed, id] : closed.filter(key => key !== id));
              }}>
              <ChevronRight className={`size-4 ${expanded ? 'rotate-90' : ''}`} />
            </button>
          )}
          <button type="button" disabled={choosing && (parent === id || (!!moving?.folder && (id === moving.id || contains(moving.id, id))))} aria-current={parent === id ? 'true' : undefined}
            className={`flex min-w-0 flex-1 items-center gap-2 py-2 pr-2 text-left disabled:opacity-50 ${choosing || !id ? 'pl-2' : sub.length ? '' : 'pl-6'}`}
            onClick={() => {
              if (!choosing || !moving) open(id);
              else if (moving.folder) moveFolder(moving.id, id);
              else move(moving.id, id);
            }}>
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
            <Button size="icon" variant="ghost" aria-label={labels.remove} onClick={() => { setRemoving(active); begin('remove'); }}><Trash2 className="size-4" /></Button>
          </>}
        </div>
        <nav className="max-h-60 overflow-auto p-1 md:max-h-[65vh]">{tree('')}</nav>
        <p className="px-1 text-xs text-muted-foreground">{labels.local}</p>
      </aside>
      <div className="grid content-start gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {active && (
          <nav className="col-span-full flex flex-wrap items-center gap-1 text-sm">
            <button type="button" className="p-1 text-muted-foreground hover:underline" {...dropTarget('')} onClick={() => open('')}>{labels.root}</button>
            {path.map(f => (
              <span key={f.id} className="flex min-w-0 items-center gap-1">
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                <button type="button" className="truncate p-1 hover:underline aria-current:font-semibold"
                  {...dropTarget(f.id)} aria-current={f.id === parent ? 'page' : undefined} onClick={() => open(f.id)}>{f.name}</button>
              </span>
            ))}
          </nav>
        )}
        {children(parent).length > 0 && (
          <ul className="col-span-full grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {children(parent).map(folder => (
              <li key={folder.id} {...draggable(folder.id, true)} {...dropTarget(folder.id, 'folder')}
                className={`flex min-w-0 items-center gap-1 rounded-lg border bg-muted/30 pr-2 hover:bg-muted ${target === 'folder' + folder.id ? 'ring-2 ring-primary' : ''}`}>
                <button type="button" onClick={() => open(folder.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 py-3 pl-3 text-left text-sm font-medium">
                  <Folder className="size-5 shrink-0 fill-primary/10 text-primary" />
                  <span className="truncate" title={folder.name}>{folder.name}</span>
                </button>
                {moveButton(folder, true)}
                <button type="button" aria-label={labels.remove + ' · ' + folder.name} title={labels.remove}
                  className="rounded p-1 text-muted-foreground hover:text-destructive"
                  onClick={() => { setRemoving(folder); begin('remove'); }}>
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {newDeck(parent)}
        {visible.map(deck => (
          <div key={deck.id} {...draggable(deck.id, false)} {...dropTarget(deck.id, 'deck')}
            className={`min-w-0 rounded-md [&_img]:pointer-events-none ${target === 'deck' + deck.id ? 'ring-2 ring-primary' : ''}`}>
            {renderDeck(deck, moveButton(deck, false))}
          </div>
        ))}
      </div>
      <Dialog open={!!action} onOpenChange={value => { if (!value) show(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{action && labels[action]}</DialogTitle>
            <DialogDescription className="break-words">{action === 'move' ? moving?.name : action === 'remove' ? removing?.name : active?.name ?? labels.root}</DialogDescription>
          </DialogHeader>
          {action === 'move' && moving ? (
            <>
              {siblings.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" disabled={position <= 0}
                    onClick={() => reorder(moving.folder, moving.id, siblings[position - 1].id)}>
                    <ArrowUp className="mr-1 size-4" />{labels.earlier}
                  </Button>
                  <Button variant="outline" size="sm" disabled={position < 0 || position >= siblings.length - 1}
                    onClick={() => reorder(moving.folder, moving.id, siblings[position + 1].id)}>
                    <ArrowDown className="mr-1 size-4" />{labels.later}
                  </Button>
                </div>
              )}
              <div className="max-h-[55vh] overflow-auto">{tree('', true)}</div>
            </>
          ) : action === 'remove' && removing ? (
            <>
              {(children(removing.id).length > 0 || Object.values(locations).includes(removing.id)) && (
                <p className="text-sm">{labels.confirm}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => show(null)}>{labels.cancel}</Button>
                <Button variant="destructive" onClick={() => remove(removing)}>{labels.remove}</Button>
              </div>
            </>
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

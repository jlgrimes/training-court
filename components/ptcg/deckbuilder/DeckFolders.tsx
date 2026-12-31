'use client';

import { useEffect, useRef, useState, type DragEvent, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react';
import { GripVertical, Link2, MoreVertical, ClipboardCopy, Copy, ArrowUpLeft, Plus, Layers, ClipboardPaste, ChevronRight, Folder, FolderPlus, Pencil, Trash2 } from 'lucide-react';
import { useGT } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { createClient } from '@/utils/supabase/client';
import { trackEvent } from '@/lib/analytics';

const MAX_CHILD_FOLDERS = 100;

type FolderRow = { id: string; name: string; parent: string };
type Library = { order?: string[]; folders: FolderRow[]; locations: Record<string, string> };
const empty = (): Library => ({ folders: [], locations: {}, order: [] });

async function saveLayout(user: string, before: Library, next: Library): Promise<Library> {
  const { data, error } = await createClient().rpc('save_ptcg_deck_layout', {
    p_user: user, p_expected: before, p_layout: { ...next, order: next.order ?? [] },
  });
  if (error || !data) throw error ?? new Error('Missing deck layout');
  return data as Library;
}

async function loadLayout(user: string, isActive: () => boolean): Promise<Library> {
  const { data, error } = await createClient().rpc('ptcg_deck_layout', { p_user: user });
  if (error || !data) throw error ?? new Error('Missing deck layout');
  const layout = data as Library;
  if (!isActive() || layout.folders.length || layout.order?.length || Object.keys(layout.locations).length) return layout;

  // Only migrate an owner-scoped preview layout into an empty database layout.
  const key = 'ptcg-folders-v1:' + user;
  let legacy: Library;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return layout;
    legacy = JSON.parse(raw);
    if (!Array.isArray(legacy?.folders) || !legacy.locations) return layout;
  } catch {
    return layout;
  }
  const migrated = await saveLayout(user, layout, legacy);
  try {
    localStorage.removeItem(key);
  } catch {
    // The database is already authoritative.
  }
  return migrated;
}

type Item = { id: string; name: string };
type Action = 'create' | 'rename' | 'remove';
const dragType = 'application/x-trainingcourt-deck';

export function DeckFolders<D extends Item>({ user, decks, newDeck, onImport, renderDeck, onShare, onCopy, onDuplicate, onDelete, busy }: {
  user: string;
  decks: D[];
  newDeck: (folder: string) => void;
  onImport: (folder: string) => void;
  busy: boolean;
  onShare: (deck: D) => void;
  onCopy: (deck: D) => void;
  onDuplicate: (deck: D, folder: string) => Promise<string | undefined>;
  onDelete: (deck: D) => void;
  renderDeck: (deck: D, actions: ReactNode) => ReactNode;
}) {
  const gt = useGT();
  const { toast } = useToast();
  const labels = {
    undo: gt('Undo', { $id: 'deckbuilder.folders.undo' }),
    moved: gt('Moved', { $id: 'deckbuilder.folders.moved' }),
    drop: gt('Drop here', { $id: 'deckbuilder.folders.drop' }),
    add: gt('Create', { $id: 'deckbuilder.folders.add' }),
    newFolder: gt('Create New Folder', { $id: 'deckbuilder.folders.newFolder' }),
    newDeck: gt('Create New Deck', { $id: 'deckbuilder.folders.newDeck' }),
    paste: gt('Import Deck from Clipboard', { $id: 'deckbuilder.folders.paste' }),
    root: gt('My decks', { $id: 'deckbuilder.folders.root' }),
    create: gt('New folder', { $id: 'deckbuilder.folders.create' }),
    rename: gt('Rename folder', { $id: 'deckbuilder.folders.rename' }),
    remove: gt('Delete folder', { $id: 'deckbuilder.folders.remove' }),
    actions: gt('More actions', { $id: 'deckbuilder.folders.actions' }),
    share: gt('Copy share link', { $id: 'deckbuilder.share.link' }),
    copy: gt('Copy to clipboard', { $id: 'deckbuilder.folders.copy' }),
    clone: gt('Make a copy', { $id: 'deckbuilder.folders.clone' }),
    deleteDeck: gt('Delete', { $id: 'deckbuilder.folders.deleteDeck' }),
    drag: gt('Drag to move or reorder', { $id: 'deckbuilder.folders.drag' }),
    full: gt('This location can hold up to 100 folders. Move some folders out first.', { $id: 'deckbuilder.folders.full' }),
    limit: gt('You can’t nest folders any deeper.', { $id: 'deckbuilder.folders.limit' }),
    duplicate: gt('A folder with this name already exists here.', { $id: 'deckbuilder.folders.duplicate' }),
    error: gt('Couldn’t sync folders. Reload and try again.', { $id: 'deckbuilder.folders.error' }),
    confirm: gt('Delete this folder? Its decks and subfolders will move to the parent level.', { $id: 'deckbuilder.folders.confirm' }),
    cancel: gt('Cancel', { $id: 'deckbuilder.folders.cancel' }),
    name: gt('Folder name', { $id: 'deckbuilder.folders.name' }),
    save: gt('Save', { $id: 'deckbuilder.folders.save' }),
  };
  const [data, setData] = useState<Library>(empty);
  const [status, setStatus] = useState<'loading' | 'ready' | 'saving' | 'error'>('loading');
  const [refresh, setRefresh] = useState(0);
  const [current, select] = useState('');
  useEffect(() => { select(new URLSearchParams(window.location.search).get('folder') ?? ''); }, []);
  const [preview, setPreview] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ before: Library; text: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [target, highlight] = useState<string | null>(null);
  const [action, show] = useState<Action | null>(null);
  const [source, setSource] = useState('');
  const [menu, setMenu] = useState('');
  const [editingFolder, setEditingFolder] = useState<FolderRow | null>(null);
  const [removing, setRemoving] = useState<FolderRow | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setStatus('loading');
    setUndo(null);
    loadLayout(user, () => active).then(layout => {
      if (!active) return;
      setData(layout);
      setStatus('ready');
    }).catch(() => {
      if (active) setStatus('error');
    });
    return () => { active = false; };
  }, [user, decks.length, refresh]);

  useEffect(() => {
    function restore() {
      select(new URLSearchParams(window.location.search).get('folder') ?? '');
      finishDrag();
      show(null);
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  const { folders, locations } = data;
  const byId = new Map(folders.map(f => [f.id, f]));
  const active = byId.get(current);
  const dialogFolder = action === 'rename' ? editingFolder : action === 'remove' ? removing : active;
  const parent = active?.id ?? '';
  const children = (id: string) => folders.filter(f => f.parent === id);
  const contents = (id: string) => decks.filter(d => (byId.get(locations[d.id])?.id ?? '') === id);
  const rank = new Map(data.order?.map((id, index) => [id, index]));
  const visible = contents(parent).sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity));
  const path: FolderRow[] = [];
  const browsing = preview ?? parent;
  for (let f = byId.get(browsing); f; f = byId.get(f.parent)) path.unshift(f);
  const depth = (id: string): number => id ? 1 + depth(byId.get(id)?.parent ?? '') : 0;

  useEffect(() => {
    if (!source || !target?.startsWith('inside')) return;
    const id = target.slice(6);
    if (id === browsing) return;
    const timer = window.setTimeout(() => {
      setPreview(id === parent ? null : id);
      highlight(null);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [source, target, browsing, parent]);

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), 8000);
    return () => window.clearTimeout(timer);
  }, [undo]);

  function undoMove() {
    if (undo) void commit(undo.before);
  }

  async function commit(next: Library, event?: 'deck_folder_moved' | 'deck_folder_created' | 'decklist_moved' | 'deck_folder_renamed' | 'deck_folder_deleted', message?: string) {
    if (status !== 'ready') return false;
    setStatus('saving');
    try {
      const saved = await saveLayout(user, data, { ...data, ...next });
      setData(saved);
      setUndo(message ? { before: data, text: message } : null);
      setStatus('ready');
      show(null);
      if (event) trackEvent(event);
      return true;
    } catch {
      show(null);
      toast({ title: labels.error, variant: 'destructive' });
      setRefresh(n => n + 1);
      return false;
    }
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
  }

  async function remove(folder: FolderRow) {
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
    if (await commit({ folders: remaining, locations: next }, 'deck_folder_deleted') && folder.id === parent) {
      open(folder.parent, true);
    }
  }

  function moveFolder(id: string, to: string) {
    highlight(null);
    const folder = byId.get(id);
    if (!folder || folder.parent === to || id === to || contains(id, to)) return;
    if (children(to).length >= MAX_CHILD_FOLDERS) return toast({ title: labels.full });
    const height = (key: string): number => 1 + Math.max(0, ...children(key).map(f => height(f.id)));
    if (depth(to) + height(id) > 3) return toast({ title: labels.limit });
    if (children(to).some(f => f.name.toLowerCase() === folder.name.toLowerCase())) {
      return toast({ title: labels.duplicate });
    }
    commit({ folders: folders.map(f => f.id === id ? { ...f, parent: to } : f), locations }, 'deck_folder_moved',
      folder.name + ' → ' + (byId.get(to)?.name ?? labels.root));
  }

  function reorder(folder: boolean, id: string, destination: string, after: boolean) {
    highlight(null);
    const rows = folder ? children(parent) : visible;
    const ids = rows.map(item => item.id);
    const from = ids.indexOf(id);
    const to = ids.indexOf(destination);
    if (from < 0 || to < 0 || from === to) return;
    ids.splice(from, 1);
    ids.splice(ids.indexOf(destination) + Number(after), 0, id);
    if (ids.indexOf(id) === from) return;
    const message = labels.moved + ' · ' + rows[from].name;
    if (folder) {
      let index = 0;
      commit({ locations, folders: folders.map(f => f.parent === parent ? byId.get(ids[index++])! : f) }, 'deck_folder_moved', message);
    } else {
      const other = (data.order ?? []).filter(key => !ids.includes(key));
      commit({ folders, locations, order: [...other, ...ids] }, 'decklist_moved', message);
    }
  }

  function move(deck: string, to: string) {
    highlight(null);
    const source = visible.find(d => d.id === deck);
    if (to === parent || !source) return;
    commit({ folders, locations: { ...locations, [deck]: to } }, 'decklist_moved',
      source.name + ' → ' + (byId.get(to)?.name ?? labels.root));
  }

  function begin(mode: Action, folder?: FolderRow) {
    if (mode === 'create') {
      if (depth(parent) >= 3) return toast({ title: labels.limit });
      if (children(parent).length >= MAX_CHILD_FOLDERS) return toast({ title: labels.full });
    }
    if (mode === 'remove' && folder &&
      children(folder.parent).length - 1 + children(folder.id).length > MAX_CHILD_FOLDERS) {
      return toast({ title: labels.full });
    }

    setError('');
    setEditingFolder(folder ?? null);
    setName(folder?.name ?? '');
    show(mode);
  }

  function save() {
    if (!name.trim()) return;
    const editing = action === 'rename' ? editingFolder : null;
    const container = editing?.parent ?? parent;
    if (children(container).some(f => f.id !== editing?.id &&
      f.name.toLowerCase() === name.trim().toLowerCase())) return setError(labels.duplicate);
    if (editing) {
      commit({ locations, folders: folders.map(f => f.id === editing.id ? { ...f, name: name.trim() } : f) }, 'deck_folder_renamed');
    } else {
      const folder = { id: crypto.randomUUID(), parent, name: name.trim() };
      commit({ locations, folders: [...folders, folder] }, 'deck_folder_created');
    }
  }

  function finishDrag() {
    setPreview(null);
    highlight(null);
    setSource('');
  }

  function draggable(id: string, folder: boolean) {
    const value = folder ? 'folder:' + id : id;
    return {
      draggable: true,
      onDragStart(e: DragEvent<HTMLElement>) {
        e.dataTransfer.setData(dragType, value);
        e.dataTransfer.effectAllowed = 'move';
        setSource(value);
      },
      onDragEnd: finishDrag,
      style: { opacity: source === value ? 0.45 : 1 },
    };
  }

  function destination(value: string, element: HTMLElement, x: number, y: number) {
    const { kind, item = '' } = element.dataset;
    const folder = value.startsWith('folder:');
    const id = folder ? value.slice(7) : value;
    if (!id || (kind === 'deck' && folder) || (item === id && (folder || kind === 'deck'))) return null;
    const rect = element.getBoundingClientRect();
    const horizontal = rect.width ? (x - rect.left) / rect.width : 0;
    if (kind === 'deck' || (kind === 'folder' && folder && (horizontal < 0.25 || horizontal > 0.75))) {
      const vertical = element.parentElement?.clientWidth === element.offsetWidth && rect.height > 0;
      const after = vertical && kind === 'deck' ? y > rect.top + rect.height / 2 : horizontal > 0.5;
      const side = vertical && kind === 'deck' ? (after ? 'bottom' : 'top') : (after ? 'right' : 'left');
      return { key: side + item, run: () => reorder(folder, id, item, after) };
    }
    if ((item === parent && preview === null) || (folder && contains(id, item))) return null;
    return { key: 'inside' + item, run: () => folder ? moveFolder(id, item) : move(id, item) };
  }

  function marker(id: string) {
    if (target === 'inside' + id) return 'bg-primary/15 ring-2 ring-primary';
    if (target === 'left' + id) return 'before:absolute before:inset-y-1 before:-left-[7px] before:w-0.5 before:bg-foreground/60';
    if (target === 'right' + id) return 'before:absolute before:inset-y-1 before:-right-[7px] before:w-0.5 before:bg-foreground/60';
    if (target === 'top' + id) return 'before:absolute before:inset-x-1 before:-top-[7px] before:h-0.5 before:bg-foreground/60';
    if (target === 'bottom' + id) return 'before:absolute before:inset-x-1 before:-bottom-[7px] before:h-0.5 before:bg-foreground/60';
    return '';
  }

  function dropTarget(id: string, kind: 'tree' | 'folder' | 'deck' = 'tree') {
    return {
      'data-kind': kind,
      'data-item': id,
      onDragOver(e: DragEvent<HTMLElement>) {
        if (!source || !e.dataTransfer.types.includes(dragType)) return;
        e.stopPropagation();
        const result = destination(source, e.currentTarget, e.clientX, e.clientY);
        highlight(result?.key ?? null);
        if (result) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }
      },
      onDragLeave(e: DragEvent<HTMLElement>) {
        e.stopPropagation();
        if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) highlight(null);
      },
      onDrop(e: DragEvent<HTMLElement>) {
        e.preventDefault();
        e.stopPropagation();
        const value = e.dataTransfer.getData(dragType);
        if (source && source === value) destination(value, e.currentTarget, e.clientX, e.clientY)?.run();
        finishDrag();
      },
    };
  }

  const stopTouch = useRef<(() => void) | null>(null);
  useEffect(() => () => stopTouch.current?.(), []);
  const resolveDrop = useRef(destination);
  resolveDrop.current = destination;

  function touchDeck(event: ReactTouchEvent, value: string) {
    if (event.touches.length !== 1 || (event.target as Element).closest('[aria-haspopup]')) return;
    stopTouch.current?.();
    const start = event.touches[0];
    let dragging = false;
    const timer = window.setTimeout(() => {
      dragging = true;
      setSource(value);
    }, 350);
    function hit(point: Touch) {
      const element = document.elementFromPoint(point.clientX, point.clientY)?.closest<HTMLElement>('[data-kind][data-item]');
      return element && resolveDrop.current(value, element, point.clientX, point.clientY);
    }
    function moveFinger(e: TouchEvent) {
      const point = e.touches[0];
      if (!dragging) {
        if (Math.hypot(point.clientX - start.clientX, point.clientY - start.clientY) > 8) cleanup();
        return;
      }
      if (e.cancelable) e.preventDefault();
      highlight(hit(point)?.key ?? null);
      if (point.clientY < 64 || point.clientY > window.innerHeight - 64) window.scrollBy(0, point.clientY < 64 ? -18 : 18);
    }
    function end(e: TouchEvent) {
      if (dragging && e.type === 'touchend') {
        if (e.cancelable) e.preventDefault();
        hit(e.changedTouches[0])?.run();
      }
      cleanup();
      if (dragging) finishDrag();
    }
    function cleanup() {
      window.clearTimeout(timer);
      window.removeEventListener('touchmove', moveFinger);
      window.removeEventListener('touchend', end);
      window.removeEventListener('touchcancel', end);
      stopTouch.current = null;
    }
    window.addEventListener('touchmove', moveFinger, { passive: false });
    window.addEventListener('touchend', end, { passive: false });
    window.addEventListener('touchcancel', end);
    stopTouch.current = cleanup;
  }

  function grip(item: Item) {
    const value = 'folder:' + item.id;
    function hit(x: number, y: number) {
      const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-kind][data-item]');
      return element && destination(value, element, x, y);
    }
    return (
      <button type="button" title={labels.drag} aria-label={labels.drag + ' · ' + item.name}
        className="flex size-8 shrink-0 touch-none cursor-grab items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
        onPointerDown={e => {
          if (e.pointerType === 'mouse') return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setSource(value);
        }}
        onPointerMove={e => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          highlight(hit(e.clientX, e.clientY)?.key ?? null);
          if (e.clientY < 64 || e.clientY > window.innerHeight - 64) window.scrollBy(0, e.clientY < 64 ? -18 : 18);
        }}
        onPointerUp={e => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          hit(e.clientX, e.clientY)?.run();
          finishDrag();
        }}
        onPointerCancel={e => { if (e.pointerType !== 'mouse') finishDrag(); }}
        onKeyDown={e => {
          const siblings = children(parent);
          const index = siblings.findIndex(row => row.id === item.id);
          const delta = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : ['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : 0;
          if (delta && siblings[index + delta]) {
            e.preventDefault();
            reorder(true, item.id, siblings[index + delta].id, delta > 0);
          }
        }}>
        <GripVertical className="size-4" />
      </button>
    );
  }

  function actions(item: D | FolderRow, folder?: FolderRow) {
    const row = 'flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-muted focus:bg-muted disabled:opacity-50';
    return (
      <Popover open={menu === item.id} onOpenChange={open => setMenu(open ? item.id : '')}>
        <PopoverTrigger asChild>
          <button type="button" aria-label={labels.actions + ' · ' + item.name} title={labels.actions}
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
            <MoreVertical className="size-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-52 p-1" onClick={() => setMenu('')}>
          {folder ? (
            <button type="button" className={row} onClick={() => begin('rename', folder)}>
              <Pencil className="size-4" />{labels.rename}
            </button>
          ) : (
            <>
              <button type="button" className={row} onClick={() => onShare(item as D)}>
                <Link2 className="size-4" />{labels.share}
              </button>
              <button type="button" className={row} onClick={() => onCopy(item as D)}>
                <ClipboardCopy className="size-4" />{labels.copy}
              </button>
              <button type="button" className={row} disabled={busy} onClick={() => void onDuplicate(item as D, parent)}>
                <Copy className="size-4" />{labels.clone}
              </button>
            </>
          )}
          <div className="my-1 border-t" />
          <button type="button" className={row + ' text-destructive'} disabled={!folder && busy}
            onClick={() => {
              if (!folder) return onDelete(item as D);
              setRemoving(folder);
              begin('remove', folder);
            }}>
            <Trash2 className="size-4" />{folder ? labels.remove : labels.deleteDeck}
          </button>
        </PopoverContent>
      </Popover>
    );
  }

  if (status === 'loading') return <div aria-busy="true" className="h-32 animate-pulse rounded-md bg-muted" />;
  if (status === 'error') return (
    <Button variant="outline" onClick={() => setRefresh(n => n + 1)}>{labels.error}</Button>
  );

  return (
    <div aria-busy={status === 'saving'} className="space-y-4 pt-4 aria-busy:pointer-events-none">
      {(browsing || preview !== null) && (
          <nav className="flex min-w-0 flex-wrap items-center gap-1 text-sm">
            <button type="button" className={`flex items-center gap-2 rounded-md px-2 py-2 hover:bg-muted aria-current:font-semibold ${marker('')}`}
              aria-current={!browsing ? 'page' : undefined} {...dropTarget('')} onClick={() => open('')}>
              <ArrowUpLeft className="size-4" /><span className="sr-only">{labels.root}</span>
            </button>
            {path.map(f => (
              <span key={f.id} className="flex min-w-0 items-center gap-1">
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                <button type="button" className={`truncate p-1 hover:underline aria-current:font-semibold ${marker(f.id)}`}
                  {...dropTarget(f.id)} aria-current={f.id === browsing ? 'page' : undefined} onClick={() => open(f.id)}>{f.name}</button>
              </span>
            ))}
            {active && preview === null && actions(active, active)}
          </nav>
      )}
      <div className="relative grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {preview !== null && (
          <div {...dropTarget(browsing)}
            className="absolute inset-0 z-10 min-h-52 overflow-y-auto rounded-lg border-2 border-dashed border-primary bg-background p-3">
            <div className="pointer-events-none flex items-center justify-center gap-2 py-5 text-sm font-medium">
              <Folder className="size-5" />{labels.drop} · {byId.get(browsing)?.name ?? labels.root}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {children(browsing).filter(f => source !== 'folder:' + f.id).map(f => (
                <div key={f.id} {...dropTarget(f.id)}
                  className={`flex min-w-0 items-center gap-2 rounded-lg border p-4 text-sm ${marker(f.id)}`}>
                  <Folder className="size-5 shrink-0" /><span className="truncate">{f.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {children(parent).length > 0 && (
          <ul className="col-span-full grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {children(parent).map(folder => (
              <li key={folder.id} {...draggable(folder.id, true)} {...dropTarget(folder.id, 'folder')}
                className={`relative flex min-w-0 items-center gap-1 rounded-lg border bg-muted/30 pr-2 hover:bg-muted ${marker(folder.id)}`}>
                {grip(folder)}
                <button type="button" onClick={() => open(folder.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 py-3 text-left text-sm font-medium">
                  <Folder className="size-5 shrink-0 fill-primary/10 text-primary" />
                  <span className="truncate" title={folder.name}>{folder.name}</span>
                </button>
                {actions(folder, folder)}
              </li>
            ))}
          </ul>
        )}
        <Popover open={creating} onOpenChange={setCreating}>
          <PopoverTrigger asChild>
            <button type="button" disabled={busy}
              className="m-3 flex min-h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/20 text-sm font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground disabled:opacity-50">
              <Plus className="size-6" strokeWidth={1.5} />{labels.add}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 max-w-[92vw] p-1 [&_button]:h-auto [&_button]:whitespace-normal [&_button]:text-left [&_svg]:shrink-0" onCloseAutoFocus={event => event.preventDefault()}>
            <Button variant="ghost" className="w-full justify-start gap-2" onClick={() => { setCreating(false); begin('create'); }}>
              <FolderPlus className="size-4" />{labels.newFolder}
            </Button>
            <Button variant="ghost" className="w-full justify-start gap-2" onClick={() => { setCreating(false); newDeck(parent); }}>
              <Layers className="size-4" />{labels.newDeck}
            </Button>
            <Button variant="ghost" className="w-full justify-start gap-2" onClick={() => { setCreating(false); onImport(parent); }}>
              <ClipboardPaste className="size-4" />{labels.paste}
            </Button>
          </PopoverContent>
        </Popover>
        {visible.map(deck => (
          <div key={deck.id} onTouchStart={event => touchDeck(event, deck.id)}
            onContextMenu={event => { if (source === deck.id) event.preventDefault(); }}
            onKeyDown={event => {
              if (!event.altKey) return;
              const delta = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : 0;
              const sibling = visible[visible.indexOf(deck) + delta];
              if (delta && sibling) {
                event.preventDefault();
                reorder(false, deck.id, sibling.id, delta > 0);
              }
            }}
            {...draggable(deck.id, false)} {...dropTarget(deck.id, 'deck')}
            className={`relative min-w-0 select-none rounded-md [&_button:first-child]:cursor-grab [&_img]:pointer-events-none ${marker(deck.id)}`}>
            {renderDeck(deck, <div className="ml-auto flex shrink-0">{actions(deck)}</div>)}
          </div>
        ))}
      </div>
      {undo && !source && (
        <div role="status" className="fixed bottom-5 left-1/2 z-50 flex max-w-[95vw] -translate-x-1/2 items-center gap-4 rounded-lg border bg-popover px-4 py-2 text-sm text-popover-foreground shadow-lg">
          <span className="truncate">{undo.text}</span>
          <Button size="sm" variant="outline" onClick={undoMove}>{labels.undo}</Button>
        </div>
      )}
      <Dialog open={!!action} onOpenChange={value => { if (!value) show(null); }}>
        <DialogContent className="max-w-sm" {...(!dialogFolder && { 'aria-describedby': undefined })}>
          <DialogHeader>
            <DialogTitle>{action && labels[action]}</DialogTitle>
            {dialogFolder && <DialogDescription className="break-words">{dialogFolder.name}</DialogDescription>}
          </DialogHeader>
          {action === 'remove' && removing ? (
            <>
              {(children(removing.id).length > 0 || Object.values(locations).includes(removing.id)) && (
                <p className="text-sm">{labels.confirm}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => show(null)}>{labels.cancel}</Button>
                <Button variant="destructive" disabled={status === 'saving'} onClick={() => void remove(removing)}>{labels.remove}</Button>
              </div>
            </>
            ) : (
              <form className="space-y-3" onSubmit={e => { e.preventDefault(); save(); }}>
                <Input autoFocus aria-label={labels.name} placeholder={labels.name} maxLength={80} value={name}
                  onChange={e => { setName(e.target.value); setError(''); }} />
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button disabled={!name.trim() || status === 'saving'} type="submit">{labels.save}</Button>
              </form>
            )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

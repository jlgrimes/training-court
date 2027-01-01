import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useSensor, useSensors } from '@dnd-kit/core';

type Point = { x: number; y: number };
type Drop = { key: string; run: () => void };

export function DeckDrag({ children, resolve, onStart, onFinish, onTarget }: {
  children: ReactNode;
  resolve: (id: string, element: HTMLElement, x: number, y: number) => Drop | null;
  onStart?: (id: string) => void;
  onFinish?: () => void;
  onTarget: (key: string | null) => void;
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 12 } }),
  );
  const [label, setLabel] = useState('');
  const pointer = useRef<Point | null>(null);

  // A fast mouse drag may activate and release without a second move event.
  useEffect(() => {
    function release(event: MouseEvent) {
      pointer.current = { x: event.clientX, y: event.clientY };
    }
    window.addEventListener('mouseup', release, true);
    return () => window.removeEventListener('mouseup', release, true);
  }, []);

  // Resolve the exact edge or nested folder under the finger, including after scrolling.
  function hit(id: string) {
    if (!pointer.current) return null;
    const { x, y } = pointer.current;
    const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-kind][data-item]');
    return element ? resolve(id, element, x, y) : null;
  }

  function finish() {
    pointer.current = null;
    setLabel('');
    onTarget(null);
    onFinish?.();
  }

  return (
    <DndContext sensors={sensors}
      collisionDetection={({ pointerCoordinates }) => {
        pointer.current = pointerCoordinates;
        return [];
      }}
      onDragStart={({ active }) => {
        setLabel(active.data.current?.label);
        onStart?.(String(active.id));
      }}
      onDragMove={({ active }) => onTarget(hit(String(active.id))?.key ?? null)}
      onDragEnd={({ active }) => {
        hit(String(active.id))?.run();
        finish();
      }}
      onDragCancel={finish}>
      {children}
      <DragOverlay dropAnimation={null} className="pointer-events-none flex items-center justify-center">
        {label && <span aria-hidden="true" data-label={label}
          className="max-w-48 truncate rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-lg after:content-[attr(data-label)]" />}
      </DragOverlay>
    </DndContext>
  );
}

export function DragTile({ as: Tag = 'div', dragId, label, disabled, style, ...props }:
  React.HTMLAttributes<HTMLElement> & {
    as?: 'div' | 'li'; dragId: string; label: string; disabled?: boolean;
  }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: dragId, data: { label }, disabled });
  return (
    <Tag {...props} ref={setNodeRef} draggable={false}
      style={disabled ? style : { ...style, WebkitTouchCallout: 'none', userSelect: 'none', opacity: isDragging ? 0.45 : 1 }}
      onDragStart={e => e.preventDefault()}
      onContextMenu={e => {
        if (isDragging || (e.nativeEvent as PointerEvent).pointerType === 'touch') e.preventDefault();
        else props.onContextMenu?.(e);
      }}
      onMouseDown={e => {
        if (!(e.target as Element).closest('[aria-haspopup]')) listeners?.onMouseDown(e);
      }}
      onTouchStart={e => {
        if (!(e.target as Element).closest('[aria-haspopup]')) listeners?.onTouchStart(e);
      }} />
  );
}

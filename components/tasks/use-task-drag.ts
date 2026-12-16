'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { isTaskStatus, type TaskData, type TaskStatus } from '@/lib/planner';

/**
 * Where a dragged task would land: in `date`, before `beforeId` (or at the end when null), and in the
 * `status` column when dropped on one (otherwise the task keeps its state).
 */
export type DropTarget = { date: string; beforeId: string | null; status?: TaskStatus };

type Press = { task: TaskData; pointerId: number; touch: boolean; x: number; y: number };
type Drag = { task: TaskData; dx: number; dy: number; target: DropTarget | null };

const LONG_PRESS_MS = 350;
const MOUSE_SLOP = 5;
const TOUCH_SLOP = 8;

/** The drop target under a point, found through data attributes on the page. */
function targetAt(x: number, y: number): DropTarget | null {
  const element = document.elementFromPoint(x, y);
  const column = element?.closest<HTMLElement>('[data-drop-status]')?.dataset.dropStatus;
  const status = isTaskStatus(column) ? column : undefined;
  const row = element?.closest<HTMLElement>('[data-task-id]');
  if (row?.dataset.taskId && row.dataset.taskDate) {
    const box = row.getBoundingClientRect();
    if (y < box.top + box.height / 2) return { date: row.dataset.taskDate, beforeId: row.dataset.taskId, status };
    const rows = Array.from(row.parentElement?.querySelectorAll<HTMLElement>(':scope > [data-task-id]') ?? []);
    return { date: row.dataset.taskDate, beforeId: rows[rows.indexOf(row) + 1]?.dataset.taskId ?? null, status };
  }
  const day = element?.closest<HTMLElement>('[data-drop-date]');
  return day?.dataset.dropDate ? { date: day.dataset.dropDate, beforeId: null, status } : null;
}

/**
 * Drag tasks with a mouse (press and move) or a finger (press and hold, then move). Uses pointer
 * events rather than HTML drag and drop, which does not work with touch in most phone browsers.
 *
 * Drop targets are found under the pointer through data attributes:
 * - `data-task-id` + `data-task-date` on a task row (set by `handle`): drop above it (upper half)
 *   or below it (lower half)
 * - `data-drop-date` on any element: drop at the end of that day
 * - `data-drop-status` on an element around them: also give the task that state
 */
export function useTaskDrag(onDrop: (task: TaskData, target: DropTarget) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<Press | null>(null);
  const dragging = useRef<Drag | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const drop = useEffectEvent(onDrop);

  const show = (next: Drag | null) => {
    dragging.current = next;
    setDrag(next);
  };

  const begin = (start: Press) => {
    show({ task: start.task, dx: 0, dy: 0, target: null });
    if (start.touch) navigator.vibrate?.(10);
  };

  const stop = () => {
    clearTimeout(timer.current);
    press.current = null;
    show(null);
  };

  const onPointerMove = useEffectEvent((event: PointerEvent) => {
    const start = press.current;
    if (!start || event.pointerId !== start.pointerId) return;
    const current = dragging.current;
    if (!current) {
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      // A finger that moves before the hold completes is scrolling, not dragging.
      if (start.touch && moved > TOUCH_SLOP) stop();
      else if (!start.touch && moved > MOUSE_SLOP) begin(start);
      return;
    }
    show({ ...current, dx: event.clientX - start.x, dy: event.clientY - start.y, target: targetAt(event.clientX, event.clientY) });
  });

  const onPointerUp = useEffectEvent(() => {
    const current = dragging.current;
    stop();
    if (current?.target) drop(current.task, current.target);
  });

  const onPointerCancel = useEffectEvent(() => stop());

  useEffect(() => {
    const move = (event: PointerEvent) => onPointerMove(event);
    const up = () => onPointerUp();
    const cancel = () => onPointerCancel();
    // Once a drag is under way, stop the page from scrolling under the finger.
    const touchMove = (event: TouchEvent) => {
      if (dragging.current) event.preventDefault();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    document.addEventListener('touchmove', touchMove, { passive: false });
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      document.removeEventListener('touchmove', touchMove);
    };
  }, []);

  /** Props for a draggable task row. */
  const handle = (task: TaskData) => ({
    'data-task-id': task.id,
    'data-task-date': task.date,
    onPointerDown: (event: React.PointerEvent) => {
      // Buttons and fields inside the row keep working; only the row itself starts a drag.
      if (task.id.startsWith('tmp-') || task.carriedTo || event.button !== 0 || (event.target as HTMLElement).closest('button, input, select, a')) return;
      const start = { task, pointerId: event.pointerId, touch: event.pointerType === 'touch', x: event.clientX, y: event.clientY };
      press.current = start;
      if (start.touch) timer.current = setTimeout(() => press.current === start && begin(start), LONG_PRESS_MS);
    },
    // A long press would otherwise open the browser's menu.
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
    style: drag?.task.id === task.id ? ({ transform: `translate(${drag.dx}px, ${drag.dy}px)`, pointerEvents: 'none', position: 'relative', zIndex: 30 } as const) : undefined,
  });

  return { dragging: drag?.task ?? null, target: drag?.target ?? null, handle };
}

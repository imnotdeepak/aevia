'use client';

import { createTasks, deleteTask, moveTask, setTaskDone } from '@/app/app/task-actions';
import { useBoard, useTasks } from '@/components/app-data';
import { useUndo } from '@/components/undo';
import { fromDateKey } from '@/lib/habit-utils';
import type { BoardStatus, TaskData } from '@/lib/planner';

/** Task changes that are easy to do by accident, each followed by an "Undo" message. */
export function useTaskActions() {
  const { items, run } = useTasks();
  const board = useBoard();
  const notify = useUndo();

  /** Tick or reopen a task, taking a linked board card along (see setTaskDone). */
  const setDone = (item: TaskData, done: boolean, reopenTo?: BoardStatus) => {
    const card = item.cardId ? board.items.find((entry) => entry.id === item.cardId) : undefined;
    const moves = card && (done ? card.status !== 'done' : card.status === 'done');
    // One save covers both the task and the card, so both optimistic changes wait on it.
    const save = setTaskDone(item.id, done, reopenTo);
    run({ type: 'done', id: item.id, done }, () => save);
    if (card && moves) {
      // Failures are already reported once, by the task change above.
      board.run({ type: 'move', id: card.id, status: done ? 'done' : (reopenTo ?? 'todo'), beforeId: null }, () => save.catch(() => undefined));
    }
    return card?.status;
  };

  const toggleTask = (item: TaskData) => {
    const done = !item.done;
    const cardWas = setDone(item, done);
    // Undoing a tick puts the card back in the column it came from.
    notify(`${done ? 'Completed' : 'Reopened'} "${item.title}"`, () => setDone(item, !done, cardWas));
  };

  const moveTo = (item: TaskData, date: string, beforeId: string | null) => run({ type: 'move', id: item.id, date, beforeId }, () => moveTask(item.id, date, beforeId));

  /** Move a task to a spot in a day: before `beforeId`, or at the end of the day when that is null. */
  const moveTaskTo = (item: TaskData, date: string, beforeId: string | null) => {
    // Where it was, so Undo can put it back in the same spot.
    const day = items.filter((entry) => entry.date === item.date);
    const followedBy = day[day.findIndex((entry) => entry.id === item.id) + 1]?.id ?? null;
    if (date === item.date && (beforeId === item.id || beforeId === followedBy)) return;

    moveTo(item, date, beforeId);
    // Reordering within a day needs no message; moving to another day does.
    if (date !== item.date) {
      const label = fromDateKey(date).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
      notify(`Moved "${item.title}" to ${label}`, () => moveTo(item, item.date, followedBy));
    }
  };

  const removeTask = (item: TaskData) => {
    run({ type: 'delete', id: item.id }, () => deleteTask(item.id));
    notify(`Deleted "${item.title}"`, () => {
      const entry = { title: item.title, date: item.date, done: item.done, cardId: item.cardId };
      run({ type: 'add', tasks: [{ id: `tmp-${crypto.randomUUID()}`, ...entry }] }, () => createTasks([entry]));
    });
  };

  return { toggleTask, moveTaskTo, removeTask };
}

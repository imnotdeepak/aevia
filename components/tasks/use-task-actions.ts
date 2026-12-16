'use client';

import { createTasks, deleteTask, moveTask, setTaskStatus } from '@/app/app/task-actions';
import { useTasks } from '@/components/app-data';
import { useUndo } from '@/components/undo';
import { fromDateKey } from '@/lib/habit-utils';
import { nextStatus, type TaskData, type TaskStatus } from '@/lib/planner';

const STATUS_MESSAGE: Record<TaskStatus, string> = { todo: 'Reopened', doing: 'Started', done: 'Completed' };

/** Task changes that are easy to do by accident, each followed by an "Undo" message. */
export function useTaskActions() {
  const { items, run } = useTasks();
  const notify = useUndo();

  const setStatus = (item: TaskData, status: TaskStatus) => run({ type: 'status', id: item.id, status }, () => setTaskStatus(item.id, status));

  /** Tap a task's box: to do, then in progress, then done, then back to to do. */
  const cycleTask = (item: TaskData) => {
    const status = nextStatus(item.status);
    setStatus(item, status);
    notify(`${STATUS_MESSAGE[status]} "${item.title}"`, () => setStatus(item, item.status));
  };

  const moveTo = (item: TaskData, date: string, status: TaskStatus, beforeId: string | null) =>
    run({ type: 'move', id: item.id, date, status, beforeId }, () => moveTask(item.id, date, beforeId, status));

  /**
   * Move a task to a spot: into `date`, before `beforeId` (or at the end of the day when null), and
   * into the `status` column when given.
   */
  const moveTaskTo = (item: TaskData, date: string, beforeId: string | null, status: TaskStatus = item.status) => {
    // Where it was, so Undo can put it back in the same spot.
    const day = items.filter((entry) => entry.date === item.date);
    const followedBy = day[day.findIndex((entry) => entry.id === item.id) + 1]?.id ?? null;
    const column = day.filter((entry) => entry.status === item.status);
    const nextInColumn = column[column.findIndex((entry) => entry.id === item.id) + 1]?.id ?? null;
    if (date === item.date && status === item.status && (beforeId === item.id || beforeId === followedBy || beforeId === nextInColumn)) return;

    moveTo(item, date, status, beforeId);
    const undo = () => moveTo(item, item.date, item.status, followedBy);
    // Reordering within a column needs no message; a new day or a new state does.
    if (date !== item.date) {
      const label = fromDateKey(date).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
      notify(`Moved "${item.title}" to ${label}`, undo);
    } else if (status !== item.status) {
      notify(`${STATUS_MESSAGE[status]} "${item.title}"`, undo);
    }
  };

  const removeTask = (item: TaskData) => {
    run({ type: 'delete', id: item.id }, () => deleteTask(item.id));
    notify(`Deleted "${item.title}"`, () => {
      const entry = { title: item.title, date: item.date, status: item.status };
      run({ type: 'add', tasks: [{ id: `tmp-${crypto.randomUUID()}`, ...entry }] }, () => createTasks([entry]));
    });
  };

  return { cycleTask, moveTaskTo, removeTask };
}

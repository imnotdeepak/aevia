'use client';

import { Check } from 'lucide-react';

import { ProgressRing } from '@/components/dashboard-visuals';

import { fromDateKey } from '@/lib/habit-utils';
import { nextStatus, statusInfo, TASK_STATUSES, type TaskData } from '@/lib/planner';

/** "Moved to Thu": the day a carried-over task went to. */
export const carriedLabel = (date: string) => `Moved to ${fromDateKey(date).toLocaleDateString(undefined, { weekday: 'short' })}`;

/**
 * The colored circle in front of a task: red to do, yellow in progress, green done. Tapping moves
 * it on. A task that carried over to a later day keeps its color here but can no longer change.
 */
export function TaskStatusButton({ item, onCycle }: { item: TaskData; onCycle: () => void }) {
  const current = statusInfo(item.status);
  const next = statusInfo(nextStatus(item.status));
  const label = item.carriedTo ? `${item.title}: ${current.title}. ${carriedLabel(item.carriedTo)}` : `${item.title}: ${current.title}. Mark as ${next.title.toLowerCase()}`;
  return (
    <button
      type="button"
      disabled={item.id.startsWith('tmp-') || Boolean(item.carriedTo)}
      onClick={onCycle}
      aria-label={label}
      title={item.carriedTo ? carriedLabel(item.carriedTo) : `${current.title}. Tap for ${next.title.toLowerCase()}`}
      className="grid size-6 shrink-0 place-items-center rounded-full text-white transition-colors"
      style={{ background: current.color }}
    >
      {item.status === 'done' && <Check className="size-4" strokeWidth={3} />}
      {item.status === 'doing' && <span className="h-0.5 w-2.5 rounded-full bg-white" />}
    </button>
  );
}

/** Counts of a list of tasks in each state. */
export function countStatuses(tasks: TaskData[]) {
  const counts = { todo: 0, doing: 0, done: 0 };
  for (const item of tasks) counts[item.status]++;
  return counts;
}

/**
 * How far along a set of tasks is: the ring is split green (done), yellow (in progress) and red
 * (to do) in proportion, like the day bars, with the share done in the middle.
 */
export function TaskRing({ tasks, size }: { tasks: TaskData[]; size: number }) {
  const counts = countStatuses(tasks);
  const total = tasks.length;
  const share = (count: number) => (total === 0 ? 0 : (count / total) * 100);
  const segments = [...TASK_STATUSES].reverse().map((status) => ({ color: status.color, value: share(counts[status.id]) }));
  // Thin, like the habit ring on Today: 7px at full size.
  return <ProgressRing value={Math.round(share(counts.done))} size={size} thickness={Math.max(4, Math.round(size * 0.05))} segments={segments} />;
}

'use client';

import { Check } from 'lucide-react';

import { nextStatus, statusInfo, type TaskData } from '@/lib/planner';

/** The colored box in front of a task: red to do, yellow in progress, green done. Tapping moves it on. */
export function TaskStatusButton({ item, onCycle }: { item: TaskData; onCycle: () => void }) {
  const current = statusInfo(item.status);
  const next = statusInfo(nextStatus(item.status));
  return (
    <button
      type="button"
      disabled={item.id.startsWith('tmp-')}
      onClick={onCycle}
      aria-label={`${item.title}: ${current.title}. Mark as ${next.title.toLowerCase()}`}
      title={`${current.title}. Tap for ${next.title.toLowerCase()}`}
      className="grid size-6 shrink-0 place-items-center rounded-md border-2 text-white transition-colors"
      style={{ borderColor: current.color, background: item.status === 'todo' ? `color-mix(in srgb, ${current.color} 14%, transparent)` : current.color }}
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

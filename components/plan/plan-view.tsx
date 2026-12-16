'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { CalendarCheck2, Columns3 } from 'lucide-react';

import { BoardView } from '@/components/board/board-view';
import { TasksView } from '@/components/tasks/tasks-view';

const VIEWS = [
  { id: 'week', label: 'Week', icon: CalendarCheck2 },
  { id: 'board', label: 'Board', icon: Columns3 },
] as const;

type View = (typeof VIEWS)[number]['id'];

const STORAGE_KEY = 'aevia-plan-view';

/** The Plan tab: the week planner and the board, one at a time. The choice lives in the URL. */
export function PlanView() {
  const params = useSearchParams();
  const view: View = params.get('view') === 'board' ? 'board' : 'week';
  const hasParam = params.has('view');

  // Opening Plan without a choice in the URL brings back the view used last time.
  useEffect(() => {
    if (hasParam) return;
    try {
      if (localStorage.getItem(STORAGE_KEY) === 'board') window.history.replaceState(null, '', '?view=board');
    } catch {
      // Private browsing: start on the week.
    }
  }, [hasParam]);

  const choose = (next: View) => {
    window.history.replaceState(null, '', `?view=${next}`);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private browsing: the choice is just not remembered.
    }
  };

  return (
    <div>
      <div className="mb-5 inline-flex gap-1 rounded-full border border-border bg-card p-1" role="group" aria-label="Plan view">
        {VIEWS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => choose(id)} className={`flex h-10 items-center gap-2 rounded-full px-5 text-sm font-medium transition-colors ${view === id ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-muted-foreground hover:text-foreground'}`}>
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>
      {view === 'week' ? <TasksView /> : <BoardView />}
    </div>
  );
}

'use client';

import { Fragment, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Plus, X } from 'lucide-react';

import { createTasks } from '@/app/app/task-actions';
import { useTasks } from '@/components/app-data';
import { Panel, ProgressRing } from '@/components/dashboard-visuals';
import { useToday } from '@/components/habits/use-habits';
import { carriedLabel, countStatuses, TaskStatusButton } from '@/components/tasks/task-status';
import { useTaskActions } from '@/components/tasks/use-task-actions';
import { useTaskDrag, type DropTarget } from '@/components/tasks/use-task-drag';
import { addDays, fromDateKey, weekStart } from '@/lib/habit-utils';
import { statusInfo, TASK_STATUSES, type TaskData, type TaskStatus } from '@/lib/planner';

const percent = (done: number, total: number) => (total === 0 ? 0 : Math.round((done / total) * 100));
const shortDate = (key: string) => fromDateKey(key).toLocaleDateString(undefined, { day: '2-digit', month: 'short' });
const longDate = (key: string) => fromDateKey(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

/** True when dropping would leave the task exactly where it already is. */
function isNoOp(task: TaskData, target: DropTarget, tasks: TaskData[]) {
  if (target.date !== task.date || (target.status ?? task.status) !== task.status) return false;
  if (target.beforeId === task.id) return true;
  const column = tasks.filter((item) => item.date === task.date && item.status === task.status);
  const next = column[column.findIndex((item) => item.id === task.id) + 1];
  return (next?.id ?? null) === target.beforeId;
}

/** The Plan tab: the week at a glance, and one day's tasks at a time. */
export function TasksView() {
  const today = useToday();
  const { items: tasks, error, clearError, run } = useTasks();
  const { cycleTask, moveTaskTo, removeTask } = useTaskActions();
  const [picked, setPicked] = useState<string | null>(null);
  const { dragging, target: rawTarget, handle } = useTaskDrag((task, target) => moveTaskTo(task, target.date, target.beforeId, target.status));

  if (!today) return <div className="h-96 animate-pulse rounded-[1.85rem] bg-card" aria-busy="true" aria-label="Loading" />;

  const day = picked ?? today;
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));
  const byDay = new Map(week.map((key) => [key, tasks.filter((item) => item.date === key)]));
  // A task that carried over shows on each day it passed through, but counts once for the week.
  const weekCounts = countStatuses(week.flatMap((key) => byDay.get(key) ?? []).filter((item) => !item.carriedTo));
  const weekTotal = weekCounts.todo + weekCounts.doing + weekCounts.done;
  const target = dragging && rawTarget && !isNoOp(dragging, rawTarget, tasks) ? rawTarget : null;

  const list = tasks.filter((item) => item.date === day);
  const counts = countStatuses(list);
  const previous = tasks.filter((item) => item.date === addDays(day, -1));
  const select = (key: string) => setPicked(key === today ? null : key);

  const add = (titles: string[], status: TaskStatus = 'todo') => {
    const entries = titles.map((title) => ({ title: title.trim(), date: day, status })).filter((entry) => entry.title);
    if (entries.length === 0) return;
    run({ type: 'add', tasks: entries.map((entry) => ({ id: `tmp-${crypto.randomUUID()}`, ...entry })) }, () => createTasks(entries));
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="grid gap-5 xl:grid-cols-[1.3fr_.7fr]">
        <Panel className="p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[.16em] text-muted-foreground">{week.includes(today) ? 'This week' : 'Week starting'}</p>
              <p className="mt-3 rounded-full bg-[var(--accent)] px-5 py-2 text-lg font-semibold text-[var(--accent-foreground)]">{shortDate(week[0])} – {shortDate(week[6])} {fromDateKey(week[6]).getFullYear()}</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => select(addDays(day, -7))} className="grid size-12 place-items-center rounded-full border border-border transition-colors hover:border-[var(--border-strong)]" aria-label="Previous week"><ChevronLeft /></button>
              <button type="button" onClick={() => setPicked(null)} disabled={day === today} className="h-12 rounded-full border border-border px-5 font-medium transition-colors enabled:hover:border-[var(--border-strong)] disabled:opacity-40">Today</button>
              <button type="button" onClick={() => select(addDays(day, 7))} className="grid size-12 place-items-center rounded-full border border-border transition-colors hover:border-[var(--border-strong)]" aria-label="Next week"><ChevronRight /></button>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap items-end gap-7">
            <div className="grid min-w-64 flex-1 grid-cols-7 items-end gap-3 sm:gap-5" role="group" aria-label="Days of the week">
              {week.map((key) => (
                <DayBar key={key} date={key} tasks={byDay.get(key) ?? []} selected={key === day} isToday={key === today} onSelect={() => select(key)} />
              ))}
            </div>
            <div className="text-center"><ProgressRing value={percent(weekCounts.done, weekTotal)} size={140} /><p className="mt-3 text-sm text-muted-foreground">{weekCounts.done} / {weekTotal} done</p></div>
          </div>
          <Legend className="mt-6" />
        </Panel>

        <Panel className="p-7">
          <h2 className="text-sm font-semibold uppercase tracking-[.12em] text-muted-foreground">Up next</h2>
          {(() => {
            const open = tasks.filter((item) => item.status !== 'done' && item.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
            if (open.length === 0) return <p className="mt-6 text-sm text-muted-foreground">Nothing coming up. Add a task to any day below.</p>;
            return (
              <ul className="mt-5 space-y-2">
                {open.map((item) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => select(item.date)} className="flex w-full items-center gap-3 rounded-2xl bg-[var(--surface-elevated)] px-4 py-3 text-left text-sm transition-colors hover:bg-muted">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: statusInfo(item.status).color }} aria-hidden />
                      <span className="flex-1">{item.title}</span>
                      <span className="text-xs text-muted-foreground">{item.date === today ? 'Today' : shortDate(item.date)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            );
          })()}
        </Panel>
      </div>

      {error && (
        <p role="alert" className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {error}
          <button type="button" onClick={clearError} className="underline">Dismiss</button>
        </p>
      )}

      {/* Arrows sit beside the card on wide screens; on phones, where the columns stack, they sit beside the title. */}
      <div className="md:grid md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center md:gap-4">
        <DayArrow direction="previous" date={addDays(day, -1)} highlight={target?.date === addDays(day, -1)} onClick={() => select(addDays(day, -1))} className="hidden md:grid" />

        <Panel aria-label={longDate(day)} data-drop-date={day} className={`p-4 sm:p-7 ${day === today ? 'border-[color:var(--accent)]/60' : ''}`}>
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[.16em] text-[var(--accent)]">{day === today ? 'Today' : day < today ? 'Past day' : 'Coming up'}</p>
              <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em] sm:text-2xl">{longDate(day)}</h2>
            </div>
            <div className="flex items-center gap-4">
              {list.length === 0 && previous.length > 0 && (
                <button type="button" onClick={() => add(previous.map((item) => item.title))} className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"><Copy className="size-3" />Copy yesterday&apos;s list</button>
              )}
              <div className="hidden shrink-0 sm:block"><ProgressRing value={percent(counts.done, list.length)} size={72} /></div>
              <div className="flex shrink-0 gap-2 md:hidden">
                <DayArrow direction="previous" date={addDays(day, -1)} highlight={target?.date === addDays(day, -1)} onClick={() => select(addDays(day, -1))} className="grid" />
                <DayArrow direction="next" date={addDays(day, 1)} highlight={target?.date === addDays(day, 1)} onClick={() => select(addDays(day, 1))} className="grid" />
              </div>
            </div>
          </div>

          <div className="mt-6 grid items-start gap-4 md:grid-cols-3">
            {TASK_STATUSES.map((status) => {
              const column = list.filter((item) => item.status === status.id);
              const here = target?.date === day && (target.status ?? dragging?.status) === status.id ? target : null;
              return (
                <section
                  key={status.id}
                  aria-label={status.title}
                  data-drop-status={status.id}
                  className="rounded-[1.5rem] border p-3 transition-colors"
                  style={{ background: `color-mix(in srgb, ${status.color} 4%, var(--card))`, borderColor: `color-mix(in srgb, ${status.color} ${here ? 60 : 20}%, transparent)` }}
                >
                  <div className="flex items-center justify-between px-2 py-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[.14em]" style={{ color: status.color }}>
                      <span className="size-2.5 rounded-full" style={{ background: status.color }} aria-hidden />
                      {status.title}
                    </h3>
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-medium" style={{ background: `color-mix(in srgb, ${status.color} 14%, transparent)`, color: status.color }}>{column.length}</span>
                  </div>
                  <ul className="mt-1 grid min-h-16 gap-2">
                    {column.map((item) => (
                      <Fragment key={item.id}>
                        {here?.beforeId === item.id && <li aria-hidden><DropLine color={status.color} /></li>}
                        <li
                          {...handle(item)}
                          className={`group flex min-h-12 touch-manipulation select-none items-center gap-3 rounded-2xl border border-x-4 bg-card pl-3 pr-1 [-webkit-touch-callout:none] ${dragging?.id === item.id ? 'shadow-xl' : ''} ${item.carriedTo ? 'opacity-60' : item.id.startsWith('tmp-') ? '' : 'cursor-grab active:cursor-grabbing'}`}
                          style={{ ...handle(item).style, borderColor: `color-mix(in srgb, ${status.color} 22%, transparent)`, borderLeftColor: status.color, borderRightColor: status.color }}
                        >
                          <TaskStatusButton item={item} onCycle={() => cycleTask(item)} />
                          <span className={`flex-1 py-2 text-sm break-words ${item.status === 'done' ? 'text-muted-foreground line-through' : ''}`}>{item.title}</span>
                          {item.carriedTo && (
                            <button type="button" onClick={() => item.carriedTo && select(item.carriedTo)} className="shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground">{carriedLabel(item.carriedTo)}</button>
                          )}
                          <button type="button" aria-label={`Delete ${item.title}`} disabled={item.id.startsWith('tmp-')} onClick={() => removeTask(item)} className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"><X className="size-4" /></button>
                        </li>
                      </Fragment>
                    ))}
                    {here && here.beforeId === null && <li aria-hidden><DropLine color={status.color} /></li>}
                    {column.length === 0 && !dragging && <li className="px-2 py-3 text-center text-xs text-muted-foreground">Nothing here</li>}
                  </ul>
                  <AddTask onAdd={(title) => add([title], status.id)} />
                </section>
              );
            })}
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">Drag a task between columns, or onto an arrow to move it a day. On touch screens, press and hold first. Unfinished tasks also stay on the day they were left.</p>
        </Panel>

        <DayArrow direction="next" date={addDays(day, 1)} highlight={target?.date === addDays(day, 1)} onClick={() => select(addDays(day, 1))} className="hidden md:grid" />
      </div>
    </div>
  );
}

/** One day in the week chart: a bar split red / yellow / green by how many tasks are in each state. */
function DayBar({ date, tasks, selected, isToday, onSelect }: { date: string; tasks: TaskData[]; selected: boolean; isToday: boolean; onSelect: () => void }) {
  const counts = countStatuses(tasks);
  const total = tasks.length;
  const label = `${longDate(date)}: ${total === 0 ? 'no tasks' : TASK_STATUSES.map((status) => `${counts[status.id]} ${status.title.toLowerCase()}`).join(', ')}`;
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} aria-label={label} className="group text-center">
      {/* Done at the bottom, then in progress, then to do on top. */}
      <span className={`mx-auto flex h-28 w-9 flex-col-reverse overflow-hidden rounded-2xl bg-[var(--surface-elevated)] ring-offset-2 ring-offset-card transition-shadow sm:w-11 ${selected ? 'ring-2 ring-[var(--accent)]' : 'group-hover:ring-2 group-hover:ring-[var(--border-strong)]'}`}>
        {total > 0 && [...TASK_STATUSES].reverse().map((status) => counts[status.id] > 0 && (
          <span key={status.id} className="w-full transition-all" style={{ height: `${(counts[status.id] / total) * 100}%`, background: status.color }} />
        ))}
      </span>
      <span className={`mt-3 block text-xs ${selected || isToday ? 'font-semibold text-[var(--accent)]' : 'text-muted-foreground'}`}>{fromDateKey(date).toLocaleDateString(undefined, { weekday: 'short' })}</span>
    </button>
  );
}

function Legend({ className = '' }: { className?: string }) {
  return (
    <p className={`flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground ${className}`}>
      {TASK_STATUSES.map((status) => (
        <span key={status.id} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: status.color }} aria-hidden />{status.title}</span>
      ))}
      <span>Unfinished tasks move to the next day on their own.</span>
    </p>
  );
}

function DropLine({ color }: { color: string }) {
  return <span aria-hidden className="block h-0.5 rounded-full" style={{ background: color }} />;
}

/** The buttons beside the day card. They go back or forward a day, and take a dragged task with them. */
function DayArrow({ direction, date, highlight, onClick, className }: { direction: 'previous' | 'next'; date: string; highlight: boolean; onClick: () => void; className: string }) {
  const Icon = direction === 'previous' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      data-drop-date={date}
      onClick={onClick}
      aria-label={`${direction === 'previous' ? 'Previous' : 'Next'} day, ${longDate(date)}`}
      className={`${className} size-11 place-items-center rounded-full border transition-colors md:size-12 ${highlight ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-border bg-card hover:border-[var(--border-strong)]'}`}
    >
      <Icon />
    </button>
  );
}

function AddTask({ onAdd }: { onAdd: (title: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <form
      className="mt-2 flex h-11 items-center gap-2 rounded-2xl border border-dashed border-border px-3 text-sm focus-within:border-[var(--accent)]"
      onSubmit={(event) => {
        event.preventDefault();
        onAdd(value);
        setValue('');
      }}
    >
      <Plus className="size-4 shrink-0 text-muted-foreground" />
      <input value={value} onChange={(event) => setValue(event.target.value)} maxLength={120} placeholder="Add task" aria-label="Add task" className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground" />
    </form>
  );
}

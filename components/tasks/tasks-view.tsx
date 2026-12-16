'use client';

import { useState } from 'react';
import { ArrowRightLeft, Check, ChevronDown, ChevronLeft, ChevronRight, Columns3, Copy, Plus, X } from 'lucide-react';

import { createTasks } from '@/app/app/task-actions';
import { Panel, ProgressRing } from '@/components/dashboard-visuals';
import { useBoard, useTasks } from '@/components/app-data';
import { BOARD_COLUMNS, type BoardCardData, type TaskData } from '@/lib/planner';
import { useTaskActions } from '@/components/tasks/use-task-actions';
import { useToday } from '@/components/habits/use-habits';
import { addDays, fromDateKey, weekStart } from '@/lib/habit-utils';

const percent = (done: number, total: number) => (total === 0 ? 0 : Math.round((done / total) * 100));
const shortDate = (key: string) => fromDateKey(key).toLocaleDateString(undefined, { day: '2-digit', month: 'short' });

export function TasksView() {
  const today = useToday();
  const { items: tasks, error, clearError, run } = useTasks();
  const { toggleTask, moveTaskTo, removeTask } = useTaskActions();
  const { items: cards } = useBoard();
  const [weekOffset, setWeekOffset] = useState(0);
  // Drag and drop between days (mouse); each task's move menu does the same on touch and keyboard.
  const [dragging, setDragging] = useState<TaskData | null>(null);
  const [overDay, setOverDay] = useState<string | null>(null);
  // Board cards not finished yet (To do and In progress) can be pulled into any day as a task.
  const openCards = cards.filter((card) => card.status !== 'done');

  if (!today) return <div className="h-96 animate-pulse rounded-[1.85rem] bg-card" aria-busy="true" aria-label="Loading" />;

  const start = addDays(weekStart(today), weekOffset * 7);
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const byDay = new Map(week.map((key) => [key, tasks.filter((item) => item.date === key)]));
  const weekTasks = week.flatMap((key) => byDay.get(key) ?? []);
  const weekDone = weekTasks.filter((item) => item.done).length;

  const add = (date: string, items: { title: string; cardId?: string | null }[]) => {
    const entries = items.map(({ title, cardId }) => ({ title: title.trim(), date, cardId: cardId ?? null })).filter((entry) => entry.title);
    if (entries.length === 0) return;
    const optimistic = entries.map((entry) => ({ id: `tmp-${crypto.randomUUID()}`, ...entry, done: false }));
    run({ type: 'add', tasks: optimistic }, () => createTasks(entries));
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="grid gap-5 xl:grid-cols-[1.3fr_.7fr]">
        <Panel className="p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[.16em] text-muted-foreground">{weekOffset === 0 ? 'This week' : 'Week starting'}</p>
              <p className="mt-3 rounded-full bg-[var(--accent)] px-5 py-2 text-lg font-semibold text-[var(--accent-foreground)]">{shortDate(week[0])} – {shortDate(week[6])} {fromDateKey(week[6]).getFullYear()}</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setWeekOffset((value) => value - 1)} className="grid size-12 place-items-center rounded-full border border-border transition-colors hover:border-[var(--border-strong)]" aria-label="Previous week"><ChevronLeft /></button>
              <button type="button" onClick={() => setWeekOffset(0)} disabled={weekOffset === 0} className="h-12 rounded-full border border-border px-5 font-medium transition-colors enabled:hover:border-[var(--border-strong)] disabled:opacity-40">This week</button>
              <button type="button" onClick={() => setWeekOffset((value) => value + 1)} className="grid size-12 place-items-center rounded-full border border-border transition-colors hover:border-[var(--border-strong)]" aria-label="Next week"><ChevronRight /></button>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap items-end gap-7">
            <div className="grid min-w-64 flex-1 grid-cols-7 items-end gap-3 sm:gap-5">
              {week.map((key) => {
                const list = byDay.get(key) ?? [];
                const value = percent(list.filter((item) => item.done).length, list.length);
                return (
                  <div key={key} className="text-center">
                    <div className="mx-auto flex h-28 w-9 items-end overflow-hidden rounded-2xl bg-[var(--surface-elevated)] sm:w-11"><span className="w-full rounded-2xl bg-[var(--accent)] transition-all" style={{ height: `${value}%` }} /></div>
                    <p className={`mt-3 text-xs ${key === today ? 'font-semibold text-[var(--accent)]' : 'text-muted-foreground'}`}>{fromDateKey(key).toLocaleDateString(undefined, { weekday: 'short' })}</p>
                  </div>
                );
              })}
            </div>
            <div className="text-center"><ProgressRing value={percent(weekDone, weekTasks.length)} size={140} /><p className="mt-3 text-sm text-muted-foreground">{weekDone} / {weekTasks.length} completed</p></div>
          </div>
        </Panel>

        <Panel className="p-7">
          <h2 className="text-sm font-semibold uppercase tracking-[.12em] text-muted-foreground">Up next</h2>
          {(() => {
            const open = tasks.filter((item) => !item.done && item.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
            if (open.length === 0) return <p className="mt-6 text-sm text-muted-foreground">Nothing coming up. Add a task to any day below.</p>;
            return (
              <ul className="mt-5 space-y-2">
                {open.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface-elevated)] px-4 py-3 text-sm">
                    <span className="flex-1">{item.title}</span>
                    <span className="text-xs text-muted-foreground">{item.date === today ? 'Today' : shortDate(item.date)}</span>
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

      <div className="pb-2 lg:overflow-x-auto">
        <div className="grid gap-3 md:grid-cols-2 lg:min-w-[1180px] lg:grid-cols-7">
          {week.map((key) => {
            const list = byDay.get(key) ?? [];
            const done = list.filter((item) => item.done).length;
            const previous = tasks.filter((item) => item.date === addDays(key, -1));
            const dropHere = dragging !== null && overDay === key && dragging.date !== key;
            return (
              <Panel
                key={key}
                aria-label={fromDateKey(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
                onDragOver={(event) => {
                  if (!dragging) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  if (overDay !== key) setOverDay(key);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragging) moveTaskTo(dragging, key);
                  setDragging(null);
                  setOverDay(null);
                }}
                className={`lg:min-h-[420px] p-4 transition-colors ${dropHere ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50' : key === today ? 'border-[color:var(--accent)]/60 bg-[var(--accent-soft)]/30' : ''}`}
              >
                <div className="text-center">
                  <h2 className="text-lg font-semibold">{fromDateKey(key).toLocaleDateString(undefined, { weekday: 'long' })}</h2>
                  <p className="text-sm text-muted-foreground">{shortDate(key)}</p>
                  <div className="mt-4 flex justify-center"><ProgressRing value={percent(done, list.length)} size={88} /></div>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-[.15em] text-muted-foreground">{list.length === 0 ? 'No tasks' : `${done}/${list.length} done`}</p>
                </div>
                <ul className="mt-3 space-y-2">
                  {list.map((item) => (
                    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- native drag and drop needs drag handlers on the task; the move menu is the keyboard and touch alternative
                    <li
                      key={item.id}
                      draggable={!item.id.startsWith('tmp-')}
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', item.title);
                        setDragging(item);
                      }}
                      onDragEnd={() => {
                        setDragging(null);
                        setOverDay(null);
                      }}
                      className={`group flex min-h-12 items-center gap-2 rounded-2xl bg-[var(--surface-elevated)] pl-3 pr-1 transition-opacity ${dragging?.id === item.id ? 'opacity-40' : ''} ${item.id.startsWith('tmp-') ? '' : 'cursor-grab active:cursor-grabbing'}`}
                    >
                      <button type="button" role="checkbox" aria-checked={item.done} aria-label={item.title} disabled={item.id.startsWith('tmp-')} onClick={() => toggleTask(item)} className={`grid size-6 shrink-0 place-items-center rounded-md border transition-colors ${item.done ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]' : 'border-[var(--border-strong)]'}`}>{item.done && <Check className="size-4" />}</button>
                      <span className={`flex-1 py-2 text-sm break-words ${item.done ? 'text-muted-foreground line-through' : ''}`}>{item.title}</span>
                      {item.cardId && <BoardLink />}
                      <MoveTask item={item} week={week} onMove={(date) => moveTaskTo(item, date)} />
                      <button type="button" aria-label={`Delete ${item.title}`} disabled={item.id.startsWith('tmp-')} onClick={() => removeTask(item)} className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"><X className="size-4" /></button>
                    </li>
                  ))}
                </ul>
                <AddTask onAdd={(title) => add(key, [{ title }])} />
                <FromBoard cards={openCards.filter((card) => !list.some((item) => item.cardId === card.id || item.title === card.title))} onPick={(card) => add(key, [{ title: card.title, cardId: card.id }])} />
                {list.length === 0 && previous.length > 0 && (
                  <button type="button" onClick={() => add(key, previous.map(({ title, cardId }) => ({ title, cardId })))} className="mt-2 flex w-full items-center justify-center gap-1.5 py-2 text-xs text-muted-foreground transition-colors hover:text-foreground"><Copy className="size-3" />Copy yesterday&apos;s list</button>
                )}
              </Panel>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** A menu to move a task to another day of the week shown, or to the same day next week. */
function MoveTask({ item, week, onMove }: { item: TaskData; week: string[]; onMove: (date: string) => void }) {
  const label = (key: string) => fromDateKey(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
  const nextWeek = addDays(item.date, 7);
  return (
    // The native select sits invisibly over the icon, so phones get their own picker.
    <label title="Move to another day" className="relative grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity focus-within:opacity-100 focus-within:ring-2 focus-within:ring-[var(--accent)]/40 hover:text-foreground group-hover:opacity-100 [@media(hover:none)]:opacity-100">
      <ArrowRightLeft className="size-4" aria-hidden />
      <select
        value=""
        disabled={item.id.startsWith('tmp-')}
        onChange={(event) => event.target.value && onMove(event.target.value)}
        aria-label={`Move ${item.title} to another day`}
        className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
      >
        <option value="" disabled>Move to…</option>
        {week.filter((key) => key !== item.date).map((key) => <option key={key} value={key}>{label(key)}</option>)}
        {!week.includes(nextWeek) && <option value={nextWeek}>{label(nextWeek)} (next week)</option>}
      </select>
    </label>
  );
}

/** Marks a task that came from the board: finishing it also moves its card to Done. */
export function BoardLink() {
  return (
    <span title="From your board. Finishing it moves the card to Done." className="shrink-0 text-muted-foreground">
      <Columns3 className="size-3.5" aria-hidden />
      <span className="sr-only">From your board</span>
    </span>
  );
}

/** Adds a board card that is still open as a task for the day, linked so finishing it moves the card to Done. */
function FromBoard({ cards, onPick }: { cards: BoardCardData[]; onPick: (card: BoardCardData) => void }) {
  if (cards.length === 0) return null;
  return (
    // The native select sits invisibly over the label, so phones get their own picker.
    <label className="relative mt-2 flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs text-muted-foreground transition-colors focus-within:text-foreground focus-within:ring-2 focus-within:ring-[var(--accent)]/40 hover:text-foreground">
      <Columns3 className="size-3.5" aria-hidden />
      Add from board
      <ChevronDown className="size-3" aria-hidden />
      <select
        value=""
        onChange={(event) => {
          const card = cards.find((item) => item.id === event.target.value);
          if (card) onPick(card);
        }}
        aria-label="Add a task from the board"
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        <option value="" disabled>Choose a card</option>
        {BOARD_COLUMNS.filter((column) => column.id !== 'done').map((column) => {
          const list = cards.filter((card) => card.status === column.id);
          if (list.length === 0) return null;
          return (
            <optgroup key={column.id} label={column.title}>
              {list.map((card) => <option key={card.id} value={card.id}>{card.title}</option>)}
            </optgroup>
          );
        })}
      </select>
    </label>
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

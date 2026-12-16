'use client';

import { createContext, useContext, useEffect, useRef } from 'react';

import { carryOverTasks } from '@/app/app/task-actions';
import { useHabitsStore, useToday } from '@/components/habits/use-habits';
import { useSaved } from '@/components/use-saved';
import type { HabitData } from '@/lib/habit-utils';
import type { TaskData, TaskStatus } from '@/lib/planner';

export type TaskChange =
  | { type: 'add'; tasks: TaskData[] }
  | { type: 'status'; id: string; status: TaskStatus }
  | { type: 'move'; id: string; date: string; status: TaskStatus; beforeId: string | null }
  | { type: 'carry-over'; today: string }
  | { type: 'delete'; id: string };

function reduceTasks(tasks: TaskData[], change: TaskChange): TaskData[] {
  switch (change.type) {
    case 'add':
      return [...tasks, ...change.tasks];
    case 'status':
      return tasks.map((item) => (item.id === change.id ? { ...item, status: change.status } : item));
    case 'move': {
      // The list is in display order, so placing the task in the array places it within its day.
      const moving = tasks.find((item) => item.id === change.id);
      if (!moving) return tasks;
      const rest = tasks.filter((item) => item.id !== change.id);
      const moved = { ...moving, date: change.date, status: change.status };
      const before = change.beforeId ? rest.findIndex((item) => item.id === change.beforeId) : -1;
      const index = before !== -1 ? before : rest.findLastIndex((item) => item.date === change.date) + 1;
      return [...rest.slice(0, index), moved, ...rest.slice(index)];
    }
    case 'carry-over': {
      // Unfinished tasks from earlier days are copied onto the end of today, keeping their order,
      // and the originals stay on their own days marked as carried.
      const copies = tasks.filter((item) => isLeftOver(item, change.today)).map((item) => ({ ...item, id: `tmp-${item.id}`, date: change.today, carriedTo: null }));
      return [...tasks.map((item) => (isLeftOver(item, change.today) ? { ...item, carriedTo: change.today } : item)), ...copies];
    }
    case 'delete':
      return tasks.filter((item) => item.id !== change.id);
  }
}

/** A task from an earlier day that was never finished and has not carried over yet. */
const isLeftOver = (item: TaskData, today: string) => item.date < today && item.status !== 'done' && !item.carriedTo && !item.id.startsWith('tmp-');

type AppData = {
  userName: string;
  habits: ReturnType<typeof useHabitsStore>;
  tasks: ReturnType<typeof useSaved<TaskData, TaskChange>>;
};

const AppDataContext = createContext<AppData | null>(null);

/**
 * Holds the signed-in user's habits and tasks for the whole dashboard. It lives in the shared
 * layout, so switching tabs never refetches or loses optimistic changes.
 */
export function AppDataProvider({ userName, habits, tasks, children }: { userName: string; habits: HabitData[]; tasks: TaskData[]; children: React.ReactNode }) {
  const value: AppData = { userName, habits: useHabitsStore(habits), tasks: useSaved(tasks, reduceTasks) };
  useCarryOver(value.tasks);
  return <AppDataContext value={value}>{children}</AppDataContext>;
}

/** Copies unfinished tasks from earlier days onto today, once per day (also when the date changes while open). */
function useCarryOver({ items, run }: AppData['tasks']) {
  const today = useToday();
  const tried = useRef<string | null>(null);
  const hasLeftOvers = Boolean(today) && items.some((item) => isLeftOver(item, today));

  useEffect(() => {
    if (!today || !hasLeftOvers || tried.current === today) return;
    tried.current = today;
    run({ type: 'carry-over', today }, () => carryOverTasks(today));
  }, [today, hasLeftOvers, run]);
}

function useAppData() {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('Dashboard data is only available inside AppDataProvider.');
  return value;
}

export const useHabits = () => useAppData().habits;
export const useTasks = () => useAppData().tasks;
export const useUserName = () => useAppData().userName;

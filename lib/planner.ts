/** Task states in the order tapping a task cycles through them. */
export const TASK_STATUSES = [
  { id: 'todo', title: 'To do', color: '#c25b5b' },
  { id: 'doing', title: 'In progress', color: '#c9a63c' },
  { id: 'done', title: 'Done', color: '#4f9d6a' },
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number]['id'];

export const isTaskStatus = (value: unknown): value is TaskStatus => TASK_STATUSES.some((status) => status.id === value);

export const statusInfo = (status: TaskStatus) => TASK_STATUSES.find((item) => item.id === status) ?? TASK_STATUSES[0];

/** The state a tap moves a task to: to do, then in progress, then done, then back to to do. */
export const nextStatus = (status: TaskStatus): TaskStatus => TASK_STATUSES[(TASK_STATUSES.findIndex((item) => item.id === status) + 1) % TASK_STATUSES.length].id;

/**
 * A task for one day. Unfinished tasks (to do or in progress) carry over to the next day as a copy;
 * the original keeps its place on its own day, read-only, with `carriedTo` set to the day it went to.
 */
export type TaskData = { id: string; title: string; date: string; status: TaskStatus; carriedTo?: string | null };

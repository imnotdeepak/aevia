'use server';

import { randomUUID } from 'node:crypto';

import { and, asc, eq, lt, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { getDb } from '@/lib/db';
import { task } from '@/lib/db/schema';
import { DATE_PATTERN, fromDateKey, toDateKey } from '@/lib/habit-utils';
import { requireSession } from '@/lib/habits';
import { isTaskStatus, type TaskStatus } from '@/lib/planner';

function cleanTitle(title: string) {
  const value = title.trim().slice(0, 120);
  if (!value) throw new Error('Give the task a name.');
  return value;
}

function checkDate(date: string) {
  if (!DATE_PATTERN.test(date)) throw new Error('Invalid date.');
}

const refresh = () => revalidatePath('/app', 'layout');

/** A position from the clock sorts a task after the ones already in its day. */
const lastPosition = () => Math.floor(Date.now() / 1000);

export type TaskEntry = { title: string; date: string; status?: TaskStatus };

export async function createTasks(entries: TaskEntry[]) {
  const { user } = await requireSession();
  if (entries.length === 0 || entries.length > 50) throw new Error('Nothing to add.');
  const position = lastPosition();
  const rows = entries.map(({ title, date, status }, index) => {
    checkDate(date);
    return { id: randomUUID(), userId: user.id, title: cleanTitle(title), date, status: isTaskStatus(status) ? status : 'todo', position: position + index };
  });
  await getDb().insert(task).values(rows);
  refresh();
}

export async function setTaskStatus(id: string, status: TaskStatus) {
  const { user } = await requireSession();
  if (!isTaskStatus(status)) throw new Error('Unknown task state.');
  await getDb()
    .update(task)
    .set({ status })
    .where(and(eq(task.id, id), eq(task.userId, user.id)));
  refresh();
}

/**
 * Carry unfinished tasks (to do or in progress) from earlier days over to `today`, the user's
 * local date, after the tasks already there.
 */
export async function carryOverTasks(today: string) {
  const { user } = await requireSession();
  checkDate(today);
  // The browser reports its own date; a clock that is far off must not push tasks into the future.
  const skew = Math.abs(fromDateKey(today).getTime() - fromDateKey(toDateKey(new Date())).getTime()) / 86_400_000;
  if (skew > 2) return;
  await getDb()
    .update(task)
    .set({ date: today, position: lastPosition() })
    .where(and(eq(task.userId, user.id), lt(task.date, today), ne(task.status, 'done')));
  refresh();
}

/**
 * Move a task into a day, placing it before `beforeId` or at the end of the day when that is null,
 * and give it `status` when one is passed (dragging it into another column).
 */
export async function moveTask(id: string, date: string, beforeId: string | null, status?: TaskStatus) {
  const { user } = await requireSession();
  checkDate(date);
  if (status !== undefined && !isTaskStatus(status)) throw new Error('Unknown task state.');
  const db = getDb();

  const others = await db
    .select({ id: task.id })
    .from(task)
    .where(and(eq(task.userId, user.id), eq(task.date, date), ne(task.id, id)))
    .orderBy(asc(task.position), asc(task.createdAt));

  const order = others.map((row) => row.id);
  const index = beforeId ? order.indexOf(beforeId) : -1;
  order.splice(index === -1 ? order.length : index, 0, id);

  // Renumber the day in one request. Every update is limited to this user's tasks.
  const [first, ...rest] = order.map((taskId, position) =>
    db
      .update(task)
      .set(taskId === id ? { date, position, ...(status ? { status } : {}) } : { position })
      .where(and(eq(task.id, taskId), eq(task.userId, user.id))),
  );
  await db.batch([first, ...rest]);
  refresh();
}

export async function renameTask(id: string, title: string) {
  const { user } = await requireSession();
  await getDb()
    .update(task)
    .set({ title: cleanTitle(title) })
    .where(and(eq(task.id, id), eq(task.userId, user.id)));
  refresh();
}

export async function deleteTask(id: string) {
  const { user } = await requireSession();
  await getDb()
    .delete(task)
    .where(and(eq(task.id, id), eq(task.userId, user.id)));
  refresh();
}

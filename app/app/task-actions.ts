'use server';

import { randomUUID } from 'node:crypto';

import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { getDb } from '@/lib/db';
import { boardCard, task } from '@/lib/db/schema';
import { DATE_PATTERN } from '@/lib/habit-utils';
import { requireSession } from '@/lib/habits';
import { isBoardStatus, type BoardStatus } from '@/lib/planner';

function cleanTitle(title: string) {
  const value = title.trim().slice(0, 120);
  if (!value) throw new Error('Give the task a name.');
  return value;
}

function checkDate(date: string) {
  if (!DATE_PATTERN.test(date)) throw new Error('Invalid date.');
}

const refresh = () => revalidatePath('/app', 'layout');

export type TaskEntry = { title: string; date: string; done?: boolean; cardId?: string | null };

export async function createTasks(entries: TaskEntry[]) {
  const { user } = await requireSession();
  if (entries.length === 0 || entries.length > 50) throw new Error('Nothing to add.');
  const db = getDb();

  // Only link tasks to cards this user owns; a link to anything else is dropped.
  const requested = [...new Set(entries.flatMap((entry) => (entry.cardId ? [entry.cardId] : [])))];
  const owned = new Set(
    requested.length === 0
      ? []
      : (await db.select({ id: boardCard.id }).from(boardCard).where(and(eq(boardCard.userId, user.id), inArray(boardCard.id, requested)))).map((row) => row.id),
  );

  // A position from the clock sorts new tasks after the ones already in the day, in the order given.
  const position = Math.floor(Date.now() / 1000);
  const rows = entries.map(({ title, date, done, cardId }, index) => {
    checkDate(date);
    return { id: randomUUID(), userId: user.id, title: cleanTitle(title), date, done: Boolean(done), cardId: cardId && owned.has(cardId) ? cardId : null, position: position + index };
  });
  await db.insert(task).values(rows);
  refresh();
}

/**
 * Tick or reopen a task. A task added from the board takes its card along: finishing it moves the
 * card to the end of Done, and reopening it moves the card from Done back to `reopenTo` (To do
 * unless given, e.g. by Undo restoring the column the card was in).
 */
export async function setTaskDone(id: string, done: boolean, reopenTo?: BoardStatus) {
  const { user } = await requireSession();
  const target: BoardStatus = done ? 'done' : reopenTo && isBoardStatus(reopenTo) ? reopenTo : 'todo';
  const db = getDb();

  const linkedCard = db
    .select({ id: task.cardId })
    .from(task)
    .where(and(eq(task.id, id), eq(task.userId, user.id)));

  // One request for both changes. A new position from the clock sorts the card last in its column.
  await db.batch([
    db
      .update(task)
      .set({ done })
      .where(and(eq(task.id, id), eq(task.userId, user.id))),
    db
      .update(boardCard)
      .set({ status: target, position: Math.floor(Date.now() / 1000) })
      .where(and(eq(boardCard.userId, user.id), inArray(boardCard.id, linkedCard), done ? ne(boardCard.status, 'done') : eq(boardCard.status, 'done'))),
  ]);
  refresh();
}

/** Move a task into a day, placing it before `beforeId` or at the end of the day when that is null. */
export async function moveTask(id: string, date: string, beforeId: string | null) {
  const { user } = await requireSession();
  checkDate(date);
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
      .set(taskId === id ? { date, position } : { position })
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

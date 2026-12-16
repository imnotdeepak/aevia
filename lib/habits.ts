import 'server-only';

import { and, asc, eq, gte, isNotNull, lt } from 'drizzle-orm';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';

import { getAuth } from '@/lib/auth';
import { subscriptionQuery, toSubscriptionInfo } from '@/lib/billing';
import { getDb } from '@/lib/db';
import { boardCard, habit, habitCompletion, habitFreeze, task, userSettings } from '@/lib/db/schema';
import { addDays, isTimeOfDay, toDateKey, type HabitData } from '@/lib/habit-utils';
import { isBoardStatus, type BoardCardData, type TaskData } from '@/lib/planner';
import type { ThemeSettings } from '@/lib/theme';

export async function requireSession() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) redirect('/login');
  return session;
}

/** How far back the dashboard loads history: a year, padded by a day each way so timezone
 * differences from the server never cut off a date. */
const historyStart = () => addDays(toDateKey(new Date()), -367);

/** A habit soft-deleted longer ago than this is removed for good (until then, undo works). */
const PURGE_AFTER_MS = 24 * 60 * 60 * 1000;

// The queries are built here and sent with db.batch, so a whole load is one request to Neon
// instead of one per query.

/** All of the user's habits, deleted ones included so expired deletions can be noticed. */
const habitRowsQuery = (userId: string) => getDb().select().from(habit).where(eq(habit.userId, userId)).orderBy(asc(habit.sortOrder), asc(habit.createdAt));

const completionsQuery = (userId: string, since: string) =>
  getDb()
    .select({ habitId: habitCompletion.habitId, date: habitCompletion.date })
    .from(habitCompletion)
    .where(and(eq(habitCompletion.userId, userId), gte(habitCompletion.date, since)));

const freezesQuery = (userId: string, since: string) =>
  getDb()
    .select({ habitId: habitFreeze.habitId, date: habitFreeze.date })
    .from(habitFreeze)
    .where(and(eq(habitFreeze.userId, userId), gte(habitFreeze.date, since)));

type DatedRow = { habitId: string; date: string };

function toHabits(rows: (typeof habit.$inferSelect)[], completions: DatedRow[], freezes: DatedRow[]): HabitData[] {
  const group = (rows: DatedRow[]) => {
    const byHabit = new Map<string, string[]>();
    for (const { habitId, date } of rows) {
      const list = byHabit.get(habitId);
      if (list) list.push(date);
      else byHabit.set(habitId, [date]);
    }
    return byHabit;
  };
  const completedBy = group(completions);
  const frozenBy = group(freezes);

  return rows.filter((row) => !row.deletedAt).map((row) => ({
    id: row.id,
    name: row.name,
    color: row.color,
    days: row.days,
    weeklyTarget: row.weeklyTarget,
    timeOfDay: isTimeOfDay(row.timeOfDay) ? row.timeOfDay : null,
    since: row.startDate ?? addDays(toDateKey(row.createdAt), -1),
    completed: completedBy.get(row.id) ?? [],
    frozen: frozenBy.get(row.id) ?? [],
  }));
}

/** The signed-in user's habits with the last year of completions. */
export async function loadHabits(userId: string): Promise<HabitData[]> {
  const since = historyStart();
  const [rows, completions, freezes] = await getDb().batch([habitRowsQuery(userId), completionsQuery(userId, since), freezesQuery(userId, since)]);
  return toHabits(rows, completions, freezes);
}

/**
 * Everything the dashboard shows, in one request to the database. Tasks are limited to the same
 * year of history as habits (plus everything planned ahead), so the load does not keep growing.
 */
export async function loadDashboard(userId: string) {
  const db = getDb();
  const since = historyStart();
  const [habitRows, completions, freezes, tasks, cards, settings, billing] = await db.batch([
    habitRowsQuery(userId),
    completionsQuery(userId, since),
    freezesQuery(userId, since),
    db
      .select({ id: task.id, title: task.title, date: task.date, done: task.done, cardId: task.cardId })
      .from(task)
      .where(and(eq(task.userId, userId), gte(task.date, since)))
      .orderBy(asc(task.position), asc(task.createdAt)),
    db
      .select({ id: boardCard.id, title: boardCard.title, notes: boardCard.notes, status: boardCard.status })
      .from(boardCard)
      .where(eq(boardCard.userId, userId))
      .orderBy(asc(boardCard.position), asc(boardCard.createdAt)),
    db.select().from(userSettings).where(eq(userSettings.userId, userId)),
    subscriptionQuery(userId),
  ]);

  // Only spend a query on cleanup when a deletion has actually expired, and do it after the response.
  const cutoff = Date.now() - PURGE_AFTER_MS;
  if (habitRows.some((row) => row.deletedAt && row.deletedAt.getTime() < cutoff)) after(() => purgeDeletedHabits(userId));

  const theme = settings[0];
  return {
    habits: toHabits(habitRows, completions, freezes),
    tasks: tasks satisfies TaskData[],
    board: cards.flatMap(({ status, ...card }): BoardCardData[] => (isBoardStatus(status) ? [{ ...card, status }] : [])),
    theme: { accent: theme?.accent ?? null, background: theme?.background ?? null, foreground: theme?.foreground ?? null } satisfies ThemeSettings,
    billing: toSubscriptionInfo(billing[0]),
  };
}

/** Permanently remove habits that were deleted more than a day ago (they stay briefly so undo works). */
async function purgeDeletedHabits(userId: string) {
  const cutoff = new Date(Date.now() - PURGE_AFTER_MS);
  await getDb()
    .delete(habit)
    .where(and(eq(habit.userId, userId), isNotNull(habit.deletedAt), lt(habit.deletedAt, cutoff)));
}

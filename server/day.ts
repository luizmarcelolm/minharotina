import { and, asc, eq } from "drizzle-orm";
import { summarizeDay, type CheckStatus, type DayItem } from "../lib/tasks";
import { tasksForDate } from "../lib/week";
import { db, schema } from "./db";

const { task, taskCheck } = schema;

/** Cria a marcação pendente de cada tarefa ativa que roda na data. Seguro repetir. */
export async function ensureChecksForDay(userId: string, date: string) {
  const tasks = await db.select().from(task).where(and(eq(task.userId, userId), eq(task.active, true)));
  const due = tasksForDate(tasks, date);
  if (due.length === 0) return;
  await db
    .insert(taskCheck)
    .values(due.map((t) => ({ taskId: t.id, userId, date })))
    .onConflictDoNothing();
}

/** O dia do filho: abre o dia (cria o que falta) e devolve as tarefas na ordem. */
export async function getDay(userId: string, date: string): Promise<DayItem[]> {
  await ensureChecksForDay(userId, date);
  const rows = await db
    .select({
      checkId: taskCheck.id,
      taskId: task.id,
      name: task.name,
      description: task.description,
      status: taskCheck.status,
    })
    .from(taskCheck)
    .innerJoin(task, eq(task.id, taskCheck.taskId))
    .where(and(eq(taskCheck.userId, userId), eq(taskCheck.date, date)))
    .orderBy(asc(task.position), asc(task.createdAt));
  return rows.map((row) => ({ ...row, status: row.status as CheckStatus }));
}

export type SetCheckResult = { ok: false } | { ok: true; allDone: boolean };

/**
 * Marca ou desfaz uma tarefa. Só vale para a marcação do próprio filho e da data
 * de hoje: o filtro está no UPDATE, então ontem e a tarefa de outro não mudam.
 */
export async function setCheck(
  userId: string,
  checkId: string,
  done: boolean,
  today: string,
): Promise<SetCheckResult> {
  const [row] = await db
    .update(taskCheck)
    .set({ status: done ? "done" : "pending", doneAt: done ? new Date() : null })
    .where(and(eq(taskCheck.id, checkId), eq(taskCheck.userId, userId), eq(taskCheck.date, today)))
    .returning({ id: taskCheck.id });
  if (!row) return { ok: false };
  const items = await getDay(userId, today);
  return { ok: true, allDone: summarizeDay(items).allDone };
}

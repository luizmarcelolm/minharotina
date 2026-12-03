import { and, asc, count, eq } from "drizzle-orm";
import { type CheckStatus, type DayItem } from "../lib/tasks";
import { formatTime } from "../lib/format";
import { tasksForDate } from "../lib/week";
import { db, schema } from "./db";

const { task, taskCheck } = schema;

/** As linhas do dia do filho, na ordem das tarefas. */
async function selectDay(userId: string, date: string): Promise<DayItem[]> {
  const rows = await db
    .select({
      checkId: taskCheck.id,
      taskId: task.id,
      name: task.name,
      description: task.description,
      status: taskCheck.status,
      doneAt: taskCheck.doneAt,
    })
    .from(taskCheck)
    .innerJoin(task, eq(task.id, taskCheck.taskId))
    .where(and(eq(taskCheck.userId, userId), eq(taskCheck.date, date)))
    .orderBy(asc(task.position), asc(task.createdAt));
  return rows.map(({ doneAt, ...row }) => ({
    ...row,
    status: row.status as CheckStatus,
    ...(row.status === "done" && doneAt ? { doneTime: formatTime(doneAt) } : {}),
  }));
}

/**
 * O dia do filho: abre o dia (cria o que falta) e devolve as tarefas na ordem.
 * Caso comum (dia já aberto): uma ida ao banco, com as duas leituras em paralelo.
 * Só quando falta marcação é que insere e lê de novo. Seguro repetir.
 */
export async function getDay(userId: string, date: string): Promise<DayItem[]> {
  const [tasks, items] = await Promise.all([
    db.select().from(task).where(and(eq(task.userId, userId), eq(task.active, true))),
    selectDay(userId, date),
  ]);
  const have = new Set(items.map((item) => item.taskId));
  const missing = tasksForDate(tasks, date).filter((t) => !have.has(t.id));
  if (missing.length === 0) return items;
  await db
    .insert(taskCheck)
    .values(missing.map((t) => ({ taskId: t.id, userId, date })))
    .onConflictDoNothing();
  return selectDay(userId, date);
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
  // Só precisa saber se sobrou algo pendente: uma contagem, sem reabrir o dia inteiro.
  const [{ pending }] = await db
    .select({ pending: count() })
    .from(taskCheck)
    .where(and(eq(taskCheck.userId, userId), eq(taskCheck.date, today), eq(taskCheck.status, "pending")));
  return { ok: true, allDone: pending === 0 };
}

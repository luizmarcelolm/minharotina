import { and, between, eq } from "drizzle-orm";
import {
  computeProgress,
  itemsForDate,
  periodRange,
  type DayItem,
  type Period,
  type Progress,
  type ProgressTask,
} from "../lib/progress";
import { dateInSaoPaulo } from "../lib/week";
import type { CheckStatus } from "../lib/tasks";
import { db, schema } from "./db";
import { listTasks } from "./tasks";

const { taskCheck } = schema;

export type ProgressView = { period: Period; progress: Progress; items: DayItem[]; itemsByDate: Record<string, DayItem[]>; today: string };

/**
 * Andamento de um filho no período atual. Só lê: não cria marcação nenhuma.
 * O chamador já garantiu que o ator pode ver este filho (a lista vem de listChildren).
 */
export async function loadProgress(childId: string, period: Period, now = new Date()): Promise<ProgressView> {
  const today = dateInSaoPaulo(now);
  const { from, to } = periodRange(period, today);
  const [taskRows, checkRows] = await Promise.all([
    listTasks(childId),
    db
      .select({ taskId: taskCheck.taskId, date: taskCheck.date, status: taskCheck.status, doneAt: taskCheck.doneAt })
      .from(taskCheck)
      .where(and(eq(taskCheck.userId, childId), between(taskCheck.date, from, to))),
  ]);

  const tasks: ProgressTask[] = taskRows.map((t) => ({
    id: t.id,
    name: t.name,
    days: t.days,
    active: t.active,
    position: t.position,
    createdDate: dateInSaoPaulo(t.createdAt),
  }));
  const checks = checkRows.map((c) => ({ ...c, status: c.status as CheckStatus }));

  const progress = computeProgress({ tasks, checks, from, to, today });
  return {
    period,
    today,
    progress,
    items: period === "dia" ? itemsForDate(today, tasks, checks) : [],
    // Semana e mês: as tarefas de cada dia que já chegou, para abrir ao tocar no calendário.
    itemsByDate:
      period === "dia"
        ? {}
        : Object.fromEntries(
            progress.days.filter((day) => !day.future).map((day) => [day.date, itemsForDate(day.date, tasks, checks)]),
          ),
  };
}

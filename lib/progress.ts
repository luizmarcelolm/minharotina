import { formatTime } from "./format";
import type { CheckStatus } from "./tasks";
import { addDays, datesBetween, monthEnd, monthStart, runsOn, weekStart } from "./week";

export type Period = "dia" | "semana" | "mes";

export type ProgressTask = {
  id: string;
  name: string;
  days: number;
  active: boolean;
  position: number;
  /** Dia em que a tarefa foi criada (AAAA-MM-DD, America/Sao_Paulo). */
  createdDate: string;
};

export type ProgressCheck = { taskId: string; date: string; status: CheckStatus; doneAt?: Date | null };

export type DayItem = { taskId: string; name: string; status: CheckStatus; doneTime?: string };

export type DayProgress = { date: string; done: number; total: number; future: boolean };

export type Progress = { from: string; to: string; days: DayProgress[]; done: number; total: number };

/** Intervalo do período que contém hoje. O mês e a semana contam só até hoje. */
export function periodRange(period: Period, today: string): { from: string; to: string } {
  if (period === "dia") return { from: today, to: today };
  if (period === "semana") return { from: weekStart(today), to: addDays(weekStart(today), 6) };
  return { from: monthStart(today), to: monthEnd(today) };
}

/**
 * Tarefas de um dia, com o estado de cada uma.
 * - Marcação gravada vale como está (feita ou pendente).
 * - Sem marcação (ninguém abriu o dia): a tarefa ativa, já criada e que roda naquele
 *   dia da semana conta como não feita.
 */
export function itemsForDate(
  date: string,
  tasks: ProgressTask[],
  checks: ProgressCheck[],
): DayItem[] {
  const statusByTask = new Map<string, CheckStatus>();
  const doneAtByTask = new Map<string, Date>();
  for (const check of checks) {
    if (check.date !== date) continue;
    statusByTask.set(check.taskId, check.status);
    if (check.status === "done" && check.doneAt) doneAtByTask.set(check.taskId, check.doneAt);
  }

  return tasks
    .filter((task) => statusByTask.has(task.id) || (task.active && task.createdDate <= date && runsOn(task.days, date)))
    .sort((a, b) => a.position - b.position)
    .map((task) => {
      const doneAt = doneAtByTask.get(task.id);
      return {
        taskId: task.id,
        name: task.name,
        status: statusByTask.get(task.id) ?? "pending",
        ...(doneAt ? { doneTime: formatTime(doneAt) } : {}),
      };
    });
}

/** Feitas sobre o total em cada dia do intervalo. Dias depois de hoje não entram na conta. */
export function computeProgress(input: {
  tasks: ProgressTask[];
  checks: ProgressCheck[];
  from: string;
  to: string;
  today: string;
}): Progress {
  const { tasks, checks, from, to, today } = input;
  const days = datesBetween(from, to).map((date): DayProgress => {
    if (date > today) return { date, done: 0, total: 0, future: true };
    const items = itemsForDate(date, tasks, checks);
    return {
      date,
      done: items.filter((item) => item.status === "done").length,
      total: items.length,
      future: false,
    };
  });
  return {
    from,
    to,
    days,
    done: days.reduce((sum, day) => sum + day.done, 0),
    total: days.reduce((sum, day) => sum + day.total, 0),
  };
}

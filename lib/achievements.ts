import { itemsForDate, type ProgressCheck, type ProgressTask } from "./progress";
import { addDays, datesBetween, monthEnd, weekStart } from "./week";

/**
 * Conquistas, sem nenhuma falha:
 * - estrela: todas as tarefas do dia feitas;
 * - medalha: todos os dias da semana que têm tarefa ganharam estrela;
 * - taça: todos os dias do mês que têm tarefa ganharam estrela.
 * Dia abonado pelo admin não conta como falha: é pulado, como um dia sem tarefa.
 */

/** Medalha e taça só olham dias a partir daqui. Antes disso todo mundo começa do zero. */
export const ACHIEVEMENTS_START = "2026-12-07";
/** Semana precisa de pelo menos 3 dias com estrela (abonados não contam). */
export const MIN_WEEK_STARS = 3;
/** Mês precisa de pelo menos 8 dias com estrela. */
export const MIN_MONTH_STARS = 8;

export type AwardKind = "star" | "medal" | "trophy";

/** Como um dia entra na conta de uma medalha ou taça. */
export type DayKind =
  | "none" // sem tarefa (ou antes do início): não conta
  | "star"
  | "excused" // abonado: não conta como falha
  | "failed" // dia que passou com tarefa e sem estrela
  | "open" // hoje, ainda dá tempo
  | "future"; // ainda não chegou, mas tem tarefa

export function dayKind(input: {
  date: string;
  today: string;
  hasTasks: boolean;
  star: boolean;
  excused: boolean;
}): DayKind {
  const { date, today } = input;
  if (date < ACHIEVEMENTS_START) return "none";
  if (input.star) return "star";
  if (!input.hasTasks) return "none";
  if (input.excused) return "excused";
  if (date > today) return "future";
  return date === today ? "open" : "failed";
}

export type PeriodResult = {
  earned: boolean;
  stars: number;
  excused: number;
  failed: number;
  /** Dias que ainda faltam cumprir (hoje e os futuros com tarefa). */
  remaining: number;
};

export function evaluatePeriod(kinds: DayKind[], minStars: number): PeriodResult {
  const count = (kind: DayKind) => kinds.filter((k) => k === kind).length;
  const stars = count("star");
  const failed = count("failed");
  const remaining = count("open") + count("future");
  return { earned: failed === 0 && remaining === 0 && stars >= minStars, stars, excused: count("excused"), failed, remaining };
}

export const weekKey = (date: string) => weekStart(date);
export const monthKey = (date: string) => date.slice(0, 7);

export function weekDates(key: string): string[] {
  return datesBetween(key, addDays(key, 6));
}

export function monthDates(key: string): string[] {
  return datesBetween(`${key}-01`, monthEnd(`${key}-01`));
}

export type AchievementInput = {
  today: string;
  tasks: ProgressTask[];
  checks: ProgressCheck[];
  /** Dias com estrela já ganha (inclui hoje, se for o caso). */
  stars: ReadonlySet<string>;
  excused: ReadonlySet<string>;
};

export function kindsFor(dates: string[], input: AchievementInput): DayKind[] {
  return dates.map((date) =>
    dayKind({
      date,
      today: input.today,
      hasTasks: itemsForDate(date, input.tasks, input.checks).length > 0,
      star: input.stars.has(date),
      excused: input.excused.has(date),
    }),
  );
}

export const evaluateWeek = (key: string, input: AchievementInput) =>
  evaluatePeriod(kindsFor(weekDates(key), input), MIN_WEEK_STARS);

export const evaluateMonth = (key: string, input: AchievementInput) =>
  evaluatePeriod(kindsFor(monthDates(key), input), MIN_MONTH_STARS);

/** Hoje merece estrela: tem tarefa e todas estão feitas. */
export function todayEarnsStar(today: string, tasks: ProgressTask[], checks: ProgressCheck[]): boolean {
  const items = itemsForDate(today, tasks, checks);
  return items.length > 0 && items.every((item) => item.status === "done");
}

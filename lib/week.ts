import { TIME_ZONE } from "./format";

/** Semana de segunda a domingo: índice 0 = Seg ... 6 = Dom. */
export const DAY_LABELS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;

/** Os sete dias ficam num número: o bit 0 é Seg, o bit 6 é Dom. */
export function toMask(days: number[]): number {
  return days.reduce((mask, day) => mask | (1 << day), 0);
}

export function fromMask(mask: number): number[] {
  return DAY_LABELS.map((_, day) => day).filter((day) => (mask & (1 << day)) !== 0);
}

/** Data de hoje (AAAA-MM-DD) em America/Sao_Paulo. À meia-noite de lá o dia vira. */
export function dateInSaoPaulo(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Dia da semana de uma data AAAA-MM-DD: 0 = Seg ... 6 = Dom. */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const sundayFirst = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (sundayFirst + 6) % 7;
}

export function runsOn(daysMask: number, date: string): boolean {
  return (daysMask & (1 << weekdayOf(date))) !== 0;
}

type Schedulable = { days: number; active: boolean };

/** Tarefas ativas que repetem na data, na ordem em que foram criadas. */
export function tasksForDate<T extends Schedulable & { position: number }>(tasks: T[], date: string): T[] {
  return tasks
    .filter((task) => task.active && runsOn(task.days, date))
    .sort((a, b) => a.position - b.position);
}

/** Soma (ou subtrai) dias de uma data AAAA-MM-DD. */
export function addDays(date: string, amount: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10);
}

/** Segunda-feira da semana da data. */
export function weekStart(date: string): string {
  return addDays(date, -weekdayOf(date));
}

export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function monthEnd(date: string): string {
  const [year, month] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

/** Todas as datas de `from` até `to`, inclusive. */
export function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

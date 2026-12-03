"use client";

import { useEffect, useRef, useState } from "react";
import type { DayItem, DayProgress } from "@/lib/progress";
import { DAY_LABELS, weekdayOf } from "@/lib/week";
import { TaskStatusList } from "./TaskStatusList";

function cellStyle(day: DayProgress): string {
  if (day.future) return "bg-slate-900 text-slate-600";
  if (day.total === 0) return "bg-slate-800 text-slate-500";
  if (day.done === day.total) return "bg-green-600 text-white";
  if (day.done === 0) return "bg-red-900 text-red-100";
  return "bg-amber-500 text-slate-950";
}

function cellLabel(day: DayProgress): string {
  const number = Number(day.date.slice(8));
  if (day.future) return `Dia ${number}: ainda não chegou`;
  if (day.total === 0) return `Dia ${number}: sem tarefas`;
  return `Dia ${number}: ${day.done} de ${day.total}`;
}

const SKELETON_MS = 1000;

/** Marcadores no lugar das tarefas enquanto o dia novo "carrega". */
function TaskSkeleton() {
  return (
    <ul aria-hidden="true" className="space-y-2">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex animate-pulse items-center gap-3 rounded-2xl border-2 border-slate-800 bg-slate-900 p-3">
          <span className="size-9 shrink-0 rounded-full bg-slate-800" />
          <span className="flex-1 space-y-2">
            <span className="block h-4 w-3/4 rounded bg-slate-800" />
            <span className="block h-3 w-1/3 rounded bg-slate-800" />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PeriodCalendar({
  days,
  itemsByDate,
  today,
}: {
  days: DayProgress[];
  itemsByDate: Record<string, DayItem[]>;
  today: string;
}) {
  const [selected, setSelected] = useState(today);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function select(date: string) {
    if (date === selected) return;
    setSelected(date);
    setLoading(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLoading(false), SKELETON_MS);
  }
  const items = itemsByDate[selected] ?? [];
  const blanks = weekdayOf(days[0].date); // começa na coluna do dia da semana certo
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 grid grid-cols-7 gap-1 text-center text-xs text-slate-400">
          {DAY_LABELS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <ul className="grid grid-cols-7 gap-1">
          {Array.from({ length: blanks }, (_, i) => (
            <li key={`blank-${i}`} aria-hidden="true" />
          ))}
          {days.map((day) => (
            <li key={day.date} aria-label={cellLabel(day)}>
              <button
                type="button"
                disabled={day.future}
                aria-pressed={day.date === selected}
                onClick={() => select(day.date)}
                className={`flex min-h-12 w-full flex-col items-center justify-center rounded-lg text-xs ${cellStyle(day)} ${
                  day.date === selected ? "ring-2 ring-white" : ""
                }`}
              >
                <span className="text-sm font-bold">{Number(day.date.slice(8))}</span>
                <span>{day.future || day.total === 0 ? "—" : `${day.done}/${day.total}`}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <section aria-label="Tarefas do dia" aria-busy={loading} className="card space-y-3">
        <h3 className="text-lg font-semibold">
          {DAY_LABELS[weekdayOf(selected)]}, {selected.slice(8)}/{selected.slice(5, 7)}
        </h3>
        {loading ? (
          <TaskSkeleton />
        ) : items.length === 0 ? (
          <p className="text-slate-400">Nenhuma tarefa neste dia.</p>
        ) : (
          <TaskStatusList items={items} />
        )}
      </section>
    </div>
  );
}

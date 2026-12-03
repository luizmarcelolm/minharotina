"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { DayItem, DayProgress } from "@/lib/progress";
import { DAY_LABELS, weekdayOf } from "@/lib/week";
import { excuseDayAction, removeExcuseAction } from "@/server/actions/achievements";
import { TaskListSkeleton } from "./Skeleton";
import { TaskStatusList } from "./TaskStatusList";

function cellStyle(day: DayProgress, excused: boolean): string {
  if (excused) return "bg-sky-900 text-sky-100";
  if (day.future) return "bg-slate-900 text-slate-600";
  if (day.total === 0) return "bg-slate-800 text-slate-500";
  if (day.done === day.total) return "bg-green-600 text-white";
  if (day.done === 0) return "bg-red-900 text-red-100";
  return "bg-amber-500 text-slate-950";
}

function cellLabel(day: DayProgress, excused: boolean): string {
  const number = Number(day.date.slice(8));
  if (excused) return `Dia ${number}: abonado`;
  if (day.future) return `Dia ${number}: ainda não chegou`;
  if (day.total === 0) return `Dia ${number}: sem tarefas`;
  return `Dia ${number}: ${day.done} de ${day.total}`;
}

const SKELETON_MS = 1000;

/** Abonar o dia: o imprevisto não conta como falha para a medalha e a taça. */
function ExcuseBox({ childId, date, reason }: { childId: string; date: string; reason: string | undefined }) {
  const [pending, start] = useTransition();
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  function run(task: () => Promise<{ error?: string }>) {
    setError("");
    start(async () => {
      const result = await task();
      if (result.error) setError(result.error);
      else setAsking(false);
    });
  }

  if (reason !== undefined) {
    return (
      <div className="space-y-2 rounded-xl bg-sky-950 p-3">
        <p className="font-semibold text-sky-200">Dia abonado{reason ? `: ${reason}` : ""}</p>
        <p className="text-sm text-sky-300/80">Não conta como falha para a medalha e a taça.</p>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => removeExcuseAction(childId, date))}
          className="btn btn-secondary"
        >
          Remover abono
        </button>
        {error && <p role="alert" className="text-red-300">{error}</p>}
      </div>
    );
  }

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="btn btn-secondary">
        Abonar este dia
      </button>
    );
  }

  return (
    <form
      className="space-y-2 rounded-xl bg-slate-900 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => excuseDayAction({ childId, date, reason: text }));
      }}
    >
      <label className="block space-y-1">
        <span className="text-sm text-slate-400">Motivo (opcional)</span>
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={120}
          placeholder="Ex.: doente, viagem"
          className="field"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setAsking(false)} className="btn btn-secondary">
          Cancelar
        </button>
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? "Abonando…" : "Abonar"}
        </button>
      </div>
      {error && <p role="alert" className="text-red-300">{error}</p>}
    </form>
  );
}

export function PeriodCalendar({
  childId,
  days,
  itemsByDate,
  excuses,
  today,
}: {
  childId: string;
  days: DayProgress[];
  itemsByDate: Record<string, DayItem[]>;
  excuses: Record<string, string>;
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
            <li key={day.date} aria-label={cellLabel(day, day.date in excuses)}>
              <button
                type="button"
                aria-pressed={day.date === selected}
                onClick={() => select(day.date)}
                className={`flex min-h-12 w-full flex-col items-center justify-center rounded-lg text-xs ${cellStyle(day, day.date in excuses)} ${
                  day.date === selected ? "ring-2 ring-white" : ""
                }`}
              >
                <span className="text-sm font-bold">{Number(day.date.slice(8))}</span>
                <span>{day.date in excuses ? "abon." : day.future || day.total === 0 ? "—" : `${day.done}/${day.total}`}</span>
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
          <TaskListSkeleton />
        ) : items.length === 0 ? (
          <p className="text-slate-400">{selected > today ? "Este dia ainda não chegou." : "Nenhuma tarefa neste dia."}</p>
        ) : (
          <TaskStatusList items={items} />
        )}
        {!loading && <ExcuseBox key={selected} childId={childId} date={selected} reason={excuses[selected]} />}
      </section>
    </div>
  );
}

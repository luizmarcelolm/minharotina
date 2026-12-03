import { DAY_LABELS, weekdayOf } from "@/lib/week";
import type { DayProgress } from "@/lib/progress";
import type { ProgressView as View } from "@/server/progress";
import { DoneIcon, PendingIcon } from "./StatusIcons";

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

function DayGrid({ days }: { days: DayProgress[] }) {
  const blanks = weekdayOf(days[0].date); // começa na coluna do dia da semana certo
  return (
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
          <li
            key={day.date}
            aria-label={cellLabel(day)}
            className={`flex min-h-12 flex-col items-center justify-center rounded-lg text-xs ${cellStyle(day)}`}
          >
            <span className="text-sm font-bold">{Number(day.date.slice(8))}</span>
            <span>{day.future || day.total === 0 ? "—" : `${day.done}/${day.total}`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProgressView({ view }: { view: View }) {
  const { progress, items, period } = view;
  const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <section className="space-y-4">
      <div className="card text-center">
        <p data-testid="resumo" className="text-4xl font-bold">
          {progress.done} de {progress.total}
        </p>
        <p className="text-slate-400">
          {progress.total === 0 ? "Nenhuma tarefa no período" : `feitas · ${percent}%`}
        </p>
        {progress.total > 0 && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
            <div className="h-full rounded-full bg-green-500" style={{ width: `${percent}%` }} />
          </div>
        )}
      </div>

      {period === "dia" ? (
        items.length === 0 ? (
          <p className="card text-center">Nada para hoje.</p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => {
              const done = item.status === "done";
              return (
                <li
                  key={item.taskId}
                  data-status={item.status}
                  className={`flex items-center gap-3 rounded-2xl border-2 bg-slate-900 p-3 ${
                    done ? "border-green-500/70" : "border-amber-400/70"
                  }`}
                >
                  {done ? <DoneIcon /> : <PendingIcon />}
                  <span
                    className={`min-w-0 flex-1 text-lg leading-snug font-semibold break-words ${
                      done ? "text-slate-400 line-through decoration-slate-600" : "text-white"
                    }`}
                  >
                    {item.name}
                  </span>
                  <span className={`shrink-0 text-sm font-semibold ${done ? "text-green-400" : "text-amber-400"}`}>
                    {done ? (item.doneTime ? `Feito às ${item.doneTime}` : "Feito") : "Pendente"}
                  </span>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <DayGrid days={progress.days} />
      )}
    </section>
  );
}

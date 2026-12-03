import type { ProgressView as View } from "@/server/progress";
import { PeriodCalendar } from "./PeriodCalendar";
import { TaskStatusList } from "./TaskStatusList";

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
          <TaskStatusList items={items} />
        )
      ) : (
        <PeriodCalendar
          childId={view.childId}
          days={progress.days}
          itemsByDate={view.itemsByDate}
          excuses={view.excuses}
          today={view.today}
        />
      )}
    </section>
  );
}

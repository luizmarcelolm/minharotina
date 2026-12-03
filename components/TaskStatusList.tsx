import type { DayItem } from "@/lib/progress";
import { DoneStamp } from "./StatusIcons";

/** Tarefas de um dia com o estado de cada uma: contorno e ícone verdes se feita, amarelos se pendente. */
export function TaskStatusList({ items }: { items: DayItem[] }) {
  return (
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
            <span
              className={`min-w-0 flex-1 text-lg leading-snug font-semibold break-words ${
                done ? "text-slate-400 line-through decoration-slate-600" : "text-white"
              }`}
            >
              {item.name}
            </span>
            {done ? (
              <DoneStamp time={item.doneTime} />
            ) : (
              <span className="shrink-0 text-sm font-semibold text-amber-400">Pendente</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

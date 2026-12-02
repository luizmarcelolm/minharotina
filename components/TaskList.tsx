import { fromMask, DAY_LABELS } from "@/lib/week";
import { setTaskActiveAction } from "@/server/actions/tasks";
import type { TaskRow } from "@/server/tasks";
import { TaskForm } from "./TaskForm";

export function TaskList({ tasks }: { tasks: TaskRow[] }) {
  if (tasks.length === 0) return <p className="text-slate-400">Nenhuma tarefa ainda.</p>;
  return (
    <ul className="space-y-3">
      {tasks.map((task) => {
        const days = fromMask(task.days);
        return (
          <li key={task.id} className={`card ${task.active ? "" : "opacity-60"}`}>
            <details>
              <summary className="flex min-h-12 cursor-pointer list-none flex-col justify-center">
                <span className="text-lg font-semibold">
                  {task.name}
                  {!task.active && <span className="ml-2 text-sm text-slate-400">(desativada)</span>}
                </span>
                <span className="text-sm text-slate-400">{days.map((d) => DAY_LABELS[d]).join(" · ")}</span>
              </summary>
              <div className="mt-4 space-y-4">
                <TaskForm task={{ id: task.id, name: task.name, description: task.description, days }} submitLabel="Salvar" />
                <form action={setTaskActiveAction}>
                  <input type="hidden" name="taskId" value={task.id} />
                  <input type="hidden" name="active" value={task.active ? "0" : "1"} />
                  <button type="submit" className={`btn ${task.active ? "btn-danger" : "btn-secondary"}`}>
                    {task.active ? "Desativar" : "Reativar"}
                  </button>
                </form>
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}

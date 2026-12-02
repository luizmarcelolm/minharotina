"use client";

import { useActionState } from "react";
import { DAY_LABELS } from "@/lib/week";
import { saveTaskAction, type TaskFormState } from "@/server/actions/tasks";

type Props = {
  /** Criar: id do filho. Editar: id da tarefa. */
  childId?: string;
  task?: { id: string; name: string; description: string; days: number[] };
  submitLabel: string;
};

export function TaskForm({ childId, task, submitLabel }: Props) {
  const [state, action, pending] = useActionState<TaskFormState, FormData>(saveTaskAction, {});
  // Depois de criar, o formulário volta em branco (a chave muda a cada envio).
  const resetKey = task ? task.id : `${childId}-${state.saved ? "ok" : "novo"}`;
  const typed = state.values;
  const current = typed ?? task;

  return (
    <form key={resetKey} action={action} className="space-y-4">
      {task ? <input type="hidden" name="taskId" value={task.id} /> : <input type="hidden" name="childId" value={childId} />}
      <label className="block space-y-1">
        <span>Nome da tarefa</span>
        <input name="name" defaultValue={current?.name} required maxLength={80} className="field" />
      </label>
      <label className="block space-y-1">
        <span>Descrição</span>
        <textarea name="description" defaultValue={current?.description} maxLength={1000} rows={3} className="field" />
      </label>
      <fieldset className="space-y-2">
        <legend className="mb-1">Dias</legend>
        <div className="grid grid-cols-4 gap-2">
          {DAY_LABELS.map((label, day) => (
            <label key={label} className="relative">
              <input
                type="checkbox"
                name="days"
                value={day}
                defaultChecked={current?.days.includes(day)}
                className="peer sr-only"
              />
              <span className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-slate-800 font-semibold text-slate-300 peer-checked:bg-amber-500 peer-checked:text-slate-950 peer-focus-visible:ring-2 peer-focus-visible:ring-white">
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && (
        <p role="alert" className="text-red-300">
          {state.error}
        </p>
      )}
      {state.saved && task && <p role="status" className="text-green-300">Salvo.</p>}
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Salvando…" : submitLabel}
      </button>
    </form>
  );
}

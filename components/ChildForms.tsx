"use client";

import { useActionState } from "react";
import {
  createChildAction,
  duplicateChildAction,
  type ChildFormState,
} from "@/server/actions/children";

/** Novo filho: só o nome. Ele já pode receber tarefas antes de ter conta. */
export function NewChildForm() {
  const [state, action, pending] = useActionState<ChildFormState, FormData>(createChildAction, {});
  return (
    <form action={action} className="space-y-3">
      <label className="block space-y-1">
        <span>Nome do filho</span>
        <input name="name" required maxLength={80} defaultValue="" className="field" />
      </label>
      <label className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-800 px-4">
        <input type="checkbox" name="ranking" defaultChecked className="size-5 accent-blue-600" />
        <span>
          Aparecer na lista de conquistas
          <span className="block text-sm text-slate-400">Os filhos veem estrelas, medalhas e taças uns dos outros. Dá para mudar depois.</span>
        </span>
      </label>
      {state.error && (
        <p role="alert" className="text-red-300">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Criando…" : "Adicionar filho"}
      </button>
    </form>
  );
}

/** Duplica o filho com todas as tarefas; só muda o nome. */
export function DuplicateChildForm({ sourceId, sourceName }: { sourceId: string; sourceName: string }) {
  const [state, action, pending] = useActionState<ChildFormState, FormData>(duplicateChildAction, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="sourceId" value={sourceId} />
      <p className="text-slate-400">
        Cria outro filho com uma cópia de todas as tarefas de {sourceName}. Depois é só mudar o que for diferente.
      </p>
      <label className="block space-y-1">
        <span>Nome do novo filho</span>
        <input name="name" required maxLength={80} defaultValue="" className="field" />
      </label>
      {state.error && (
        <p role="alert" className="text-red-300">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-secondary">
        {pending ? "Duplicando…" : "Duplicar tarefas"}
      </button>
    </form>
  );
}

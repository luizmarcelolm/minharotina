"use client";

import { useActionState, useRef } from "react";
import { deleteUserAction, type DeleteUserState } from "@/server/actions/users";

type Props = { userId: string; name: string; dependents: number };

export function DeleteUserButton({ userId, name, dependents }: Props) {
  const [state, action, pending] = useActionState<DeleteUserState, FormData>(deleteUserAction, {});
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <div className="space-y-2">
      <button type="button" onClick={() => dialogRef.current?.showModal()} className="btn btn-danger">
        Excluir {name}
      </button>
      {state.error && (
        <p role="alert" className="text-red-300">
          {state.error}
        </p>
      )}
      <dialog
        ref={dialogRef}
        aria-label={`Excluir ${name}`}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-slate-900 p-5 text-slate-100 backdrop:bg-black/70"
      >
        <form action={action} className="space-y-4" onSubmit={() => dialogRef.current?.close()}>
          <input type="hidden" name="userId" value={userId} />
          <h2 className="text-2xl font-bold">Excluir {name}?</h2>
          <p>Isso apaga a conta e todas as marcações. Não dá para desfazer.</p>
          {dependents > 0 && (
            <p>
              {dependents === 1 ? "A conta convidada por" : `As ${dependents} contas convidadas por`} {name}{" "}
              {dependents === 1 ? "também será excluída." : "também serão excluídas."}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => dialogRef.current?.close()} className="btn btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={pending} className="btn btn-danger">
              Excluir
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

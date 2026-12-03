"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { summarizeDay, type DayItem } from "@/lib/tasks";
import { setCheckAction } from "@/server/actions/day";
import { Confetti } from "./Confetti";
import { DoneIcon, PendingIcon } from "./StatusIcons";

export function DayList({ items }: { items: DayItem[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [list, setOptimistic] = useOptimistic(items, (state, change: { id: string; done: boolean }) =>
    state.map((item) =>
      item.checkId === change.id ? { ...item, status: change.done ? ("done" as const) : ("pending" as const) } : item,
    ),
  );
  const [burst, setBurst] = useState(0);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<DayItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Ao voltar para o app (por exemplo no dia seguinte), busca a lista de hoje.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  function mark(item: DayItem, done: boolean) {
    setError("");
    startTransition(async () => {
      setOptimistic({ id: item.checkId, done });
      const result = await setCheckAction(item.checkId, done);
      if (result.error) {
        setError(result.error);
        router.refresh();
        return;
      }
      // Confetes só no toque que completa a última tarefa do dia.
      if (done && result.allDone) setBurst((n) => n + 1);
    });
  }

  function view(item: DayItem) {
    setViewing(item);
    dialogRef.current?.showModal();
  }

  if (list.length === 0) return <p className="card text-center text-xl">Nada para hoje.</p>;

  const { done: doneCount, total } = summarizeDay(list);

  return (
    <>
      <div className="space-y-2">
        <p className="text-slate-300">
          <span className="text-2xl font-bold text-white">{doneCount}</span> de {total} feitas
        </p>
        <div
          role="progressbar"
          aria-label="Tarefas feitas hoje"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={doneCount}
          className="h-2 overflow-hidden rounded-full bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-green-500 transition-[width] duration-300"
            style={{ width: `${(doneCount / total) * 100}%` }}
          />
        </div>
      </div>

      <ul className="space-y-2">
        {list.map((item) => {
          const done = item.status === "done";
          return (
            <li
              key={item.checkId}
              data-status={item.status}
              className={`flex items-center gap-3 rounded-2xl border-2 bg-slate-900 p-3 transition-colors ${
                done ? "border-green-500/70" : "border-amber-400/70"
              }`}
            >
              {done ? <DoneIcon /> : <PendingIcon />}
              <div className="min-w-0 flex-1">
                <p
                  className={`text-lg leading-snug font-semibold break-words ${
                    done ? "text-slate-400 line-through decoration-slate-600" : "text-white"
                  }`}
                >
                  {item.name}
                </p>
                <button
                  type="button"
                  onClick={() => view(item)}
                  className="-mb-1 inline-flex min-h-10 items-center text-sm font-semibold text-slate-400 underline decoration-slate-600 underline-offset-4"
                >
                  Ver
                </button>
              </div>
              {done ? (
                <button
                  type="button"
                  onClick={() => mark(item, false)}
                  aria-label="Desfazer"
                  title="Desfazer"
                  className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-slate-600 text-slate-300 active:bg-slate-800"
                >
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 14L4 9l5-5" />
                    <path d="M4 9h10a6 6 0 010 12h-3" />
                  </svg>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => mark(item, true)}
                  className="min-h-12 shrink-0 rounded-xl bg-amber-400 px-5 text-base font-bold text-slate-950 active:bg-amber-300"
                >
                  Feito
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-4 text-red-300">
          {error}
        </p>
      )}

      <dialog
        ref={dialogRef}
        onClose={() => setViewing(null)}
        aria-label={viewing?.name}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-slate-900 p-5 text-slate-100 backdrop:bg-black/70"
      >
        <h2 className="text-2xl font-bold break-words">{viewing?.name}</h2>
        <p className="mt-3 whitespace-pre-wrap break-words">{viewing?.description || "Sem descrição."}</p>
        <form method="dialog" className="mt-5">
          <button type="submit" className="btn btn-primary">
            Fechar
          </button>
        </form>
      </dialog>

      <Confetti burst={burst} />
    </>
  );
}

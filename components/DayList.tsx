"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import type { DayItem } from "@/lib/tasks";
import { setCheckAction } from "@/server/actions/day";
import { Confetti } from "./Confetti";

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

  return (
    <>
      <ul className="space-y-4">
        {list.map((item) => {
          const done = item.status === "done";
          return (
            <li
              key={item.checkId}
              data-status={item.status}
              className={`space-y-3 rounded-2xl p-5 ${
                done ? "bg-green-600 text-white" : "bg-amber-400 text-slate-950"
              }`}
            >
              <p className="text-2xl font-bold break-words">{item.name}</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => view(item)}
                  className="btn bg-white/90 text-slate-900"
                >
                  Ver
                </button>
                {done ? (
                  <button type="button" onClick={() => mark(item, false)} className="btn bg-slate-950/70 text-white">
                    Desfazer
                  </button>
                ) : (
                  <button type="button" onClick={() => mark(item, true)} className="btn bg-slate-950 text-white">
                    Feito
                  </button>
                )}
              </div>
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

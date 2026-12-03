"use client";

import { useRouter } from "next/navigation";
import { useCallback, useOptimistic, useRef, useState, useTransition } from "react";
import { summarizeDay, type DayItem } from "@/lib/tasks";
import { setCheckAction } from "@/server/actions/day";
import { formatTime } from "@/lib/format";
import type { Awards } from "@/server/achievements";
import { AwardPopup } from "./AwardPopup";
import { Confetti } from "./Confetti";
import { DoneIcon } from "./StatusIcons";

export function DayList({ items }: { items: DayItem[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [list, setOptimistic] = useOptimistic(items, (state, change: { id: string; done: boolean }) =>
    state.map((item) =>
      item.checkId === change.id
        ? change.done
          ? { ...item, status: "done" as const, doneTime: formatTime(new Date()) }
          : { ...item, status: "pending" as const, doneTime: undefined }
        : item,
    ),
  );
  const [burst, setBurst] = useState(0);
  const [popup, setPopup] = useState<Awards | null>(null);
  const closePopup = useCallback(() => setPopup(null), []);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<DayItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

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
      const awards = result.awards;
      if (done && awards && (awards.star || awards.medal || awards.trophy)) setPopup(awards);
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
              <div className="min-w-0 flex-1">
                <p
                  className={`text-lg leading-snug font-semibold break-words ${
                    done ? "text-slate-400 line-through decoration-slate-600" : "text-white"
                  }`}
                >
                  {item.name}
                </p>
                {done && item.doneTime && <p className="text-sm font-semibold text-green-400">Concluída às {item.doneTime}</p>}
                <div className="mt-1 flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => view(item)}
                    className="inline-flex min-h-10 items-center text-sm font-semibold text-slate-400 underline decoration-slate-600 underline-offset-4"
                  >
                    Ver
                  </button>
                  {done && (
                    <button
                      type="button"
                      onClick={() => mark(item, false)}
                      className="inline-flex min-h-10 items-center text-sm font-semibold text-slate-300 underline decoration-slate-600 underline-offset-4"
                    >
                      Desfazer
                    </button>
                  )}
                </div>
              </div>
              {done ? (
                <span role="img" aria-label="Concluída" className="flex size-12 shrink-0 items-center justify-center">
                  <DoneIcon />
                </span>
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

      {popup && <AwardPopup awards={popup} onClose={closePopup} />}
      <Confetti burst={burst} />
    </>
  );
}

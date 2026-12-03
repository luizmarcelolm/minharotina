"use client";

import { useState, useTransition } from "react";
import { setRankingAction } from "@/server/actions/achievements";

/** Fica no topo, junto do filho escolhido: o admin põe o filho na lista de conquistas ou o tira dela. */
export function RankingToggle({ childId, childName, enabled }: { childId: string; childName: string; enabled: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="space-y-1">
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={`${childName} aparece na lista de conquistas`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await setRankingAction(childId, !enabled);
            setError(result.error ?? "");
          })
        }
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-slate-800 px-4 text-left"
      >
        <span>Aparece na lista de conquistas</span>
        <span
          aria-hidden="true"
          className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${enabled ? "bg-blue-600" : "bg-slate-600"}`}
        >
          <span className={`size-5 rounded-full bg-white transition-transform ${enabled ? "translate-x-5" : ""}`} />
        </span>
      </button>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

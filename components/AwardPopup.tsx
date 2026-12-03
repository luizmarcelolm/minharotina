"use client";

import { useEffect } from "react";
import type { Awards } from "@/server/achievements";
import { AwardIcon } from "./AwardIcons";

const COPY = {
  trophy: { title: "Você ganhou uma taça!", text: "Mês perfeito, sem nenhuma falha." },
  medal: { title: "Você ganhou uma medalha!", text: "Semana perfeita, sem nenhuma falha." },
  star: { title: "Você conquistou uma estrela hoje!", text: "Todas as tarefas do dia feitas." },
} as const;

/** Comemoração ao concluir o dia. Fecha sozinha; tocar nela também fecha. */
export function AwardPopup({ awards, onClose }: { awards: Awards; onClose: () => void }) {
  const best = awards.trophy ? "trophy" : awards.medal ? "medal" : "star";
  const copy = COPY[best];
  const big = best !== "star";

  useEffect(() => {
    const timer = setTimeout(onClose, big ? 6000 : 4000);
    return () => clearTimeout(timer);
  }, [big, onClose]);

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center p-6">
      <button
        type="button"
        onClick={onClose}
        role="status"
        aria-live="polite"
        data-testid="award-popup"
        className="award-pop pointer-events-auto flex w-full max-w-xs flex-col items-center gap-3 rounded-3xl border border-yellow-500/40 bg-slate-900 p-6 text-center shadow-2xl shadow-black/60"
      >
        <span className="flex items-center gap-2">
          {awards.star && <AwardIcon kind="star" className={big ? "size-14" : "size-24"} />}
          {awards.medal && <AwardIcon kind="medal" className="size-20" />}
          {awards.trophy && <AwardIcon kind="trophy" className="size-24" />}
        </span>
        <span className="text-2xl leading-tight font-bold text-white">{copy.title}</span>
        <span className="text-slate-300">{copy.text}</span>
        {big && awards.star && <span className="text-sm text-slate-400">E mais uma estrela de hoje.</span>}
      </button>
    </div>
  );
}

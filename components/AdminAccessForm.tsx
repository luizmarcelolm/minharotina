"use client";

import { useState, useTransition } from "react";
import { setAdminAccessAction } from "@/server/actions/access";

type Child = { id: string; name: string };

/** Quais filhos este admin vê. Só quem abriu a família edita. */
export function AdminAccessForm({
  adminId,
  adminName,
  kids,
  selected,
}: {
  adminId: string;
  adminName: string;
  kids: Child[];
  selected: string[];
}) {
  const [chosen, setChosen] = useState(() => new Set(selected));
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");

  function toggle(id: string) {
    setMessage("");
    setChosen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function save() {
    setMessage("");
    start(async () => {
      const result = await setAdminAccessAction(adminId, [...chosen]);
      setMessage(result.error ?? "Salvo.");
    });
  }

  if (kids.length === 0) return <p className="text-sm text-slate-400">Nenhum filho para escolher ainda.</p>;
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm text-slate-400">Filhos que {adminName} vê</legend>
      <div className="flex flex-wrap gap-2">
        {kids.map((child) => (
          <label key={child.id} className="relative">
            <input
              type="checkbox"
              checked={chosen.has(child.id)}
              onChange={() => toggle(child.id)}
              className="peer sr-only"
            />
            <span className="flex min-h-10 cursor-pointer items-center rounded-xl bg-slate-700 px-3 text-sm font-semibold text-slate-300 peer-checked:bg-blue-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-white">
              {child.name}
            </span>
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={pending} className="btn btn-secondary !w-auto">
          {pending ? "Salvando…" : "Salvar filhos"}
        </button>
        {message && <p role="status" className={message === "Salvo." ? "text-green-400" : "text-red-300"}>{message}</p>}
      </div>
    </fieldset>
  );
}

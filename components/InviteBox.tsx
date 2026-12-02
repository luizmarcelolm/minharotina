"use client";

import { useState, useTransition } from "react";
import { createInviteAction, type InviteFormState } from "@/server/actions/invites";

export function InviteBox({ role, label }: { role: "admin" | "user"; label: string }) {
  const [state, setState] = useState<InviteFormState>({});
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  function create() {
    setCopied(false);
    start(async () => setState(await createInviteAction(role)));
  }

  async function copy() {
    if (!state.link) return;
    await navigator.clipboard.writeText(state.link);
    setCopied(true);
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={create} disabled={pending} className="btn btn-primary">
        {pending ? "Gerando…" : label}
      </button>
      {state.error && (
        <p role="alert" className="text-red-300">
          {state.error}
        </p>
      )}
      {state.link && (
        <div className="card space-y-3">
          <p className="text-sm text-slate-400">Link de uso único, vale por 24 horas. Ele só aparece agora.</p>
          <input readOnly value={state.link} aria-label="Link do convite" className="field text-base" />
          <button type="button" onClick={copy} className="btn btn-secondary">
            {copied ? "Copiado" : "Copiar link"}
          </button>
          <a href={state.whatsapp} target="_blank" rel="noreferrer" className="btn btn-secondary">
            Enviar no WhatsApp
          </a>
        </div>
      )}
    </div>
  );
}

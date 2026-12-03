"use client";

import { useState, useTransition } from "react";
import type { InviteRole } from "@/lib/permissions";
import { createInviteAction, type InviteFormState } from "@/server/actions/invites";

type Props = { viewer: "superadmin" | "admin" };

const OPTIONS: Record<Props["viewer"], { value: InviteRole; label: string; hint: string }[]> = {
  superadmin: [
    { value: "user", label: "Usuário (filho)", hint: "Vê só as tarefas do dia e marca Feito." },
    { value: "admin", label: "Admin", hint: "Monta as tarefas e acompanha os próprios filhos." },
  ],
  admin: [
    { value: "user", label: "Usuário (filho)", hint: "Vê só as tarefas do dia e marca Feito." },
    { value: "admin", label: "Admin", hint: "Vê e cuida dos mesmos filhos que você (por exemplo, pai e mãe)." },
  ],
};

export function InviteBox({ viewer }: Props) {
  const [role, setRole] = useState<InviteRole>("user");
  const [state, setState] = useState<InviteFormState>({});
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const options = OPTIONS[viewer];
  const chosen = options.find((option) => option.value === role)!;

  function create() {
    setCopied(false);
    setState({});
    start(async () => setState(await createInviteAction(role)));
  }

  async function copy() {
    if (!state.link) return;
    await navigator.clipboard.writeText(state.link);
    setCopied(true);
  }

  return (
    <div className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-xl font-semibold">Novo convite</legend>
        <p className="text-slate-400">A pessoa que abrir o link vai se cadastrar como:</p>
        <div className="grid grid-cols-2 gap-2">
          {options.map((option) => (
            <label key={option.value} className="relative">
              <input
                type="radio"
                name="tipo-de-convite"
                value={option.value}
                checked={role === option.value}
                onChange={() => {
                  setRole(option.value);
                  setState({});
                }}
                className="peer sr-only"
              />
              <span className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-slate-800 px-2 text-center font-semibold text-slate-300 peer-checked:bg-amber-500 peer-checked:text-slate-950 peer-focus-visible:ring-2 peer-focus-visible:ring-white">
                {option.label}
              </span>
            </label>
          ))}
        </div>
        <p className="text-sm text-slate-400">{chosen.hint}</p>
      </fieldset>

      <button type="button" onClick={create} disabled={pending} className="btn btn-primary">
        {pending ? "Gerando…" : `Gerar convite de ${chosen.label.toLowerCase()}`}
      </button>
      {state.error && (
        <p role="alert" className="text-red-300">
          {state.error}
        </p>
      )}
      {state.link && (
        <div className="card space-y-3">
          <p className="text-sm text-slate-400">
            Convite de {chosen.label.toLowerCase()}. Link de uso único, vale por 24 horas. Ele só aparece agora.
          </p>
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

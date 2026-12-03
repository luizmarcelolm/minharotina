"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { InviteRole } from "@/lib/permissions";
import { createInviteAction, type InviteFormState } from "@/server/actions/invites";

type PendingChild = { id: string; name: string; rankingVisible: boolean };

type Props = {
  viewer: "superadmin" | "admin";
  /** Filhos que ainda não têm conta: o link de filho é sempre de um deles. */
  pendingChildren: PendingChild[];
  /** Todos os filhos que quem convida enxerga: o convite de admin escolhe entre eles. */
  familyChildren?: { id: string; name: string }[];
  defaultChildId?: string;
};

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

export function InviteBox({ viewer, pendingChildren, familyChildren = [], defaultChildId }: Props) {
  const [role, setRole] = useState<InviteRole>("user");
  const firstChild = pendingChildren.find((c) => c.id === defaultChildId)?.id ?? pendingChildren[0]?.id ?? "";
  const [childId, setChildId] = useState(firstChild);
  // Aparecer na lista de conquistas: começa como o filho já está e vale ao gerar o link.
  const [ranking, setRanking] = useState<Record<string, boolean>>({});
  const showInRanking = ranking[childId] ?? pendingChildren.find((c) => c.id === childId)?.rankingVisible ?? true;
  const [state, setState] = useState<InviteFormState>({});
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  // Convite de admin: quais filhos ele vai ver. Admin começa com todos marcados; superadmin, com nenhum
  // (passar um filho para a família de outro admin tem de ser escolha explícita).
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(viewer === "superadmin" ? [] : familyChildren.map((c) => c.id)),
  );
  const options = OPTIONS[viewer];
  const chosen = options.find((option) => option.value === role)!;
  const childName = pendingChildren.find((c) => c.id === childId)?.name;
  const needsChild = role === "user";
  const blocked = needsChild && !childId;

  function create() {
    setCopied(false);
    setState({});
    start(async () => setState(await createInviteAction(
          role,
          needsChild ? childId : undefined,
          needsChild ? showInRanking : undefined,
          !needsChild ? familyChildren.filter((c) => picked.has(c.id)).map((c) => c.id) : undefined,
        )));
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
              <span className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-slate-800 px-2 text-center font-semibold text-slate-300 peer-checked:bg-blue-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-white">
                {option.label}
              </span>
            </label>
          ))}
        </div>
        <p className="text-sm text-slate-400">{chosen.hint}</p>
      </fieldset>

      {needsChild &&
        (pendingChildren.length === 0 ? (
          <p className="rounded-xl bg-slate-800 p-3">
            Todos os seus filhos já têm conta (ou você ainda não criou nenhum).{" "}
            <Link href="/tarefas" className="font-semibold text-blue-400 underline">
              Crie o filho e as tarefas primeiro
            </Link>
            , depois volte aqui para gerar o link.
          </p>
        ) : (
          <label className="block space-y-1">
            <span>Para qual filho é este link?</span>
            <select
              value={childId}
              onChange={(event) => {
                setChildId(event.target.value);
                setState({});
              }}
              className="field"
            >
              {pendingChildren.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.name}
                </option>
              ))}
            </select>
          </label>
        ))}

      {!needsChild && familyChildren.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-1 font-semibold">Quais filhos essa pessoa vai ver?</legend>
          <div className="flex flex-wrap gap-2">
            {familyChildren.map((child) => (
              <label key={child.id} className="relative">
                <input
                  type="checkbox"
                  checked={picked.has(child.id)}
                  onChange={() => {
                    setState({});
                    setPicked((current) => {
                      const next = new Set(current);
                      if (!next.delete(child.id)) next.add(child.id);
                      return next;
                    });
                  }}
                  className="peer sr-only"
                />
                <span className="flex min-h-12 cursor-pointer items-center rounded-xl bg-slate-800 px-4 font-semibold text-slate-300 peer-checked:bg-blue-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-white">
                  {child.name}
                </span>
              </label>
            ))}
          </div>
          <p className="text-sm text-slate-400">
            {viewer === "superadmin"
              ? "Os filhos marcados passam a ser da família dessa pessoa. Você continua vendo todos."
              : "Dá para mudar depois, em Admins da família."}
          </p>
        </fieldset>
      )}

      {needsChild && childId && (
        <label className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-800 px-4">
          <input
            type="checkbox"
            checked={showInRanking}
            onChange={(event) => setRanking((current) => ({ ...current, [childId]: event.target.checked }))}
            className="size-5 accent-blue-600"
          />
          <span>
            Aparecer na lista de conquistas
            <span className="block text-sm text-slate-400">Dá para mudar depois, em Conquistas.</span>
          </span>
        </label>
      )}

      <button type="button" onClick={create} disabled={pending || blocked} className="btn btn-primary">
        {pending ? "Gerando…" : needsChild ? `Gerar link para ${childName ?? "o filho"}` : "Gerar convite de admin"}
      </button>
      {state.error && (
        <p role="alert" className="text-red-300">
          {state.error}
        </p>
      )}
      {state.link && (
        <div className="space-y-3 rounded-xl bg-slate-800 p-3">
          <p className="text-sm text-slate-400">
            {needsChild ? `Link do cadastro de ${childName ?? "filho"}.` : "Convite de admin."} Uso único, vale por 24 horas.
            Ele só aparece agora.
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

import Link from "next/link";
import type { Child } from "@/server/tasks";
import { PendingLabel } from "./PendingLabel";

type Props = {
  options: Child[];
  selectedId: string;
  basePath: string;
  /** Parâmetros que devem continuar na rua ao trocar de filho (por exemplo o período). */
  keep?: Record<string, string>;
};

/** Botões para escolher o filho. Só aparece quando há mais de um. */
export function ChildChooser({ options, selectedId, basePath, keep = {} }: Props) {
  if (options.length < 2) return null;
  return (
    <nav aria-label="Escolher filho" className="flex flex-wrap gap-2">
      {options.map((c) => {
        const query = new URLSearchParams({ ...keep, filho: c.id });
        return (
          <Link
            key={c.id}
            href={`${basePath}?${query}`}
            aria-current={c.id === selectedId ? "page" : undefined}
            className={`flex min-h-12 items-center rounded-xl px-4 font-semibold ${
              c.id === selectedId ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-300"
            }`}
          >
            <PendingLabel>
              {c.name}
              {c.pending && <span className="ml-2 text-xs font-normal opacity-80">(sem conta)</span>}
            </PendingLabel>
          </Link>
        );
      })}
    </nav>
  );
}

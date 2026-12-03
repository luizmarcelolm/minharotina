/** Peças dos esqueletos de carregamento. Só formas: nada de texto nem dado. */

export function Bar({ className = "" }: { className?: string }) {
  return <span className={`block animate-pulse rounded bg-slate-800 ${className}`} />;
}

/** Marcador de uma tarefa, no formato do card real. */
export function TaskRowSkeleton() {
  return (
    <li className="flex animate-pulse items-center gap-3 rounded-2xl border-2 border-slate-800 bg-slate-900 p-3">
      <span className="flex-1 space-y-2">
        <span className="block h-5 w-3/4 rounded bg-slate-800" />
        <span className="block h-3 w-1/4 rounded bg-slate-800" />
      </span>
      <span className="h-12 w-20 shrink-0 rounded-xl bg-slate-800" />
    </li>
  );
}

export function TaskListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <ul aria-hidden="true" className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <TaskRowSkeleton key={i} />
      ))}
    </ul>
  );
}

/** Tela inteira: título, uma linha de abas e algumas tarefas. `chips` liga a linha de escolha. */
export function PageSkeleton({ chips = false, rows = 3 }: { chips?: boolean; rows?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando" className="space-y-4">
      <Bar className="h-9 w-32" />
      {chips && (
        <div className="flex gap-2">
          <Bar className="h-12 w-24 rounded-xl" />
          <Bar className="h-12 w-24 rounded-xl" />
          <Bar className="h-12 w-24 rounded-xl" />
        </div>
      )}
      <TaskListSkeleton rows={rows} />
    </div>
  );
}

/** Conteúdo de uma tela depois de trocar de filho: um cartão de resumo e algumas linhas. */
export function ContentSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando" className="space-y-4">
      <span className="flex h-24 animate-pulse flex-col items-center justify-center gap-2 rounded-2xl bg-slate-900">
        <span className="block h-8 w-24 rounded bg-slate-800" />
        <span className="block h-3 w-32 rounded bg-slate-800" />
      </span>
      <TaskListSkeleton rows={rows} />
    </div>
  );
}

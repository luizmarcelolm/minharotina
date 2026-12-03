/** Marca de tarefa concluída, igual na tela do filho e na do admin: um check verde, sem bolinha, com a hora ao lado. */
export function DoneStamp({ time }: { time?: string }) {
  return (
    <span
      role="img"
      aria-label={time ? `Concluída às ${time}` : "Concluída"}
      className="flex shrink-0 items-center gap-1.5 text-green-400"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4.5 12.75l4.5 4.5 10.5-11" />
      </svg>
      {time && (
        <span aria-hidden="true" className="text-sm font-semibold tabular-nums">
          {time}
        </span>
      )}
    </span>
  );
}

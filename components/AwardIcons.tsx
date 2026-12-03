import { useId } from "react";

type Kind = "star" | "medal" | "trophy";

/**
 * Estrela, medalha e taça em SVG. Dourado só aqui: nas telas o amarelo continua sendo "pendente".
 * `locked` mostra o espaço ainda não conquistado, apagado.
 */
export function AwardIcon({ kind, className = "size-10", locked = false }: { kind: Kind; className?: string; locked?: boolean }) {
  const id = useId();
  const gold = `url(#${id}-gold)`;
  const fill = locked ? "#1e293b" : gold;
  const stroke = locked ? "#475569" : "#a16207";
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fef08a" />
          <stop offset="0.55" stopColor="#facc15" />
          <stop offset="1" stopColor="#ca8a04" />
        </linearGradient>
      </defs>
      {kind === "star" && (
        <path
          d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.2"
        />
      )}
      {kind === "medal" && (
        <>
          <path d="M7.5 2l4 7.5M16.5 2l-4 7.5" stroke={locked ? "#475569" : "#2563eb"} strokeWidth="3" />
          <circle cx="12" cy="15" r="6.5" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <path
            d="M12 11.4l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.3-2.3 1.3.5-2.5-1.8-1.7 2.5-.3z"
            fill={locked ? "#334155" : "#fffbeb"}
            stroke={locked ? "none" : stroke}
            strokeWidth="0.6"
          />
        </>
      )}
      {kind === "trophy" && (
        <>
          <path d="M7 3h10v6.2a5 5 0 01-10 0z" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <path d="M7 5H4v1.6A3.4 3.4 0 007.4 10M17 5h3v1.6A3.4 3.4 0 0116.6 10" stroke={stroke} strokeWidth="1.6" />
          <path d="M12 14.2V18" stroke={stroke} strokeWidth="1.8" />
          <path d="M8.5 21h7l-.8-3h-5.4z" fill={fill} stroke={stroke} strokeWidth="1.2" />
        </>
      )}
    </svg>
  );
}

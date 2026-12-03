"use client";

import { useLinkStatus } from "next/link";

/** Dentro de um <Link>: pisca enquanto a tela de destino carrega, para o toque responder na hora. */
export function PendingLabel({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "animate-pulse opacity-70" : ""}>{children}</span>;
}

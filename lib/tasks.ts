export type CheckStatus = "pending" | "done";

/**
 * O que fazer com a marcação de hoje depois de criar ou editar a tarefa.
 * - Tarefa que roda hoje e está ativa precisa ter marcação.
 * - Tarefa que deixou de rodar hoje perde a marcação pendente.
 * - O que já está feito continua feito. Dias anteriores nunca entram aqui.
 */
export function planTodaySync(input: {
  runsToday: boolean;
  active: boolean;
  existing: CheckStatus | null;
}): "insert" | "delete" | "keep" {
  const shouldExist = input.runsToday && input.active;
  if (shouldExist) return input.existing ? "keep" : "insert";
  return input.existing === "pending" ? "delete" : "keep";
}

/** Escolhe o filho da tela: o pedido, se for permitido; senão o primeiro. */
export function pickChild<T extends { id: string }>(children: T[], requestedId?: string | null): T | null {
  return children.find((child) => child.id === requestedId) ?? children[0] ?? null;
}

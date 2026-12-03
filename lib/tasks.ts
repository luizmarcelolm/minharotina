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

export type DayItem = {
  checkId: string;
  taskId: string;
  name: string;
  description: string;
  status: CheckStatus;
  /** Hora em que foi concluída ("14:32"); só existe quando a tarefa está feita. */
  doneTime?: string;
};

/** Feitas sobre o total do dia. Dia sem tarefa nunca é "concluído". */
export function summarizeDay(items: { status: CheckStatus }[]) {
  const done = items.filter((item) => item.status === "done").length;
  return { done, total: items.length, allDone: items.length > 0 && done === items.length };
}

/** O filho só marca o dia de hoje; o que ficou aberto antes não pode mais ser marcado. */
export function canMarkDate(checkDate: string, today: string): boolean {
  return checkDate === today;
}

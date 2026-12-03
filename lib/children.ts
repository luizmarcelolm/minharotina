import { fromMask } from "./week";

/**
 * E-mail provisório de um filho que ainda não tem conta. O domínio `.invalid` é reservado
 * e nunca existe de verdade, então ninguém consegue entrar com ele (e não há senha).
 */
export function placeholderEmail(childId: string): string {
  return `filho-${childId}@sem-conta.minharotina.invalid`;
}

export function isPlaceholderEmail(email: string): boolean {
  return email.endsWith("@sem-conta.minharotina.invalid");
}

type TaskLike = { name: string; description: string; days: number; position: number; active: boolean };

/** O que se copia de cada tarefa ao duplicar um filho: tudo, menos identidade e datas. */
export function tasksToCopy<T extends TaskLike>(tasks: T[]): TaskLike[] {
  return [...tasks]
    .sort((a, b) => a.position - b.position)
    .map(({ name, description, days, position, active }) => ({ name, description, days, position, active }));
}

/** Texto curto dos dias, para listas (por exemplo "Seg · Qua"). */
export function describeDays(mask: number, labels: readonly string[]): string {
  return fromMask(mask).map((day) => labels[day]).join(" · ");
}

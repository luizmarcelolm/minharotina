import { asc, eq } from "drizzle-orm";
import { canDeleteUser, type Actor, type Role } from "../lib/permissions";
import { db, schema } from "./db";

const { user } = schema;

export type ManagedUser = { id: string; name: string; email: string; role: Role; dependents: number };

/** Contas que o ator pode excluir: superadmin todas (menos a dele); admin só os que convidou. */
export async function listDeletableUsers(actor: Actor): Promise<ManagedUser[]> {
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, createdBy: user.createdBy })
    .from(user)
    .orderBy(asc(user.name));
  const dependents = new Map<string, number>();
  for (const row of rows) {
    if (row.createdBy) dependents.set(row.createdBy, (dependents.get(row.createdBy) ?? 0) + 1);
  }
  return rows
    .filter((row) => canDeleteUser(actor, row))
    .map(({ id, name, email, role }) => ({ id, name, email, role, dependents: dependents.get(id) ?? 0 }));
}

/**
 * Apaga a conta e tudo que é dela (sessões, foto, tarefas, marcações e convites) pelas
 * chaves em cascata. Quem foi convidado por ela passa para quem está excluindo, para
 * ninguém ficar sem responsável nem perder dados. Tudo numa transação só.
 * A regra é conferida no servidor, com o dado do banco.
 */
export async function deleteUser(actor: Actor, targetId: string): Promise<boolean> {
  const [target] = await db
    .select({ id: user.id, role: user.role, createdBy: user.createdBy })
    .from(user)
    .where(eq(user.id, targetId))
    .limit(1);
  if (!target || !canDeleteUser(actor, target)) return false;
  await db.batch([
    db.update(user).set({ createdBy: actor.id }).where(eq(user.createdBy, target.id)),
    db.delete(user).where(eq(user.id, target.id)),
  ]);
  return true;
}

import { asc, eq } from "drizzle-orm";
import { canDeleteUser, type Actor } from "../lib/permissions";
import { db, schema } from "./db";

const { user } = schema;

export type ManagedUser = { id: string; name: string; email: string };

/** Usuários que o ator pode excluir: superadmin todos; admin só os que convidou. */
export async function listDeletableUsers(actor: Actor): Promise<ManagedUser[]> {
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, createdBy: user.createdBy })
    .from(user)
    .where(eq(user.role, "user"))
    .orderBy(asc(user.name));
  return rows
    .filter((row) => canDeleteUser(actor, row))
    .map(({ id, name, email }) => ({ id, name, email }));
}

/**
 * Apaga a conta e tudo que é dela (sessões, foto, tarefas e marcações) pelas
 * chaves em cascata. A regra é conferida no servidor, com o dado do banco.
 */
export async function deleteUser(actor: Actor, targetId: string): Promise<boolean> {
  const [target] = await db
    .select({ id: user.id, role: user.role, createdBy: user.createdBy })
    .from(user)
    .where(eq(user.id, targetId))
    .limit(1);
  if (!target || !canDeleteUser(actor, target)) return false;
  await db.delete(user).where(eq(user.id, target.id));
  return true;
}

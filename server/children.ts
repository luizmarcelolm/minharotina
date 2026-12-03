import { eq } from "drizzle-orm";
import { placeholderEmail, tasksToCopy } from "../lib/children";
import type { Actor } from "../lib/permissions";
import { db, schema } from "./db";
import { canManageChild, listTasks, syncToday } from "./tasks";

const { user, task } = schema;

/**
 * Cria o filho (só o nome) para receber tarefas antes de ele ter conta.
 * Admin: o filho entra na família do admin. Superadmin: fica sem família (só ele vê).
 */
export async function createChild(actor: Actor, name: string, rankingVisible = true): Promise<string | null> {
  if (actor.role === "admin" && !actor.groupId) return null;
  if (actor.role !== "admin" && actor.role !== "superadmin") return null;
  const id = crypto.randomUUID();
  await db.insert(user).values({
    id,
    name,
    email: placeholderEmail(id),
    role: "user",
    status: "active",
    createdBy: actor.id,
    groupId: actor.role === "admin" ? actor.groupId : null,
    pending: true,
    rankingVisible,
  });
  return id;
}

/**
 * Duplica o filho: cria outro filho (sem conta) com cópias de todas as tarefas.
 * As cópias são independentes: mudar uma não muda a outra.
 */
export async function duplicateChild(actor: Actor, sourceId: string, newName: string): Promise<string | null> {
  if (!(await canManageChild(actor, sourceId))) return null;
  const [source] = await db
    .select({ groupId: user.groupId })
    .from(user)
    .where(eq(user.id, sourceId))
    .limit(1);
  if (!source) return null;

  const newId = crypto.randomUUID();
  await db.insert(user).values({
    id: newId,
    name: newName,
    email: placeholderEmail(newId),
    role: "user",
    status: "active",
    createdBy: actor.id,
    groupId: source.groupId,
    pending: true,
  });

  const copies = tasksToCopy(await listTasks(sourceId));
  if (copies.length > 0) {
    const created = await db
      .insert(task)
      .values(copies.map((copy) => ({ ...copy, userId: newId })))
      .returning();
    for (const row of created) await syncToday(row);
  }
  return newId;
}

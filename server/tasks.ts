import { and, asc, eq, inArray, max, or } from "drizzle-orm";
import { canManageTasks, type Actor } from "../lib/permissions";
import { dateInSaoPaulo, runsOn, toMask } from "../lib/week";
import { planTodaySync, type CheckStatus } from "../lib/tasks";
import type { TaskInput } from "../lib/schemas";
import { db, schema } from "./db";

const { user, task, taskCheck } = schema;

export type TaskRow = typeof task.$inferSelect;
export type Child = { id: string; name: string; pending: boolean; groupId: string | null; rankingVisible: boolean };

/**
 * Filhos que o ator pode ver: superadmin todos; admin os da sua família.
 * Por padrão inclui os que ainda não têm conta (`pending`); `onlyWithAccount` tira esses.
 */
export async function listChildren(actor: Actor, options: { onlyWithAccount?: boolean } = {}): Promise<Child[]> {
  if (actor.role === "admin" && !actor.groupId) return [];
  const scope =
    actor.role === "superadmin"
      ? eq(user.role, "user")
      : and(
          eq(user.role, "user"),
          eq(user.groupId, actor.groupId ?? ""),
          // Admin que entrou por convite com lista: só os escolhidos e os que ele mesmo criou.
          actor.accessIds
            ? or(eq(user.createdBy, actor.id), actor.accessIds.length ? inArray(user.id, actor.accessIds) : undefined)
            : undefined,
        );
  const where = options.onlyWithAccount ? and(scope, eq(user.pending, false)) : scope;
  return db
    .select({ id: user.id, name: user.name, pending: user.pending, groupId: user.groupId, rankingVisible: user.rankingVisible })
    .from(user).where(where).orderBy(asc(user.name));
}

export async function listTasks(childId: string): Promise<TaskRow[]> {
  return db.select().from(task).where(eq(task.userId, childId)).orderBy(asc(task.position), asc(task.createdAt));
}

async function targetOf(childId: string) {
  const [row] = await db
    .select({ id: user.id, role: user.role, createdBy: user.createdBy, groupId: user.groupId, pending: user.pending })
    .from(user)
    .where(eq(user.id, childId))
    .limit(1);
  return row ?? null;
}

/** Confere no banco se o ator pode mexer nas tarefas deste filho. */
export async function canManageChild(actor: Actor, childId: string): Promise<boolean> {
  const target = await targetOf(childId);
  return !!target && canManageTasks(actor, target);
}

/** O filho (sem conta ainda) que o ator pode ligar a um convite, ou null. */
export async function pendingChildFor(actor: Actor, childId: string): Promise<Child | null> {
  const target = await targetOf(childId);
  if (!target || !target.pending || !canManageTasks(actor, target)) return null;
  const [row] = await db
    .select({ id: user.id, name: user.name, groupId: user.groupId, rankingVisible: user.rankingVisible })
    .from(user)
    .where(eq(user.id, childId))
    .limit(1);
  return row ? { ...row, pending: true } : null;
}

/** Ajusta só a marcação de hoje. Dias anteriores nunca são tocados. */
export async function syncToday(taskRow: TaskRow, today = dateInSaoPaulo(new Date())) {
  const [existing] = await db
    .select({ id: taskCheck.id, status: taskCheck.status })
    .from(taskCheck)
    .where(and(eq(taskCheck.taskId, taskRow.id), eq(taskCheck.date, today)))
    .limit(1);
  const plan = planTodaySync({
    runsToday: runsOn(taskRow.days, today),
    active: taskRow.active,
    existing: (existing?.status as CheckStatus | undefined) ?? null,
  });
  if (plan === "insert") {
    await db
      .insert(taskCheck)
      .values({ taskId: taskRow.id, userId: taskRow.userId, date: today })
      .onConflictDoNothing();
  } else if (plan === "delete" && existing) {
    await db.delete(taskCheck).where(eq(taskCheck.id, existing.id));
  }
}

export async function createTask(actor: Actor, childId: string, input: TaskInput): Promise<boolean> {
  if (!(await canManageChild(actor, childId))) return false;
  const [last] = await db.select({ n: max(task.position) }).from(task).where(eq(task.userId, childId));
  const [created] = await db
    .insert(task)
    .values({
      userId: childId,
      name: input.name,
      description: input.description,
      days: toMask(input.days),
      position: (last?.n ?? 0) + 1,
    })
    .returning();
  await syncToday(created);
  return true;
}

async function findManageable(actor: Actor, taskId: string): Promise<TaskRow | null> {
  const [row] = await db.select().from(task).where(eq(task.id, taskId)).limit(1);
  if (!row || !(await canManageChild(actor, row.userId))) return null;
  return row;
}

export async function updateTask(actor: Actor, taskId: string, input: TaskInput): Promise<boolean> {
  const current = await findManageable(actor, taskId);
  if (!current) return false;
  const [updated] = await db
    .update(task)
    .set({ name: input.name, description: input.description, days: toMask(input.days) })
    .where(eq(task.id, current.id))
    .returning();
  await syncToday(updated);
  return true;
}

export async function setTaskActive(actor: Actor, taskId: string, active: boolean): Promise<boolean> {
  const current = await findManageable(actor, taskId);
  if (!current) return false;
  const [updated] = await db.update(task).set({ active }).where(eq(task.id, current.id)).returning();
  await syncToday(updated);
  return true;
}

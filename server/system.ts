import { and, count, desc, eq, max } from "drizzle-orm";
import { canBlock, type Actor } from "../lib/permissions";
import { db, schema } from "./db";

const { user, errorLog, invite } = schema;

export async function systemStats() {
  const [accounts] = await db.select({ n: count() }).from(user).where(and(eq(user.status, "active"), eq(user.pending, false)));
  const [openErrors] = await db.select({ n: count() }).from(errorLog).where(eq(errorLog.resolved, false));
  const [lastUser] = await db.select({ at: max(user.updatedAt) }).from(user);
  const [lastInvite] = await db.select({ at: max(invite.createdAt) }).from(invite);
  const times = [lastUser?.at, lastInvite?.at].filter((d): d is Date => d instanceof Date);
  const lastWrite = times.length ? new Date(Math.max(...times.map((d) => d.getTime()))) : null;
  return { activeAccounts: accounts?.n ?? 0, openErrors: openErrors?.n ?? 0, lastWrite };
}

export async function listAdmins() {
  return db
    .select({ id: user.id, name: user.name, email: user.email, status: user.status })
    .from(user)
    .where(eq(user.role, "admin"))
    .orderBy(desc(user.createdAt));
}

/** Bloqueia ou desbloqueia um admin. Bloquear encerra as sessões abertas dele. */
export async function setAdminBlocked(actor: Actor, targetId: string, blocked: boolean): Promise<boolean> {
  const [target] = await db
    .select({ id: user.id, role: user.role, createdBy: user.createdBy })
    .from(user)
    .where(and(eq(user.id, targetId)))
    .limit(1);
  if (!target || !canBlock(actor, target)) return false;
  await db
    .update(user)
    .set({ status: blocked ? "blocked" : "active" })
    .where(eq(user.id, targetId));
  if (blocked) await db.delete(schema.session).where(eq(schema.session.userId, targetId));
  return true;
}

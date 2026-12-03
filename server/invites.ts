import { and, desc, eq, gt, isNull } from "drizzle-orm";
import {
  hashToken,
  inviteExpiry,
  inviteState,
  isValidTokenFormat,
  newToken,
  type InviteState,
} from "../lib/invite";
import { canInviteRole, type Actor, type InviteRole } from "../lib/permissions";
import { db, schema } from "./db";
import { listChildren, pendingChildFor } from "./tasks";

const { invite, user } = schema;

export type InviteRow = typeof invite.$inferSelect;

/**
 * Cria o convite e devolve o token puro, que só existe agora. No banco fica o hash.
 * Convite de filho precisa apontar para um filho sem conta que o ator pode gerir:
 * quem abrir o link assume aquele filho, com as tarefas que ele já tem.
 */
export async function createInvite(
  actor: Actor,
  role: InviteRole,
  childId?: string,
  rankingVisible?: boolean,
  accessChildIds?: string[],
) {
  if (!canInviteRole(actor.role, role)) return null;
  let targetChild: string | null = null;
  if (role === "user") {
    if (!childId || !(await pendingChildFor(actor, childId))) return null;
    targetChild = childId;
    if (rankingVisible !== undefined) await db.update(user).set({ rankingVisible }).where(eq(user.id, childId));
  }
  // Convite de admin: só vale como filho liberado o que quem convida enxerga.
  let access: string[] | null = null;
  if (role === "admin" && accessChildIds) {
    // Superadmin só passa filhos que ainda não têm família; admin, os que ele enxerga.
    const visible = new Set(
      (await listChildren(actor)).filter((child) => actor.role !== "superadmin" || !child.groupId).map((child) => child.id),
    );
    access = accessChildIds.filter((id) => visible.has(id));
  }
  const token = newToken();
  await db.insert(invite).values({
    role,
    createdBy: actor.id,
    childId: targetChild,
    accessChildIds: access,
    expiresAt: inviteExpiry(new Date()),
    tokenHash: hashToken(token),
  });
  return { token, role };
}

/** Convites ainda abertos de quem criou. O token não volta: o link só aparece na criação. */
export async function listOpenInvites(creatorId: string) {
  return db
    .select({
      id: invite.id,
      role: invite.role,
      createdAt: invite.createdAt,
      expiresAt: invite.expiresAt,
      childName: user.name,
    })
    .from(invite)
    .leftJoin(user, eq(user.id, invite.childId))
    .where(
      and(
        eq(invite.createdBy, creatorId),
        isNull(invite.usedAt),
        isNull(invite.revokedAt),
        gt(invite.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(invite.createdAt));
}

/** Cancela só o convite do próprio criador. */
export async function revokeInvite(creatorId: string, inviteId: string) {
  await db
    .update(invite)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(invite.id, inviteId),
        eq(invite.createdBy, creatorId),
        isNull(invite.usedAt),
        isNull(invite.revokedAt),
      ),
    );
}

/** Estado do convite e, se for de um filho, o nome dele (para a tela de cadastro). */
export async function inviteInfo(token: string): Promise<{ state: InviteState | "missing"; childName: string | null }> {
  if (!isValidTokenFormat(token)) return { state: "missing", childName: null };
  const [row] = await db
    .select({ invite, childName: user.name })
    .from(invite)
    .leftJoin(user, eq(user.id, invite.childId))
    .where(eq(invite.tokenHash, hashToken(token)))
    .limit(1);
  if (!row) return { state: "missing", childName: null };
  return { state: inviteState(row.invite, new Date()), childName: row.childName };
}

/** Marca o convite como usado numa só instrução; só uma pessoa consegue. */
export async function claimInvite(token: string): Promise<InviteRow | null> {
  if (!isValidTokenFormat(token)) return null;
  const now = new Date();
  const [row] = await db
    .update(invite)
    .set({ usedAt: now })
    .where(
      and(
        eq(invite.tokenHash, hashToken(token)),
        isNull(invite.usedAt),
        isNull(invite.revokedAt),
        gt(invite.expiresAt, now),
      ),
    )
    .returning();
  return row ?? null;
}

export async function releaseInvite(inviteId: string) {
  await db.update(invite).set({ usedAt: null, usedBy: null }).where(eq(invite.id, inviteId));
}

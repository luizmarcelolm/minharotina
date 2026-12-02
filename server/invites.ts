import { and, desc, eq, gt, isNull } from "drizzle-orm";
import {
  hashToken,
  inviteExpiry,
  inviteState,
  isValidTokenFormat,
  newToken,
  type InviteState,
} from "../lib/invite";
import { canInviteRole, type InviteRole, type Role } from "../lib/permissions";
import { db, schema } from "./db";

const { invite } = schema;

export type InviteRow = typeof invite.$inferSelect;

/** Cria o convite e devolve o token puro, que só existe agora. No banco fica o hash. */
export async function createInvite(actor: { id: string; role: Role }, role: InviteRole) {
  if (!canInviteRole(actor.role, role)) return null;
  const token = newToken();
  await db.insert(invite).values({
    role,
    createdBy: actor.id,
    expiresAt: inviteExpiry(new Date()),
    tokenHash: hashToken(token),
  });
  return { token, role };
}

/** Convites ainda abertos de quem criou. O token não volta: o link só aparece na criação. */
export async function listOpenInvites(creatorId: string) {
  return db
    .select({ id: invite.id, role: invite.role, createdAt: invite.createdAt, expiresAt: invite.expiresAt })
    .from(invite)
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

export async function inviteStateByToken(token: string): Promise<InviteState | "missing"> {
  if (!isValidTokenFormat(token)) return "missing";
  const [row] = await db
    .select()
    .from(invite)
    .where(eq(invite.tokenHash, hashToken(token)))
    .limit(1);
  if (!row) return "missing";
  return inviteState(row, new Date());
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

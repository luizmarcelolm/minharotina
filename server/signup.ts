import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { membershipFor } from "../lib/groups";
import { isRole } from "../lib/permissions";
import { signupSchema } from "../lib/schemas";
import { familyChildIds, visibleChildIds } from "./access";
import { auth } from "./auth";
import { db, schema } from "./db";
import { claimInvite, releaseInvite } from "./invites";

export type SignupResult = { ok: true } | { ok: false; error: string };

/** Cria a conta a partir de um convite válido e já abre a sessão. */
export async function registerWithInvite(token: string, raw: unknown): Promise<SignupResult> {
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const { name, email, password } = parsed.data;

  const [existing] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, email))
    .limit(1);
  if (existing) return { ok: false, error: "Este e-mail já tem conta." };

  const claimed = await claimInvite(token);
  if (!claimed) return { ok: false, error: "INVALID_INVITE" };

  try {
    const passwordHash = await hashPassword(password);
    let userId: string;

    if (claimed.childId) {
      // Convite de filho: assume o filho que já existe, com as tarefas dele.
      const [child] = await db
        .select({ id: schema.user.id })
        .from(schema.user)
        .where(and(eq(schema.user.id, claimed.childId), eq(schema.user.pending, true)))
        .limit(1);
      if (!child) {
        await releaseInvite(claimed.id);
        return { ok: false, error: "INVALID_INVITE" };
      }
      userId = child.id;
      await db.batch([
        db.update(schema.user).set({ name, email, pending: false }).where(eq(schema.user.id, userId)),
        db.insert(schema.account).values({
          id: crypto.randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: passwordHash,
        }),
        db.update(schema.invite).set({ usedBy: userId }).where(eq(schema.invite.id, claimed.id)),
      ]);
    } else {
      // Convite de admin: família e "convidado por" saem de quem criou o convite.
      const [creator] = await db
        .select({ id: schema.user.id, role: schema.user.role, createdBy: schema.user.createdBy, groupId: schema.user.groupId })
        .from(schema.user)
        .where(eq(schema.user.id, claimed.createdBy))
        .limit(1);
      if (!creator || !isRole(creator.role)) {
        await releaseInvite(claimed.id);
        return { ok: false, error: "INVALID_INVITE" };
      }
      userId = crypto.randomUUID();
      const membership = membershipFor(creator, claimed.role, userId);
      // Admin que entra numa família vê só os filhos escolhidos no convite (sem escolha: os que quem convidou vê).
      let access: string[] = [];
      if (claimed.role === "admin" && membership.groupId && creator.role === "admin" && creator.groupId) {
        access = claimed.accessChildIds
          ? await familyChildIds(creator.groupId, claimed.accessChildIds)
          : await visibleChildIds(creator);
      }
      await db.batch([
        db.insert(schema.user).values({
          id: userId,
          name,
          email,
          role: claimed.role,
          status: "active",
          createdBy: membership.createdBy,
          groupId: membership.groupId,
        }),
        db.insert(schema.account).values({
          id: crypto.randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: passwordHash,
        }),
        db.update(schema.invite).set({ usedBy: userId }).where(eq(schema.invite.id, claimed.id)),
        ...(access.length ? [db.insert(schema.adminChildAccess).values(access.map((childId) => ({ adminId: userId, childId })))] : []),
      ]);
    }
  } catch (error) {
    await releaseInvite(claimed.id);
    throw error;
  }

  const { headers } = await import("next/headers");
  await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  return { ok: true };
}

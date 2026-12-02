import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { signupSchema } from "../lib/schemas";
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
    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    await db.batch([
      db.insert(schema.user).values({
        id: userId,
        name,
        email,
        role: claimed.role,
        status: "active",
        createdBy: claimed.createdBy,
      }),
      db.insert(schema.account).values({
        id: crypto.randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      }),
      db.update(schema.invite).set({ usedBy: userId }).where(eq(schema.invite.id, claimed.id)),
    ]);
  } catch (error) {
    await releaseInvite(claimed.id);
    throw error;
  }

  const { headers } = await import("next/headers");
  await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  return { ok: true };
}

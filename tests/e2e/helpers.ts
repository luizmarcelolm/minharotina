import { neon } from "@neondatabase/serverless";
import { hashPassword } from "better-auth/crypto";
import { and, eq, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../../db/schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL ausente. Rode com npm run test:e2e.");

export const db = drizzle(neon(url), { schema });
export const PASSWORD = "senha-de-teste-123";
const DOMAIN = "@minharotina.test";

export function testEmail(label: string): string {
  return `e2e-${label}-${Date.now()}${DOMAIN}`;
}

export async function createSuperadmin(email: string) {
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(schema.user).values({ id, name: "Super Teste", email, role: "superadmin" }),
    db.insert(schema.account).values({
      id: crypto.randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await hashPassword(PASSWORD),
    }),
  ]);
  return id;
}

/** Vence o convite mais recente de quem o criou (simula as 24 horas). */
export async function expireInvitesOf(creatorId: string) {
  await db
    .update(schema.invite)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(schema.invite.createdBy, creatorId));
}

/** Apaga só as contas de teste, dos filhos para os pais. */
export async function cleanup() {
  for (const role of ["user", "admin", "superadmin"] as const) {
    await db
      .delete(schema.user)
      .where(and(like(schema.user.email, `e2e-%${DOMAIN}`), eq(schema.user.role, role)));
  }
}

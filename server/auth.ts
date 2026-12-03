import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { canLogin } from "../lib/permissions";
import { db, schema } from "./db";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      rateLimit: schema.rateLimit,
    },
  }),
  // Sem o link de convite não existe conta: o cadastro aberto fica desligado.
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 8, autoSignIn: false },
  user: {
    additionalFields: {
      role: { type: "string", required: true, defaultValue: "user", input: false },
      status: { type: "string", required: true, defaultValue: "active", input: false },
      createdBy: { type: "string", required: false, input: false },
      groupId: { type: "string", required: false, input: false },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 30 },
  rateLimit: { enabled: true, storage: "database", modelName: "rateLimit" },
  databaseHooks: {
    session: {
      create: {
        // Conta bloqueada não entra, nem com a senha certa.
        before: async (newSession) => {
          const [row] = await db
            .select({ status: schema.user.status })
            .from(schema.user)
            .where(eq(schema.user.id, newSession.userId))
            .limit(1);
          if (!row || !canLogin(row.status)) {
            throw new APIError("FORBIDDEN", { message: "Conta bloqueada." });
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});

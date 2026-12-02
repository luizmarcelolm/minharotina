import { desc, eq, lt, sql } from "drizzle-orm";
import { sanitizeMessage, sanitizeRoute, sanitizeStack } from "../lib/sanitize";
import { db, schema } from "./db";

const { errorLog } = schema;
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

type LogInput = {
  source: "server" | "client";
  route: string;
  message: string;
  stack?: string | null;
  level?: "error" | "warn";
};

/** Grava o erro já limpo. Erro igual (mesma mensagem e rota) soma na mesma linha. Nunca lança. */
export async function logError(input: LogInput): Promise<void> {
  try {
    const now = new Date();
    const values = {
      source: input.source,
      level: input.level ?? "error",
      route: sanitizeRoute(input.route),
      message: sanitizeMessage(input.message),
      stack: sanitizeStack(input.stack),
      lastSeenAt: now,
    };
    await db
      .insert(errorLog)
      .values(values)
      .onConflictDoUpdate({
        target: [errorLog.route, errorLog.message],
        set: { count: sql`${errorLog.count} + 1`, lastSeenAt: now, resolved: false },
      });
  } catch {
    // O log nunca derruba a requisição.
  }
}

export async function purgeOldErrors(): Promise<void> {
  await db.delete(errorLog).where(lt(errorLog.lastSeenAt, new Date(Date.now() - RETENTION_MS)));
}

export async function listErrors(limit = 100) {
  return db.select().from(errorLog).orderBy(errorLog.resolved, desc(errorLog.lastSeenAt)).limit(limit);
}

export async function setErrorResolved(id: string, resolved: boolean) {
  await db.update(errorLog).set({ resolved }).where(eq(errorLog.id, id));
}

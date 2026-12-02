import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Falhas ao abrir a conexão: o pedido nem chegou ao banco, então repetir é seguro,
// inclusive em gravações. Erros depois do envio nunca são repetidos.
const CONNECT_ERRORS = new Set([
  "UND_ERR_CONNECT_TIMEOUT",
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
]);
const ATTEMPTS = 3;

function failedToConnect(error: unknown): boolean {
  const cause = (error as { cause?: { code?: string } } | null)?.cause;
  return typeof cause?.code === "string" && CONNECT_ERRORS.has(cause.code);
}

neonConfig.fetchFunction = async (input: RequestInfo | URL, init?: RequestInit) => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(input, init);
    } catch (error) {
      if (attempt >= ATTEMPTS || !failedToConnect(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200 * attempt));
    }
  }
};

export function connect(url: string) {
  return drizzle(neon(url), { schema });
}

export { schema };

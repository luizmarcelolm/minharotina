import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Falhas ao abrir a conexão: o pedido nem chegou ao banco, então repetir é seguro,
// inclusive em gravações.
const CONNECT_ERRORS = new Set(["UND_ERR_CONNECT_TIMEOUT", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN"]);
const ATTEMPTS = 4;
// Uma leitura simples responde em milissegundos. Se passar disso, a conexão travou:
// vale desistir e abrir outra em vez de esperar os 10 s padrão do Node.
const READ_TIMEOUT_MS = 4000;

function causeCode(error: unknown): string | undefined {
  const cause = (error as { cause?: { code?: string } } | null)?.cause;
  return typeof cause?.code === "string" ? cause.code : undefined;
}

/** Leitura pura (select): repetir não muda nada no banco, qualquer que seja a falha de rede. */
function isReadOnly(init?: RequestInit): boolean {
  if (typeof init?.body !== "string") return false;
  try {
    const { query } = JSON.parse(init.body) as { query?: unknown };
    return typeof query === "string" && /^\s*select\b/i.test(query);
  } catch {
    return false;
  }
}

function shouldRetry(error: unknown, init?: RequestInit): boolean {
  const code = causeCode(error);
  if (code && CONNECT_ERRORS.has(code)) return true;
  const networkFailure = error instanceof TypeError || (error instanceof DOMException && error.name === "TimeoutError");
  return networkFailure && isReadOnly(init);
}

neonConfig.fetchFunction = async (input: RequestInfo | URL, init?: RequestInit) => {
  for (let attempt = 1; ; attempt++) {
    try {
      const readOnly = isReadOnly(init);
      const signal = readOnly ? AbortSignal.timeout(READ_TIMEOUT_MS) : init?.signal;
      return await fetch(input, readOnly ? { ...init, signal: signal ?? undefined } : init);
    } catch (error) {
      if (attempt >= ATTEMPTS || !shouldRetry(error, init)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    }
  }
};

export function connect(url: string) {
  return drizzle(neon(url), { schema });
}

export { schema };

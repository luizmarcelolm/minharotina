import { describe, expect, it } from "vitest";
import { STACK_LIMIT, sanitizeMessage, sanitizeRoute, sanitizeStack } from "./sanitize";

describe("limpeza do log de erros", () => {
  it("remove connection string", () => {
    const m = sanitizeMessage("falhou em postgresql://user:segredo@host/db?sslmode=require agora");
    expect(m).not.toContain("segredo");
    expect(m).not.toContain("postgresql://");
  });
  it("remove e-mail", () => {
    expect(sanitizeMessage("Key (email)=(ana@exemplo.com) já existe")).not.toContain("ana@exemplo.com");
  });
  it("remove senha, token, cookie e bearer", () => {
    const m = sanitizeMessage("password=abc123 Bearer eyJhbGciOi.xyz cookie: sessao=1234; token=zzz");
    for (const s of ["abc123", "eyJhbGciOi", "sessao=1234", "zzz"]) expect(m).not.toContain(s);
  });
  it("remove texto entre aspas (texto de tarefa)", () => {
    expect(sanitizeMessage('Tarefa "Escovar os dentes" inválida')).not.toContain("Escovar");
  });
  it("remove tokens longos e a query da rota", () => {
    const t = "A".repeat(43);
    expect(sanitizeRoute(`/convite/${t}?x=1`)).toBe("/convite/[token]");
  });
  it("corta o stack em 4 KB", () => {
    expect(sanitizeStack("a ".repeat(10000))!.length).toBe(STACK_LIMIT);
    expect(sanitizeStack(undefined)).toBeNull();
  });
  it("mensagem vazia vira texto padrão", () => {
    expect(sanitizeMessage("   ")).toBe("Erro sem mensagem");
  });
});

import { describe, expect, it } from "vitest";
import { nameSchema, signupSchema, taskSchema } from "./schemas";

describe("cadastro", () => {
  const ok = { name: "  Ana ", email: " ANA@Exemplo.com ", password: "12345678" };
  it("normaliza nome e e-mail", () => {
    const r = signupSchema.parse(ok);
    expect(r.name).toBe("Ana");
    expect(r.email).toBe("ana@exemplo.com");
  });
  it("senha com menos de 8 caracteres é recusada", () => {
    expect(signupSchema.safeParse({ ...ok, password: "1234567" }).success).toBe(false);
  });
  it("e-mail inválido e nome vazio são recusados", () => {
    expect(signupSchema.safeParse({ ...ok, email: "ana" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...ok, name: "  " }).success).toBe(false);
  });
});

describe("troca de nome", () => {
  it("aceita nome normal e tira espaços", () => {
    expect(nameSchema.parse("  Ana Lima ")).toBe("Ana Lima");
  });
  it("recusa vazio e longo demais", () => {
    expect(nameSchema.safeParse("   ").success).toBe(false);
    expect(nameSchema.safeParse("a".repeat(81)).success).toBe(false);
  });
});

describe("tarefa", () => {
  const ok = { name: " Escovar os dentes ", description: " Dois minutos ", days: ["0", "2", "2"] };
  it("normaliza nome, descrição e dias", () => {
    expect(taskSchema.parse(ok)).toEqual({ name: "Escovar os dentes", description: "Dois minutos", days: [0, 2] });
  });
  it("exige nome e ao menos um dia", () => {
    expect(taskSchema.safeParse({ ...ok, name: "  " }).success).toBe(false);
    expect(taskSchema.safeParse({ ...ok, days: [] }).success).toBe(false);
  });
  it("recusa dia fora de 0 a 6 e descrição enorme", () => {
    expect(taskSchema.safeParse({ ...ok, days: [7] }).success).toBe(false);
    expect(taskSchema.safeParse({ ...ok, description: "x".repeat(1001) }).success).toBe(false);
  });
});

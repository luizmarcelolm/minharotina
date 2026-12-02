import { describe, expect, it } from "vitest";
import { signupSchema } from "./schemas";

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

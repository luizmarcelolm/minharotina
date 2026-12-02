import { describe, expect, it } from "vitest";
import { countDescendants } from "./tree";

const accounts = [
  { id: "s", createdBy: null },
  { id: "a1", createdBy: "s" },
  { id: "a2", createdBy: "s" },
  { id: "u1", createdBy: "a1" },
  { id: "u2", createdBy: "a1" },
  { id: "u3", createdBy: "a2" },
];

describe("contas que descendem de uma conta", () => {
  it("admin leva os usuários que convidou", () => {
    expect(countDescendants(accounts, "a1")).toBe(2);
    expect(countDescendants(accounts, "a2")).toBe(1);
  });
  it("superadmin leva toda a árvore", () => {
    expect(countDescendants(accounts, "s")).toBe(5);
  });
  it("usuário sem convidados não leva ninguém", () => {
    expect(countDescendants(accounts, "u1")).toBe(0);
  });
  it("não se perde em ciclo", () => {
    expect(countDescendants([{ id: "x", createdBy: "y" }, { id: "y", createdBy: "x" }], "x")).toBe(1);
  });
});

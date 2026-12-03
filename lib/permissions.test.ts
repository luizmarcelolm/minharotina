import { describe, expect, it } from "vitest";
import {
  canAccessSystem,
  canAccessTasks,
  canBlock,
  canDeleteUser,
  canManageTasks,
  canLogin,
  canViewUser,
  canInviteRole,
  navFor,
} from "./permissions";

describe("acesso", () => {
  it("conta bloqueada não entra", () => {
    expect(canLogin("active")).toBe(true);
    expect(canLogin("blocked")).toBe(false);
    expect(canLogin("qualquer")).toBe(false);
  });

  it("filho e admin não abrem Sistema; superadmin abre", () => {
    expect(canAccessSystem("user")).toBe(false);
    expect(canAccessSystem("admin")).toBe(false);
    expect(canAccessSystem("superadmin")).toBe(true);
  });

  it("filho não acessa Tarefas", () => {
    expect(canAccessTasks("user")).toBe(false);
    expect(canAccessTasks("admin")).toBe(true);
    expect(canAccessTasks("superadmin")).toBe(true);
  });
});

describe("convite por papel", () => {
  it("superadmin convida admin e usuário", () => {
    expect(canInviteRole("superadmin", "admin")).toBe(true);
    expect(canInviteRole("superadmin", "user")).toBe(true);
  });
  it("admin convida usuário e também outro admin (da mesma família)", () => {
    expect(canInviteRole("admin", "user")).toBe(true);
    expect(canInviteRole("admin", "admin")).toBe(true);
  });
  it("usuário não convida", () => {
    expect(canInviteRole("user", "user")).toBe(false);
    expect(canInviteRole("user", "admin")).toBe(false);
  });
});

describe("bloqueio", () => {
  const sa = { id: "s", role: "superadmin" as const };
  const admin = { id: "a", role: "admin" as const, createdBy: "s" };
  it("só o superadmin bloqueia, e só admin", () => {
    expect(canBlock(sa, admin)).toBe(true);
    expect(canBlock(admin, { id: "u", role: "user", createdBy: "a" })).toBe(false);
    expect(canBlock(sa, { id: "u", role: "user", createdBy: "a" })).toBe(false);
    expect(canBlock({ id: "a", role: "admin" }, admin)).toBe(false);
  });
});

describe("visibilidade", () => {
  const filho = { id: "u", role: "user" as const, createdBy: "a1", groupId: "fam1" };
  it("admin vê os filhos da sua família, inclusive os que outro admin da família convidou", () => {
    expect(canViewUser({ id: "a1", role: "admin", groupId: "fam1" }, filho)).toBe(true);
    expect(canViewUser({ id: "a1b", role: "admin", groupId: "fam1" }, filho)).toBe(true);
  });
  it("admin que entrou por convite com lista só vê os filhos da lista", () => {
    const esposa = { id: "a1b", role: "admin" as const, groupId: "fam1", accessIds: ["u"] };
    expect(canViewUser(esposa, filho)).toBe(true);
    expect(canViewUser(esposa, { ...filho, id: "outro" })).toBe(false);
    expect(canViewUser({ ...esposa, accessIds: [] }, filho)).toBe(false);
  });
  it("admin com lista vê o filho que ele mesmo criou, mesmo fora da lista", () => {
    const esposa = { id: "a1b", role: "admin" as const, groupId: "fam1", accessIds: [] };
    expect(canViewUser(esposa, { ...filho, id: "novo", createdBy: "a1b" })).toBe(true);
  });
  it("admin sem lista (fundador) vê a família toda", () => {
    expect(canViewUser({ id: "a1", role: "admin", groupId: "fam1", accessIds: null }, { ...filho, id: "qualquer" })).toBe(true);
  });
  it("lista não dá acesso a filho de outra família", () => {
    expect(canViewUser({ id: "a1b", role: "admin", groupId: "fam1", accessIds: ["u"] }, { ...filho, groupId: "fam2" })).toBe(false);
  });
  it("admin de outra família não vê o filho", () => {
    expect(canViewUser({ id: "a2", role: "admin", groupId: "fam2" }, filho)).toBe(false);
  });
  it("admin sem família não vê filho nenhum", () => {
    expect(canViewUser({ id: "a3", role: "admin", groupId: null }, { ...filho, groupId: null })).toBe(false);
    expect(canViewUser({ id: "a3", role: "admin" }, filho)).toBe(false);
  });
  it("admin não vê outro admin pela regra de filho", () => {
    expect(canViewUser({ id: "a1", role: "admin", groupId: "fam1" }, { id: "a1b", role: "admin", createdBy: "s", groupId: "fam1" })).toBe(false);
  });
  it("superadmin vê todos e filho vê só a si", () => {
    expect(canViewUser({ id: "s", role: "superadmin" }, filho)).toBe(true);
    expect(canViewUser({ id: "u", role: "user" }, filho)).toBe(true);
    expect(canViewUser({ id: "x", role: "user" }, filho)).toBe(false);
  });
});

describe("barra de baixo", () => {
  it("cada papel tem a sua", () => {
    expect(navFor("user").map((i) => i.label)).toEqual(["Tarefas", "Conquistas", "Perfil"]);
    expect(navFor("admin").map((i) => i.label)).toEqual(["Hoje", "Tarefas", "Conquistas", "Perfil"]);
    expect(navFor("superadmin").map((i) => i.label)).toEqual(["Hoje", "Tarefas", "Conquistas", "Perfil"]);
  });
});

describe("tarefas do filho", () => {
  const filho = { id: "u", role: "user" as const, createdBy: "a1", groupId: "fam1" };
  it("admin da família grava tarefa; admin de outra família não", () => {
    expect(canManageTasks({ id: "a1", role: "admin", groupId: "fam1" }, filho)).toBe(true);
    expect(canManageTasks({ id: "a1b", role: "admin", groupId: "fam1" }, filho)).toBe(true);
    expect(canManageTasks({ id: "a2", role: "admin", groupId: "fam2" }, filho)).toBe(false);
  });
  it("superadmin mexe em qualquer filho", () => {
    expect(canManageTasks({ id: "s", role: "superadmin" }, filho)).toBe(true);
  });
  it("o filho não mexe nem nas próprias tarefas", () => {
    expect(canManageTasks({ id: "u", role: "user", groupId: "fam1" }, filho)).toBe(false);
  });
  it("tarefa só existe para filho, nunca para admin", () => {
    const outroAdmin = { id: "a3", role: "admin" as const, createdBy: "s", groupId: "fam3" };
    expect(canManageTasks({ id: "s", role: "superadmin" }, outroAdmin)).toBe(false);
    expect(canManageTasks({ id: "a3", role: "admin", groupId: "fam3" }, outroAdmin)).toBe(false);
  });
});

describe("exclusão de conta", () => {
  const filho = { id: "u", role: "user" as const, createdBy: "a1" };
  const admin = { id: "a3", role: "admin" as const, createdBy: "s" };
  it("admin exclui só os usuários que convidou", () => {
    expect(canDeleteUser({ id: "a1", role: "admin" }, filho)).toBe(true);
    expect(canDeleteUser({ id: "a2", role: "admin" }, filho)).toBe(false);
  });
  it("admin não exclui outro admin nem o superadmin", () => {
    expect(canDeleteUser({ id: "a1", role: "admin" }, admin)).toBe(false);
    expect(canDeleteUser({ id: "a1", role: "admin" }, { id: "s", role: "superadmin", createdBy: null })).toBe(false);
  });
  it("superadmin exclui quem quiser: usuário, admin e outro superadmin", () => {
    const sa = { id: "s", role: "superadmin" as const };
    expect(canDeleteUser(sa, filho)).toBe(true);
    expect(canDeleteUser(sa, admin)).toBe(true);
    expect(canDeleteUser(sa, { id: "s2", role: "superadmin", createdBy: null })).toBe(true);
  });
  it("ninguém exclui a si mesmo", () => {
    expect(canDeleteUser({ id: "s", role: "superadmin" }, { id: "s", role: "superadmin", createdBy: null })).toBe(false);
    expect(canDeleteUser({ id: "a3", role: "admin" }, admin)).toBe(false);
    expect(canDeleteUser({ id: "u", role: "user" }, filho)).toBe(false);
  });
  it("o filho não exclui ninguém", () => {
    expect(canDeleteUser({ id: "x", role: "user" }, filho)).toBe(false);
  });
});

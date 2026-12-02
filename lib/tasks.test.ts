import { describe, expect, it } from "vitest";
import { pickChild, planTodaySync } from "./tasks";

describe("sincronizar o dia de hoje ao editar", () => {
  it("tarefa que passa a rodar hoje ganha marcação", () => {
    expect(planTodaySync({ runsToday: true, active: true, existing: null })).toBe("insert");
  });
  it("tarefa que já tem marcação de hoje fica como está", () => {
    expect(planTodaySync({ runsToday: true, active: true, existing: "pending" })).toBe("keep");
    expect(planTodaySync({ runsToday: true, active: true, existing: "done" })).toBe("keep");
  });
  it("tarefa que deixou de rodar hoje perde a marcação pendente", () => {
    expect(planTodaySync({ runsToday: false, active: true, existing: "pending" })).toBe("delete");
  });
  it("o que já está feito hoje continua feito, mesmo se o dia saiu da tarefa", () => {
    expect(planTodaySync({ runsToday: false, active: true, existing: "done" })).toBe("keep");
    expect(planTodaySync({ runsToday: true, active: false, existing: "done" })).toBe("keep");
  });
  it("tarefa desativada perde a pendente e não ganha nova", () => {
    expect(planTodaySync({ runsToday: true, active: false, existing: "pending" })).toBe("delete");
    expect(planTodaySync({ runsToday: true, active: false, existing: null })).toBe("keep");
  });
  it("sem marcação e sem rodar hoje, nada a fazer", () => {
    expect(planTodaySync({ runsToday: false, active: true, existing: null })).toBe("keep");
  });
});

describe("filho da tela de tarefas", () => {
  const children = [{ id: "a" }, { id: "b" }];
  it("abre no pedido quando ele é permitido", () => {
    expect(pickChild(children, "b")).toEqual({ id: "b" });
  });
  it("pedido de quem não está na lista cai no primeiro", () => {
    expect(pickChild(children, "de-outro-admin")).toEqual({ id: "a" });
    expect(pickChild(children, null)).toEqual({ id: "a" });
  });
  it("sem filhos devolve nulo", () => {
    expect(pickChild([], "a")).toBeNull();
  });
});

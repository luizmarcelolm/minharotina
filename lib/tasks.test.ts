import { describe, expect, it } from "vitest";
import { canMarkDate, pickChild, planTodaySync, summarizeDay } from "./tasks";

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

describe("resumo do dia", () => {
  it("conta feitas sobre o total", () => {
    expect(summarizeDay([{ status: "done" }, { status: "pending" }, { status: "done" }])).toEqual({
      done: 2,
      total: 3,
      allDone: false,
    });
  });
  it("completar a última tarefa conclui o dia", () => {
    expect(summarizeDay([{ status: "done" }, { status: "done" }]).allDone).toBe(true);
  });
  it("desfazer uma tarefa tira o dia de concluído", () => {
    expect(summarizeDay([{ status: "done" }, { status: "pending" }]).allDone).toBe(false);
  });
  it("dia sem tarefa não é concluído", () => {
    expect(summarizeDay([])).toEqual({ done: 0, total: 0, allDone: false });
  });
});

describe("marcar só o dia de hoje", () => {
  it("hoje pode, ontem e amanhã não", () => {
    expect(canMarkDate("2026-03-10", "2026-03-10")).toBe(true);
    expect(canMarkDate("2026-03-09", "2026-03-10")).toBe(false);
    expect(canMarkDate("2026-03-11", "2026-03-10")).toBe(false);
  });
});

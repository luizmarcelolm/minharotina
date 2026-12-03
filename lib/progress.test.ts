import { describe, expect, it } from "vitest";
import { computeProgress, itemsForDate, periodRange, type ProgressCheck, type ProgressTask } from "./progress";
import { addDays, datesBetween, monthEnd, monthStart, toMask, weekStart } from "./week";

// 2026-03-11 é quarta-feira.
const TODAY = "2026-03-11";

const todos = toMask([0, 1, 2, 3, 4, 5, 6]);
const task = (over: Partial<ProgressTask> & { id: string }): ProgressTask => ({
  name: over.id,
  days: todos,
  active: true,
  position: 1,
  createdDate: "2026-01-01",
  ...over,
});

describe("datas e períodos", () => {
  it("semana de segunda a domingo", () => {
    expect(weekStart("2026-03-11")).toBe("2026-03-09");
    expect(weekStart("2026-03-15")).toBe("2026-03-09");
    expect(weekStart("2026-03-09")).toBe("2026-03-09");
  });
  it("mês inteiro, inclusive fevereiro bissexto", () => {
    expect(monthStart("2026-03-11")).toBe("2026-03-01");
    expect(monthEnd("2026-03-11")).toBe("2026-03-31");
    expect(monthEnd("2028-02-10")).toBe("2028-02-29");
    expect(monthEnd("2026-02-10")).toBe("2026-02-28");
  });
  it("soma dias atravessando o mês", () => {
    expect(addDays("2026-03-31", 1)).toBe("2026-04-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(datesBetween("2026-03-09", "2026-03-11")).toEqual(["2026-03-09", "2026-03-10", "2026-03-11"]);
  });
  it("intervalo de cada período", () => {
    expect(periodRange("dia", TODAY)).toEqual({ from: TODAY, to: TODAY });
    expect(periodRange("semana", TODAY)).toEqual({ from: "2026-03-09", to: "2026-03-15" });
    expect(periodRange("mes", TODAY)).toEqual({ from: "2026-03-01", to: "2026-03-31" });
  });
});

describe("tarefas do dia", () => {
  it("marcação gravada vale como está", () => {
    const checks: ProgressCheck[] = [{ taskId: "a", date: TODAY, status: "done" }];
    expect(itemsForDate(TODAY, [task({ id: "a" })], checks)).toEqual([{ taskId: "a", name: "a", status: "done" }]);
  });
  it("mostra a hora de conclusão em São Paulo, só em tarefa feita", () => {
    const doneAt = new Date("2026-03-05T17:32:00Z"); // 14:32 em São Paulo
    const [done] = itemsForDate("2026-03-05", [task({ id: "a" })], [{ taskId: "a", date: "2026-03-05", status: "done", doneAt }]);
    expect(done.doneTime).toBe("14:32");
    const [pending] = itemsForDate("2026-03-05", [task({ id: "a" })], [{ taskId: "a", date: "2026-03-05", status: "pending", doneAt }]);
    expect(pending.doneTime).toBeUndefined();
  });

  it("dia sem marcação conta como não feita se a tarefa já existia e roda naquele dia", () => {
    expect(itemsForDate("2026-03-05", [task({ id: "a" })], [])).toEqual([{ taskId: "a", name: "a", status: "pending" }]);
  });
  it("tarefa criada depois do dia não entra", () => {
    expect(itemsForDate("2026-03-05", [task({ id: "a", createdDate: "2026-03-06" })], [])).toEqual([]);
  });
  it("tarefa que não roda naquele dia da semana não entra", () => {
    const soSegunda = task({ id: "a", days: toMask([0]) });
    expect(itemsForDate("2026-03-10", [soSegunda], [])).toEqual([]); // terça
    expect(itemsForDate("2026-03-09", [soSegunda], [])).toHaveLength(1); // segunda
  });
  it("tarefa desativada sem marcação não entra; com marcação feita continua contando", () => {
    const off = task({ id: "a", active: false });
    expect(itemsForDate("2026-03-05", [off], [])).toEqual([]);
    expect(itemsForDate("2026-03-05", [off], [{ taskId: "a", date: "2026-03-05", status: "done" }])).toHaveLength(1);
  });
});

describe("feitas sobre o total", () => {
  const tasks = [task({ id: "a", position: 1 }), task({ id: "b", position: 2 })];

  it("dia: feitas sobre o total de hoje", () => {
    const checks: ProgressCheck[] = [
      { taskId: "a", date: TODAY, status: "done" },
      { taskId: "b", date: TODAY, status: "pending" },
    ];
    const r = computeProgress({ tasks, checks, ...periodRange("dia", TODAY), today: TODAY });
    expect([r.done, r.total]).toEqual([1, 2]);
  });

  it("semana: soma de segunda até hoje; dias seguintes ficam de fora", () => {
    const checks: ProgressCheck[] = [
      { taskId: "a", date: "2026-03-09", status: "done" },
      { taskId: "b", date: "2026-03-09", status: "done" },
      { taskId: "a", date: "2026-03-10", status: "done" },
    ];
    const r = computeProgress({ tasks, checks, ...periodRange("semana", TODAY), today: TODAY });
    expect(r.days).toHaveLength(7);
    expect(r.days.filter((d) => d.future)).toHaveLength(4); // qui, sex, sáb, dom
    expect([r.done, r.total]).toEqual([3, 6]); // seg, ter, qua x 2 tarefas
  });

  it("mês: só até hoje, sem contar os dias que ainda não chegaram", () => {
    const r = computeProgress({ tasks, checks: [], ...periodRange("mes", TODAY), today: TODAY });
    expect(r.days).toHaveLength(31);
    expect([r.done, r.total]).toEqual([0, 22]); // dias 1 a 11, 2 tarefas
  });

  it("tarefa de ontem aberta conta como não feita", () => {
    const checks: ProgressCheck[] = [{ taskId: "a", date: "2026-03-10", status: "pending" }];
    const r = computeProgress({ tasks: [tasks[0]], checks, from: "2026-03-10", to: "2026-03-10", today: TODAY });
    expect([r.done, r.total]).toEqual([0, 1]);
  });

  it("mudar os dias da tarefa não apaga o que já foi marcado", () => {
    // A tarefa agora roda só na segunda, mas terça tem marcação feita: continua contando.
    const soSegunda = task({ id: "a", days: toMask([0]) });
    const checks: ProgressCheck[] = [{ taskId: "a", date: "2026-03-10", status: "done" }];
    const r = computeProgress({ tasks: [soSegunda], checks, from: "2026-03-10", to: "2026-03-10", today: TODAY });
    expect([r.done, r.total]).toEqual([1, 1]);
  });

  it("sem tarefas, zero sobre zero", () => {
    const r = computeProgress({ tasks: [], checks: [], ...periodRange("mes", TODAY), today: TODAY });
    expect([r.done, r.total]).toEqual([0, 0]);
  });
});

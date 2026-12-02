import { describe, expect, it } from "vitest";
import { dateInSaoPaulo, fromMask, runsOn, tasksForDate, toMask, weekdayOf } from "./week";

describe("dia da semana", () => {
  it("semana vai de segunda a domingo", () => {
    expect(weekdayOf("2026-03-09")).toBe(0); // segunda
    expect(weekdayOf("2026-03-13")).toBe(4); // sexta
    expect(weekdayOf("2026-03-14")).toBe(5); // sábado
    expect(weekdayOf("2026-03-15")).toBe(6); // domingo
  });
});

describe("fuso America/Sao_Paulo", () => {
  it("à meia-noite de São Paulo o dia vira", () => {
    expect(dateInSaoPaulo(new Date("2026-03-10T02:59:59Z"))).toBe("2026-03-09");
    expect(dateInSaoPaulo(new Date("2026-03-10T03:00:00Z"))).toBe("2026-03-10");
  });
});

describe("dias da tarefa", () => {
  it("guarda e recupera os sete dias", () => {
    expect(fromMask(toMask([0, 2, 6]))).toEqual([0, 2, 6]);
    expect(fromMask(toMask([]))).toEqual([]);
    expect(toMask([0, 1, 2, 3, 4, 5, 6])).toBe(127);
  });
  it("repete só nos dias marcados", () => {
    const segQuaSex = toMask([0, 2, 4]);
    expect(runsOn(segQuaSex, "2026-03-09")).toBe(true); // seg
    expect(runsOn(segQuaSex, "2026-03-10")).toBe(false); // ter
    expect(runsOn(segQuaSex, "2026-03-11")).toBe(true); // qua
    expect(runsOn(segQuaSex, "2026-03-15")).toBe(false); // dom
  });
});

describe("lista do dia", () => {
  const tasks = [
    { name: "C", days: toMask([1]), active: true, position: 3 },
    { name: "A", days: toMask([0, 1]), active: true, position: 1 },
    { name: "B", days: toMask([0]), active: true, position: 2 },
    { name: "Inativa", days: toMask([1]), active: false, position: 4 },
  ];
  it("o dia da semana certo entra na lista, na ordem", () => {
    expect(tasksForDate(tasks, "2026-03-10").map((t) => t.name)).toEqual(["A", "C"]); // terça
    expect(tasksForDate(tasks, "2026-03-09").map((t) => t.name)).toEqual(["A", "B"]); // segunda
  });
  it("dia sem tarefa devolve lista vazia", () => {
    expect(tasksForDate(tasks, "2026-03-14")).toEqual([]); // sábado
  });
  it("tarefa desativada não entra", () => {
    expect(tasksForDate(tasks, "2026-03-10").some((t) => t.name === "Inativa")).toBe(false);
  });
});

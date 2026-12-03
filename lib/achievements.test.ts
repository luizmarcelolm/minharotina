import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS_START,
  dayKind,
  evaluateMonth,
  evaluatePeriod,
  evaluateWeek,
  todayEarnsStar,
  type AchievementInput,
} from "./achievements";
import type { ProgressCheck, ProgressTask } from "./progress";

// ACHIEVEMENTS_START (2026-12-07) é uma segunda-feira.
const WEEK = "2026-12-07";
const task = (over: Partial<ProgressTask> = {}): ProgressTask => ({
  id: "t",
  name: "Tarefa",
  days: 0b1111111,
  active: true,
  position: 1,
  createdDate: "2026-01-01",
  ...over,
});
const input = (over: Partial<AchievementInput> = {}): AchievementInput => ({
  today: "2026-12-20",
  tasks: [task()],
  checks: [],
  stars: new Set(),
  excused: new Set(),
  ...over,
});
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10));

describe("dayKind", () => {
  const base = { today: "2026-12-10", hasTasks: true, star: false, excused: false };
  it("antes do início não conta", () => expect(dayKind({ ...base, date: "2026-12-06" })).toBe("none"));
  it("sem tarefa não conta", () => expect(dayKind({ ...base, date: "2026-12-08", hasTasks: false })).toBe("none"));
  it("estrela vale mesmo em dia abonado", () => expect(dayKind({ ...base, date: "2026-12-08", star: true, excused: true })).toBe("star"));
  it("abonado não é falha", () => expect(dayKind({ ...base, date: "2026-12-08", excused: true })).toBe("excused"));
  it("passou sem estrela é falha", () => expect(dayKind({ ...base, date: "2026-12-08" })).toBe("failed"));
  it("hoje está aberto e o futuro espera", () => {
    expect(dayKind({ ...base, date: "2026-12-10" })).toBe("open");
    expect(dayKind({ ...base, date: "2026-12-11" })).toBe("future");
  });
});

describe("medalha (semana)", () => {
  it("todos os dias com estrela dá medalha", () => {
    expect(evaluateWeek(WEEK, input({ stars: new Set(days(WEEK, 7)) })).earned).toBe(true);
  });
  it("um dia sem estrela tira a medalha", () => {
    expect(evaluateWeek(WEEK, input({ stars: new Set(days(WEEK, 7).slice(1)) })).earned).toBe(false);
  });
  it("dia abonado não tira a medalha", () => {
    const [skipped, ...rest] = days(WEEK, 7);
    expect(evaluateWeek(WEEK, input({ stars: new Set(rest), excused: new Set([skipped]) })).earned).toBe(true);
  });
  it("semana ainda em andamento não dá medalha", () => {
    expect(evaluateWeek(WEEK, input({ today: "2026-12-09", stars: new Set(days(WEEK, 3)) })).earned).toBe(false);
  });
  it("só conta os dias em que a tarefa roda", () => {
    const segQuaSex = task({ days: 0b0010101 });
    const stars = new Set(["2026-12-07", "2026-12-09", "2026-12-11"]);
    expect(evaluateWeek(WEEK, input({ tasks: [segQuaSex], stars })).earned).toBe(true);
  });
  it("semana com poucos dias de tarefa vale: segue os dias escolhidos pelos pais", () => {
    const soSegTer = task({ days: 0b0000011 });
    expect(evaluateWeek(WEEK, input({ tasks: [soSegTer], stars: new Set(["2026-12-07", "2026-12-08"]) })).earned).toBe(true);
  });
  it("semana sem nenhuma tarefa não dá medalha", () => {
    expect(evaluateWeek(WEEK, input({ tasks: [] })).earned).toBe(false);
  });
  it("semana toda abonada não dá medalha", () => {
    expect(evaluateWeek(WEEK, input({ excused: new Set(days(WEEK, 7)) })).earned).toBe(false);
  });
});

describe("taça (mês)", () => {
  const month = days("2026-12-07", 25); // 7 a 31 de dezembro
  it("todos os dias com estrela dá taça", () => {
    expect(evaluateMonth("2026-12", input({ today: "2027-01-02", stars: new Set(month) })).earned).toBe(true);
  });
  it("uma falha em qualquer dia tira a taça", () => {
    expect(evaluateMonth("2026-12", input({ today: "2027-01-02", stars: new Set(month.filter((d) => d !== "2026-12-15")) })).earned).toBe(false);
  });
  it("com o dia abonado a taça volta", () => {
    const stars = new Set(month.filter((d) => d !== "2026-12-15"));
    expect(evaluateMonth("2026-12", input({ today: "2027-01-02", stars, excused: new Set(["2026-12-15"]) })).earned).toBe(true);
  });
  it("dias antes do início não contam", () => {
    expect(ACHIEVEMENTS_START).toBe("2026-12-07");
    expect(evaluateMonth("2026-12", input({ today: "2027-01-02", stars: new Set(month) })).failed).toBe(0);
  });
});

describe("evaluatePeriod", () => {
  it("conta estrelas, abonos, falhas e o que falta", () => {
    expect(evaluatePeriod(["star", "excused", "open", "future", "none"])).toEqual({
      earned: false,
      stars: 1,
      excused: 1,
      failed: 0,
      remaining: 2,
    });
  });
});

describe("estrela de hoje", () => {
  const checks = (...status: ("done" | "pending")[]): ProgressCheck[] =>
    status.map((s, i) => ({ taskId: `t${i}`, date: "2026-12-10", status: s }));
  const tasks = [task({ id: "t0" }), task({ id: "t1", position: 2 })];
  it("todas feitas", () => expect(todayEarnsStar("2026-12-10", tasks, checks("done", "done"))).toBe(true));
  it("uma pendente", () => expect(todayEarnsStar("2026-12-10", tasks, checks("done", "pending"))).toBe(false));
  it("sem tarefa não ganha", () => expect(todayEarnsStar("2026-12-10", [], [])).toBe(false));
});

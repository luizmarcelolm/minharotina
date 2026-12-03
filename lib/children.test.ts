import { describe, expect, it } from "vitest";
import { describeDays, isPlaceholderEmail, placeholderEmail, tasksToCopy } from "./children";
import { DAY_LABELS, toMask } from "./week";

describe("e-mail provisório do filho sem conta", () => {
  it("é reconhecido e não é um e-mail de verdade", () => {
    const email = placeholderEmail("abc-123");
    expect(isPlaceholderEmail(email)).toBe(true);
    expect(email.endsWith(".invalid")).toBe(true);
    expect(isPlaceholderEmail("ana@exemplo.com")).toBe(false);
  });
  it("é diferente para cada filho", () => {
    expect(placeholderEmail("a")).not.toBe(placeholderEmail("b"));
  });
});

describe("duplicar tarefas", () => {
  const original = [
    { id: "t2", userId: "u1", createdAt: new Date(), name: "Cama", description: "", days: toMask([0, 1]), position: 2, active: false },
    { id: "t1", userId: "u1", createdAt: new Date(), name: "Dentes", description: "2 min", days: toMask([0, 2, 4]), position: 1, active: true },
  ];
  it("copia nome, descrição, dias, ordem e se está ativa, na ordem original", () => {
    expect(tasksToCopy(original)).toEqual([
      { name: "Dentes", description: "2 min", days: toMask([0, 2, 4]), position: 1, active: true },
      { name: "Cama", description: "", days: toMask([0, 1]), position: 2, active: false },
    ]);
  });
  it("não leva identidade nem dono do original", () => {
    for (const copy of tasksToCopy(original)) {
      expect(copy).not.toHaveProperty("id");
      expect(copy).not.toHaveProperty("userId");
      expect(copy).not.toHaveProperty("createdAt");
    }
  });
  it("não altera a lista original", () => {
    tasksToCopy(original);
    expect(original.map((t) => t.id)).toEqual(["t2", "t1"]);
  });
});

describe("texto dos dias", () => {
  it("junta os dias marcados", () => {
    expect(describeDays(toMask([0, 2]), DAY_LABELS)).toBe("Seg · Qua");
  });
});

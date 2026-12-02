import { describe, expect, it } from "vitest";
import { CONFETTI_COLORS, createParticles, stepParticles } from "./confetti";

const fixed = () => 0.5;

describe("confetes", () => {
  it("cria a quantidade pedida, acima do topo e dentro da largura", () => {
    const ps = createParticles(50, 400);
    expect(ps).toHaveLength(50);
    for (const p of ps) {
      expect(p.y).toBeLessThan(0);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(400);
      expect(CONFETTI_COLORS).toContain(p.color);
    }
  });

  it("caem com a gravidade", () => {
    const [p] = createParticles(1, 400, fixed);
    const [next] = stepParticles([p], 0.1, 800);
    expect(next.y).toBeGreaterThan(p.y);
    expect(next.vy).toBeGreaterThan(p.vy);
  });

  it("somem ao passar da parte de baixo e a chuva termina", () => {
    let ps = createParticles(30, 400);
    for (let i = 0; i < 400 && ps.length > 0; i++) ps = stepParticles(ps, 1 / 60, 800);
    expect(ps).toHaveLength(0);
  });
});

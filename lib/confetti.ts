export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  spin: number;
  color: string;
};

export const CONFETTI_COLORS = ["#f59e0b", "#22c55e", "#38bdf8", "#f472b6", "#a78bfa", "#facc15"];
export const CONFETTI_COUNT = 140;
const GRAVITY = 900; // px/s²
const DRAG = 0.6; // perda de velocidade horizontal por segundo

/** Confetes nascem logo acima do topo, espalhados na largura, e caem. */
export function createParticles(count: number, width: number, rand: () => number = Math.random): Particle[] {
  return Array.from({ length: count }, (_, i) => ({
    x: rand() * width,
    y: -20 - rand() * 200,
    vx: (rand() - 0.5) * 400,
    vy: 100 + rand() * 300,
    size: 6 + rand() * 8,
    rotation: rand() * Math.PI * 2,
    spin: (rand() - 0.5) * 12,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  }));
}

/** Avança `dt` segundos e descarta o que já saiu pela parte de baixo. */
export function stepParticles(particles: Particle[], dt: number, height: number): Particle[] {
  return particles
    .map((p) => ({
      ...p,
      x: p.x + p.vx * dt,
      y: p.y + p.vy * dt,
      vx: p.vx * Math.max(0, 1 - DRAG * dt),
      vy: p.vy + GRAVITY * dt,
      rotation: p.rotation + p.spin * dt,
    }))
    .filter((p) => p.y < height + 30);
}

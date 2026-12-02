"use client";

import { useEffect, useRef } from "react";
import { CONFETTI_COUNT, createParticles, stepParticles, type Particle } from "@/lib/confetti";

/** Chuva de confetes desenhada num canvas, sem biblioteca. Dispara a cada novo valor de `burst`. */
export function Confetti({ burst }: { burst: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || burst === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const ratio = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.display = "block";
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    let particles: Particle[] = createParticles(CONFETTI_COUNT, width);
    let last = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      particles = stepParticles(particles, dt, height);
      context.clearRect(0, 0, width, height);
      for (const p of particles) {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.rotation);
        context.fillStyle = p.color;
        context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        context.restore();
      }
      if (particles.length > 0) frame = requestAnimationFrame(tick);
      else canvas.style.display = "none";
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      canvas.style.display = "none";
    };
  }, [burst]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="confetti"
      aria-hidden="true"
      style={{ display: "none" }}
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}

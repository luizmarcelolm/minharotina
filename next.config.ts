import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Só no `next dev`: o selo flutuante cobria o primeiro item da barra de baixo e atrapalhava os cliques.
  devIndicators: false,
  // Fixa a raiz no projeto (há outro package-lock.json acima, na pasta do usuário).
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;

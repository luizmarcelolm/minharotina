import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fixa a raiz no projeto (há outro package-lock.json acima, na pasta do usuário).
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;

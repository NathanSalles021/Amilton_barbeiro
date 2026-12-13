import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Banco embutido do modo demonstração (WASM): carregado direto do node_modules
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;

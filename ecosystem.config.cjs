// PM2 (somente para VPS da Hostinger). Uso:
//   npm ci && npm run build && pm2 start ecosystem.config.cjs && pm2 save
// As variáveis ficam no arquivo .env.production (lido pelo Next.js), não aqui.
module.exports = {
  apps: [
    {
      name: "barbearia-dos-mano",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000 -H 127.0.0.1",
      cwd: __dirname,
      instances: 1, // uma instância só: o agendador interno não deve rodar em duplicidade
      exec_mode: "fork",
      max_memory_restart: "700M",
      env: { NODE_ENV: "production" },
    },
  ],
};

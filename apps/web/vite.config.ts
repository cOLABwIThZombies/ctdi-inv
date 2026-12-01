import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    allowedHosts: [".trycloudflare.com"],
    // O navegador fala só com o Vite, e o Vite repassa para a API.
    // Evita configuração de CORS e faz o caminho ser o mesmo em
    // desenvolvimento e em produção.
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
        rewrite: (caminho) => caminho.replace(/^\/api/, ""),
      },
    },
  },
  build: {
    target: "es2020",
    rollupOptions: {
      output: {
        /**
         * Bibliotecas em arquivos próprios. Elas quase nunca mudam, então
         * o navegador as guarda em cache e, a cada publicação nova, baixa
         * só o código do sistema que de fato mudou.
         *
         * A leitura de código de barras e a biometria ficam fora daqui de
         * propósito: são baixadas só por quem usa.
         */
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/.test(id)) {
            return "react";
          }
          if (id.includes("@tanstack")) return "consultas";
          return undefined;
        },
      },
    },
  },
});

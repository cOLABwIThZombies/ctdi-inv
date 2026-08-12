import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "./App";
import { ProvedorSessao } from "./auth/sessao";
import "./estilo.css";

const cliente = new QueryClient({
  defaultOptions: {
    queries: {
      // Não repete requisição quando o token expirou: seria só
      // três respostas 401 seguidas em vez de uma.
      retry: (tentativas, erro: any) => erro?.status !== 401 && tentativas < 2,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <QueryClientProvider client={cliente}>
      <ProvedorSessao>
        <App />
      </ProvedorSessao>
    </QueryClientProvider>
  </StrictMode>
);

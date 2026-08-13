import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter } from "react-router-dom";
import { App } from "./App";
import { ProvedorSessao } from "./auth/sessao";
import "./estilo.css";

const cliente = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (tentativas, erro: any) => erro?.status !== 401 && tentativas < 2,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <QueryClientProvider client={cliente}>
      {/*
        Rota por hash (#/bipar) em vez de caminho normal: assim o
        aplicativo funciona em qualquer hospedagem estática, sem
        precisar configurar o servidor para devolver o index.html
        em toda rota. Uma preocupação a menos na hora de publicar.
      */}
      <HashRouter>
        <ProvedorSessao>
          <App />
        </ProvedorSessao>
      </HashRouter>
    </QueryClientProvider>
  </StrictMode>
);

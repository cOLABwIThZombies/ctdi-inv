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
      // Erro 4xx não melhora tentando de novo: só faz a pessoa esperar
      // mais para ver a mensagem. Falha de rede ou 5xx, sim.
      retry: (tentativas, erro: any) => {
        const status = erro?.status ?? 0;
        if (status >= 400 && status < 500) return false;
        return tentativas < 2;
      },
      // Dado com menos de 30 s é reaproveitado ao voltar para uma tela,
      // em vez de buscado de novo. Quem altera algo invalida na hora.
      staleTime: 30_000,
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

        v7_startTransition: ao trocar de tela, a anterior continua
        visível até a nova estar pronta, em vez de piscar em branco.
      */}
      <HashRouter future={{ v7_startTransition: true }}>
        <ProvedorSessao>
          <App />
        </ProvedorSessao>
      </HashRouter>
    </QueryClientProvider>
  </StrictMode>
);

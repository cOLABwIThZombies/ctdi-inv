import { lazy } from "react";

/**
 * Cada tela vira um arquivo separado, baixado só quando é aberta.
 *
 * O primeiro carregamento fica com o essencial (React, roteador e a
 * casca); o resto chega depois, em segundo plano, por preCarregarTelas.
 */
const fontes = {
  Ativos: () => import("./Ativos"),
  Bipar: () => import("./Bipar"),
  Conferencia: () => import("./Conferencia"),
  Responsaveis: () => import("./Responsaveis"),
  Conta: () => import("./Conta"),
};

export const Ativos = lazy(() => fontes.Ativos().then((m) => ({ default: m.Ativos })));
export const Bipar = lazy(() => fontes.Bipar().then((m) => ({ default: m.Bipar })));
export const Conferencia = lazy(() =>
  fontes.Conferencia().then((m) => ({ default: m.Conferencia }))
);
export const Responsaveis = lazy(() =>
  fontes.Responsaveis().then((m) => ({ default: m.Responsaveis }))
);
export const Conta = lazy(() => fontes.Conta().then((m) => ({ default: m.Conta })));

/** Baixa as telas que ainda não foram abertas, sem bloquear nada. */
export function preCarregarTelas() {
  for (const carregar of Object.values(fontes)) {
    carregar().catch(() => {
      // Falhou em segundo plano: a tela tenta de novo quando for aberta.
    });
  }
}

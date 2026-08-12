import { z } from "zod";

/**
 * Campos que o aparelho tem permissão de alterar pela sincronização.
 * Lista fechada de propósito: "campo" chega do cliente, e sem esta
 * trava um aparelho comprometido poderia escrever em qualquer coluna.
 */
export const CAMPOS_SINCRONIZAVEIS = [
  "nome",
  "categoria",
  "local",
  "status",
  "responsavel",
  "obs",
  "serial",
] as const;

export type CampoSincronizavel = (typeof CAMPOS_SINCRONIZAVEIS)[number];

export const DesdeQuando = z.object({
  /** Data ISO da última sincronização bem-sucedida. Vazio traz tudo. */
  desde: z.string().datetime().optional(),
});
export type DesdeQuando = z.infer<typeof DesdeQuando>;

export type RespostaPuxar = {
  servidorEm: string;
  completo: boolean;
  ativos: unknown[];
};

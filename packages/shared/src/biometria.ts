import { z } from "zod";

/**
 * Confirmação de identidade exigida para encerrar uma conferência.
 *
 * A senha existe como alternativa por necessidade prática: celular sem
 * leitor de digital, dedo sujo no galpão, navegador antigo. Sem essa
 * saída, uma contagem inteira ficaria travada.
 */
export const ConfirmacaoEncerramento = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("BIOMETRIA"),
    /** Resposta assinada pelo aparelho. Formato definido pelo navegador. */
    resposta: z.any(),
  }),
  z.object({
    tipo: z.literal("SENHA"),
    senha: z.string().min(1, "Informe a senha"),
  }),
]);
export type ConfirmacaoEncerramento = z.infer<typeof ConfirmacaoEncerramento>;

export const ROTULO_CONFIRMACAO: Record<string, string> = {
  BIOMETRIA: "Biometria do aparelho",
  SENHA: "Senha",
};

export type CredencialResumo = {
  id: string;
  apelido: string | null;
  criadoEm: string;
  ultimoUso: string | null;
};
